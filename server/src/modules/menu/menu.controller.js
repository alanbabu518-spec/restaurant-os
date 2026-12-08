import * as service from "./menu.service.js";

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

export const getCategories = handle(async (req) => ({
  data: await service.getCategories(req.user.restaurantId),
}));

export const createCategory = handle(async (req) => ({
  status: 201,
  message: "Category created successfully",
  data: await service.createCategory(req.user.restaurantId, req.body),
}));

export const updateCategory = handle(async (req) => ({
  message: "Category updated successfully",
  data: await service.updateCategory(
    req.user.restaurantId,
    req.params.id,
    req.body,
  ),
}));

export const deleteCategory = handle(async (req) => ({
  message: "Category deleted successfully",
  data: await service.deleteCategory(req.user.restaurantId, req.params.id),
}));

export const getMenuItems = handle(async (req) => ({
  data: await service.getMenuItems(req.user.restaurantId),
}));

export const createMenuItem = handle(async (req) => ({
  status: 201,
  message: "Menu item created successfully",
  data: await service.createMenuItem(req.user.restaurantId, req.body),
}));

export const updateMenuItem = handle(async (req) => ({
  message: "Menu item updated successfully",
  data: await service.updateMenuItem(
    req.user.restaurantId,
    req.params.id,
    req.body,
  ),
}));

export const deleteMenuItem = handle(async (req) => ({
  message: "Menu item deleted successfully",
  data: await service.deleteMenuItem(req.user.restaurantId, req.params.id),
}));
