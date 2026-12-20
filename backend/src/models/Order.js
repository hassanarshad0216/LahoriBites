import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema(
  {
    menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: "MenuItem", required: true },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPricePKR: { type: Number, required: true, min: 0 },
    lineTotalPKR: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    orderType: { type: String, enum: ["dine-in", "takeaway", "mess"], default: "dine-in" },
    paymentMethod: { type: String, enum: ["cash", "card", "khata"], default: "cash" },
    items: { type: [orderItemSchema], required: true },
    subtotalPKR: { type: Number, required: true, min: 0 },
    discountPKR: { type: Number, default: 0, min: 0 },
    taxRate: { type: Number, default: 0, min: 0, max: 100 },
    taxPKR: { type: Number, default: 0, min: 0 },
    grandTotalPKR: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ["pending", "preparing", "ready", "served", "completed", "cancelled"],
      default: "pending",
    },
    paidAt: { type: Date, default: null },
    khataTransactionId: { type: mongoose.Schema.Types.ObjectId, ref: "KhataTransaction", default: null },
    qrTransactionId: { type: mongoose.Schema.Types.ObjectId, ref: "QrTransaction", default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });

export default mongoose.model("Order", orderSchema);
