import mongoose from "mongoose";
import crypto from "crypto";
import QrTransaction from "../models/QrTransaction.js";
import KhataTransaction from "../models/KhataTransaction.js";
import KhataAccount from "../models/KhataAccount.js";
import User from "../models/User.js";
import { clean_note, is_valid_id, parse_amount, send_error } from "../utils/response.js";

const QR_SECRET = () => process.env.JWT_SECRET || "lahori-bites-qr-secret";

function sign_qr_payload(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", QR_SECRET()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function verify_qr_token(token) {
  const raw = String(token || "").trim();
  const [body, sig] = raw.split(".");
  if (!body || !sig) throw Object.assign(new Error("Scanned QR code is not a valid Lahori Bites charge code."), { status: 400 });
  const expected = crypto.createHmac("sha256", QR_SECRET()).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw Object.assign(new Error("Scanned QR code is not a valid Lahori Bites charge code."), { status: 400 });
  }
  let parsed;
  try { parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")); } catch {
    throw Object.assign(new Error("Scanned QR code is not a valid Lahori Bites charge code."), { status: 400 });
  }
  return parsed;
}

function serialize_qr(transaction, { include_customer = false } = {}) {
  const out = {
    id: transaction._id,
    referenceId: transaction.referenceId,
    customerId: transaction.customerId?._id || transaction.customerId || null,
    kind: transaction.kind,
    method: transaction.method,
    amountPKR: transaction.amountPKR,
    status: transaction.status,
    note: transaction.note,
    items: (transaction.items || []).map((item) => ({
      name: item.name,
      quantity: item.quantity,
      unitPricePKR: item.unitPricePKR ?? 0,
    })),
    khataTransactionId: transaction.khataTransactionId || null,
    createdBy: transaction.createdBy?._id || transaction.createdBy || null,
    verifiedBy: transaction.verifiedBy?._id || transaction.verifiedBy || null,
    verifiedAt: transaction.verifiedAt || null,
    createdAt: transaction.createdAt,
    updatedAt: transaction.updatedAt,
  };
  if (include_customer && transaction.customerId?.name) {
    out.customer = {
      id: transaction.customerId._id,
      name: transaction.customerId.name,
      email: transaction.customerId.email,
      phone: transaction.customerId.phone,
      khataNumber: transaction.customerId.khataNumber || null,
      balance: transaction.customerId.balance ?? 0,
    };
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

function parse_items(raw) {
  if (raw === undefined || raw === null || raw === "") return [];
  if (!Array.isArray(raw)) throw Object.assign(new Error("Items must be a list."), { status: 400 });
  return raw.slice(0, 50).map((item, index) => {
    const name = String(item?.name || "").trim();
    if (!name) throw Object.assign(new Error(`Item ${index + 1} name is required.`), { status: 400 });
    const quantity = Number(item?.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isInteger(quantity)) {
      throw Object.assign(new Error(`Item ${index + 1} quantity must be a positive whole number.`), { status: 400 });
    }
    const unit = item?.unitPricePKR === undefined || item?.unitPricePKR === "" ? 0 : Number(item.unitPricePKR);
    if (!Number.isFinite(unit) || unit < 0) throw Object.assign(new Error(`Item ${index + 1} price is invalid.`), { status: 400 });
    return { name: name.slice(0, 120), quantity, unitPricePKR: Math.round(unit * 100) / 100 };
  });
}

function make_reference() {
  return `QR-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

async function create_charge_record({ customer_id, amount, note, items, kind, created_by, reference_id, session }) {
  const customer = await User.findOne({ _id: customer_id, role: "customer" }).session(session);
  if (!customer) throw Object.assign(new Error("Customer not found."), { status: 404 });
  if (customer.status !== "approved") throw Object.assign(new Error("Only approved customers can be charged."), { status: 400 });
  if (!customer.khataNumber) throw Object.assign(new Error("Customer has no khata account assigned."), { status: 400 });

  // Udhaar model: balance = amount owed. Charging adds to owed (no overdraft concept).
  const previous_balance = Number(customer.balance ?? 0);
  const new_balance = Math.round((previous_balance + amount) * 100) / 100;
  const account = await KhataAccount.findOne({ userId: customer._id }).session(session);

  customer.balance = new_balance;
  await customer.save({ session });

  await KhataAccount.findOneAndUpdate(
    { userId: customer._id },
    {
      $set: { khataId: `#${customer.khataNumber}`, currentBalance: new_balance, dueDate: account?.dueDate || null },
      $inc: { totalSpent: amount },
      $setOnInsert: { userId: customer._id, initialDeposit: 0, totalTopUps: 0 },
    },
    { upsert: true, session }
  );

  const ref = reference_id || make_reference();
  const [transaction] = await QrTransaction.create(
    [{
      referenceId: ref,
      customerId: customer._id,
      kind,
      method: "khata",
      amountPKR: amount,
      status: "verified",
      note,
      items,
      createdBy: created_by,
      verifiedBy: created_by,
      verifiedAt: new Date(),
    }],
    { session }
  );

  const [khata_tx] = await KhataTransaction.create(
    [{
      customerId: customer._id,
      type: "debit",
      amount,
      previousBalance: previous_balance,
      newBalance: new_balance,
      balanceAfter: new_balance,
      dueDate: account?.dueDate || null,
      note: `QR udhaar charge ${ref}${note ? ` - ${note}` : ""}`.slice(0, 500),
      createdBy: created_by,
    }],
    { session }
  );

  transaction.khataTransactionId = khata_tx._id;
  await transaction.save({ session });

  return { transaction, customer, new_balance, previous_balance };
}

export async function createQrCharge(req, res) {
  let session;
  try {
    if (!is_valid_id(req.params.customerId)) return send_error(res, 400, "Invalid customer id.");
    const amount = parse_amount(req.body.amountPKR, { min: 0.01, field: "Amount" });
    const note = clean_note(req.body.note, { required: false });
    const items = parse_items(req.body.items);
    const kind = req.body.kind === "order" ? "order" : "charge";

    session = await mongoose.startSession();
    let payload;
    await session.withTransaction(async () => {
      payload = await create_charge_record({
        customer_id: req.params.customerId,
        amount,
        note,
        items,
        kind,
        created_by: req.user._id,
        session,
      });
    });

    const populated = await QrTransaction.findById(payload.transaction._id)
      .populate("customerId", "name email phone khataNumber balance")
      .lean();
    return res.status(201).json({
      message: "Khata charged successfully.",
      transaction: serialize_qr(populated, { include_customer: true }),
      balance: payload.new_balance,
    });
  } catch (err) {
    console.error("createQrCharge error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to create QR charge.");
  } finally {
    if (session) session.endSession();
  }
}

export async function submitQrTransaction(req, res) {
  let session;
  try {
    const reference_id = clean_reference_id(req.body.referenceId);
    const amount = parse_amount(req.body.amountPKR, { min: 0, field: "Amount" });
    const kind = req.body.kind || "payment";
    const method = req.body.method || "khata";
    if (!["payment", "order", "charge"].includes(kind)) return send_error(res, 400, "Invalid QR transaction kind.");
    if (!["khata", "cash", "card"].includes(method)) return send_error(res, 400, "Invalid payment method.");
    const note = clean_note(req.body.note, { required: false });
    const items = parse_items(req.body.items);

    const existing = await QrTransaction.findOne({ referenceId: reference_id, customerId: req.user._id }).lean();
    if (existing) {
      return res.json({ message: "Transaction already recorded.", duplicate: true, transaction: serialize_qr(existing) });
    }

    session = await mongoose.startSession();
    let created;
    await session.withTransaction(async () => {
      const customer = await User.findById(req.user._id).session(session);
      if (!customer || customer.role !== "customer" || customer.status !== "approved") {
        throw Object.assign(new Error("Only approved customers can submit QR transactions."), { status: 403 });
      }
      const [transaction] = await QrTransaction.create(
        [{ referenceId: reference_id, customerId: customer._id, kind, method, amountPKR: amount, status: "pending", note, items }],
        { session }
      );
      created = transaction;
    });

    return res.status(201).json({ message: "QR transaction submitted for verification.", transaction: serialize_qr(created) });
  } catch (err) {
    if (err.code === 11000) {
      const existing = await QrTransaction.findOne({ referenceId: String(req.body.referenceId || "").trim().toUpperCase() }).lean();
      if (existing) return res.json({ message: "This reference ID was already used. No duplicate transaction was created.", duplicate: true, transaction: serialize_qr(existing) });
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
    const transactions = await QrTransaction.find({ customerId: req.user._id }).sort({ createdAt: -1 }).limit(100).lean();
    return res.json({ transactions: transactions.map((transaction) => serialize_qr(transaction)) });
  } catch (err) {
    console.error("listMyQrTransactions error:", err);
    return send_error(res, 500, "Unable to load your QR transactions.");
  }
}

export async function listQrTransactions(req, res) {
  try {
    const { status, customerId } = req.query;
    const query = {};
    if (status && ["pending", "verified", "rejected", "cancelled"].includes(status)) query.status = status;
    if (customerId && is_valid_id(customerId)) query.customerId = customerId;
    const transactions = await QrTransaction.find(query)
      .sort({ createdAt: -1 })
      .populate("customerId", "name email phone khataNumber balance")
      .populate("verifiedBy", "name")
      .lean();
    return res.json({ transactions: transactions.map((transaction) => serialize_qr(transaction, { include_customer: true })) });
  } catch (err) {
    console.error("listQrTransactions error:", err);
    return send_error(res, 500, "Unable to load QR transactions.");
  }
}

export async function getQrChargeToken(req, res) {
  try {
    if (!is_valid_id(req.params.customerId)) return send_error(res, 400, "Invalid customer id.");
    const customer = await User.findOne({ _id: req.params.customerId, role: "customer", status: "approved" }).lean();
    if (!customer) return send_error(res, 404, "Approved customer not found.");
    if (!customer.khataNumber) return send_error(res, 400, "Customer has no khata account assigned.");

    const amount = parse_amount(req.body?.amountPKR ?? req.query?.amountPKR, { min: 0.01, field: "Amount" });
    const note = clean_note(req.body?.note ?? req.query?.note ?? "", { required: false });
    const items = parse_items(req.body?.items);
    const kind = (req.body?.kind === "order" || req.query?.kind === "order") ? "order" : "charge";
    const ref = make_reference();

    const payload = {
      v: 1,
      type: "lahori-bites-khata-charge",
      ref,
      customerId: String(customer._id),
      khataNumber: customer.khataNumber,
      name: customer.name,
      amountPKR: amount,
      note,
      items,
      kind,
      iat: new Date().toISOString(),
    };
    const token = sign_qr_payload(payload);
    return res.json({ token, payload });
  } catch (err) {
    console.error("getQrChargeToken error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to generate QR code.");
  }
}

export async function confirmQrScanCharge(req, res) {
  let session;
  try {
    const raw_token = String(req.body.token || "").trim();
    if (!raw_token) return send_error(res, 400, "Scanned QR token is required.");

    const parsed = verify_qr_token(raw_token);
    if (parsed?.type !== "lahori-bites-khata-charge" || !is_valid_id(parsed.customerId)) {
      return send_error(res, 400, "Scanned QR code is not a valid Lahori Bites charge code.");
    }
    if (String(parsed.customerId) !== String(req.user._id)) {
      return send_error(res, 403, "This QR code belongs to a different customer account.");
    }

    const amount = parse_amount(parsed.amountPKR, { min: 0.01, field: "Amount" });
    const note = clean_note(parsed.note || "", { required: false });
    const items = parse_items(parsed.items || []);
    const kind = parsed.kind === "order" ? "order" : "charge";
    const reference_id = clean_reference_id(parsed.ref);

    const existing = await QrTransaction.findOne({ referenceId: reference_id }).lean();
    if (existing) {
      return res.json({ message: "This QR charge was already confirmed.", duplicate: true, transaction: serialize_qr(existing), balance: req.user.balance ?? undefined });
    }

    session = await mongoose.startSession();
    let payload;
    await session.withTransaction(async () => {
      const already = await QrTransaction.findOne({ referenceId: reference_id }).session(session).lean();
      if (already) {
        payload = { existing: already };
        return;
      }
      payload = await create_charge_record({
        customer_id: req.user._id,
        amount,
        note,
        items,
        kind,
        created_by: req.user._id,
        reference_id,
        session,
      });
    });

    if (payload.existing) {
      return res.json({ message: "This QR charge was already confirmed.", duplicate: true, transaction: serialize_qr(payload.existing) });
    }

    const populated = await QrTransaction.findById(payload.transaction._id).lean();
    return res.status(201).json({
      message: "Payment confirmed. Amount deducted from your khata.",
      transaction: serialize_qr(populated),
      balance: payload.new_balance,
    });
  } catch (err) {
    console.error("confirmQrScanCharge error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to confirm QR payment.");
  } finally {
    if (session) session.endSession();
  }
}

export async function updateQrStatus(req, res) {
  let session;
  try {
    const { status } = req.body;
    if (!["verified", "rejected"].includes(status)) return send_error(res, 400, "Status must be 'verified' or 'rejected'.");
    if (!is_valid_id(req.params.id)) return send_error(res, 400, "Invalid QR transaction id.");

    session = await mongoose.startSession();
    let result;
    let already_processed = false;
    await session.withTransaction(async () => {
      const transaction = await QrTransaction.findById(req.params.id).session(session);
      if (!transaction) throw Object.assign(new Error("QR transaction not found."), { status: 404 });
      if (transaction.status !== "pending") { already_processed = true; result = transaction; return; }
      if (status === "verified" && transaction.method === "khata" && transaction.amountPKR > 0 && !transaction.khataTransactionId) {
        const customer = await User.findById(transaction.customerId).session(session);
        if (!customer) throw Object.assign(new Error("Customer not found."), { status: 404 });
        if (customer.role !== "customer" || customer.status !== "approved") throw Object.assign(new Error("Only approved customers can pay through khata."), { status: 400 });
        if (!customer.khataNumber) throw Object.assign(new Error("Customer has no khata account assigned."), { status: 400 });
        // Udhaar model: verifying a khata QR charge increases amount owed.
        const previous_balance = Number(customer.balance ?? 0);
        const new_balance = Math.round((previous_balance + transaction.amountPKR) * 100) / 100;
        customer.balance = new_balance;
        await customer.save({ session });
        const account = await KhataAccount.findOne({ userId: customer._id }).session(session);
        await KhataAccount.findOneAndUpdate(
          { userId: customer._id },
          { $set: { khataId: `#${customer.khataNumber}`, currentBalance: new_balance, dueDate: account?.dueDate || null }, $inc: { totalSpent: transaction.amountPKR }, $setOnInsert: { userId: customer._id, initialDeposit: 0, totalTopUps: 0 } },
          { upsert: true, session }
        );
        const [khata_tx] = await KhataTransaction.create([{ customerId: customer._id, type: "debit", amount: transaction.amountPKR, previousBalance: previous_balance, newBalance: new_balance, balanceAfter: new_balance, dueDate: account?.dueDate || null, note: `QR udhaar ${transaction.referenceId}`, createdBy: req.user._id }], { session });
        transaction.khataTransactionId = khata_tx._id;
      }
      transaction.status = status;
      transaction.verifiedBy = req.user._id;
      transaction.verifiedAt = new Date();
      await transaction.save({ session });
      result = transaction;
    });

    const populated = await QrTransaction.findById(result._id).populate("customerId", "name email phone khataNumber balance").populate("verifiedBy", "name");
    return res.json({
      message: already_processed ? "QR transaction was already processed." : status === "verified" ? "QR transaction verified." : "QR transaction rejected.",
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
