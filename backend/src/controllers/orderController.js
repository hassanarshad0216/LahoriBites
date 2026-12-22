import mongoose from "mongoose";
import Order from "../models/Order.js";
import MenuItem from "../models/MenuItem.js";
import User from "../models/User.js";
import KhataAccount from "../models/KhataAccount.js";
import KhataTransaction from "../models/KhataTransaction.js";
import { nextOrderNumber } from "../models/Counter.js";
import { is_valid_id, parse_optional_amount, send_error } from "../utils/response.js";

const valid_statuses = ["pending", "preparing", "ready", "served", "completed", "cancelled"];
const next_status = { pending: "preparing", preparing: "ready", ready: "served", served: "completed" };

function serialize_order(order, { include_customer = false } = {}) {
  const out = {
    id: order._id,
    orderNumber: order.orderNumber,
    customerId: order.customerId || null,
    orderType: order.orderType,
    paymentMethod: order.paymentMethod,
    items: order.items,
    subtotalPKR: order.subtotalPKR,
    discountPKR: order.discountPKR ?? 0,
    taxRate: order.taxRate ?? 0,
    taxPKR: order.taxPKR ?? 0,
    grandTotalPKR: order.grandTotalPKR ?? order.subtotalPKR,
    status: order.status,
    paidAt: order.paidAt || null,
    khataTransactionId: order.khataTransactionId || null,
    qrTransactionId: order.qrTransactionId || null,
    createdBy: order.createdBy,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
  if (include_customer && order.customerId?.name) {
    out.customer = { id: order.customerId._id, name: order.customerId.name, email: order.customerId.email };
  }
  return out;
}

async function build_priced_items(raw_items) {
  if (!Array.isArray(raw_items) || raw_items.length === 0) {
    throw Object.assign(new Error("Cart must contain at least one item."), { status: 400 });
  }
  const ids = [];
  const quantities = [];
  for (const item of raw_items) {
    if (!is_valid_id(item?.menuItemId)) throw Object.assign(new Error("Each item must include a valid menuItemId."), { status: 400 });
    const quantity = Number(item.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isInteger(quantity)) {
      throw Object.assign(new Error("Item quantity must be a positive whole number."), { status: 400 });
    }
    ids.push(item.menuItemId);
    quantities.push(quantity);
  }
  const db_items = await MenuItem.find({ _id: { $in: ids } }).lean();
  const item_map = new Map(db_items.map((item) => [String(item._id), item]));

  const priced = [];
  for (let index = 0; index < ids.length; index += 1) {
    const menu_item = item_map.get(String(ids[index]));
    if (!menu_item) throw Object.assign(new Error(`Menu item not found: ${ids[index]}`), { status: 400 });
    if (!menu_item.available || menu_item.dailyAvailable === false) {
      throw Object.assign(new Error(`${menu_item.name} is not available today.`), { status: 400 });
    }
    const quantity = quantities[index];
    priced.push({
      menuItemId: menu_item._id,
      name: menu_item.name,
      quantity,
      unitPricePKR: menu_item.pricePKR,
      lineTotalPKR: menu_item.pricePKR * quantity,
    });
  }
  const subtotal = priced.reduce((sum, item) => sum + item.lineTotalPKR, 0);
  return { priced, subtotal };
}

function calculate_totals(subtotal, raw_discount, raw_tax_rate) {
  const discount = parse_optional_amount(raw_discount, { min: 0, field: "Discount" });
  if (discount > subtotal) {
    throw Object.assign(new Error("Discount cannot be greater than the subtotal."), { status: 400 });
  }
  const tax_rate = parse_optional_amount(raw_tax_rate, { min: 0, field: "Tax rate" });
  if (tax_rate > 100) {
    throw Object.assign(new Error("Tax rate cannot be greater than 100."), { status: 400 });
  }
  const taxable = Math.round((subtotal - discount) * 100) / 100;
  const tax = Math.round(taxable * tax_rate) / 100;
  const grand_total = Math.round((taxable + tax) * 100) / 100;
  if (grand_total <= 0) throw Object.assign(new Error("Order total must be greater than 0."), { status: 400 });
  return { discount, tax_rate, tax, grand_total };
}

export async function createOrder(req, res) {
  let session;
  try {
    const { customerId, orderType, paymentMethod, items, discountPKR, taxRate } = req.body;
    if (!["dine-in", "takeaway", "mess"].includes(orderType)) {
      return send_error(res, 400, "Invalid order type.");
    }
    if (!["cash", "card", "khata"].includes(paymentMethod)) {
      return send_error(res, 400, "Invalid payment method.");
    }
    if (paymentMethod === "khata" && !is_valid_id(customerId)) {
      return send_error(res, 400, "Select a valid customer for khata payment.");
    }
    if (customerId && !is_valid_id(customerId)) {
      return send_error(res, 400, "Invalid customer.");
    }
    if (customerId && req.user.role !== "admin" && String(customerId) !== String(req.user._id)) {
      return send_error(res, 403, "You cannot set a different customer.");
    }
    const effective_customer_id = customerId || (req.user.role === "customer" ? req.user._id : null);

    session = await mongoose.startSession();
    let result_order;
    await session.withTransaction(async () => {
      const { priced, subtotal } = await build_priced_items(items);
      const { discount, tax_rate, tax, grand_total } = calculate_totals(subtotal, discountPKR, taxRate);

      let khata_tx = null;
      if (paymentMethod === "khata") {
        const customer = await User.findOne({ _id: effective_customer_id, role: "customer" }).session(session);
        if (!customer) throw Object.assign(new Error("Customer not found."), { status: 404 });
        if (customer.status !== "approved") throw Object.assign(new Error("Only approved customers can use khata."), { status: 400 });
        if (!customer.khataNumber) throw Object.assign(new Error("Customer has no khata account assigned."), { status: 400 });

        // Udhaar model: balance = amount owed. Khata order adds to owed.
        const previous_balance = Number(customer.balance ?? 0);
        const new_balance = Math.round((previous_balance + grand_total) * 100) / 100;
        const account = await KhataAccount.findOne({ userId: customer._id }).session(session);

        customer.balance = new_balance;
        await customer.save({ session });

        await KhataAccount.findOneAndUpdate(
          { userId: customer._id },
          {
            $set: { khataId: `#${customer.khataNumber}`, currentBalance: new_balance, dueDate: account?.dueDate || null },
            $inc: { totalSpent: grand_total },
            $setOnInsert: { userId: customer._id, initialDeposit: 0, totalTopUps: 0 },
          },
          { upsert: true, session }
        );

        const [tx] = await KhataTransaction.create(
          [{
            customerId: customer._id,
            type: "debit",
            amount: grand_total,
            previousBalance: previous_balance,
            newBalance: new_balance,
            balanceAfter: new_balance,
            dueDate: account?.dueDate || null,
            note: "Order on udhaar",
            createdBy: req.user._id,
          }],
          { session }
        );
        khata_tx = tx;
      }

      const order_number = await nextOrderNumber(session);
      if (khata_tx) {
        khata_tx.note = `Order ${order_number} on udhaar`;
        await khata_tx.save({ session });
      }

      const [order] = await Order.create(
        [{
          orderNumber: order_number,
          customerId: effective_customer_id,
          orderType,
          paymentMethod,
          items: priced,
          subtotalPKR: subtotal,
          discountPKR: discount,
          taxRate: tax_rate,
          taxPKR: tax,
          grandTotalPKR: grand_total,
          status: "pending",
          paidAt: paymentMethod === "cash" || paymentMethod === "card" || paymentMethod === "khata" ? new Date() : null,
          khataTransactionId: khata_tx?._id || null,
          createdBy: req.user._id,
        }],
        { session }
      );
      result_order = order;
    });

    const response_order = await Order.findById(result_order._id).populate(
      "khataTransactionId",
      "type amount previousBalance newBalance balanceAfter note createdAt"
    );
    return res.status(201).json({ message: "Order placed.", order: serialize_order(response_order) });
  } catch (err) {
    console.error("createOrder error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to place order.");
  } finally {
    if (session) session.endSession();
  }
}

export async function listOrders(req, res) {
  try {
    const { status } = req.query;
    const query = {};
    if (status && valid_statuses.includes(status)) query.status = status;
    const orders = await Order.find(query)
      .sort({ createdAt: -1 })
      .populate("customerId", "name email")
      .populate("createdBy", "name")
      .populate("khataTransactionId", "type amount balanceAfter note createdAt")
      .lean();
    return res.json({ orders: orders.map((order) => serialize_order(order, { include_customer: true })) });
  } catch (err) {
    console.error("listOrders error:", err);
    return send_error(res, 500, "Unable to load orders.");
  }
}

export async function listMyOrders(req, res) {
  try {
    const orders = await Order.find({ customerId: req.user._id })
      .sort({ createdAt: -1 })
      .populate("createdBy", "name")
      .populate("khataTransactionId", "type amount balanceAfter note createdAt")
      .lean();
    return res.json({ orders: orders.map((order) => serialize_order(order)) });
  } catch (err) {
    console.error("listMyOrders error:", err);
    return send_error(res, 500, "Unable to load your orders.");
  }
}

export async function updateOrderStatus(req, res) {
  let session;
  try {
    const requested_status = req.body.status;
    if (!valid_statuses.includes(requested_status)) {
      return send_error(res, 400, "Invalid status value.");
    }
    if (!is_valid_id(req.params.id)) return send_error(res, 400, "Invalid order id.");

    session = await mongoose.startSession();
    let result_order;
    await session.withTransaction(async () => {
      const order = await Order.findById(req.params.id).session(session);
      if (!order) throw Object.assign(new Error("Order not found."), { status: 404 });
      if (order.status === requested_status) {
        result_order = order;
        return;
      }
      if (["served", "completed", "cancelled"].includes(order.status)) {
        throw Object.assign(new Error("This order is already closed."), { status: 400 });
      }
      if (requested_status !== "cancelled" && next_status[order.status] !== requested_status) {
        throw Object.assign(new Error(`Cannot move an order from ${order.status} to ${requested_status}.`), { status: 400 });
      }

      if (requested_status === "cancelled" && order.paymentMethod === "khata" && order.khataTransactionId) {
        const tx = await KhataTransaction.findById(order.khataTransactionId).session(session);
        if (!tx) throw Object.assign(new Error("Linked khata transaction not found."), { status: 409 });
        if (!tx.note?.startsWith("REVERSAL")) {
          const customer = await User.findById(order.customerId).session(session);
          if (!customer) throw Object.assign(new Error("Customer not found."), { status: 404 });
          const account = await KhataAccount.findOne({ userId: customer._id }).session(session);
          // Udhaar model reversal: cancelling an udhaar order reduces amount owed.
          const previous_balance = Number(customer.balance ?? 0);
          const new_balance = Math.round((previous_balance - tx.amount) * 100) / 100;
          const safe_new_balance = Math.max(0, new_balance);
          customer.balance = safe_new_balance;
          await customer.save({ session });
          await KhataAccount.findOneAndUpdate(
            { userId: customer._id },
            {
              $set: { khataId: `#${customer.khataNumber}`, currentBalance: safe_new_balance, dueDate: account?.dueDate || null },
              $inc: { totalSpent: -tx.amount },
              $setOnInsert: { userId: customer._id, initialDeposit: 0, totalTopUps: 0 },
            },
            { upsert: true, session }
          );
          await KhataTransaction.create(
            [{
              customerId: customer._id,
              type: "credit",
              amount: tx.amount,
              previousBalance: previous_balance,
              newBalance: safe_new_balance,
              balanceAfter: safe_new_balance,
              dueDate: account?.dueDate || null,
              note: `REVERSAL - Order ${order.orderNumber} cancelled`,
              createdBy: req.user._id,
            }],
            { session }
          );
        }
      }

      order.status = requested_status;
      if (requested_status === "served" && !order.paidAt) order.paidAt = new Date();
      await order.save({ session });
      result_order = order;
    });

    const populated = await Order.findById(result_order._id)
      .populate("customerId", "name email")
      .populate("khataTransactionId", "type amount previousBalance newBalance balanceAfter note createdAt");
    return res.json({ message: "Order status updated.", order: serialize_order(populated, { include_customer: true }) });
  } catch (err) {
    console.error("updateOrderStatus error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to update order status.");
  } finally {
    if (session) session.endSession();
  }
}
