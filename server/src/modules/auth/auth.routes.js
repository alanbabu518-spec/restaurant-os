import express from "express";
import rateLimit from "express-rate-limit";

import { registerSchema, loginSchema } from "./auth.validation.js";
import {
  register,
  login,
  getCurrentUser,
  logout,
  refresh,
} from "./auth.controller.js";

import validate from "../../middlewares/validate.js";
import authenticate from "../../middlewares/authenticate.js";

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
  message: {
    success: false,
    message: "Too many attempts. Please try again later.",
  },
});

router.post("/register", authLimiter, validate(registerSchema), register);
router.post("/login", authLimiter, validate(loginSchema), login);
router.get("/me", authenticate, getCurrentUser);
router.post("/logout", logout);
router.post("/refresh", refresh);

export default router;
