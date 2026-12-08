import { Router } from "express";
import authenticate from "../../middlewares/authenticate.js";
import authorizePermission from "../../middlewares/authorizePermission.js";
import validate from "../../middlewares/validate.js";
import * as controller from "./menu.controller.js";
import {
  categorySchema,
  updateCategorySchema,
  menuItemSchema,
  updateMenuItemSchema,
} from "./menu.validation.js";

const router = Router();

router.use(authenticate);

router.get(
  "/categories",
  authorizePermission("menu"),
  controller.getCategories,
);
router.post(
  "/categories",
  authorizePermission("manageMenu"),
  validate(categorySchema),
  controller.createCategory,
);
router.patch(
  "/categories/:id",
  authorizePermission("manageMenu"),
  validate(updateCategorySchema),
  controller.updateCategory,
);
router.delete(
  "/categories/:id",
  authorizePermission("manageMenu"),
  controller.deleteCategory,
);

router.get("/items", authorizePermission("menu"), controller.getMenuItems);
router.post(
  "/items",
  authorizePermission("manageMenu"),
  validate(menuItemSchema),
  controller.createMenuItem,
);
router.patch(
  "/items/:id",
  authorizePermission("manageMenu"),
  validate(updateMenuItemSchema),
  controller.updateMenuItem,
);
router.delete(
  "/items/:id",
  authorizePermission("manageMenu"),
  controller.deleteMenuItem,
);

export default router;
