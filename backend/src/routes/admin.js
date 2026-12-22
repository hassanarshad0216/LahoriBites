import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  listCustomers,
  updateCustomerStatus,
  getCustomerKhata,
  addKhataTransaction,
  exportKhataCsv,
  setKhataDueDate,
} from "../controllers/khataController.js";
import { listQrTransactions, updateQrStatus, createQrCharge, getQrChargeToken } from "../controllers/qrController.js";
import { listMessSchedules, reviewMessRequest, getMessHeadcount, getMessMenu, upsertMessMenuDay } from "../controllers/messController.js";
import { listTopupRequests, reviewTopupRequest, markTopupCashReceived } from "../controllers/topupController.js";
import { listPayments, createManualPayment, reviewPayment } from "../controllers/paymentController.js";

const router = Router();

router.use(requireAuth, requireRole("admin"));

router.get("/customers", listCustomers);
router.patch("/customers/:id/status", updateCustomerStatus);
router.get("/customers/:id/khata", getCustomerKhata);
router.post("/customers/:id/khata", addKhataTransaction);
router.patch("/customers/:id/khata/due-date", setKhataDueDate);
router.get("/customers/:id/khata/export", exportKhataCsv);

router.get("/qr", listQrTransactions);
router.post("/qr/charge/:customerId", createQrCharge);
router.post("/qr/token/:customerId", getQrChargeToken);
router.get("/qr/token/:customerId", getQrChargeToken);
router.patch("/qr/:id/status", updateQrStatus);

router.get("/mess", listMessSchedules);
router.get("/mess/headcount", getMessHeadcount);
router.get("/mess/menu", getMessMenu);
router.put("/mess/menu/:day", upsertMessMenuDay);
router.patch("/mess/:customerId/review", reviewMessRequest);

router.get("/topups", listTopupRequests);
router.patch("/topups/:id/review", reviewTopupRequest);
router.patch("/topups/:id/cash-received", markTopupCashReceived);

router.get("/payments", listPayments);
router.post("/payments", createManualPayment);
router.patch("/payments/:id/review", reviewPayment);

export default router;
