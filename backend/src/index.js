import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { connectDB } from "./config/db.js";
import authRoutes from "./routes/auth.js";
import adminRoutes from "./routes/admin.js";
import khataRoutes from "./routes/khata.js";
import menuRoutes from "./routes/menu.js";
import orderRoutes from "./routes/orders.js";
import qrRoutes from "./routes/qr.js";
import messRoutes from "./routes/mess.js";
import { send_error } from "./utils/response.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const app = express();
const allowed_origins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const cors_options = allowed_origins.length
  ? {
      origin: (origin, callback) => {
        if (!origin || allowed_origins.includes("*") || allowed_origins.includes(origin)) return callback(null, true);
        return callback(new Error("Origin not allowed by CORS"));
      },
      credentials: true,
    }
  : { origin: true, credentials: true };

app.use(cors(cors_options));
app.use(express.json());

let db_status = "connecting";

app.get("/api/health", (_req, res) => {
  res.json({
    status: db_status === "connected" ? "ok" : "degraded",
    service: "Lahori Bites API",
    db: db_status,
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/khata", khataRoutes);
app.use("/api/menu", menuRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/qr", qrRoutes);
app.use("/api/mess", messRoutes);

app.use((req, res) => {
  send_error(res, 404, "Route not found.");
});

app.use((err, _req, res, _next) => {
  console.error("Unhandled error:", err);
  if (err?.message === "Origin not allowed by CORS") return send_error(res, 403, err.message);
  if (err?.code === 11000) return send_error(res, 409, "A record with this value already exists.");
  if (err?.name === "CastError") return send_error(res, 400, "Invalid identifier in request.");
  if (err?.name === "ValidationError") return send_error(res, 400, err.message);
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return send_error(res, 400, "Request body must be valid JSON.");
  }
  return send_error(res, 500, "Internal server error.");
});

const PORT = process.env.PORT || 5000;

connectDB(process.env.MONGO_URI)
  .then(() => {
    db_status = "connected";
    console.log("MongoDB connection ready.");
  })
  .catch((err) => {
    db_status = "disconnected";
    console.error("Failed to connect to MongoDB:", err.message);
  });

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
