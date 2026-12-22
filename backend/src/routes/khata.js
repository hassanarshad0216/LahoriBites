import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { getMyKhata } from "../controllers/khataController.js";
import { createTopupRequest, getMyTopupRequests, cancelMyTopupRequest } from "../controllers/topupController.js";

const router = Router();

router.use(requireAuth);
router.get("/me", getMyKhata);
router.get("/topups", getMyTopupRequests);
router.post("/topups", createTopupRequest);
router.post("/topups/:id/cancel", cancelMyTopupRequest);

export default router;
