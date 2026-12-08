import * as service from "./ingredients.service.js";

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

export const getIngredients = handle(async (req) => ({
  data: await service.getIngredients(req.user.restaurantId),
}));

export const createIngredient = handle(async (req) => ({
  status: 201,
  message: "Ingredient created successfully",
  data: await service.createIngredient(req.user.restaurantId, req.body),
}));

export const updateIngredient = handle(async (req) => ({
  message: "Ingredient updated successfully",
  data: await service.updateIngredient(
    req.user.restaurantId,
    req.params.id,
    req.body,
  ),
}));

export const deleteIngredient = handle(async (req) => ({
  message: "Ingredient deleted successfully",
  data: await service.deleteIngredient(req.user.restaurantId, req.params.id),
}));

export const adjustStock = handle(async (req) => ({
  message: "Stock updated successfully",
  data: await service.adjustStock(
    req.user.restaurantId,
    req.params.id,
    req.body,
    req.user.role,
  ),
}));

export const getStockMovements = handle(async (req) => ({
  data: await service.getStockMovements(req.user.restaurantId, req.params.id),
}));
