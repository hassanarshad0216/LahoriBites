import jwt from "jsonwebtoken";
import User from "../models/User.js";
import KhataAccount from "../models/KhataAccount.js";
import { buildAuthPayload } from "../middleware/auth.js";

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
}

export async function register(req, res) {
  try {
    const { name, email, phone, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email, and password are required." });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }

    const existing = await User.findOne({ email: String(email).toLowerCase() });
    if (existing) {
      return res.status(409).json({ message: "An account with this email already exists." });
    }

    const passwordHash = await User.hashPassword(password);
    await User.create({
      name: name.trim(),
      email: String(email).toLowerCase().trim(),
      phone: (phone || "").trim(),
      passwordHash,
      role: "customer",
      status: "pending",
      khataActive: false,
      messMember: false,
    });

    return res.status(201).json({ message: "Your account is waiting for admin approval." });
  } catch (err) {
    console.error("Register error:", err);
    return res.status(500).json({ message: "Unable to register right now. Please try again." });
  }
}

export async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const ok = await user.comparePassword(password);
    if (!ok) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    if (user.role === "customer" && user.status === "pending") {
      return res.status(403).json({ message: "Your account is waiting for admin approval." });
    }
    if (user.role === "customer" && user.status === "rejected") {
      return res.status(403).json({ message: "Your registration was rejected. Please contact the restaurant." });
    }

    const token = signToken(user);
    const payload = await buildAuthPayload(user);
    return res.json({ token, user: payload });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ message: "Unable to login right now. Please try again." });
  }
}

export async function me(req, res) {
  try {
    const payload = await buildAuthPayload(req.user);
    return res.json({ user: payload });
  } catch (err) {
    console.error("Me error:", err);
    return res.status(500).json({ message: "Unable to load profile." });
  }
}
