import * as service from "./purchaseOrders.service.js";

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

export const getPurchaseOrders = handle(async (req) => ({
  data: await service.getPurchaseOrders(req.user.restaurantId),
}));

export const getPurchaseOrder = handle(async (req) => ({
  data: await service.getPurchaseOrder(req.user.restaurantId, req.params.id),
}));

export const createPurchaseOrder = handle(async (req) => ({
  status: 201,
  message: "Purchase order created successfully",
  data: await service.createPurchaseOrder(
    req.user.restaurantId,
    req.user.id,
    req.body,
  ),
}));

export const updatePurchaseOrderStatus = handle(async (req) => ({
  message: "Purchase order status updated",
  data: await service.updatePurchaseOrderStatus(
    req.user.restaurantId,
    req.params.id,
    req.body.status,
  ),
}));

export const receivePurchaseOrder = handle(async (req) => ({
  message: "Purchase order stock received successfully",
  data: await service.receivePurchaseOrder(
    req.user.restaurantId,
    req.params.id,
    req.body,
  ),
}));
