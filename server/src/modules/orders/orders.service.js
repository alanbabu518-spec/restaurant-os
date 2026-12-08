import prisma from "../../config/database.js";
import { serializable } from "../../utils/transaction.js";
import { documentNumber } from "../../utils/documentNumber.js";
import { httpError } from "../../utils/errors.js";
import { changeStock, findDefaultWarehouse } from "../../utils/stock.js";

const notFound = () => httpError("Order not found", 404);
const badRequest = (message) => httpError(message, 400);

const ALL_STATUSES = [
  "CONFIRMED",
  "PREPARING",
  "READY",
  "SERVED",
  "COMPLETED",
  "CANCELLED",
];

// What each role may set
const ROLE_STATUSES = {
  OWNER: ALL_STATUSES,
  MANAGER: ALL_STATUSES,
  CHEF: ["CONFIRMED", "PREPARING", "READY"],
  WAITER: ["SERVED"],
  CASHIER: ["COMPLETED"],
};

// Allowed moves. PREPARING is mandatory before READY, so stock is always deducted.
const TRANSITIONS = {
  PLACED: ["CONFIRMED", "PREPARING", "CANCELLED"],
  CONFIRMED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["SERVED"],
  SERVED: ["COMPLETED"],
};

const cents = (value) => Math.round(Number(value) * 100);
const money = (valueInCents) => (valueInCents / 100).toFixed(2);
const taxRate = () => Number(process.env.TAX_RATE_PERCENT ?? 5) / 100;

const orderInclude = {
  table: true,
  createdBy: { select: { id: true, name: true, role: true } },
  items: { include: { menuItem: true } },
};

export const getOrders = (restaurantId) =>
  prisma.order.findMany({
    where: { restaurantId },
    include: orderInclude,
    orderBy: { createdAt: "desc" },
    take: 200,
  });

export const getOrderById = async (restaurantId, id) => {
  const order = await prisma.order.findFirst({
    where: { id, restaurantId },
    include: orderInclude,
  });
  if (!order) throw notFound();
  return order;
};

export const createOrder = (restaurantId, userId, role, data) =>
  serializable(async (tx) => {
    if (data.tableId) {
      const table = await tx.restaurantTable.findFirst({
        where: { id: data.tableId, restaurantId },
      });

      if (!table) throw badRequest("Invalid table");
      if (table.status === "OCCUPIED")
        throw badRequest("This table is already occupied");
      if (table.status === "CLEANING")
        throw badRequest("This table is being cleaned");
    }

    const menuItemIds = [...new Set(data.items.map((item) => item.menuItemId))];

    const menuItems = await tx.menuItem.findMany({
      where: { id: { in: menuItemIds }, restaurantId, isAvailable: true },
    });

    if (menuItems.length !== menuItemIds.length) {
      throw badRequest("One or more menu items are unavailable or invalid");
    }

    const menuItemMap = new Map(menuItems.map((item) => [item.id, item]));

    const orderItems = data.items.map((item) => {
      const unitCents = cents(menuItemMap.get(item.menuItemId).price);
      return {
        menuItemId: item.menuItemId,
        quantity: item.quantity,
        unitPrice: money(unitCents),
        lineTotal: money(unitCents * item.quantity),
        lineCents: unitCents * item.quantity,
        specialInstructions: item.specialInstructions,
      };
    });

    // Money is calculated in cents to avoid floating point drift
    const subtotalCents = orderItems.reduce(
      (sum, item) => sum + item.lineCents,
      0,
    );

    // Tax is computed on the server. The client can no longer choose it.
    const taxCents = Math.round(subtotalCents * taxRate());

    const discountCents = cents(data.discountAmount ?? 0);

    if (discountCents > 0 && !["OWNER", "MANAGER"].includes(role)) {
      throw httpError("Only an owner or manager can apply a discount", 403);
    }

    if (discountCents > subtotalCents + taxCents) {
      throw badRequest("Discount cannot exceed the order amount");
    }

    const order = await tx.order.create({
      data: {
        orderNumber: documentNumber("ORD"),
        restaurantId,
        createdById: userId,
        tableId: data.tableId || null,
        notes: data.notes,
        subtotal: money(subtotalCents),
        taxAmount: money(taxCents),
        discountAmount: money(discountCents),
        totalAmount: money(subtotalCents + taxCents - discountCents),
        items: {
          create: orderItems.map(({ lineCents, ...item }) => item),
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

const deductOrderInventory = async (tx, restaurantId, order) => {
  const warehouse = await findDefaultWarehouse(tx, restaurantId);

  const menuItemIds = [...new Set(order.items.map((item) => item.menuItemId))];

  const recipes = await tx.recipe.findMany({
    where: { restaurantId, menuItemId: { in: menuItemIds } },
    include: { ingredients: true },
  });

  const recipeByItem = new Map(
    recipes.map((recipe) => [recipe.menuItemId, recipe]),
  );
  const requirements = new Map();

  for (const item of order.items) {
    const recipe = recipeByItem.get(item.menuItemId);
    const name = item.menuItem?.name ?? item.menuItemId;

    if (!recipe || recipe.ingredients.length === 0) {
      throw badRequest(`A recipe with ingredients is required for "${name}"`);
    }

    if (!recipe.servings || recipe.servings <= 0) {
      throw badRequest(
        `Recipe servings for "${name}" must be greater than zero`,
      );
    }

    for (const recipeItem of recipe.ingredients) {
      const required =
        (Number(recipeItem.quantity) / recipe.servings) * item.quantity;
      requirements.set(
        recipeItem.ingredientId,
        (requirements.get(recipeItem.ingredientId) ?? 0) + required,
      );
    }
  }

  const ingredients = await tx.ingredient.findMany({
    where: { id: { in: [...requirements.keys()] } },
    select: { id: true, name: true },
  });
  const names = new Map(
    ingredients.map((ingredient) => [ingredient.id, ingredient.name]),
  );

  for (const [ingredientId, rawQuantity] of requirements) {
    const quantity = Math.round(rawQuantity * 1000) / 1000;

    try {
      await changeStock(tx, {
        restaurantId,
        warehouseId: warehouse.id,
        ingredientId,
        delta: -quantity,
      });
    } catch (error) {
      if (error.statusCode === 400) {
        throw badRequest(
          `Insufficient stock for ${names.get(ingredientId) ?? ingredientId}. Required: ${quantity}`,
        );
      }
      throw error;
    }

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

const restoreOrderInventory = async (tx, restaurantId, order) => {
  const consumptions = await tx.orderInventoryConsumption.findMany({
    where: { orderId: order.id, restaurantId, restoredAt: null },
  });

  for (const consumption of consumptions) {
    await changeStock(tx, {
      restaurantId,
      warehouseId: consumption.warehouseId,
      ingredientId: consumption.ingredientId,
      delta: Number(consumption.quantity),
    });

    await tx.stockMovement.create({
      data: {
        restaurantId,
        ingredientId: consumption.ingredientId,
        warehouseId: consumption.warehouseId,
        type: "RETURN",
        quantity: consumption.quantity,
        notes: `Inventory restored for cancelled order ${order.orderNumber}`,
      },
    });

    await tx.orderInventoryConsumption.update({
      where: { id: consumption.id },
      data: { restoredAt: new Date() },
    });
  }
};

export const updateOrderStatus = (restaurantId, id, status, role) =>
  serializable(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id, restaurantId },
      include: { items: { include: { menuItem: { select: { name: true } } } } },
    });

    if (!order) throw notFound();

    if (!ROLE_STATUSES[role]?.includes(status)) {
      throw httpError(`Your role cannot set the status ${status}`, 403);
    }

    if (!TRANSITIONS[order.status]?.includes(status)) {
      throw badRequest(
        `Cannot change an order from ${order.status} to ${status}`,
      );
    }

    if (status === "COMPLETED" && order.paymentStatus !== "PAID") {
      throw badRequest("Mark the payment as PAID before completing this order");
    }

    if (
      status === "CANCELLED" &&
      ["PAID", "PARTIALLY_PAID"].includes(order.paymentStatus)
    ) {
      throw badRequest("Refund the payment before cancelling this order");
    }

    if (status === "PREPARING") {
      const existing = await tx.orderInventoryConsumption.findFirst({
        where: { orderId: id, restaurantId },
      });
      if (existing)
        throw badRequest("Inventory has already been processed for this order");

      await deductOrderInventory(tx, restaurantId, order);
    }

    if (status === "CANCELLED") {
      await restoreOrderInventory(tx, restaurantId, order);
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
  });

export const updatePaymentStatus = async (restaurantId, id, paymentStatus) => {
  const order = await prisma.order.findFirst({ where: { id, restaurantId } });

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
