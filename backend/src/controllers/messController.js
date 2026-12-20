import mongoose from "mongoose";
import User from "../models/User.js";
import MessSchedule from "../models/MessSchedule.js";
import MealSkip from "../models/MealSkip.js";
import KhataAccount from "../models/KhataAccount.js";
import KhataTransaction from "../models/KhataTransaction.js";
import { clean_note, is_valid_id, parse_weekday, send_error } from "../utils/response.js";

const weekdays = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

function today_key() {
  return new Date().toISOString().slice(0, 10);
}

function parse_meal_date(value) {
  const raw = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    throw Object.assign(new Error("Date must use YYYY-MM-DD format."), { status: 400 });
  }
  const date = new Date(`${raw}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== raw) {
    throw Object.assign(new Error("Date is invalid."), { status: 400 });
  }
  return raw;
}

function meal_rate() {
  const rate = Number(process.env.MESS_MEAL_RATE_PKR || 250);
  if (!Number.isFinite(rate) || rate <= 0) return 250;
  return Math.round(rate * 100) / 100;
}

function next_serving_date(start_day) {
  const target = weekdays.indexOf(String(start_day || "monday").toLowerCase());
  if (target < 0) return null;
  const today = new Date();
  const current = today.getDay() === 0 ? 6 : today.getDay() - 1;
  let offset = target - current;
  if (offset <= 0) offset += 7;
  const next = new Date(today);
  next.setDate(today.getDate() + offset);
  return next.toISOString().slice(0, 10);
}

function serialize_schedule(schedule, user) {
  const status = schedule?.status || (user?.messMember ? "opted_in" : "opted_out");
  const start_day = schedule?.startDay || "monday";
  return {
    id: schedule?._id || null,
    customerId: schedule?.customerId || user?._id || null,
    customer: user ? { id: user._id, name: user.name, email: user.email } : null,
    status,
    isActive: status === "opted_in",
    startDay: start_day,
    pausedUntil: schedule?.pausedUntil || null,
    note: schedule?.note || "",
    nextServingDate: status === "opted_in" ? next_serving_date(start_day) : null,
    updatedAt: schedule?.updatedAt || null,
  };
}

async function save_schedule(customer_id, updates, admin_id) {
  const payload = { ...updates, updatedBy: admin_id, customerId: customer_id };
  return MessSchedule.findOneAndUpdate(
    { customerId: customer_id },
    { $set: payload },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

export async function getMyMess(req, res) {
  try {
    const schedule = await MessSchedule.findOne({ customerId: req.user._id });
    return res.json({ schedule: serialize_schedule(schedule, req.user) });
  } catch (err) {
    console.error("getMyMess error:", err);
    return send_error(res, 500, "Unable to load your mess schedule.");
  }
}

export async function updateMyMess(req, res) {
  try {
    const { action, startDay, pausedUntil, note } = req.body;
    if (!["opt_in", "pause", "resume", "opt_out"].includes(action)) {
      return send_error(res, 400, "Invalid mess action.");
    }
    const updates = { note: clean_note(note, { required: false }) };
    if (action === "opt_in" || action === "resume") {
      updates.status = "opted_in";
      updates.pausedUntil = null;
      if (action === "opt_in" && startDay) updates.startDay = parse_weekday(startDay);
    }
    if (action === "pause") {
      updates.status = "paused";
      if (pausedUntil) {
        const date = new Date(pausedUntil);
        if (Number.isNaN(date.getTime()) || date.getTime() < Date.now() - 86400000) {
          return send_error(res, 400, "Pause end date must be today or a future date.");
        }
        updates.pausedUntil = date;
      }
    }
    if (action === "opt_out") {
      updates.status = "opted_out";
      updates.pausedUntil = null;
    }

    const schedule = await save_schedule(req.user._id, updates, req.user._id);
    await User.findByIdAndUpdate(req.user._id, { $set: { messMember: updates.status === "opted_in" } });
    return res.json({ message: "Mess schedule updated.", schedule: serialize_schedule(schedule, req.user) });
  } catch (err) {
    console.error("updateMyMess error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to update mess schedule.");
  }
}

export async function listMessSchedules(req, res) {
  try {
    const users = await User.find({ role: "customer", status: "approved" }).sort({ name: 1 }).lean();
    const schedules = await MessSchedule.find().lean();
    const schedule_map = new Map(schedules.map((schedule) => [String(schedule.customerId), schedule]));
    const items = users.map((user) => serialize_schedule(schedule_map.get(String(user._id)), user));
    return res.json({ schedules: items });
  } catch (err) {
    console.error("listMessSchedules error:", err);
    return send_error(res, 500, "Unable to load mess schedules.");
  }
}

export async function updateMessStatus(req, res) {
  try {
    if (!is_valid_id(req.params.customerId)) return send_error(res, 400, "Invalid customer id.");
    const { status, startDay, pausedUntil, note } = req.body;
    if (!["opted_in", "paused", "opted_out"].includes(status)) {
      return send_error(res, 400, "Status must be 'opted_in', 'paused', or 'opted_out'.");
    }
    const user = await User.findOne({ _id: req.params.customerId, role: "customer" });
    if (!user) return send_error(res, 404, "Customer not found.");

    const updates = { status, note: clean_note(note, { required: false }) };
    if (startDay) updates.startDay = parse_weekday(startDay);
    if (status === "paused" && pausedUntil) {
      const date = new Date(pausedUntil);
      if (Number.isNaN(date.getTime())) return send_error(res, 400, "Pause end date is invalid.");
      updates.pausedUntil = date;
    } else {
      updates.pausedUntil = null;
    }

    const schedule = await save_schedule(user._id, updates, req.user._id);
    await User.findByIdAndUpdate(user._id, { $set: { messMember: status === "opted_in" } });
    const fresh_user = await User.findById(user._id).lean();
    return res.json({ message: "Mess status updated.", schedule: serialize_schedule(schedule, fresh_user) });
  } catch (err) {
    console.error("updateMessStatus error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to update mess status.");
  }
}

export async function skipMessMeal(req, res) {
  let session;
  try {
    const date = parse_meal_date(req.body.date);
    const note = clean_note(req.body.note, { required: false });

    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => {
      const user = await User.findById(req.user._id).session(session);
      if (!user) throw Object.assign(new Error("Customer not found."), { status: 404 });
      const schedule = await MessSchedule.findOne({ customerId: user._id }).session(session);
      if (!schedule || schedule.status !== "opted_in") {
        throw Object.assign(new Error("You must be opted in to skip a meal."), { status: 400 });
      }
      const existing = await MealSkip.findOne({ customerId: user._id, date }).session(session);
      if (existing) throw Object.assign(new Error("This meal is already skipped."), { status: 409 });
      if (!user.khataNumber) throw Object.assign(new Error("Customer has no khata account assigned."), { status: 400 });

      const rate = meal_rate();
      const account = await KhataAccount.findOne({ userId: user._id }).session(session);
      const previous_balance = user.balance ?? 0;
      const new_balance = Math.round((previous_balance + rate) * 100) / 100;
      user.balance = new_balance;
      await user.save({ session });

      await KhataAccount.findOneAndUpdate(
        { userId: user._id },
        {
          $set: { khataId: `#${user.khataNumber}`, currentBalance: new_balance, dueDate: account?.dueDate || null },
          $inc: { totalTopUps: rate },
          $setOnInsert: { userId: user._id, initialDeposit: 0, totalSpent: 0 },
        },
        { upsert: true, session }
      );

      await KhataTransaction.create(
        [{
          customerId: user._id,
          type: "credit",
          amount: rate,
          previousBalance: previous_balance,
          newBalance: new_balance,
          balanceAfter: new_balance,
          dueDate: account?.dueDate || null,
          note: `Mess meal skipped on ${date}${note ? ` - ${note}` : ""}`,
          createdBy: req.user._id,
        }],
        { session }
      );

      const [skip] = await MealSkip.create(
        [{ customerId: user._id, date, note, amountCredited: rate, createdBy: req.user._id }],
        { session }
      );
      result = { skip, balance: new_balance };
    });

    return res.status(201).json({
      message: "Meal skipped and khata adjusted.",
      skip: result.skip,
      balance: result.balance,
    });
  } catch (err) {
    console.error("skipMessMeal error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to skip meal.");
  } finally {
    if (session) session.endSession();
  }
}

export async function unskipMessMeal(req, res) {
  let session;
  try {
    const date = parse_meal_date(req.params.date);

    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => {
      const skip = await MealSkip.findOne({ customerId: req.user._id, date }).session(session);
      if (!skip) throw Object.assign(new Error("No skipped meal found for this date."), { status: 404 });
      const user = await User.findById(req.user._id).session(session);
      if (!user) throw Object.assign(new Error("Customer not found."), { status: 404 });

      const rate = skip.amountCredited || meal_rate();
      const account = await KhataAccount.findOne({ userId: user._id }).session(session);
      const previous_balance = user.balance ?? 0;
      const new_balance = Math.round((previous_balance - rate) * 100) / 100;
      if (new_balance < 0) {
        throw Object.assign(new Error("Insufficient khata balance to reverse this skip."), { status: 400 });
      }
      user.balance = new_balance;
      await user.save({ session });

      await KhataAccount.findOneAndUpdate(
        { userId: user._id },
        {
          $set: { currentBalance: new_balance, dueDate: account?.dueDate || null },
          $inc: { totalTopUps: -rate, totalSpent: rate },
        },
        { session }
      );

      await KhataTransaction.create(
        [{
          customerId: user._id,
          type: "debit",
          amount: rate,
          previousBalance: previous_balance,
          newBalance: new_balance,
          balanceAfter: new_balance,
          dueDate: account?.dueDate || null,
          note: `Mess skip reversed for ${date}`,
          createdBy: req.user._id,
        }],
        { session }
      );

      await MealSkip.deleteOne({ _id: skip._id }).session(session);
      result = { balance: new_balance };
    });

    return res.json({ message: "Meal skip reversed.", balance: result.balance });
  } catch (err) {
    console.error("unskipMessMeal error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to reverse meal skip.");
  } finally {
    if (session) session.endSession();
  }
}

export async function listMyMealSkips(req, res) {
  try {
    const skips = await MealSkip.find({ customerId: req.user._id }).sort({ date: -1 }).lean();
    return res.json({ skips });
  } catch (err) {
    console.error("listMyMealSkips error:", err);
    return send_error(res, 500, "Unable to load skipped meals.");
  }
}

export async function getMessHeadcount(req, res) {
  try {
    const date = req.query.date ? parse_meal_date(req.query.date) : today_key();
    const users = await User.find({ role: "customer", status: "approved" }).sort({ name: 1 }).lean();
    const customer_ids = users.map((user) => user._id);
    const schedules = await MessSchedule.find({ customerId: { $in: customer_ids } }).lean();
    const skips = await MealSkip.find({ date, customerId: { $in: customer_ids } }).lean();
    const schedule_map = new Map(schedules.map((schedule) => [String(schedule.customerId), schedule]));
    const skip_map = new Map(skips.map((skip) => [String(skip.customerId), skip]));

    const members = users.map((user) => {
      const schedule = schedule_map.get(String(user._id));
      const skip = skip_map.get(String(user._id));
      const status = schedule?.status || "opted_out";
      const skipped = status === "opted_in" && Boolean(skip);
      return {
        id: user._id,
        name: user.name,
        email: user.email,
        khataNumber: user.khataNumber || null,
        status,
        startDay: schedule?.startDay || "monday",
        skipped,
        skipNote: skip?.note || "",
        counted: status === "opted_in" && !skipped,
      };
    });

    const rate = meal_rate();
    const opted_in = members.filter((member) => member.status === "opted_in").length;
    const skipped = members.filter((member) => member.skipped).length;
    const present = members.filter((member) => member.counted).length;
    return res.json({
      date,
      mealRatePKR: rate,
      counts: {
        approved: members.length,
        optedIn: opted_in,
        paused: members.filter((member) => member.status === "paused").length,
        optedOut: members.filter((member) => member.status === "opted_out").length,
        skipped,
        present,
      },
      estimatedChargePKR: Math.round(present * rate * 100) / 100,
      members,
    });
  } catch (err) {
    console.error("getMessHeadcount error:", err);
    const status = err.status || 500;
    return send_error(res, status, err.status ? err.message : "Unable to load mess headcount.");
  }
}
