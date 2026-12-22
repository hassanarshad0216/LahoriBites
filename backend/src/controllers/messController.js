import mongoose from "mongoose";
import User from "../models/User.js";
import MessSchedule from "../models/MessSchedule.js";
import MessMenuDay from "../models/MessMenuDay.js";
import { clean_note, is_valid_id, send_error } from "../utils/response.js";

const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

function meal_rate() {
  const rate = Number(process.env.MESS_MEAL_RATE_PKR || 250);
  if (!Number.isFinite(rate) || rate <= 0) return 250;
  return Math.round(rate * 100) / 100;
}

function parse_date_ymd(value, field = "Date") {
  const raw = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw Object.assign(new Error(`${field} must use YYYY-MM-DD format.`), { status: 400 });
  const d = new Date(`${raw}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== raw) throw Object.assign(new Error(`${field} is invalid.`), { status: 400 });
  return { raw, date: d };
}

function parse_month(value) {
  const raw = String(value || "").trim();
  if (!/^\d{4}-\d{2}$/.test(raw)) throw Object.assign(new Error("Month must use YYYY-MM format."), { status: 400 });
  const [y, m] = raw.split("-").map(Number);
  if (m < 1 || m > 12) throw Object.assign(new Error("Month is invalid."), { status: 400 });
  return { raw, year: y, month: m };
}

function add_days_ymd(ymd, days) {
  const d = new Date(`${ymd}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function compute_30_day_period(startYmd) {
  const { raw, date } = parse_date_ymd(startYmd, "Start date");
  const endDate = add_days_ymd(raw, 29);
  return { startDate: raw, endDate, totalDays: 30, startDateObj: date };
}

function normalize_items(items) {
  if (items === undefined || items === null) return [];
  if (!Array.isArray(items)) throw Object.assign(new Error("Items must be a list."), { status: 400 });
  return items
    .map((item) => {
      if (typeof item === "string") return { name: item.trim(), note: "" };
      return { name: String(item?.name || "").trim(), note: String(item?.note || "").trim().slice(0, 200) };
    })
    .filter((item) => item.name)
    .slice(0, 30)
    .map((item) => ({ name: item.name.slice(0, 120), note: item.note }));
}

function serialize_menu(dayDoc) {
  return {
    day: dayDoc.day,
    items: (dayDoc.items || []).map((i) => ({ name: i.name, note: i.note || "" })),
    updatedAt: dayDoc.updatedAt || null,
  };
}

function serialize_schedule(schedule, user) {
  if (!schedule) {
    return {
      id: null,
      customerId: user?._id || null,
      customer: user ? { id: user._id, name: user.name, email: user.email, phone: user.phone || "" } : null,
      status: "none",
      month: "",
      startDate: "",
      endDate: "",
      totalDays: 30,
      dailyRatePKR: meal_rate(),
      amountPKR: 0,
      paymentMethod: "",
      paymentReference: "",
      paymentStatus: "unpaid",
      note: "",
      reviewedAt: null,
      updatedAt: null,
    };
  }
  return {
    id: schedule._id,
    customerId: schedule.customerId?._id || schedule.customerId,
    customer: user ? { id: user._id, name: user.name, email: user.email, phone: user.phone || "" } : (schedule.customerId?.name ? { id: schedule.customerId._id, name: schedule.customerId.name, email: schedule.customerId.email, phone: schedule.customerId.phone || "" } : null),
    status: schedule.status,
    month: schedule.month || "",
    startDate: schedule.startDate || "",
    endDate: schedule.endDate || "",
    totalDays: schedule.totalDays || 30,
    dailyRatePKR: schedule.dailyRatePKR || 0,
    amountPKR: schedule.amountPKR || 0,
    paymentMethod: schedule.paymentMethod || "",
    paymentReference: schedule.paymentReference || "",
    paymentStatus: schedule.paymentStatus || "unpaid",
    note: schedule.note || "",
    reviewedAt: schedule.reviewedAt || null,
    updatedAt: schedule.updatedAt || null,
  };
}

async function ensure_menu_days() {
  const existing = await MessMenuDay.find().lean();
  const map = new Map(existing.map((d) => [d.day, d]));
  const missing = WEEKDAYS.filter((d) => !map.has(d));
  if (missing.length > 0) {
    await MessMenuDay.insertMany(missing.map((day) => ({ day, items: [] })), { ordered: false }).catch(() => {});
  }
  const all = await MessMenuDay.find().sort({}).lean();
  // sort by weekday order
  return WEEKDAYS.map((day) => all.find((d) => d.day === day) || { day, items: [], updatedAt: null });
}

export async function getMessMenu(req, res) {
  try {
    const days = await ensure_menu_days();
    return res.json({ days: days.map(serialize_menu) });
  } catch (err) {
    console.error("getMessMenu error:", err);
    return send_error(res, 500, "Unable to load mess menu.");
  }
}

export async function upsertMessMenuDay(req, res) {
  try {
    const day = String(req.params.day || "").toLowerCase().trim();
    if (!WEEKDAYS.includes(day)) return send_error(res, 400, "Invalid day.");
    const items = normalize_items(req.body.items);
    const doc = await MessMenuDay.findOneAndUpdate(
      { day },
      { $set: { items, updatedBy: req.user._id } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    return res.json({ message: "Mess menu updated.", day: serialize_menu(doc) });
  } catch (err) {
    console.error("upsertMessMenuDay error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to update mess menu.");
  }
}

export async function getMyMess(req, res) {
  try {
    const [schedule, days] = await Promise.all([
      MessSchedule.findOne({ customerId: req.user._id }),
      ensure_menu_days(),
    ]);
    return res.json({
      schedule: serialize_schedule(schedule, req.user),
      menu: days.map(serialize_menu),
      mealRatePKR: meal_rate(),
    });
  } catch (err) {
    console.error("getMyMess error:", err);
    return send_error(res, 500, "Unable to load your mess details.");
  }
}

export async function submitMessRequest(req, res) {
  try {
    const { month, startDate, paymentMethod, paymentReference, note } = req.body;
    const { raw: monthRaw, year, month: monthNum } = parse_month(month);
    const { startDate: start, endDate } = compute_30_day_period(startDate);

    // start date should be within selected month
    const startObj = new Date(`${start}T00:00:00.000Z`);
    if (startObj.getUTCFullYear() !== year || (startObj.getUTCMonth() + 1) !== monthNum) {
      return send_error(res, 400, "Start date must fall within the selected month.");
    }

    const allowedMethods = ["cash", "easypaisa", "jazzcash", "bank", "card"];
    const method = String(paymentMethod || "").toLowerCase().trim();
    if (!allowedMethods.includes(method)) return send_error(res, 400, "Select a valid payment method.");
    const reference = String(paymentReference || "").trim().slice(0, 120);
    if (method !== "cash" && !reference) {
      return send_error(res, 400, "Transaction/reference ID is required for online payment.");
    }

    const existing = await MessSchedule.findOne({ customerId: req.user._id });
    if (existing && existing.status === "pending") {
      return send_error(res, 409, "You already have a pending mess request. Please wait for admin review.");
    }
    if (existing && existing.status === "approved") {
      // allow new request only if period ended
      const today = new Date().toISOString().slice(0, 10);
      if (existing.endDate && existing.endDate >= today) {
        return send_error(res, 409, "Your current mess subscription is still active.");
      }
    }

    const dailyRatePKR = meal_rate();
    const amountPKR = Math.round(dailyRatePKR * 30 * 100) / 100;
    const paymentStatus = method === "cash" ? "unpaid" : "pending_verification";

    const payload = {
      customerId: req.user._id,
      status: "pending",
      month: monthRaw,
      startDate: start,
      endDate,
      totalDays: 30,
      dailyRatePKR,
      amountPKR,
      paymentMethod: method,
      paymentReference: reference,
      paymentStatus,
      note: clean_note(note, { required: false }),
      reviewedBy: null,
      reviewedAt: null,
      updatedBy: req.user._id,
    };

    const schedule = await MessSchedule.findOneAndUpdate(
      { customerId: req.user._id },
      { $set: payload },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return res.status(201).json({
      message: "Mess subscription request submitted for admin approval.",
      schedule: serialize_schedule(schedule, req.user),
    });
  } catch (err) {
    console.error("submitMessRequest error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to submit mess request.");
  }
}

export async function cancelMyMessRequest(req, res) {
  try {
    const schedule = await MessSchedule.findOne({ customerId: req.user._id });
    if (!schedule || schedule.status !== "pending") {
      return send_error(res, 400, "No pending mess request to cancel.");
    }
    schedule.status = "cancelled";
    schedule.updatedBy = req.user._id;
    await schedule.save();
    return res.json({ message: "Mess request cancelled.", schedule: serialize_schedule(schedule, req.user) });
  } catch (err) {
    console.error("cancelMyMessRequest error:", err);
    return send_error(res, 500, "Unable to cancel mess request.");
  }
}

export async function listMessSchedules(req, res) {
  try {
    const schedules = await MessSchedule.find()
      .populate("customerId", "name email phone khataNumber balance")
      .sort({ updatedAt: -1 })
      .lean();
    const items = schedules.map((s) => serialize_schedule(s, s.customerId));
    return res.json({ schedules: items, mealRatePKR: meal_rate() });
  } catch (err) {
    console.error("listMessSchedules error:", err);
    return send_error(res, 500, "Unable to load mess requests.");
  }
}

export async function reviewMessRequest(req, res) {
  try {
    if (!is_valid_id(req.params.customerId)) return send_error(res, 400, "Invalid customer id.");
    const { status } = req.body;
    if (!["approved", "rejected"].includes(status)) return send_error(res, 400, "Status must be 'approved' or 'rejected'.");
    const schedule = await MessSchedule.findOne({ customerId: req.params.customerId });
    if (!schedule) return send_error(res, 404, "Mess request not found.");
    if (schedule.status !== "pending") return send_error(res, 400, "Only pending requests can be reviewed.");

    schedule.status = status;
    schedule.reviewedBy = req.user._id;
    schedule.reviewedAt = new Date();
    schedule.updatedBy = req.user._id;
    if (status === "approved" && schedule.paymentMethod !== "cash") {
      schedule.paymentStatus = "paid"; // admin verified online payment on approval
    }
    await schedule.save();

    // keep User.messMember in sync for compatibility
    await User.findByIdAndUpdate(req.params.customerId, { $set: { messMember: status === "approved" } });

    const user = await User.findById(req.params.customerId).lean();
    return res.json({ message: `Mess request ${status}.`, schedule: serialize_schedule(schedule, user) });
  } catch (err) {
    console.error("reviewMessRequest error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to review mess request.");
  }
}

export async function getMessHeadcount(req, res) {
  try {
    // For the new subscription model, report active subscriptions for today.
    const today = new Date().toISOString().slice(0, 10);
    const active = await MessSchedule.find({ status: "approved", startDate: { $lte: today }, endDate: { $gte: today } })
      .populate("customerId", "name email phone khataNumber")
      .lean();
    const members = active.map((s) => ({
      id: s.customerId?._id,
      name: s.customerId?.name,
      email: s.customerId?.email,
      khataNumber: s.customerId?.khataNumber || null,
      status: "approved",
      startDate: s.startDate,
      endDate: s.endDate,
      month: s.month,
      amountPKR: s.amountPKR,
    }));
    return res.json({
      date: today,
      mealRatePKR: meal_rate(),
      counts: { active: members.length },
      members,
    });
  } catch (err) {
    console.error("getMessHeadcount error:", err);
    return send_error(res, 500, "Unable to load mess headcount.");
  }
}
