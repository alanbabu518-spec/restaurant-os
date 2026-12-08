import * as service from "./suppliers.service.js";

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

export const getSuppliers = handle(async (req) => ({
  data: await service.getSuppliers(req.user.restaurantId),
}));

export const createSupplier = handle(async (req) => ({
  status: 201,
  message: "Supplier created successfully",
  data: await service.createSupplier(req.user.restaurantId, req.body),
}));

export const updateSupplier = handle(async (req) => ({
  message: "Supplier updated successfully",
  data: await service.updateSupplier(
    req.user.restaurantId,
    req.params.id,
    req.body,
  ),
}));

export const deleteSupplier = handle(async (req) => ({
  message: "Supplier deleted successfully",
  data: await service.deleteSupplier(req.user.restaurantId, req.params.id),
}));

export const addSupplierIngredient = handle(async (req) => ({
  status: 201,
  message: "Ingredient linked to supplier successfully",
  data: await service.addSupplierIngredient(
    req.user.restaurantId,
    req.params.id,
    req.body,
  ),
}));

export const removeSupplierIngredient = handle(async (req) => ({
  message: "Ingredient removed from supplier successfully",
  data: await service.removeSupplierIngredient(
    req.user.restaurantId,
    req.params.id,
    req.params.ingredientId,
  ),
}));
