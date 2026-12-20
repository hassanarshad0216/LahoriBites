import mongoose from "mongoose";

const khataAccountSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    khataId: { type: String, required: true, unique: true },
    initialDeposit: { type: Number, required: true, default: 0 },
    currentBalance: { type: Number, required: true, default: 0 },
    totalSpent: { type: Number, required: true, default: 0 },
    totalTopUps: { type: Number, required: true, default: 0 },
    dueDate: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model("KhataAccount", khataAccountSchema);
