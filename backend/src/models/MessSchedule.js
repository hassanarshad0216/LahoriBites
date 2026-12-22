import mongoose from "mongoose";

const weekdays = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

const messScheduleSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    status: { type: String, enum: ["pending", "approved", "rejected", "cancelled"], default: "pending" },
    month: { type: String, default: "", trim: true }, // YYYY-MM
    startDate: { type: String, default: "" }, // YYYY-MM-DD
    endDate: { type: String, default: "" },   // YYYY-MM-DD (start + 29)
    totalDays: { type: Number, default: 30, min: 1 },
    dailyRatePKR: { type: Number, default: 0, min: 0 },
    amountPKR: { type: Number, default: 0, min: 0 },
    paymentMethod: { type: String, enum: ["cash", "easypaisa", "jazzcash", "bank", "card", ""], default: "" },
    paymentReference: { type: String, default: "", trim: true },
    paymentStatus: { type: String, enum: ["unpaid", "paid", "pending_verification"], default: "unpaid" },
    note: { type: String, default: "", trim: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

messScheduleSchema.statics.weekdays = weekdays;

export default mongoose.model("MessSchedule", messScheduleSchema);
