import { Router } from "express";

import authenticate from "../../middlewares/authenticate.js";
import authorizePermission from "../../middlewares/authorizePermission.js";
import validate from "../../middlewares/validate.js";

import { createStaffSchema, updateStaffSchema } from "./staff.validation.js";

import {
  createStaffController,
  getAllStaffController,
  getStaffByIdController,
  updateStaffController,
  deleteStaffController,
} from "./staff.controller.js";

const router = Router();

// All staff routes require authentication and staff permission
router.use(authenticate);
router.use(authorizePermission("staff"));

// Get all staff members
router.get("/", getAllStaffController);

// Create a staff member
router.post("/", validate(createStaffSchema), createStaffController);

// Get a staff member by ID
router.get("/:id", getStaffByIdController);

// Update a staff member
router.patch("/:id", validate(updateStaffSchema), updateStaffController);

// Delete a staff member
router.delete("/:id", deleteStaffController);

export default router;
