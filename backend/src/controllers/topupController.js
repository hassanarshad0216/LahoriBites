import mongoose from "mongoose";
import User from "../models/User.js";
import KhataAccount from "../models/KhataAccount.js";
import KhataTransaction from "../models/KhataTransaction.js";
import TopupRequest from "../models/TopupRequest.js";
import Payment from "../models/Payment.js";
import { clean_note, is_valid_id, parse_amount, send_error } from "../utils/response.js";

function serialize(reqDoc) {
  return {
    id: reqDoc._id,
    customerId: reqDoc.customerId?._id || reqDoc.customerId,
    customer: reqDoc.customerId && reqDoc.customerId.name ? {
      id: reqDoc.customerId._id,
      name: reqDoc.customerId.name,
      email: reqDoc.customerId.email,
      phone: reqDoc.customerId.phone,
      khataNumber: reqDoc.customerId.khataNumber || null,
      balance: reqDoc.customerId.balance ?? 0,
    } : undefined,
    amountPKR: reqDoc.amountPKR,
    method: reqDoc.method,
    reference: reqDoc.reference || "",
    note: reqDoc.note || "",
    status: reqDoc.status,
    cashReceived: !!reqDoc.cashReceived,
    reviewedBy: reqDoc.reviewedBy ? { id: reqDoc.reviewedBy._id || reqDoc.reviewedBy, name: reqDoc.reviewedBy.name || undefined } : null,
    reviewedAt: reqDoc.reviewedAt || null,
    khataTransactionId: reqDoc.khataTransactionId || null,
    createdAt: reqDoc.createdAt,
  };
}

export async function createTopupRequest(req, res) {
  try {
    const user = req.user;
    if (user.status !== "approved" || !user.khataNumber) {
      return send_error(res, 400, "Your khata account is not active.");
    }
    const amount = parse_amount(req.body.amountPKR, { min: 1, field: "Amount" });
    const method = String(req.body.method || "").trim().toLowerCase();
    if (!["cash", "easypaisa", "jazzcash", "bank", "card"].includes(method)) {
      return send_error(res, 400, "Invalid payment method.");
    }
    const reference = clean_note(req.body.reference).slice(0, 120);
    const note = clean_note(req.body.note).slice(0, 500);
    if (method !== "cash" && !reference) {
      return send_error(res, 400, "Transaction/reference ID is required for online payment.");
    }

    const existing = await TopupRequest.findOne({ customerId: user._id, status: "pending" }).lean();
    if (existing) return send_error(res, 409, "You already have a pending top-up request. Wait for admin review or cancel it.");

    const outstanding = Number(user.balance ?? 0);
    if (outstanding <= 0) return send_error(res, 400, "No outstanding udhaar to pay.");
    if (amount > outstanding) return send_error(res, 400, `Amount cannot exceed outstanding udhaar (Rs. ${outstanding}).`);

    const doc = await TopupRequest.create({
      customerId: user._id,
      amountPKR: amount,
      method,
      reference,
      note,
      status: "pending",
      cashReceived: false,
    });
    if (method !== "cash") {
      await Payment.create({
        customerId: user._id,
        customerName: user.name,
        source: "topup",
        sourceId: doc._id,
        method,
        amountPKR: amount,
        reference,
        note,
        status: "pending",
      });
    }
    return res.status(201).json({ message: "Top-up request sent to admin.", request: serialize(doc) });
  } catch (err) {
    console.error("createTopupRequest error:", err);
    return send_error(res, 500, "Unable to submit top-up request.");
  }
}

export async function getMyTopupRequests(req, res) {
  try {
    const requests = await TopupRequest.find({ customerId: req.user._id }).sort({ createdAt: -1 }).limit(20).lean();
    return res.json({ requests: requests.map(serialize) });
  } catch (err) {
    console.error("getMyTopupRequests error:", err);
    return send_error(res, 500, "Unable to load top-up requests.");
  }
}

export async function cancelMyTopupRequest(req, res) {
  try {
    if (!is_valid_id(req.params.id)) return send_error(res, 400, "Invalid request id.");
    const doc = await TopupRequest.findOne({ _id: req.params.id, customerId: req.user._id });
    if (!doc) return send_error(res, 404, "Request not found.");
    if (doc.status !== "pending") return send_error(res, 400, "Only pending requests can be cancelled.");
    if (doc.method === "cash" && doc.cashReceived) return send_error(res, 400, "Cash already received; cannot cancel.");
    doc.status = "cancelled";
    await doc.save();
    return res.json({ message: "Top-up request cancelled.", request: serialize(doc) });
  } catch (err) {
    console.error("cancelMyTopupRequest error:", err);
    return send_error(res, 500, "Unable to cancel request.");
  }
}

export async function listTopupRequests(req, res) {
  try {
    const { status } = req.query;
    const q = {};
    if (status && ["pending", "approved", "rejected", "cancelled"].includes(status)) q.status = status;
    const requests = await TopupRequest.find(q)
      .sort({ createdAt: -1 })
      .limit(200)
      .populate("customerId", "name email phone khataNumber balance")
      .populate("reviewedBy", "name")
      .lean();
    return res.json({ requests: requests.map(serialize) });
  } catch (err) {
    console.error("listTopupRequests error:", err);
    return send_error(res, 500, "Unable to load top-up requests.");
  }
}

export async function markTopupCashReceived(req, res) {
  try {
    if (!is_valid_id(req.params.id)) return send_error(res, 400, "Invalid request id.");
    const doc = await TopupRequest.findById(req.params.id);
    if (!doc) return send_error(res, 404, "Request not found.");
    if (doc.status !== "pending") return send_error(res, 400, "Only pending requests can be updated.");
    if (doc.method !== "cash") return send_error(res, 400, "Cash received applies only to cash requests.");
    doc.cashReceived = true;
    await doc.save();
    return res.json({ message: "Cash marked as received. You can now approve to add the amount.", request: serialize(doc) });
  } catch (err) {
    console.error("markTopupCashReceived error:", err);
    return send_error(res, 500, "Unable to update request.");
  }
}

export async function reviewTopupRequest(req, res) {
  let session;
  try {
    if (!is_valid_id(req.params.id)) return send_error(res, 400, "Invalid request id.");
    const action = String(req.body.action || "").trim().toLowerCase();
    if (!["approve", "reject"].includes(action)) return send_error(res, 400, "Action must be approve or reject.");

    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => {
      const doc = await TopupRequest.findById(req.params.id).session(session);
      if (!doc) throw Object.assign(new Error("Request not found."), { status: 404 });
      if (doc.status !== "pending") throw Object.assign(new Error("Only pending requests can be reviewed."), { status: 400 });

      if (action === "reject") {
        doc.status = "rejected";
        doc.reviewedBy = req.user._id;
        doc.reviewedAt = new Date();
        await doc.save({ session });
        await Payment.updateMany({ source: "topup", sourceId: doc._id, status: "pending" }, { $set: { status: "failed", reviewedBy: req.user._id, reviewedAt: new Date() } }, { session });
        result = { message: "Top-up request rejected.", request: serialize(doc) };
        return;
      }

      // approve
      if (doc.method === "cash" && !doc.cashReceived) {
        throw Object.assign(new Error("Cash has not been received yet. Mark cash received before approving."), { status: 400 });
      }

      const user = await User.findOne({ _id: doc.customerId, role: "customer" }).session(session);
      if (!user) throw Object.assign(new Error("Customer not found."), { status: 404 });
      if (user.status !== "approved" || !user.khataNumber) throw Object.assign(new Error("Customer khata is not active."), { status: 400 });

      const previous_balance = Number(user.balance ?? 0);
      const amt = Number(doc.amountPKR);
      if (amt > previous_balance) {
        // Udhaar model: payment can't exceed outstanding. Allow partial? no - reject with clear message.
        throw Object.assign(new Error(`Amount exceeds outstanding udhaar (Rs. ${previous_balance}). Ask customer to request Rs. ${previous_balance} or less, or adjust.`), { status: 400 });
      }
      const new_balance = Math.round((previous_balance - amt) * 100) / 100;

      user.balance = new_balance;
      await user.save({ session });

      const account = await KhataAccount.findOne({ userId: user._id }).session(session);
      await KhataAccount.findOneAndUpdate(
        { userId: user._id },
        {
          $set: { khataId: `#${user.khataNumber}`, currentBalance: new_balance, dueDate: account?.dueDate || null },
          $setOnInsert: { userId: user._id, initialDeposit: 0 },
          $inc: { totalTopUps: amt },
        },
        { upsert: true, session }
      );

      const [tx] = await KhataTransaction.create(
        [{
          customerId: user._id,
          type: "payment",
          amount: amt,
          previousBalance: previous_balance,
          newBalance: new_balance,
          balanceAfter: new_balance,
          dueDate: account?.dueDate || null,
          note: `Top-up request approved (${doc.method}${doc.reference ? `, ref: ${doc.reference}` : ""})${doc.note ? ` - ${doc.note}` : ""}`.slice(0, 500),
          createdBy: req.user._id,
        }],
        { session }
      );

      doc.status = "approved";
      doc.reviewedBy = req.user._id;
      doc.reviewedAt = new Date();
      doc.khataTransactionId = tx._id;
      await doc.save({ session });
      await Payment.updateMany({ source: "topup", sourceId: doc._id, status: "pending" }, { $set: { status: "confirmed", reviewedBy: req.user._id, reviewedAt: new Date() } }, { session });

      result = { message: "Top-up approved and amount added to khata.", request: serialize(doc), balance: new_balance };
    });

    return res.json(result);
  } catch (err) {
    console.error("reviewTopupRequest error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to review request.");
  } finally {
    if (session) session.endSession();
  }
}
