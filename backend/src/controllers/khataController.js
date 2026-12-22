import mongoose from "mongoose";
import User from "../models/User.js";
import KhataAccount from "../models/KhataAccount.js";
import KhataTransaction from "../models/KhataTransaction.js";
import MessSchedule from "../models/MessSchedule.js";
import { nextKhataNumber } from "../models/Counter.js";
import { clean_note, is_valid_id, parse_amount, parse_month, send_error } from "../utils/response.js";

function due_status(due_date, balance) {
  const bal = Number(balance || 0);
  if (bal <= 0) return "clear";
  if (!due_date) return "none";
  const due = new Date(due_date);
  if (Number.isNaN(due.getTime())) return "none";
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (due.getTime() < todayStart.getTime()) return "overdue";
  if (due.getTime() - todayStart.getTime() <= 7 * 24 * 60 * 60 * 1000) return "due_soon";
  return "pending";
}

function serialize_transaction(transaction) {
  return {
    id: transaction._id,
    type: transaction.type,
    amount: transaction.amount,
    previousBalance: transaction.previousBalance ?? 0,
    newBalance: transaction.newBalance ?? transaction.balanceAfter ?? 0,
    balanceAfter: transaction.balanceAfter,
    dueDate: transaction.dueDate || null,
    dueStatus: due_status(transaction.dueDate, transaction.newBalance ?? transaction.balanceAfter),
    note: transaction.note,
    createdBy: transaction.createdBy ? { id: transaction.createdBy._id, name: transaction.createdBy.name } : null,
    createdAt: transaction.createdAt,
  };
}

function safe_customer(user, extra = {}) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    khataNumber: user.khataNumber || null,
    balance: user.balance ?? 0,
    khataActive: user.khataActive,
    messMember: user.messMember,
    createdAt: user.createdAt,
    ...extra,
  };
}

async function account_map_for(user_ids) {
  const accounts = await KhataAccount.find({ userId: { $in: user_ids } }).lean();
  return new Map(accounts.map((account) => [String(account.userId), account]));
}

async function mess_map_for(user_ids) {
  const schedules = await MessSchedule.find({ customerId: { $in: user_ids } }).lean();
  return new Map(schedules.map((schedule) => [String(schedule.customerId), schedule]));
}

export async function listCustomers(req, res) {
  try {
    const { status, search } = req.query;
    const query = { role: "customer" };
    if (status && ["pending", "approved", "rejected"].includes(status)) query.status = status;
    if (search && String(search).trim()) {
      const term = String(search).trim();
      query.$or = [
        { name: { $regex: term, $options: "i" } },
        { email: { $regex: term, $options: "i" } },
        { phone: { $regex: term, $options: "i" } },
        { khataNumber: { $regex: term, $options: "i" } },
      ];
    }
    const users = await User.find(query).sort({ createdAt: -1 }).lean();
    const user_ids = users.map((user) => user._id);
    const accounts = await account_map_for(user_ids);
    const mess_schedules = await mess_map_for(user_ids);
    const customers = users.map((user) => {
      const account = accounts.get(String(user._id));
      const schedule = mess_schedules.get(String(user._id));
      return {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        status: user.status,
        khataNumber: user.khataNumber || null,
        balance: user.balance ?? 0,
        dueDate: account?.dueDate || null,
        dueStatus: due_status(account?.dueDate, user.balance),
        messStatus: schedule?.status || (user.messMember ? "opted_in" : "opted_out"),
        createdAt: user.createdAt,
      };
    });
    return res.json({ customers });
  } catch (err) {
    console.error("listCustomers error:", err);
    return send_error(res, 500, "Unable to load customers.");
  }
}

export async function updateCustomerStatus(req, res) {
  try {
    const { status } = req.body;
    if (!["approved", "rejected", "pending"].includes(status)) {
      return send_error(res, 400, "Invalid status value.");
    }
    const user = await User.findOne({ _id: req.params.id, role: "customer" });
    if (!user) return send_error(res, 404, "Customer not found.");

    if (status === "approved" && !user.khataNumber) {
      let assigned = false;
      for (let attempt = 0; attempt < 3 && !assigned; attempt += 1) {
        try {
          user.khataNumber = await nextKhataNumber();
          assigned = true;
        } catch (err) {
          if (err.code !== 11000) throw err;
        }
      }
      if (!assigned) return send_error(res, 500, "Could not assign Khata number. Try again.");
    }

    if (status === "approved") {
      user.khataActive = true;
      await KhataAccount.findOneAndUpdate(
        { userId: user._id },
        {
          $setOnInsert: { userId: user._id, initialDeposit: 0, totalSpent: 0, totalTopUps: 0 },
          $set: { khataId: `#${user.khataNumber}`, currentBalance: user.balance ?? 0 },
        },
        { upsert: true, new: true }
      );
    }

    user.status = status;
    if (status === "rejected") user.khataActive = false;
    await user.save();

    return res.json({ message: `Customer ${status}.`, customer: safe_customer(user) });
  } catch (err) {
    console.error("updateCustomerStatus error:", err);
    if (err.code === 11000) return send_error(res, 409, "Khata number conflict. Please retry.");
    return send_error(res, 500, "Unable to update customer status.");
  }
}

export async function getCustomerKhata(req, res) {
  try {
    const user = await User.findOne({ _id: req.params.id, role: "customer" }).lean();
    if (!user) return send_error(res, 404, "Customer not found.");
    const month_range = parse_month(req.query.month);
    const query = { customerId: user._id };
    if (month_range) query.createdAt = { $gte: month_range.from, $lt: month_range.to };
    const account = await KhataAccount.findOne({ userId: user._id }).lean();
    const transactions = await KhataTransaction.find(query)
      .sort({ createdAt: -1 })
      .limit(month_range ? 1000 : 100)
      .populate("createdBy", "name")
      .lean();

    return res.json({
      customer: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        status: user.status,
        khataNumber: user.khataNumber || null,
        balance: user.balance ?? 0,
        dueDate: account?.dueDate || null,
        dueStatus: due_status(account?.dueDate, user.balance),
        messMember: user.messMember,
      },
      transactions: transactions.map(serialize_transaction),
    });
  } catch (err) {
    console.error("getCustomerKhata error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to load khata ledger.");
  }
}

export async function addKhataTransaction(req, res) {
  let session;
  try {
    if (!is_valid_id(req.params.id)) return send_error(res, 400, "Invalid customer id.");
    const { type, amount, note } = req.body;
    if (!["debit", "credit", "payment"].includes(type)) {
      return send_error(res, 400, "Type must be 'debit' (udhaar) or 'credit/payment' (payment received).");
    }
    const amt = parse_amount(amount, { min: 0.01, field: "Amount" });
    const clean_note_value = clean_note(note);

    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => {
      const user = await User.findOne({ _id: req.params.id, role: "customer" }).session(session);
      if (!user) throw Object.assign(new Error("Customer not found."), { status: 404 });
      if (user.status !== "approved") throw Object.assign(new Error("Customer is not approved."), { status: 400 });
      if (!user.khataNumber) throw Object.assign(new Error("Customer has no Khata number assigned."), { status: 400 });

      const previous_balance = Number(user.balance ?? 0);
      const is_payment = type === "credit" || type === "payment";
      if (is_payment && amt > previous_balance) {
        throw Object.assign(new Error("Received payment cannot be greater than the outstanding udhaar."), { status: 400 });
      }
      // Udhaar model: balance = amount owed. Debit/udhaar increases owed; payment/credit decreases owed.
      const new_balance = Math.round((is_payment ? previous_balance - amt : previous_balance + amt) * 100) / 100;
      const account = await KhataAccount.findOne({ userId: user._id }).session(session);

      user.balance = new_balance;
      await user.save({ session });

      const update = {
        $set: { khataId: `#${user.khataNumber}`, currentBalance: new_balance, dueDate: account?.dueDate || null },
        $setOnInsert: { userId: user._id, initialDeposit: 0 },
      };
      if (is_payment) update.$inc = { totalTopUps: amt };
      else update.$inc = { totalSpent: amt };
      await KhataAccount.findOneAndUpdate({ userId: user._id }, update, { upsert: true, session });

      const [tx] = await KhataTransaction.create(
        [{
          customerId: user._id,
          type,
          amount: amt,
          previousBalance: previous_balance,
          newBalance: new_balance,
          balanceAfter: new_balance,
          dueDate: account?.dueDate || null,
          note: clean_note_value,
          createdBy: req.user._id,
        }],
        { session }
      );

      result = {
        transaction: serialize_transaction({ ...tx.toObject(), createdBy: { _id: req.user._id, name: req.user.name } }),
        balance: new_balance,
      };
    });

    return res.status(201).json({ message: "Transaction recorded.", ...result });
  } catch (err) {
    console.error("addKhataTransaction error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to record transaction.");
  } finally {
    if (session) session.endSession();
  }
}

export async function setKhataDueDate(req, res) {
  try {
    const user = await User.findOne({ _id: req.params.id, role: "customer" });
    if (!user) return send_error(res, 404, "Customer not found.");
    const raw_due_date = req.body.dueDate;
    let due_date = null;
    if (raw_due_date) {
      due_date = new Date(raw_due_date);
      if (Number.isNaN(due_date.getTime())) return send_error(res, 400, "Due date is invalid.");
    }
    await KhataAccount.findOneAndUpdate(
      { userId: user._id },
      {
        $set: { khataId: `#${user.khataNumber || ""}`, dueDate: due_date },
        $setOnInsert: { userId: user._id, initialDeposit: 0, currentBalance: user.balance ?? 0, totalSpent: 0, totalTopUps: 0 },
      },
      { upsert: true, new: true }
    );
    await KhataTransaction.updateMany({ customerId: user._id }, { $set: { dueDate: due_date } });
    return res.json({
      message: due_date ? "Due date updated." : "Due date cleared.",
      dueDate: due_date,
      dueStatus: due_status(due_date, user.balance),
    });
  } catch (err) {
    console.error("setKhataDueDate error:", err);
    return send_error(res, 500, "Unable to update due date.");
  }
}

function csv_cell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export async function exportKhataCsv(req, res) {
  try {
    const month_range = parse_month(req.query.month);
    if (!month_range) return send_error(res, 400, "Month is required in YYYY-MM format.");
    const user = await User.findOne({ _id: req.params.id, role: "customer" }).lean();
    if (!user) return send_error(res, 404, "Customer not found.");
    const transactions = await KhataTransaction.find({
      customerId: user._id,
      createdAt: { $gte: month_range.from, $lt: month_range.to },
    })
      .sort({ createdAt: 1 })
      .populate("createdBy", "name")
      .lean();

    const rows = [["Date", "Type", "Amount (Rs.)", "Previous Balance", "New Balance", "Due Date", "Note", "Created By"]];
    for (const tx of transactions) {
      rows.push([
        new Date(tx.createdAt).toISOString(),
        tx.type,
        tx.amount,
        tx.previousBalance ?? 0,
        tx.newBalance ?? tx.balanceAfter ?? 0,
        tx.dueDate ? new Date(tx.dueDate).toISOString().slice(0, 10) : "",
        tx.note,
        tx.createdBy?.name || "",
      ]);
    }
    const csv = rows.map((row) => row.map(csv_cell).join(",")).join("\r\n");
    return res.json({
      filename: `khata-${(user.khataNumber || user._id).replace(/[^a-zA-Z0-9-]/g, "")}-${req.query.month}.csv`,
      csv,
      count: transactions.length,
    });
  } catch (err) {
    console.error("exportKhataCsv error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to export khata CSV.");
  }
}

export async function getMyKhata(req, res) {
  try {
    const user = req.user;
    const account = await KhataAccount.findOne({ userId: user._id }).lean();
    const transactions = await KhataTransaction.find({ customerId: user._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    return res.json({
      khata: {
        khataNumber: user.khataNumber || null,
        balance: user.balance ?? 0,
        khataActive: !!user.khataNumber || user.khataActive,
        dueDate: account?.dueDate || null,
        dueStatus: due_status(account?.dueDate, user.balance),
      },
      transactions: transactions.map(serialize_transaction),
    });
  } catch (err) {
    console.error("getMyKhata error:", err);
    return send_error(res, 500, "Unable to load your khata.");
  }
}
