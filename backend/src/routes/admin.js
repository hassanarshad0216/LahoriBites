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
import { listQrTransactions, updateQrStatus } from "../controllers/qrController.js";
import { listMessSchedules, updateMessStatus, getMessHeadcount } from "../controllers/messController.js";

const router = Router();

router.use(requireAuth, requireRole("admin"));

router.get("/customers", listCustomers);
router.patch("/customers/:id/status", updateCustomerStatus);
router.get("/customers/:id/khata", getCustomerKhata);
router.post("/customers/:id/khata", addKhataTransaction);
router.patch("/customers/:id/khata/due-date", setKhataDueDate);
router.get("/customers/:id/khata/export", exportKhataCsv);

router.get("/qr", listQrTransactions);
router.patch("/qr/:id/status", updateQrStatus);

router.get("/mess", listMessSchedules);
router.get("/mess/headcount", getMessHeadcount);
router.patch("/mess/:customerId/status", updateMessStatus);

export default router;
