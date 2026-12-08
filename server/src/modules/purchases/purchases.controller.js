import * as service from "./purchases.service.js";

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

export const getPurchases = handle(async (req) => ({
  data: await service.getPurchases(req.user.restaurantId),
}));

export const getPurchaseById = handle(async (req) => ({
  data: await service.getPurchaseById(req.user.restaurantId, req.params.id),
}));

export const createPurchase = handle(async (req) => ({
  status: 201,
  message: "Purchase recorded and stock updated successfully",
  data: await service.createPurchase(
    req.user.restaurantId,
    req.user.id,
    req.body,
  ),
}));

export const recordPurchasePayment = handle(async (req) => ({
  status: 201,
  message: "Supplier invoice payment recorded successfully",
  data: await service.recordPurchasePayment(
    req.user.restaurantId,
    req.user.id,
    req.params.id,
    req.body,
  ),
}));
