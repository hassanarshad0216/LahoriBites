import mongoose from "mongoose";

export function send_error(res, status, message, extra = {}) {
  return res.status(status).json({ message, ...extra });
}

export function parse_amount(value, { min = 0, field = "amount", required = true } = {}) {
  if (value === undefined || value === null || value === "") {
    if (required) throw Object.assign(new Error(`${field} is required.`), { status: 400 });
    return min;
  }
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < min) {
    throw Object.assign(new Error(`${field} must be a number ${min === 0 ? "of 0 or greater" : `greater than or equal to ${min}`}.`), { status: 400 });
  }
  return Math.round(amount * 100) / 100;
}

export function parse_optional_amount(value, options = {}) {
  if (value === undefined || value === null || value === "") return 0;
  if (typeof value === "boolean" || (typeof value === "string" && !value.trim())) {
    throw Object.assign(new Error(`${options.field || "amount"} must be a number.`), { status: 400 });
  }
  return parse_amount(value, options);
}

export function parse_weekday(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw Object.assign(new Error("Start day is required."), { status: 400 });
  }
  const day = value.trim().toLowerCase();
  const allowed = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  if (!allowed.includes(day)) {
    throw Object.assign(new Error("Start day must be a valid weekday."), { status: 400 });
  }
  return day;
}

export function parse_month(value) {
  if (!value) return null;
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(value));
  if (!match) throw Object.assign(new Error("Month must use YYYY-MM format."), { status: 400 });
  const year = Number(match[1]);
  const month = Number(match[2]);
  return {
    from: new Date(Date.UTC(year, month - 1, 1)),
    to: new Date(Date.UTC(year, month, 1)),
  };
}

export function is_valid_id(value) {
  return mongoose.Types.ObjectId.isValid(String(value || ""));
}

export function clean_note(value, { required = true } = {}) {
  const note = String(value || "").trim();
  if (required && !note) throw Object.assign(new Error("Note is required."), { status: 400 });
  return note.slice(0, 500);
}
