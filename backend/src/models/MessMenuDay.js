import mongoose from "mongoose";

const messMenuDaySchema = new mongoose.Schema(
  {
    day: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      enum: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"],
      index: true,
    },
    items: {
      type: [{ name: { type: String, required: true, trim: true, maxlength: 120 }, note: { type: String, default: "", trim: true, maxlength: 200 } }],
      default: [],
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

export default mongoose.model("MessMenuDay", messMenuDaySchema);
