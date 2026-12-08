import prisma from "../../config/database.js";

const notFound = () =>
  Object.assign(new Error("Order not found"), { statusCode: 404 });

const badRequest = (message) =>
  Object.assign(new Error(message), { statusCode: 400 });

const orderInclude = {
  table: true,
  createdBy: {
    select: { id: true, name: true, role: true },
  },
  items: {
    include: {
      menuItem: true,
    },
  },
};

export const getOrders = (restaurantId) =>
  prisma.order.findMany({
    where: { restaurantId },
    include: orderInclude,
    orderBy: { createdAt: "desc" },
  });

export const getOrderById = async (restaurantId, id) => {
  const order = await prisma.order.findFirst({
    where: { id, restaurantId },
    include: orderInclude,
  });

  if (!order) throw notFound();

  return order;
};

export const createOrder = async (restaurantId, userId, data) => {
  return prisma.$transaction(async (tx) => {
    if (data.tableId) {
      const table = await tx.restaurantTable.findFirst({
        where: { id: data.tableId, restaurantId },
      });

      if (!table) throw badRequest("Invalid table");

      if (table.status === "OCCUPIED") {
        throw badRequest("This table is already occupied");
      }
    }

    const menuItemIds = [...new Set(data.items.map((item) => item.menuItemId))];

    const menuItems = await tx.menuItem.findMany({
      where: {
        id: { in: menuItemIds },
        restaurantId,
        isAvailable: true,
      },
    });

    if (menuItems.length !== menuItemIds.length) {
      throw badRequest("One or more menu items are unavailable or invalid");
    }

    const menuItemMap = new Map(menuItems.map((item) => [item.id, item]));

    const orderItems = data.items.map((item) => {
      const menuItem = menuItemMap.get(item.menuItemId);
      const unitPrice = Number(menuItem.price);
      const lineTotal = unitPrice * item.quantity;

      return {
        menuItemId: item.menuItemId,
        quantity: item.quantity,
        unitPrice,
        lineTotal,
        specialInstructions: item.specialInstructions,
      };
    });

    const subtotal = orderItems.reduce(
      (total, item) => total + item.lineTotal,
      0,
    );

    const taxAmount = data.taxAmount ?? 0;
    const discountAmount = data.discountAmount ?? 0;

    if (discountAmount > subtotal + taxAmount) {
      throw badRequest("Discount cannot exceed the order amount");
    }

    const totalAmount = subtotal + taxAmount - discountAmount;

    const orderNumber = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const order = await tx.order.create({
      data: {
        orderNumber,
        restaurantId,
        createdById: userId,
        tableId: data.tableId || null,
        notes: data.notes,
        subtotal,
        taxAmount,
        discountAmount,
        totalAmount,
        items: {
          create: orderItems,
        },
      },
      include: orderInclude,
    });

    if (data.tableId) {
      await tx.restaurantTable.update({
        where: { id: data.tableId },
        data: { status: "OCCUPIED" },
      });
    }

    return order;
  });
};

const deductOrderInventory = async (tx, restaurantId, order) => {
  const warehouse = await tx.warehouse.findFirst({
    where: { restaurantId, isDefault: true, isActive: true },
  });

  if (!warehouse) {
    throw badRequest("No active default warehouse found");
  }

  const requirements = new Map();

  for (const orderItem of order.items) {
    const recipe = await tx.recipe.findFirst({
      where: {
        restaurantId,
        menuItemId: orderItem.menuItemId,
      },
      include: { ingredients: true },
    });

    if (!recipe || recipe.ingredients.length === 0) {
      throw badRequest(
        `A recipe with ingredients is required for menu item ${orderItem.menuItemId}`,
      );
    }

    if (!recipe.servings || recipe.servings <= 0) {
      throw badRequest("Recipe servings must be greater than zero");
    }

    for (const recipeItem of recipe.ingredients) {
      const required =
        (Number(recipeItem.quantity) / recipe.servings) * orderItem.quantity;

      requirements.set(
        recipeItem.ingredientId,
        (requirements.get(recipeItem.ingredientId) ?? 0) + required,
      );
    }
  }

  for (const [ingredientId, quantity] of requirements) {
    const stock = await tx.warehouseStock.findUnique({
      where: {
        warehouseId_ingredientId: {
          warehouseId: warehouse.id,
          ingredientId,
        },
      },
    });

    const current = Number(stock?.quantity ?? 0);

    if (current < quantity) {
      throw badRequest(
        `Insufficient stock for ingredient ${ingredientId}. Required: ${quantity}, available: ${current}`,
      );
    }

    const next = current - quantity;

    await tx.warehouseStock.upsert({
      where: {
        warehouseId_ingredientId: {
          warehouseId: warehouse.id,
          ingredientId,
        },
      },
      create: {
        restaurantId,
        warehouseId: warehouse.id,
        ingredientId,
        quantity: next,
      },
      update: { quantity: next },
    });

    const aggregate = await tx.warehouseStock.aggregate({
      where: { restaurantId, ingredientId },
      _sum: { quantity: true },
    });

    await tx.ingredient.update({
      where: { id: ingredientId },
      data: {
        currentStock: Number(aggregate._sum.quantity ?? 0),
      },
    });

    await tx.orderInventoryConsumption.create({
      data: {
        orderId: order.id,
        ingredientId,
        warehouseId: warehouse.id,
        restaurantId,
        quantity,
      },
    });

    await tx.stockMovement.create({
      data: {
        restaurantId,
        ingredientId,
        warehouseId: warehouse.id,
        type: "USAGE",
        quantity,
        notes: `Inventory consumed for order ${order.orderNumber}`,
      },
    });
  }
};

const restoreOrderInventory = async (tx, restaurantId, orderId) => {
  const consumptions = await tx.orderInventoryConsumption.findMany({
    where: {
      orderId,
      restaurantId,
      restoredAt: null,
    },
  });

  for (const consumption of consumptions) {
    const stock = await tx.warehouseStock.findUnique({
      where: {
        warehouseId_ingredientId: {
          warehouseId: consumption.warehouseId,
          ingredientId: consumption.ingredientId,
        },
      },
    });

    const next = Number(stock?.quantity ?? 0) + Number(consumption.quantity);

    await tx.warehouseStock.upsert({
      where: {
        warehouseId_ingredientId: {
          warehouseId: consumption.warehouseId,
          ingredientId: consumption.ingredientId,
        },
      },
      create: {
        restaurantId,
        warehouseId: consumption.warehouseId,
        ingredientId: consumption.ingredientId,
        quantity: next,
      },
      update: { quantity: next },
    });

    const aggregate = await tx.warehouseStock.aggregate({
      where: {
        restaurantId,
        ingredientId: consumption.ingredientId,
      },
      _sum: { quantity: true },
    });

    await tx.ingredient.update({
      where: { id: consumption.ingredientId },
      data: {
        currentStock: Number(aggregate._sum.quantity ?? 0),
      },
    });

    await tx.stockMovement.create({
      data: {
        restaurantId,
        ingredientId: consumption.ingredientId,
        warehouseId: consumption.warehouseId,
        type: "RETURN",
        quantity: consumption.quantity,
        notes: `Inventory restored for cancelled order ${orderId}`,
      },
    });

    await tx.orderInventoryConsumption.update({
      where: { id: consumption.id },
      data: { restoredAt: new Date() },
    });
  }
};

export const updateOrderStatus = async (restaurantId, id, status) => {
  return prisma.$transaction(
    async (tx) => {
      const order = await tx.order.findFirst({
        where: { id, restaurantId },
        include: { items: true },
      });

      if (!order) throw notFound();

      if (order.status === "CANCELLED" || order.status === "COMPLETED") {
        throw badRequest("This order can no longer be updated");
      }

      if (status === "CANCELLED" && order.paymentStatus === "PAID") {
        throw badRequest("Refund the payment before cancelling this order");
      }

      if (status === "PREPARING" && order.status !== "PREPARING") {
        const existing = await tx.orderInventoryConsumption.findFirst({
          where: { orderId: id, restaurantId },
        });

        if (existing) {
          throw badRequest(
            "Inventory has already been processed for this order",
          );
        }

        await deductOrderInventory(tx, restaurantId, order);
      }

      if (status === "CANCELLED") {
        await restoreOrderInventory(tx, restaurantId, id);
      }

      const updated = await tx.order.update({
        where: { id },
        data: { status },
        include: orderInclude,
      });

      if (["CANCELLED", "COMPLETED"].includes(status) && order.tableId) {
        await tx.restaurantTable.updateMany({
          where: { id: order.tableId, restaurantId },
          data: { status: "AVAILABLE" },
        });
      }

      return updated;
    },
    { isolationLevel: "Serializable" },
  );
};

export const updatePaymentStatus = async (restaurantId, id, paymentStatus) => {
  const order = await prisma.order.findFirst({
    where: { id, restaurantId },
  });

  if (!order) throw notFound();

  if (order.status === "CANCELLED" && paymentStatus !== "REFUNDED") {
    throw badRequest("Cancelled orders can only have their payment refunded");
  }

  return prisma.order.update({
    where: { id },
    data: { paymentStatus },
    include: orderInclude,
  });
};
