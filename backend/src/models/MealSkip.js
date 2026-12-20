import mongoose from "mongoose";

const mealSkipSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    note: { type: String, default: "", trim: true },
    amountCredited: { type: Number, required: true, min: 0, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

mealSkipSchema.index({ customerId: 1, date: 1 }, { unique: true });

export default mongoose.model("MealSkip", mealSkipSchema);
