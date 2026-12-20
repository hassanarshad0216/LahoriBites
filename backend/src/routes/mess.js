import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { getMyMess, updateMyMess, skipMessMeal, unskipMessMeal, listMyMealSkips } from "../controllers/messController.js";

const router = Router();

router.use(requireAuth, requireRole("customer"));

router.get("/me", getMyMess);
router.get("/skips", listMyMealSkips);
router.post("/schedule", updateMyMess);
router.post("/skip", skipMessMeal);
router.delete("/skip/:date", unskipMessMeal);

export default router;
