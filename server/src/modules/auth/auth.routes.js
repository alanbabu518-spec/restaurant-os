import express from "express";

import { registerSchema, loginSchema } from "./auth.validation.js";
import { register, login, getCurrentUser, logout, refresh } from "./auth.controller.js";

import validate from "../../middlewares/validate.js";
import authenticate from "../../middlewares/authenticate.js";
import authorizePermission from "../../middlewares/authorizePermission.js";

const router = express.Router();

// Authentication routes
router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);
router.get("/me", authenticate, getCurrentUser);
router.post("/logout", logout);
router.post("/refresh", refresh);

// Temporary RBAC access-check routes
const features = [
  "dashboard",
  "staff",
  "menu",
  "tables",
  "orders",
  "billing",
  "inventory",
  "suppliers",
  "expenses",
];

features.forEach((feature) => {
  router.get(
    `/${feature}`,
    authenticate,
    authorizePermission(feature),
    (req, res) => {
      res.status(200).json({
        success: true,
        message: `${feature} access granted`,
      });
    },
  );
});

export default router;
