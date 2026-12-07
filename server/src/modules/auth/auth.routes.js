import express from "express";
import { register, login } from "./auth.controller.js";
import { registerSchema, loginSchema } from "./auth.validation.js";
import validate from "../../middlewares/validate.js";
import authenticate from "../../middlewares/authenticate.js";
import { getCurrentUser } from "./auth.controller.js";
import authorizePermission from "../../middlewares/authorizePermission.js";

const router = express.Router();

router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);
router.get("/me", authenticate, getCurrentUser);
router.get(
  "/dashboard",
  authenticate,
  authorizePermission("dashboard"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Dashboard access granted",
    });
  },
);

export default router;
