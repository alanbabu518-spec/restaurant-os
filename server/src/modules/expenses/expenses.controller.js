import * as service from "./expenses.service.js";

const handle = (fn) => async (req, res, next) => {
  try {
    const result = await fn(req);

    res.status(result.status || 200).json({
      success: true,
      message: result.message,
      data: result.data,
    });
  } catch (error) {
    next(error);
  }
};

export const getExpenses = handle(async (req) => ({
  data: await service.getExpenses(req.user.restaurantId),
}));

export const createExpense = handle(async (req) => ({
  status: 201,
  message: "Expense recorded successfully",
  data: await service.createExpense(
    req.user.restaurantId,
    req.user.id,
    req.body,
  ),
}));

export const updateExpense = handle(async (req) => ({
  message: "Expense updated successfully",
  data: await service.updateExpense(
    req.user.restaurantId,
    req.params.id,
    req.body,
  ),
}));

export const deleteExpense = handle(async (req) => ({
  message: "Expense deleted successfully",
  data: await service.deleteExpense(req.user.restaurantId, req.params.id),
}));
