import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { createOrder, listOrders, updateOrderStatus, listMyOrders } from "../controllers/orderController.js";

const router = Router();

router.use(requireAuth);
router.post("/", createOrder);
router.get("/my", listMyOrders);
router.get("/", requireRole("admin"), listOrders);
router.patch("/:id/status", requireRole("admin"), updateOrderStatus);

export default router;
