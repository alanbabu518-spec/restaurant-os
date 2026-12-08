import prisma from "../../config/database.js";
import { httpError } from "../../utils/errors.js";
import { applyMovement } from "../../utils/stock.js";

const categoryNotFound = () => httpError("Inventory category not found", 404);
const warehouseNotFound = () => httpError("Warehouse not found", 404);

// ---------- Categories ----------
export const getCategories = (restaurantId) =>
  prisma.inventoryCategory.findMany({
    where: { restaurantId },
    include: { _count: { select: { ingredients: true } } },
    orderBy: { name: "asc" },
  });

const assertUniqueCategoryName = async (restaurantId, name, excludeId) => {
  const existing = await prisma.inventoryCategory.findFirst({
    where: {
      restaurantId,
      ...(excludeId && { id: { not: excludeId } }),
      name: { equals: name, mode: "insensitive" },
    },
  });
  if (existing)
    throw httpError("An inventory category with this name already exists", 409);
};

export const createCategory = async (restaurantId, data) => {
  await assertUniqueCategoryName(restaurantId, data.name);
  return prisma.inventoryCategory.create({ data: { ...data, restaurantId } });
};

export const updateCategory = async (restaurantId, id, data) => {
  const category = await prisma.inventoryCategory.findFirst({
    where: { id, restaurantId },
  });
  if (!category) throw categoryNotFound();

  if (data.name) await assertUniqueCategoryName(restaurantId, data.name, id);

  return prisma.inventoryCategory.update({ where: { id }, data });
};

export const deleteCategory = async (restaurantId, id) => {
  const category = await prisma.inventoryCategory.findFirst({
    where: { id, restaurantId },
    include: { _count: { select: { ingredients: true } } },
  });
  if (!category) throw categoryNotFound();

  if (category._count.ingredients > 0) {
    throw httpError(
      "This category cannot be deleted because ingredients are assigned to it",
      409,
    );
  }

  return prisma.inventoryCategory.delete({ where: { id } });
};

// ---------- Warehouses ----------
export const getWarehouses = (restaurantId) =>
  prisma.warehouse.findMany({
    where: { restaurantId },
    include: { _count: { select: { stocks: true } } },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });

export const createWarehouse = (restaurantId, data) =>
  prisma.$transaction(async (tx) => {
    const count = await tx.warehouse.count({ where: { restaurantId } });

    // The first warehouse is always the default
    const makeDefault = Boolean(data.isDefault) || count === 0;

    if (makeDefault) {
      await tx.warehouse.updateMany({
        where: { restaurantId, isDefault: true },
        data: { isDefault: false },
      });
    }

    return tx.warehouse.create({
      data: { ...data, restaurantId, isDefault: makeDefault },
    });
  });

export const updateWarehouse = (restaurantId, id, data) =>
  prisma.$transaction(async (tx) => {
    const warehouse = await tx.warehouse.findFirst({
      where: { id, restaurantId },
    });
    if (!warehouse) throw warehouseNotFound();

    // Unsetting the default would leave the restaurant with none and break all stock operations
    if (warehouse.isDefault && data.isDefault === false) {
      throw httpError(
        "Make another warehouse the default instead of unsetting this one",
        409,
      );
    }

    if (data.isDefault === true) {
      await tx.warehouse.updateMany({
        where: { restaurantId, isDefault: true, id: { not: id } },
        data: { isDefault: false },
      });
    }

    return tx.warehouse.update({ where: { id }, data });
  });

export const deleteWarehouse = (restaurantId, id) =>
  prisma.$transaction(async (tx) => {
    const warehouse = await tx.warehouse.findFirst({
      where: { id, restaurantId },
      include: {
        _count: {
          select: {
            stocks: true,
            movements: true,
            outgoingTransfers: true,
            incomingTransfers: true,
            orderInventoryConsumptions: true,
          },
        },
      },
    });

    if (!warehouse) throw warehouseNotFound();

    if (Object.values(warehouse._count).some((count) => count > 0)) {
      throw httpError(
        "Cannot delete a warehouse that has stock or transaction history",
        409,
      );
    }

    if (warehouse.isDefault) {
      throw httpError(
        "Set another warehouse as default before deleting this warehouse",
        409,
      );
    }

    return tx.warehouse.delete({ where: { id } });
  });

export const getWarehouseStock = async (restaurantId, warehouseId) => {
  const warehouse = await prisma.warehouse.findFirst({
    where: { id: warehouseId, restaurantId },
  });
  if (!warehouse) throw warehouseNotFound();

  return prisma.warehouseStock.findMany({
    where: { warehouseId, restaurantId },
    include: {
      ingredient: {
        select: {
          id: true,
          name: true,
          unit: true,
          lowStockThreshold: true,
          isActive: true,
        },
      },
    },
    orderBy: { ingredient: { name: "asc" } },
  });
};

// ---------- Stock movements ----------
export const recordStockMovement = (restaurantId, data) =>
  prisma.$transaction(async (tx) => {
    const [ingredient, warehouse] = await Promise.all([
      tx.ingredient.findFirst({
        where: { id: data.ingredientId, restaurantId },
      }),
      tx.warehouse.findFirst({ where: { id: data.warehouseId, restaurantId } }),
    ]);

    if (!ingredient) throw httpError("Ingredient not found", 404);
    if (!warehouse) throw warehouseNotFound();

    const {
      movement,
      stock,
      ingredient: updated,
    } = await applyMovement(tx, {
      restaurantId,
      warehouseId: data.warehouseId,
      ingredientId: data.ingredientId,
      type: data.type,
      quantity: data.quantity,
      notes: data.notes,
    });

    return {
      stock: {
        warehouseId: data.warehouseId,
        ingredientId: data.ingredientId,
        quantity: Number(stock?.quantity ?? 0),
      },
      totalIngredientStock: Number(updated.currentStock),
      movement,
    };
  });

export const getWarehouseMovements = async (restaurantId, warehouseId) => {
  const warehouse = await prisma.warehouse.findFirst({
    where: { id: warehouseId, restaurantId },
  });
  if (!warehouse) throw warehouseNotFound();

  return prisma.stockMovement.findMany({
    where: { restaurantId, warehouseId },
    include: { ingredient: { select: { id: true, name: true, unit: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
};

// Threshold 0 means "not tracked", so brand-new items are not flagged
export const getLowStock = async (restaurantId) => {
  const ingredients = await prisma.ingredient.findMany({
    where: { restaurantId, isActive: true, lowStockThreshold: { gt: 0 } },
    include: {
      warehouseStocks: {
        include: { warehouse: { select: { id: true, name: true } } },
      },
    },
    orderBy: { name: "asc" },
  });

  return ingredients
    .map((ingredient) => ({
      id: ingredient.id,
      name: ingredient.name,
      unit: ingredient.unit,
      currentStock: ingredient.warehouseStocks.reduce(
        (sum, s) => sum + Number(s.quantity),
        0,
      ),
      lowStockThreshold: Number(ingredient.lowStockThreshold),
      warehouses: ingredient.warehouseStocks.map((stock) => ({
        warehouseId: stock.warehouseId,
        warehouseName: stock.warehouse.name,
        quantity: Number(stock.quantity),
      })),
    }))
    .filter(
      (ingredient) => ingredient.currentStock <= ingredient.lowStockThreshold,
    );
};
