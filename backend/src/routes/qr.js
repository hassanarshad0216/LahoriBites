import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  submitQrTransaction,
  listMyQrTransactions,
  confirmQrScanCharge,
} from "../controllers/qrController.js";

const router = Router();

router.use(requireAuth, requireRole("customer"));

router.get("/me", listMyQrTransactions);
router.post("/transactions", submitQrTransaction);
router.post("/confirm-charge", confirmQrScanCharge);

export default router;
