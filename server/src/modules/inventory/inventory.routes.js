import { Router } from "express";
import authenticate from "../../middlewares/authenticate.js";
import authorizePermission from "../../middlewares/authorizePermission.js";
import validate from "../../middlewares/validate.js";

import * as controller from "./inventory.controller.js";
import {
  categorySchema,
  updateCategorySchema,
  warehouseSchema,
  updateWarehouseSchema,
  stockMovementSchema,
} from "./inventory.validation.js";

const router = Router();

router.use(authenticate);

router.get(
  "/categories",
  authorizePermission("inventory"),
  controller.getCategories,
);

router.post(
  "/categories",
  authorizePermission("manageInventory"),
  validate(categorySchema),
  controller.createCategory,
);

router.patch(
  "/categories/:id",
  authorizePermission("manageInventory"),
  validate(updateCategorySchema),
  controller.updateCategory,
);

router.delete(
  "/categories/:id",
  authorizePermission("manageInventory"),
  controller.deleteCategory,
);

router.get(
  "/warehouses",
  authorizePermission("inventory"),
  controller.getWarehouses,
);

router.post(
  "/warehouses",
  authorizePermission("manageInventory"),
  validate(warehouseSchema),
  controller.createWarehouse,
);

router.patch(
  "/warehouses/:id",
  authorizePermission("manageInventory"),
  validate(updateWarehouseSchema),
  controller.updateWarehouse,
);

router.delete(
  "/warehouses/:id",
  authorizePermission("manageInventory"),
  controller.deleteWarehouse,
);

router.get(
  "/warehouses/:warehouseId/stock",
  authorizePermission("inventory"),
  controller.getWarehouseStock,
);

router.post(
  "/stock-movements",
  authorizePermission("manageInventory"),
  validate(stockMovementSchema),
  controller.recordStockMovement,
);

router.get(
  "/warehouses/:warehouseId/movements",
  authorizePermission("inventory"),
  controller.getWarehouseMovements,
);

router.get(
  "/low-stock",
  authorizePermission("inventory"),
  controller.getLowStock,
);

export default router;
