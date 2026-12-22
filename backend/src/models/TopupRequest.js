import mongoose from "mongoose";

const topupRequestSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    amountPKR: { type: Number, required: true, min: 1 },
    method: { type: String, enum: ["cash", "easypaisa", "jazzcash", "bank", "card"], required: true },
    reference: { type: String, default: "", trim: true, maxlength: 120 },
    note: { type: String, default: "", trim: true, maxlength: 500 },
    status: { type: String, enum: ["pending", "approved", "rejected", "cancelled"], default: "pending", index: true },
    cashReceived: { type: Boolean, default: false },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
    khataTransactionId: { type: mongoose.Schema.Types.ObjectId, ref: "KhataTransaction", default: null },
  },
  { timestamps: true }
);

topupRequestSchema.index({ createdAt: -1 });
export default mongoose.model("TopupRequest", topupRequestSchema);
