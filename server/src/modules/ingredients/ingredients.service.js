import prisma from "../../config/database.js";

const notFound = () =>
  Object.assign(new Error("Ingredient not found"), { statusCode: 404 });

export const getIngredients = (restaurantId) =>
  prisma.ingredient.findMany({
    where: { restaurantId },
    include: {
      _count: { select: { recipeIngredients: true, suppliers: true } },
    },
    orderBy: { name: "asc" },
  });

export const createIngredient = async (restaurantId, data) =>
  prisma.$transaction(async (tx) => {
    const warehouse = await tx.warehouse.findFirst({
      where: { restaurantId, isDefault: true, isActive: true },
    });

    if (!warehouse) {
      throw Object.assign(new Error("No active default warehouse found"), {
        statusCode: 400,
      });
    }

    const initialStock = Number(data.currentStock ?? 0);
    const { currentStock, ...details } = data;

    const ingredient = await tx.ingredient.create({
      data: {
        ...details,
        restaurantId,
        currentStock: initialStock,
        lowStockThreshold: data.lowStockThreshold ?? 0,
      },
    });

    if (initialStock > 0) {
      await tx.warehouseStock.create({
        data: {
          restaurantId,
          warehouseId: warehouse.id,
          ingredientId: ingredient.id,
          quantity: initialStock,
        },
      });

      await tx.stockMovement.create({
        data: {
          restaurantId,
          warehouseId: warehouse.id,
          ingredientId: ingredient.id,
          type: "PURCHASE",
          quantity: initialStock,
          notes: "Initial ingredient stock",
        },
      });
    }

    return ingredient;
  });

export const updateIngredient = async (restaurantId, id, data) => {
  const ingredient = await prisma.ingredient.findFirst({
    where: { id, restaurantId },
  });

  if (!ingredient) throw notFound();

  if (
    data.currentStock !== undefined &&
    Number(data.currentStock) !== Number(ingredient.currentStock)
  ) {
    throw Object.assign(
      new Error("Use the stock adjustment endpoint to change current stock"),
      { statusCode: 400 },
    );
  }

  const { currentStock, ...details } = data;

  return prisma.ingredient.update({
    where: { id },
    data: details,
  });
};

export const deleteIngredient = async (restaurantId, id) => {
  const ingredient = await prisma.ingredient.findFirst({
    where: { id, restaurantId },
  });

  if (!ingredient) throw notFound();

  return prisma.ingredient.delete({ where: { id } });
};

export const adjustStock = async (restaurantId, id, data) => {
  return prisma.$transaction(async (tx) => {
    const ingredient = await tx.ingredient.findFirst({
      where: { id, restaurantId },
    });

    if (!ingredient) throw notFound();

    const warehouse = await tx.warehouse.findFirst({
      where: { restaurantId, isDefault: true, isActive: true },
    });

    if (!warehouse) {
      throw Object.assign(new Error("No active default warehouse found"), {
        statusCode: 400,
      });
    }

    const existing = await tx.warehouseStock.findUnique({
      where: {
        warehouseId_ingredientId: {
          warehouseId: warehouse.id,
          ingredientId: id,
        },
      },
    });

    const current = Number(existing?.quantity ?? 0);
    const quantity = Number(data.quantity);

    let next;

    if (data.type === "PURCHASE" || data.type === "RETURN") {
      next = current + quantity;
    } else if (data.type === "USAGE" || data.type === "WASTE") {
      next = current - quantity;
    } else {
      next = quantity;
    }

    if (next < 0) {
      throw Object.assign(new Error("Insufficient warehouse stock"), {
        statusCode: 400,
      });
    }

    await tx.warehouseStock.upsert({
      where: {
        warehouseId_ingredientId: {
          warehouseId: warehouse.id,
          ingredientId: id,
        },
      },
      create: {
        restaurantId,
        warehouseId: warehouse.id,
        ingredientId: id,
        quantity: next,
      },
      update: { quantity: next },
    });

    const aggregate = await tx.warehouseStock.aggregate({
      where: { restaurantId, ingredientId: id },
      _sum: { quantity: true },
    });

    const totalStock = Number(aggregate._sum.quantity ?? 0);

    const updated = await tx.ingredient.update({
      where: { id },
      data: { currentStock: totalStock },
    });

    const movement = await tx.stockMovement.create({
      data: {
        ingredientId: id,
        restaurantId,
        warehouseId: warehouse.id,
        type: data.type,
        quantity,
        notes: data.notes,
      },
    });

    return { ingredient: updated, movement };
  });
};

export const getStockMovements = async (restaurantId, id) => {
  const ingredient = await prisma.ingredient.findFirst({
    where: { id, restaurantId },
  });

  if (!ingredient) throw notFound();

  return prisma.stockMovement.findMany({
    where: { ingredientId: id, restaurantId },
    orderBy: { createdAt: "desc" },
  });
};
