import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    customerName: { type: String, default: "", trim: true }, // fallback for walk-in/manual
    source: { type: String, enum: ["topup", "mess", "order", "manual"], default: "manual" },
    sourceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    method: { type: String, enum: ["easypaisa", "jazzcash", "bank", "card", "cash"], required: true },
    amountPKR: { type: Number, required: true, min: 0 },
    reference: { type: String, default: "", trim: true, maxlength: 120 },
    note: { type: String, default: "", trim: true, maxlength: 500 },
    status: { type: String, enum: ["pending", "confirmed", "failed"], default: "pending", index: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

paymentSchema.index({ createdAt: -1 });
export default mongoose.model("Payment", paymentSchema);
