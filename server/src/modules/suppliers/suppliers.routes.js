import { Router } from "express";
import authenticate from "../../middlewares/authenticate.js";
import authorizePermission from "../../middlewares/authorizePermission.js";
import validate from "../../middlewares/validate.js";
import * as controller from "./suppliers.controller.js";
import {
  supplierSchema,
  updateSupplierSchema,
  supplierIngredientSchema,
} from "./suppliers.validation.js";

const router = Router();

router.use(authenticate);

router.get("/", authorizePermission("suppliers"), controller.getSuppliers);
router.post(
  "/",
  authorizePermission("manageSuppliers"),
  validate(supplierSchema),
  controller.createSupplier,
);
router.patch(
  "/:id",
  authorizePermission("manageSuppliers"),
  validate(updateSupplierSchema),
  controller.updateSupplier,
);
router.delete(
  "/:id",
  authorizePermission("manageSuppliers"),
  controller.deleteSupplier,
);

router.post(
  "/:id/ingredients",
  authorizePermission("manageSuppliers"),
  validate(supplierIngredientSchema),
  controller.addSupplierIngredient,
);
router.delete(
  "/:id/ingredients/:ingredientId",
  authorizePermission("manageSuppliers"),
  controller.removeSupplierIngredient,
);

export default router;
