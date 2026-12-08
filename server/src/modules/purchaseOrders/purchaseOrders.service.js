import prisma from "../../config/database.js";
import { serializable } from "../../utils/transaction.js";
import { documentNumber } from "../../utils/documentNumber.js";
import { httpError } from "../../utils/errors.js";
import { changeStock } from "../../utils/stock.js";

const includeOrder = {
  supplier: true,
  createdBy: { select: { id: true, name: true } },
  items: { include: { ingredient: true } },
};

export const getPurchaseOrders = (restaurantId) =>
  prisma.purchaseOrder.findMany({
    where: { restaurantId },
    include: includeOrder,
    orderBy: { createdAt: "desc" },
    take: 200,
  });

export const getPurchaseOrder = async (restaurantId, id) => {
  const order = await prisma.purchaseOrder.findFirst({
    where: { id, restaurantId },
    include: includeOrder,
  });
  if (!order) throw httpError("Purchase order not found", 404);
  return order;
};

export const createPurchaseOrder = (restaurantId, userId, data) =>
  prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.findFirst({
      where: { id: data.supplierId, restaurantId },
    });
    if (!supplier) throw httpError("Supplier not found", 404);

    const ids = data.items.map((item) => item.ingredientId);

    const ingredients = await tx.ingredient.findMany({
      where: { id: { in: ids }, restaurantId },
    });
    if (ingredients.length !== ids.length) {
      throw httpError("One or more ingredients are invalid", 400);
    }

    const items = data.items.map((item) => ({
      ingredientId: item.ingredientId,
      quantity: item.quantity,
      unitCost: item.unitCost,
      lineTotal: Number((item.quantity * item.unitCost).toFixed(2)),
    }));

    const totalAmount = Number(
      items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2),
    );

    return tx.purchaseOrder.create({
      data: {
        orderNumber: documentNumber("PO"),
        restaurantId,
        supplierId: data.supplierId,
        createdById: userId,
        expectedDate: data.expectedDate,
        notes: data.notes,
        totalAmount,
        items: { create: items },
      },
      include: includeOrder,
    });
  });

export const updatePurchaseOrderStatus = async (restaurantId, id, status) => {
  const order = await prisma.purchaseOrder.findFirst({
    where: { id, restaurantId },
  });
  if (!order) throw httpError("Purchase order not found", 404);

  const allowed = {
    DRAFT: ["SENT", "CANCELLED"],
    SENT: ["APPROVED", "CANCELLED"],
    APPROVED: ["CANCELLED"],
  };

  if (!allowed[order.status]?.includes(status)) {
    throw httpError(
      `Cannot change purchase order from ${order.status} to ${status}`,
      409,
    );
  }

  return prisma.purchaseOrder.update({
    where: { id },
    data: { status },
    include: includeOrder,
  });
};

export const receivePurchaseOrder = (restaurantId, id, data) =>
  serializable(async (tx) => {
    const order = await tx.purchaseOrder.findFirst({
      where: { id, restaurantId },
      include: { items: true },
    });

    if (!order) throw httpError("Purchase order not found", 404);

    if (!["SENT", "APPROVED", "PARTIALLY_RECEIVED"].includes(order.status)) {
      throw httpError("This purchase order cannot receive stock", 400);
    }

    const warehouse = await tx.warehouse.findFirst({
      where: { id: data.warehouseId, restaurantId, isActive: true },
    });
    if (!warehouse) throw httpError("Active warehouse not found", 404);

    const itemIds = data.items.map((item) => item.itemId);
    if (new Set(itemIds).size !== itemIds.length) {
      throw httpError("Duplicate purchase order items are not allowed", 400);
    }

    for (const received of data.items) {
      const item = order.items.find((entry) => entry.id === received.itemId);
      if (!item) throw httpError("Invalid purchase order item", 400);

      const remaining = Number(item.quantity) - Number(item.receivedQuantity);
      if (received.quantity > remaining) {
        throw httpError(
          "Received quantity exceeds the outstanding quantity",
          400,
        );
      }

      await tx.purchaseOrderItem.update({
        where: { id: item.id },
        data: { receivedQuantity: { increment: received.quantity } },
      });

      await changeStock(tx, {
        restaurantId,
        warehouseId: warehouse.id,
        ingredientId: item.ingredientId,
        delta: received.quantity,
      });

      await tx.stockMovement.create({
        data: {
          restaurantId,
          warehouseId: warehouse.id,
          ingredientId: item.ingredientId,
          type: "PURCHASE",
          quantity: received.quantity,
          notes: `Received against ${order.orderNumber}`,
        },
      });
    }

    const refreshedItems = await tx.purchaseOrderItem.findMany({
      where: { purchaseOrderId: id },
    });

    const fullyReceived = refreshedItems.every(
      (item) => Number(item.receivedQuantity) >= Number(item.quantity),
    );

    await tx.purchaseOrder.update({
      where: { id },
      data: { status: fullyReceived ? "RECEIVED" : "PARTIALLY_RECEIVED" },
    });

    return tx.purchaseOrder.findFirst({
      where: { id, restaurantId },
      include: includeOrder,
    });
  });
