import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { getMyMess, submitMessRequest, cancelMyMessRequest, getMessMenu } from "../controllers/messController.js";

const router = Router();

router.use(requireAuth, requireRole("customer"));

router.get("/menu", getMessMenu);
router.get("/me", getMyMess);
router.post("/request", submitMessRequest);
router.post("/cancel", cancelMyMessRequest);

export default router;
