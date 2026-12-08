import { Router } from "express";
import authenticate from "../../middlewares/authenticate.js";
import authorizePermission from "../../middlewares/authorizePermission.js";
import validate from "../../middlewares/validate.js";
import * as controller from "./purchaseOrders.controller.js";

import {
  createPurchaseOrderSchema,
  updatePurchaseOrderStatusSchema,
  receivePurchaseOrderSchema,
} from "./purchaseOrders.validation.js";

const router = Router();

router.use(authenticate);

router.get("/", authorizePermission("purchases"), controller.getPurchaseOrders);

router.get(
  "/:id",
  authorizePermission("purchases"),
  controller.getPurchaseOrder,
);

router.post(
  "/",
  authorizePermission("managePurchases"),
  validate(createPurchaseOrderSchema),
  controller.createPurchaseOrder,
);

router.patch(
  "/:id/status",
  authorizePermission("managePurchases"),
  validate(updatePurchaseOrderStatusSchema),
  controller.updatePurchaseOrderStatus,
);

router.post(
  "/:id/receive",
  authorizePermission("managePurchases"),
  validate(receivePurchaseOrderSchema),
  controller.receivePurchaseOrder,
);

export default router;
