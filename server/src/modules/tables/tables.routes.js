import { Router } from "express";

import authenticate from "../../middlewares/authenticate.js";
import authorizePermission from "../../middlewares/authorizePermission.js";
import validate from "../../middlewares/validate.js";

import { createTableSchema, updateTableSchema } from "./tables.validation.js";

import {
  createTableController,
  getAllTablesController,
  getTableByIdController,
  updateTableController,
  deleteTableController,
} from "./tables.controller.js";

const router = Router();

router.use(authenticate);

// All restaurant roles can view tables
router.get("/", authorizePermission("tables"), getAllTablesController);

router.get("/:id", authorizePermission("tables"), getTableByIdController);

// Only OWNER and MANAGER can manage tables
router.post(
  "/",
  authorizePermission("manageTables"),
  validate(createTableSchema),
  createTableController,
);

router.patch(
  "/:id",
  authorizePermission("manageTables"),
  validate(updateTableSchema),
  updateTableController,
);

router.delete(
  "/:id",
  authorizePermission("manageTables"),
  deleteTableController,
);

export default router;
