import prisma from "../../config/database.js";
import { httpError } from "../../utils/errors.js";
import {
  applyMovement,
  changeStock,
  findDefaultWarehouse,
} from "../../utils/stock.js";

const notFound = () => httpError("Ingredient not found", 404);

const withCategory = { category: { select: { id: true, name: true } } };

const assertCategory = async (tx, restaurantId, categoryId) => {
  if (!categoryId) return;
  const category = await tx.inventoryCategory.findFirst({
    where: { id: categoryId, restaurantId },
  });
  if (!category) throw httpError("Invalid category", 400);
};

export const getIngredients = (restaurantId) =>
  prisma.ingredient.findMany({
    where: { restaurantId },
    include: {
      ...withCategory,
      _count: { select: { recipeIngredients: true, suppliers: true } },
    },
    orderBy: { name: "asc" },
  });

export const createIngredient = (restaurantId, data) =>
  prisma.$transaction(async (tx) => {
    const warehouse = await findDefaultWarehouse(tx, restaurantId);
    const { currentStock = 0, ...details } = data;

    await assertCategory(tx, restaurantId, details.categoryId);

    const ingredient = await tx.ingredient.create({
      data: {
        ...details,
        restaurantId,
        currentStock: 0,
        lowStockThreshold: details.lowStockThreshold ?? 0,
      },
    });

    if (currentStock > 0) {
      await changeStock(tx, {
        restaurantId,
        warehouseId: warehouse.id,
        ingredientId: ingredient.id,
        delta: currentStock,
      });

      await tx.stockMovement.create({
        data: {
          restaurantId,
          warehouseId: warehouse.id,
          ingredientId: ingredient.id,
          type: "PURCHASE",
          quantity: currentStock,
          notes: "Initial ingredient stock",
        },
      });
    }

    return tx.ingredient.findUnique({
      where: { id: ingredient.id },
      include: withCategory,
    });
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
    throw httpError(
      "Use the stock adjustment endpoint to change current stock",
      400,
    );
  }

  await assertCategory(prisma, restaurantId, data.categoryId);

  const { currentStock, ...details } = data;

  return prisma.ingredient.update({
    where: { id },
    data: details,
    include: withCategory,
  });
};

export const deleteIngredient = async (restaurantId, id) => {
  const ingredient = await prisma.ingredient.findFirst({
    where: { id, restaurantId },
  });
  if (!ingredient) throw notFound();

  try {
    return await prisma.ingredient.delete({ where: { id } });
  } catch (error) {
    if (error.code === "P2003") {
      throw httpError(
        "This ingredient is used in recipes, purchases or orders. Mark it inactive instead.",
        409,
      );
    }
    throw error;
  }
};

export const adjustStock = (restaurantId, id, data, role) =>
  prisma.$transaction(async (tx) => {
    // Chefs can record consumption and waste, but not add or reset stock
    if (role === "CHEF" && !["USAGE", "WASTE"].includes(data.type)) {
      throw httpError("Chefs can only record usage or waste", 403);
    }

    const ingredient = await tx.ingredient.findFirst({
      where: { id, restaurantId },
    });
    if (!ingredient) throw notFound();

    const warehouse = await findDefaultWarehouse(tx, restaurantId);

    const { movement, ingredient: updated } = await applyMovement(tx, {
      restaurantId,
      warehouseId: warehouse.id,
      ingredientId: id,
      type: data.type,
      quantity: data.quantity,
      notes: data.notes,
    });

    return { ingredient: updated, movement };
  });

export const getStockMovements = async (restaurantId, id) => {
  const ingredient = await prisma.ingredient.findFirst({
    where: { id, restaurantId },
  });
  if (!ingredient) throw notFound();

  return prisma.stockMovement.findMany({
    where: { ingredientId: id, restaurantId },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
};
