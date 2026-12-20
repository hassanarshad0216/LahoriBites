import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  listMenu, createMenuItem, updateMenuItem, deleteMenuItem,
} from "../controllers/menuController.js";

const router = Router();

router.get("/", listMenu);
router.post("/", requireAuth, requireRole("admin"), createMenuItem);
router.patch("/:id", requireAuth, requireRole("admin"), updateMenuItem);
router.delete("/:id", requireAuth, requireRole("admin"), deleteMenuItem);

export default router;
