import { Router } from "express";
import authenticate from "../../middlewares/authenticate.js";
import authorizePermission from "../../middlewares/authorizePermission.js";
import validate from "../../middlewares/validate.js";
import * as controller from "./expenses.controller.js";
import {
  createExpenseSchema,
  updateExpenseSchema,
} from "./expenses.validation.js";

const router = Router();

router.use(authenticate);

router.get("/", authorizePermission("expenses"), controller.getExpenses);

router.post(
  "/",
  authorizePermission("manageExpenses"),
  validate(createExpenseSchema),
  controller.createExpense,
);

router.patch(
  "/:id",
  authorizePermission("manageExpenses"),
  validate(updateExpenseSchema),
  controller.updateExpense,
);

router.delete(
  "/:id",
  authorizePermission("manageExpenses"),
  controller.deleteExpense,
);

export default router;
