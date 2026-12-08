import { Router } from "express";
import authenticate from "../../middlewares/authenticate.js";
import authorizePermission from "../../middlewares/authorizePermission.js";
import validate from "../../middlewares/validate.js";
import * as controller from "./orders.controller.js";
import {
  createOrderSchema,
  updateOrderStatusSchema,
  updatePaymentStatusSchema,
} from "./orders.validation.js";

const router = Router();

router.use(authenticate);

router.get("/", authorizePermission("orders"), controller.getOrders);
router.get("/:id", authorizePermission("orders"), controller.getOrderById);

router.post(
  "/",
  authorizePermission("manageOrders"),
  validate(createOrderSchema),
  controller.createOrder,
);

router.patch(
  "/:id/status",
  authorizePermission("updateOrderStatus"),
  validate(updateOrderStatusSchema),
  controller.updateOrderStatus,
);

router.patch(
  "/:id/payment",
  authorizePermission("processPayment"),
  validate(updatePaymentStatusSchema),
  controller.updatePaymentStatus,
);

export default router;
