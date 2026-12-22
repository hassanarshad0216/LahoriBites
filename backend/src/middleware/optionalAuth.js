import jwt from "jsonwebtoken";
import User from "../models/User.js";

// Optional auth: attaches req.user when a valid token is present; never errors.
export async function optionalAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token || !process.env.JWT_SECRET) return next();
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user) return next();
    if (payload.role && payload.role !== user.role) return next();
    if (user.role === "customer" && user.status !== "approved") return next();
    req.user = user;
  } catch {
    // ignore invalid/expired token for optional auth
  }
  return next();
}
