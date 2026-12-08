import * as service from "./recipes.service.js";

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

export const getRecipes = handle(async (req) => ({
  data: await service.getRecipes(req.user.restaurantId),
}));

export const getRecipeById = handle(async (req) => ({
  data: await service.getRecipeById(req.user.restaurantId, req.params.id),
}));

export const createRecipe = handle(async (req) => ({
  status: 201,
  message: "Recipe created successfully",
  data: await service.createRecipe(req.user.restaurantId, req.body),
}));

export const updateRecipe = handle(async (req) => ({
  message: "Recipe updated successfully",
  data: await service.updateRecipe(
    req.user.restaurantId,
    req.params.id,
    req.body,
  ),
}));

export const deleteRecipe = handle(async (req) => ({
  message: "Recipe deleted successfully",
  data: await service.deleteRecipe(req.user.restaurantId, req.params.id),
}));
