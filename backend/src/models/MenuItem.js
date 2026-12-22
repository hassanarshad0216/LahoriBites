import mongoose from "mongoose";

const menuItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, default: "General" },
    pricePKR: { type: Number, required: true, min: 0 },
    costPricePKR: { type: Number, default: 0, min: 0 },
    description: { type: String, default: "", trim: true },
    available: { type: Boolean, default: true },
    dailyAvailable: { type: Boolean, default: true },
    isMessItem: { type: Boolean, default: false },
  },
  { timestamps: true }
);

menuItemSchema.index({ name: "text", category: "text" });

export default mongoose.model("MenuItem", menuItemSchema);
