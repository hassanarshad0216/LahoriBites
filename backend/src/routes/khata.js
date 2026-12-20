import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { getMyKhata } from "../controllers/khataController.js";

const router = Router();

router.get("/me", requireAuth, getMyKhata);

export default router;
