import mongoose from "mongoose";

const khataTransactionSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ["credit", "debit", "payment"], required: true },
    amount: { type: Number, required: true, min: 0.01 },
    previousBalance: { type: Number, required: true, default: 0 },
    newBalance: { type: Number, required: true, default: 0 },
    balanceAfter: { type: Number, required: true },
    dueDate: { type: Date, default: null },
    note: { type: String, default: "", trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

khataTransactionSchema.index({ customerId: 1, createdAt: -1 });

export default mongoose.model("KhataTransaction", khataTransactionSchema);
