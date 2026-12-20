import jwt from "jsonwebtoken";
import User from "../models/User.js";
import KhataAccount from "../models/KhataAccount.js";
import { send_error } from "../utils/response.js";

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return send_error(res, 401, "Authentication required.");
    if (!process.env.JWT_SECRET) return send_error(res, 500, "Server authentication is not configured.");

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user) return send_error(res, 401, "Invalid session.");
    if (payload.role && payload.role !== user.role) return send_error(res, 401, "Invalid session.");
    if (user.role === "customer" && user.status !== "approved") {
      return send_error(res, 403, "Your account is waiting for admin approval.");
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err?.name === "TokenExpiredError") return send_error(res, 401, "Your session has expired. Please sign in again.");
    return send_error(res, 401, "Invalid or expired token.");
  }
}

export function requireRole(...allowed_roles) {
  const roles = allowed_roles.flat();
  return (req, res, next) => {
    if (!req.user) return send_error(res, 401, "Authentication required.");
    if (!roles.includes(req.user.role)) return send_error(res, 403, "Access denied.");
    return next();
  };
}

export async function buildAuthPayload(user) {
  const safe = user.toSafeObject();
  if (user.role === "customer" && (user.khataActive || user.khataNumber)) {
    const khata = await KhataAccount.findOne({ userId: user._id }).lean();
    safe.khata = {
      khataId: user.khataNumber || khata?.khataId || null,
      currentBalance: typeof user.balance === "number" ? user.balance : (khata?.currentBalance ?? 0),
      totalSpent: khata?.totalSpent ?? 0,
      totalTopUps: khata?.totalTopUps ?? 0,
      dueDate: khata?.dueDate || null,
    };
  }
  return safe;
}
