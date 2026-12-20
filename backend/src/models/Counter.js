import mongoose from "mongoose";

const counterSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  seq: { type: Number, default: 0 },
});

const Counter = mongoose.model("Counter", counterSchema);

export async function nextKhataNumber() {
  const counter = await Counter.findOneAndUpdate(
    { key: "khataNumber" },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  const n = 1000 + counter.seq; // KH-1001, KH-1002...
  return `KH-${n}`;
}

export async function nextOrderNumber(session) {
  const counter = await Counter.findOneAndUpdate(
    { key: "orderNumber" },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, session }
  );
  return `ORD-${1000 + counter.seq}`;
}

export default Counter;
