import mongoose from "mongoose";
import QrTransaction from "../models/QrTransaction.js";
import KhataTransaction from "../models/KhataTransaction.js";
import KhataAccount from "../models/KhataAccount.js";
import User from "../models/User.js";
import { clean_note, is_valid_id, parse_amount, send_error } from "../utils/response.js";

function serialize_qr(transaction, { include_customer = false } = {}) {
  const out = {
    id: transaction._id,
    referenceId: transaction.referenceId,
    customerId: transaction.customerId || null,
    kind: transaction.kind,
    method: transaction.method,
    amountPKR: transaction.amountPKR,
    status: transaction.status,
    note: transaction.note,
    khataTransactionId: transaction.khataTransactionId || null,
    verifiedBy: transaction.verifiedBy || null,
    verifiedAt: transaction.verifiedAt || null,
    createdAt: transaction.createdAt,
    updatedAt: transaction.updatedAt,
  };
  if (include_customer && transaction.customerId?.name) {
    out.customer = { id: transaction.customerId._id, name: transaction.customerId.name, email: transaction.customerId.email };
  }
  return out;
}

function clean_reference_id(value) {
  const reference = String(value || "").trim().toUpperCase();
  if (!reference || reference.length > 100) {
    throw Object.assign(new Error("A valid transaction reference ID is required."), { status: 400 });
  }
  if (!/^[A-Z0-9_-]+$/.test(reference)) {
    throw Object.assign(new Error("Reference ID may only contain letters, numbers, dashes and underscores."), { status: 400 });
  }
  return reference;
}

export async function submitQrTransaction(req, res) {
  let session;
  try {
    const reference_id = clean_reference_id(req.body.referenceId);
    const amount = parse_amount(req.body.amountPKR, { min: 0, field: "Amount" });
    const kind = req.body.kind || "payment";
    const method = req.body.method || "khata";
    if (!["payment", "order"].includes(kind)) return send_error(res, 400, "Invalid QR transaction kind.");
    if (!["khata", "cash", "card"].includes(method)) return send_error(res, 400, "Invalid payment method.");
    const note = clean_note(req.body.note, { required: false });

    const existing = await QrTransaction.findOne({ referenceId: reference_id, customerId: req.user._id }).lean();
    if (existing) {
      return res.json({
        message: "Transaction already recorded.",
        duplicate: true,
        transaction: serialize_qr(existing),
      });
    }

    session = await mongoose.startSession();
    let created;
    await session.withTransaction(async () => {
      const customer = await User.findById(req.user._id).session(session);
      if (!customer || customer.role !== "customer" || customer.status !== "approved") {
        throw Object.assign(new Error("Only approved customers can submit QR transactions."), { status: 403 });
      }
      const [transaction] = await QrTransaction.create(
        [{
          referenceId: reference_id,
          customerId: customer._id,
          kind,
          method,
          amountPKR: amount,
          status: "pending",
          note,
        }],
        { session }
      );
      created = transaction;
    });

    return res.status(201).json({ message: "QR transaction submitted for verification.", transaction: serialize_qr(created) });
  } catch (err) {
    if (err.code === 11000) {
      const existing = await QrTransaction.findOne({ referenceId: String(req.body.referenceId || "").trim().toUpperCase() }).lean();
      if (existing) {
        return res.json({
          message: "This reference ID was already used. No duplicate transaction was created.",
          duplicate: true,
          transaction: serialize_qr(existing),
        });
      }
    }
    console.error("submitQrTransaction error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to submit QR transaction.");
  } finally {
    if (session) session.endSession();
  }
}

export async function listMyQrTransactions(req, res) {
  try {
    const transactions = await QrTransaction.find({ customerId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.json({ transactions: transactions.map((transaction) => serialize_qr(transaction)) });
  } catch (err) {
    console.error("listMyQrTransactions error:", err);
    return send_error(res, 500, "Unable to load your QR transactions.");
  }
}

export async function listQrTransactions(req, res) {
  try {
    const { status } = req.query;
    const query = {};
    if (status && ["pending", "verified", "rejected"].includes(status)) query.status = status;
    const transactions = await QrTransaction.find(query)
      .sort({ createdAt: -1 })
      .populate("customerId", "name email")
      .populate("verifiedBy", "name")
      .lean();
    return res.json({ transactions: transactions.map((transaction) => serialize_qr(transaction, { include_customer: true })) });
  } catch (err) {
    console.error("listQrTransactions error:", err);
    return send_error(res, 500, "Unable to load QR transactions.");
  }
}

export async function updateQrStatus(req, res) {
  let session;
  try {
    const { status } = req.body;
    if (!["verified", "rejected"].includes(status)) {
      return send_error(res, 400, "Status must be 'verified' or 'rejected'.");
    }
    if (!is_valid_id(req.params.id)) return send_error(res, 400, "Invalid QR transaction id.");

    session = await mongoose.startSession();
    let result;
    let already_processed = false;
    await session.withTransaction(async () => {
      const transaction = await QrTransaction.findById(req.params.id).session(session);
      if (!transaction) throw Object.assign(new Error("QR transaction not found."), { status: 404 });
      if (transaction.status !== "pending") {
        already_processed = true;
        result = transaction;
        return;
      }
      if (status === "verified" && transaction.method === "khata" && transaction.amountPKR > 0 && !transaction.khataTransactionId) {
        const customer = await User.findById(transaction.customerId).session(session);
        if (!customer) throw Object.assign(new Error("Customer not found."), { status: 404 });
        if (customer.role !== "customer" || customer.status !== "approved") {
          throw Object.assign(new Error("Only approved customers can pay through khata."), { status: 400 });
        }
        if (!customer.khataNumber) {
          throw Object.assign(new Error("Customer has no khata account assigned."), { status: 400 });
        }
        const previous_balance = customer.balance ?? 0;
        if (transaction.amountPKR > previous_balance) {
          throw Object.assign(new Error("Insufficient khata balance for this QR payment."), { status: 400 });
        }
        const new_balance = Math.round((previous_balance - transaction.amountPKR) * 100) / 100;
        customer.balance = new_balance;
        await customer.save({ session });
        const account = await KhataAccount.findOne({ userId: customer._id }).session(session);
        await KhataAccount.findOneAndUpdate(
          { userId: customer._id },
          {
            $set: { khataId: `#${customer.khataNumber}`, currentBalance: new_balance, dueDate: account?.dueDate || null },
            $inc: { totalSpent: transaction.amountPKR },
            $setOnInsert: { userId: customer._id, initialDeposit: 0, totalTopUps: 0 },
          },
          { upsert: true, session }
        );
        const [khata_tx] = await KhataTransaction.create(
          [{
            customerId: customer._id,
            type: "payment",
            amount: transaction.amountPKR,
            previousBalance: previous_balance,
            newBalance: new_balance,
            balanceAfter: new_balance,
            dueDate: account?.dueDate || null,
            note: `QR payment ${transaction.referenceId}`,
            createdBy: req.user._id,
          }],
          { session }
        );
        transaction.khataTransactionId = khata_tx._id;
      }
      transaction.status = status;
      transaction.verifiedBy = req.user._id;
      transaction.verifiedAt = new Date();
      await transaction.save({ session });
      result = transaction;
    });

    const populated = await QrTransaction.findById(result._id)
      .populate("customerId", "name email")
      .populate("verifiedBy", "name");
    return res.json({
      message: already_processed
        ? "QR transaction was already processed."
        : status === "verified"
          ? "QR transaction verified."
          : "QR transaction rejected.",
      transaction: serialize_qr(populated, { include_customer: true }),
    });
  } catch (err) {
    console.error("updateQrStatus error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to update QR transaction.");
  } finally {
    if (session) session.endSession();
  }
}
