import prisma from "../../config/database.js";

const notFound = (message) =>
  Object.assign(new Error(message), { statusCode: 404 });

const badRequest = (message) =>
  Object.assign(new Error(message), { statusCode: 400 });

const conflict = (message) =>
  Object.assign(new Error(message), { statusCode: 409 });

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
  });

export const getPurchaseOrder = async (restaurantId, id) => {
  const order = await prisma.purchaseOrder.findFirst({
    where: { id, restaurantId },
    include: includeOrder,
  });

  if (!order) throw notFound("Purchase order not found");
  return order;
};

export const createPurchaseOrder = async (restaurantId, userId, data) =>
  prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.findFirst({
      where: { id: data.supplierId, restaurantId },
    });

    if (!supplier) throw notFound("Supplier not found");

    const ids = data.items.map((item) => item.ingredientId);

    const ingredients = await tx.ingredient.findMany({
      where: { id: { in: ids }, restaurantId },
    });

    if (ingredients.length !== ids.length) {
      throw badRequest("One or more ingredients are invalid");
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

    const orderNumber = `PO-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    return tx.purchaseOrder.create({
      data: {
        orderNumber,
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

  if (!order) throw notFound("Purchase order not found");

  const allowed = {
    DRAFT: ["SENT", "CANCELLED"],
    SENT: ["APPROVED", "CANCELLED"],
    APPROVED: ["CANCELLED"],
  };

  if (!allowed[order.status]?.includes(status)) {
    throw conflict(
      `Cannot change purchase order from ${order.status} to ${status}`,
    );
  }

  return prisma.purchaseOrder.update({
    where: { id },
    data: { status },
    include: includeOrder,
  });
};

export const receivePurchaseOrder = async (restaurantId, id, data) =>
  prisma.$transaction(
    async (tx) => {
      const order = await tx.purchaseOrder.findFirst({
        where: { id, restaurantId },
        include: { items: true },
      });

      if (!order) throw notFound("Purchase order not found");

      if (!["SENT", "APPROVED", "PARTIALLY_RECEIVED"].includes(order.status)) {
        throw badRequest("This purchase order cannot receive stock");
      }

      const warehouse = await tx.warehouse.findFirst({
        where: {
          id: data.warehouseId,
          restaurantId,
          isActive: true,
        },
      });

      if (!warehouse) throw notFound("Active warehouse not found");

      const itemIds = data.items.map((item) => item.itemId);

      if (new Set(itemIds).size !== itemIds.length) {
        throw badRequest("Duplicate purchase order items are not allowed");
      }

      for (const received of data.items) {
        const item = order.items.find((entry) => entry.id === received.itemId);

        if (!item) throw badRequest("Invalid purchase order item");

        const remaining = Number(item.quantity) - Number(item.receivedQuantity);

        if (received.quantity > remaining) {
          throw badRequest(
            "Received quantity exceeds the outstanding quantity",
          );
        }

        const nextReceived = Number(item.receivedQuantity) + received.quantity;

        await tx.purchaseOrderItem.update({
          where: { id: item.id },
          data: { receivedQuantity: nextReceived },
        });

        const existingStock = await tx.warehouseStock.findUnique({
          where: {
            warehouseId_ingredientId: {
              warehouseId: warehouse.id,
              ingredientId: item.ingredientId,
            },
          },
        });

        const nextStock =
          Number(existingStock?.quantity ?? 0) + received.quantity;

        await tx.warehouseStock.upsert({
          where: {
            warehouseId_ingredientId: {
              warehouseId: warehouse.id,
              ingredientId: item.ingredientId,
            },
          },
          create: {
            restaurantId,
            warehouseId: warehouse.id,
            ingredientId: item.ingredientId,
            quantity: nextStock,
          },
          update: { quantity: nextStock },
        });

        const aggregate = await tx.warehouseStock.aggregate({
          where: { restaurantId, ingredientId: item.ingredientId },
          _sum: { quantity: true },
        });

        await tx.ingredient.update({
          where: { id: item.ingredientId },
          data: {
            currentStock: Number(aggregate._sum.quantity ?? 0),
          },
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
        data: {
          status: fullyReceived ? "RECEIVED" : "PARTIALLY_RECEIVED",
        },
      });

      return tx.purchaseOrder.findFirst({
        where: { id, restaurantId },
        include: includeOrder,
      });
    },
    { isolationLevel: "Serializable" },
  );
