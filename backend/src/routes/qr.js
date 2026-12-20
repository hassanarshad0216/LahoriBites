import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  submitQrTransaction,
  listMyQrTransactions,
} from "../controllers/qrController.js";

const router = Router();

router.use(requireAuth, requireRole("customer"));

router.get("/me", listMyQrTransactions);
router.post("/transactions", submitQrTransaction);

export default router;
