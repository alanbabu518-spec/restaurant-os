import { Router } from "express";
import authenticate from "../../middlewares/authenticate.js";
import authorizePermission from "../../middlewares/authorizePermission.js";
import validate from "../../middlewares/validate.js";
import * as controller from "./purchases.controller.js";
import {
  createPurchaseSchema,
  createPurchasePaymentSchema,
} from "./purchases.validation.js";

const router = Router();

router.use(authenticate);

router.get("/", authorizePermission("purchases"), controller.getPurchases);

router.get(
  "/:id",
  authorizePermission("purchases"),
  controller.getPurchaseById,
);

router.post(
  "/",
  authorizePermission("managePurchases"),
  validate(createPurchaseSchema),
  controller.createPurchase,
);

router.post(
  "/:id/payments",
  authorizePermission("managePurchases"),
  validate(createPurchasePaymentSchema),
  controller.recordPurchasePayment,
);

export default router;
