import * as service from "./inventory.service.js";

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
  message: "Inventory category created successfully",
  data: await service.createCategory(req.user.restaurantId, req.body),
}));

export const updateCategory = handle(async (req) => ({
  message: "Inventory category updated successfully",
  data: await service.updateCategory(
    req.user.restaurantId,
    req.params.id,
    req.body,
  ),
}));

export const deleteCategory = handle(async (req) => ({
  message: "Inventory category deleted successfully",
  data: await service.deleteCategory(req.user.restaurantId, req.params.id),
}));

export const getWarehouses = handle(async (req) => ({
  data: await service.getWarehouses(req.user.restaurantId),
}));

export const createWarehouse = handle(async (req) => ({
  status: 201,
  message: "Warehouse created successfully",
  data: await service.createWarehouse(req.user.restaurantId, req.body),
}));

export const updateWarehouse = handle(async (req) => ({
  message: "Warehouse updated successfully",
  data: await service.updateWarehouse(
    req.user.restaurantId,
    req.params.id,
    req.body,
  ),
}));

export const deleteWarehouse = handle(async (req) => ({
  message: "Warehouse deleted successfully",
  data: await service.deleteWarehouse(req.user.restaurantId, req.params.id),
}));

export const getWarehouseStock = handle(async (req) => ({
  data: await service.getWarehouseStock(
    req.user.restaurantId,
    req.params.warehouseId,
  ),
}));

export const recordStockMovement = handle(async (req) => ({
  status: 201,
  message: "Stock movement recorded successfully",
  data: await service.recordStockMovement(req.user.restaurantId, req.body),
}));

export const getWarehouseMovements = handle(async (req) => ({
  data: await service.getWarehouseMovements(
    req.user.restaurantId,
    req.params.warehouseId,
  ),
}));

export const getLowStock = handle(async (req) => ({
  data: await service.getLowStock(req.user.restaurantId),
}));
