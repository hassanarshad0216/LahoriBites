import mongoose from "mongoose";

const qrItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPricePKR: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const qrTransactionSchema = new mongoose.Schema(
  {
    referenceId: { type: String, required: true, unique: true, trim: true, index: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    kind: { type: String, enum: ["payment", "order", "charge"], default: "payment" },
    method: { type: String, enum: ["khata", "cash", "card"], default: "khata" },
    amountPKR: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ["pending", "verified", "rejected", "cancelled"], default: "pending" },
    note: { type: String, default: "", trim: true },
    items: { type: [qrItemSchema], default: [] },
    khataTransactionId: { type: mongoose.Schema.Types.ObjectId, ref: "KhataTransaction", default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    verifiedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

qrTransactionSchema.index({ createdAt: -1 });

export default mongoose.model("QrTransaction", qrTransactionSchema);
