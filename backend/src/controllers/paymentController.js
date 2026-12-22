import Payment from "../models/Payment.js";
import User from "../models/User.js";
import { clean_note, is_valid_id, parse_amount, send_error } from "../utils/response.js";

function serialize(p) {
  return {
    id: p._id,
    customerId: p.customerId?._id || p.customerId || null,
    customer: p.customerId && p.customerId.name ? {
      id: p.customerId._id, name: p.customerId.name, email: p.customerId.email, phone: p.customerId.phone, khataNumber: p.customerId.khataNumber || null,
    } : (p.customerName ? { name: p.customerName } : null),
    source: p.source,
    sourceId: p.sourceId || null,
    method: p.method,
    amountPKR: p.amountPKR,
    reference: p.reference || "",
    note: p.note || "",
    status: p.status,
    reviewedBy: p.reviewedBy ? { id: p.reviewedBy._id || p.reviewedBy, name: p.reviewedBy.name || undefined } : null,
    reviewedAt: p.reviewedAt || null,
    createdAt: p.createdAt,
  };
}

export async function listPayments(req, res) {
  try {
    const { status, method } = req.query;
    const q = {};
    if (status && ["pending", "confirmed", "failed"].includes(status)) q.status = status;
    if (method && ["easypaisa", "jazzcash", "bank", "card", "cash"].includes(method)) q.method = method;
    const payments = await Payment.find(q)
      .sort({ createdAt: -1 })
      .limit(300)
      .populate("customerId", "name email phone khataNumber")
      .populate("reviewedBy", "name")
      .lean();
    const summary = {
      pending: { count: 0, amount: 0 },
      confirmed: { count: 0, amount: 0 },
      failed: { count: 0, amount: 0 },
    };
    for (const p of payments) {
      if (summary[p.status]) { summary[p.status].count += 1; summary[p.status].amount += Number(p.amountPKR || 0); }
    }
    return res.json({ payments: payments.map(serialize), summary });
  } catch (err) {
    console.error("listPayments error:", err);
    return send_error(res, 500, "Unable to load payments.");
  }
}

export async function createManualPayment(req, res) {
  try {
    const amount = parse_amount(req.body.amountPKR, { min: 1, field: "Amount" });
    const method = String(req.body.method || "easypaisa").trim().toLowerCase();
    if (!["easypaisa", "jazzcash", "bank", "card", "cash"].includes(method)) return send_error(res, 400, "Invalid payment method.");
    const reference = clean_note(req.body.reference).slice(0, 120);
    const note = clean_note(req.body.note).slice(0, 500);
    const status = ["pending", "confirmed", "failed"].includes(req.body.status) ? req.body.status : "pending";
    if (method !== "cash" && !reference) return send_error(res, 400, "Transaction/reference ID is required for online payment.");

    let customerId = null;
    let customerName = clean_note(req.body.customerName).slice(0, 120);
    if (req.body.customerId && is_valid_id(req.body.customerId)) {
      const user = await User.findOne({ _id: req.body.customerId, role: "customer" }).lean();
      if (user) { customerId = user._id; customerName = user.name; }
    }

    const doc = await Payment.create({
      customerId,
      customerName,
      source: "manual",
      method,
      amountPKR: amount,
      reference,
      note,
      status,
      reviewedBy: status === "pending" ? null : req.user._id,
      reviewedAt: status === "pending" ? null : new Date(),
    });
    const populated = await Payment.findById(doc._id).populate("customerId", "name email phone khataNumber").populate("reviewedBy", "name").lean();
    return res.status(201).json({ message: "Payment recorded.", payment: serialize(populated) });
  } catch (err) {
    console.error("createManualPayment error:", err);
    return send_error(res, 500, "Unable to record payment.");
  }
}

export async function reviewPayment(req, res) {
  try {
    if (!is_valid_id(req.params.id)) return send_error(res, 400, "Invalid payment id.");
    const action = String(req.body.action || "").trim().toLowerCase();
    if (!["confirm", "fail"].includes(action)) return send_error(res, 400, "Action must be confirm or fail.");
    const doc = await Payment.findById(req.params.id);
    if (!doc) return send_error(res, 404, "Payment not found.");
    if (doc.status !== "pending") return send_error(res, 400, "Only pending payments can be reviewed.");
    doc.status = action === "confirm" ? "confirmed" : "failed";
    doc.reviewedBy = req.user._id;
    doc.reviewedAt = new Date();
    const note = clean_note(req.body.note);
    if (note) doc.note = [doc.note, note].filter(Boolean).join(" | ").slice(0, 500);
    await doc.save();
    const populated = await Payment.findById(doc._id).populate("customerId", "name email phone khataNumber").populate("reviewedBy", "name").lean();
    return res.json({ message: action === "confirm" ? "Payment confirmed." : "Payment marked as failed.", payment: serialize(populated) });
  } catch (err) {
    console.error("reviewPayment error:", err);
    return send_error(res, 500, "Unable to review payment.");
  }
}
