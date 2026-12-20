import mongoose from "mongoose";

const weekdays = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

const messScheduleSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    status: { type: String, enum: ["opted_in", "paused", "opted_out"], default: "opted_out" },
    startDay: { type: String, enum: weekdays, default: "monday" },
    pausedUntil: { type: Date, default: null },
    note: { type: String, default: "", trim: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

messScheduleSchema.statics.weekdays = weekdays;

export default mongoose.model("MessSchedule", messScheduleSchema);
