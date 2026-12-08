import * as service from "./orders.service.js";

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

export const getOrders = handle(async (req) => ({
  data: await service.getOrders(req.user.restaurantId),
}));

export const getOrderById = handle(async (req) => ({
  data: await service.getOrderById(req.user.restaurantId, req.params.id),
}));

export const createOrder = handle(async (req) => ({
  status: 201,
  message: "Order created successfully",
  data: await service.createOrder(
    req.user.restaurantId,
    req.user.id,
    req.user.role,
    req.body,
  ),
}));

export const updateOrderStatus = handle(async (req) => ({
  message: "Order status updated successfully",
  data: await service.updateOrderStatus(
    req.user.restaurantId,
    req.params.id,
    req.body.status,
    req.user.role,
  ),
}));

export const updatePaymentStatus = handle(async (req) => ({
  message: "Payment status updated successfully",
  data: await service.updatePaymentStatus(
    req.user.restaurantId,
    req.params.id,
    req.body.paymentStatus,
  ),
}));
