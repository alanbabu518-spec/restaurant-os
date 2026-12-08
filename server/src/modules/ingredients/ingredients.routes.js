import { Router } from "express";
import authenticate from "../../middlewares/authenticate.js";
import authorizePermission from "../../middlewares/authorizePermission.js";
import validate from "../../middlewares/validate.js";
import * as controller from "./ingredients.controller.js";
import {
  ingredientSchema,
  updateIngredientSchema,
  stockAdjustmentSchema,
} from "./ingredients.validation.js";

const router = Router();

router.use(authenticate);

router.get("/", authorizePermission("ingredients"), controller.getIngredients);
router.post(
  "/",
  authorizePermission("manageIngredients"),
  validate(ingredientSchema),
  controller.createIngredient,
);
router.patch(
  "/:id",
  authorizePermission("manageIngredients"),
  validate(updateIngredientSchema),
  controller.updateIngredient,
);
router.delete(
  "/:id",
  authorizePermission("manageIngredients"),
  controller.deleteIngredient,
);

router.post(
  "/:id/stock-adjustments",
  authorizePermission("inventory"),
  validate(stockAdjustmentSchema),
  controller.adjustStock,
);
router.get(
  "/:id/stock-movements",
  authorizePermission("inventory"),
  controller.getStockMovements,
);

export default router;
