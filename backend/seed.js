import dotenv from "dotenv";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";
import { connectDB } from "./src/config/db.js";
import User from "./src/models/User.js";
import KhataAccount from "./src/models/KhataAccount.js";
import Counter from "./src/models/Counter.js";
import MenuItem from "./src/models/MenuItem.js";
import MessSchedule from "./src/models/MessSchedule.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, ".env") });

async function ensure_user(email, values) {
  const { password, ...profile } = values;
  const existing = await User.findOne({ email });
  if (existing) return existing;
  return User.create({ email, ...profile, passwordHash: await User.hashPassword(password) });
}

async function seed() {
  await connectDB(process.env.MONGO_URI);

  const admin_email = "admin@lahoribites.pk";
  const customer_email = "ayesha@lahoribites.pk";

  const admin = await ensure_user(admin_email, {
    name: "Lahori Bites Admin",
    phone: "0300-0000000",
    password: "admin123",
    role: "admin",
    status: "approved",
    khataActive: false,
    messMember: false,
    balance: 0,
  });

  const ayesha = await ensure_user(customer_email, {
    name: "Ayesha Khan",
    phone: "0321-4455667",
    password: "customer123",
    role: "customer",
    status: "approved",
    khataActive: true,
    messMember: true,
    khataNumber: "KH-1042",
    balance: 1000,
  });

  const existing_account = await KhataAccount.findOne({ userId: ayesha._id });
  if (!existing_account) {
    const sample_due_date = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await KhataAccount.create({
      userId: ayesha._id,
      khataId: "#KH-1042",
      initialDeposit: 1000,
      currentBalance: ayesha.balance ?? 1000,
      totalSpent: 0,
      totalTopUps: 0,
      dueDate: sample_due_date,
    });
  }

  const existing_schedule = await MessSchedule.findOne({ customerId: ayesha._id });
  if (!existing_schedule) {
    await MessSchedule.create({
      customerId: ayesha._id,
      status: "opted_in",
      startDay: "monday",
      pausedUntil: null,
      note: "Seeded weekly mess plan",
      updatedBy: admin._id,
    });
  }

  await Counter.findOneAndUpdate({ key: "khataNumber" }, { $max: { seq: 42 } }, { upsert: true });
  await Counter.findOneAndUpdate({ key: "orderNumber" }, { $max: { seq: 1000 } }, { upsert: true });

  const pending_users = [
    { name: "Usman Farooq", email: "usman.farooq@example.com", phone: "0333-1122334" },
    { name: "Hira Mansoor", email: "hira.mansoor@example.com", phone: "0301-7788990" },
  ];

  for (const pending_user of pending_users) {
    await ensure_user(pending_user.email, {
      name: pending_user.name,
      phone: pending_user.phone,
      password: "pending123",
      role: "customer",
      status: "pending",
      khataActive: false,
      messMember: false,
      balance: 0,
    });
  }

  await KhataAccount.deleteOne({ userId: admin._id });

  const menu_count = await MenuItem.countDocuments();
  if (menu_count === 0) {
    await MenuItem.insertMany([
      { name: "Chicken Karahi", category: "Main Course", pricePKR: 850, description: "Classic Lahori-style chicken karahi with fresh naan.", available: true, dailyAvailable: true, isMessItem: false },
      { name: "Mutton Karahi", category: "Main Course", pricePKR: 1450, description: "Slow-cooked mutton with tomatoes, ginger and spices.", available: true, dailyAvailable: true, isMessItem: false },
      { name: "Biryani", category: "Rice", pricePKR: 420, description: "Fragrant basmati rice layered with spiced chicken.", available: true, dailyAvailable: true, isMessItem: false },
      { name: "Daal Chawal", category: "Mess", pricePKR: 280, description: "Comforting lentil curry served with steamed rice.", available: true, dailyAvailable: true, isMessItem: true },
      { name: "Chicken Curry", category: "Mess", pricePKR: 350, description: "Home-style chicken curry, part of the mess plan.", available: true, dailyAvailable: true, isMessItem: true },
      { name: "Naan", category: "Bread", pricePKR: 60, description: "Freshly baked tandoori naan.", available: true, dailyAvailable: true, isMessItem: false },
      { name: "Lassi", category: "Drinks", pricePKR: 150, description: "Creamy traditional lassi, sweet or salted.", available: true, dailyAvailable: true, isMessItem: false },
      { name: "Gulab Jamun", category: "Desserts", pricePKR: 180, description: "Warm milk dumplings in rose syrup.", available: true, dailyAvailable: false, isMessItem: false },
    ]);
    console.log("Menu seeded with 8 sample items.");
  } else {
    console.log(`Menu already has ${menu_count} items; skipping menu seed.`);
  }

  console.log("Seed complete: existing users, balances, and schedules were preserved.");

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
