import { Router } from "express";
import authenticate from "../../middlewares/authenticate.js";
import authorizePermission from "../../middlewares/authorizePermission.js";
import * as controller from "./dashboard.controller.js";

const router = Router();

router.use(authenticate);
router.get("/", authorizePermission("dashboard"), controller.getDashboard);

export default router;
