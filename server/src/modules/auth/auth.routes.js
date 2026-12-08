import express from "express";

import { registerSchema, loginSchema } from "./auth.validation.js";
import { register, login, getCurrentUser, logout, refresh } from "./auth.controller.js";

import validate from "../../middlewares/validate.js";
import authenticate from "../../middlewares/authenticate.js";

const router = express.Router();

// Authentication routes
router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);
router.get("/me", authenticate, getCurrentUser);
router.post("/logout", logout);
router.post("/refresh", refresh);

export default router;
