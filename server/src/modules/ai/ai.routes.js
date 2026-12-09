import { Router } from "express";
import authenticate from "../../middlewares/authenticate.js";
import authorizePermission from "../../middlewares/authorizePermission.js";
import { getInsights } from "./ai.controller.js";

const router = Router();

router.use(authenticate);

router.get("/insights", authorizePermission("aiInsights"), getInsights);

export default router;
