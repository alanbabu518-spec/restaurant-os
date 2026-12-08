import prisma from "../../config/database.js";

const notFound = () =>
  Object.assign(new Error("Inventory category not found"), {
    statusCode: 404,
  });

const conflict = (message) =>
  Object.assign(new Error(message), { statusCode: 409 });

export const getCategories = (restaurantId) =>
  prisma.inventoryCategory.findMany({
    where: { restaurantId },
    include: {
      _count: {
        select: { ingredients: true },
      },
    },
    orderBy: { name: "asc" },
  });

export const createCategory = async (restaurantId, data) => {
  const existing = await prisma.inventoryCategory.findFirst({
    where: {
      restaurantId,
      name: { equals: data.name, mode: "insensitive" },
    },
  });

  if (existing) {
    throw conflict("An inventory category with this name already exists");
  }

  return prisma.inventoryCategory.create({
    data: {
      ...data,
      restaurantId,
    },
  });
};

export const updateCategory = async (restaurantId, id, data) => {
  const category = await prisma.inventoryCategory.findFirst({
    where: { id, restaurantId },
  });

  if (!category) throw notFound();

  if (data.name) {
    const existing = await prisma.inventoryCategory.findFirst({
      where: {
        restaurantId,
        id: { not: id },
        name: { equals: data.name, mode: "insensitive" },
      },
    });

    if (existing) {
      throw conflict("An inventory category with this name already exists");
    }
  }

  return prisma.inventoryCategory.update({
    where: { id },
    data,
  });
};

export const deleteCategory = async (restaurantId, id) => {
  const category = await prisma.inventoryCategory.findFirst({
    where: { id, restaurantId },
    include: {
      _count: {
        select: { ingredients: true },
      },
    },
  });

  if (!category) throw notFound();

  if (category._count.ingredients > 0) {
    throw conflict(
      "This category cannot be deleted because ingredients are assigned to it",
    );
  }

  return prisma.inventoryCategory.delete({
    where: { id },
  });
};

const warehouseNotFound = () =>
  Object.assign(new Error("Warehouse not found"), { statusCode: 404 });

export const getWarehouses = (restaurantId) =>
  prisma.warehouse.findMany({
    where: { restaurantId },
    include: {
      _count: {
        select: { stocks: true },
      },
    },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });

export const createWarehouse = async (restaurantId, data) =>
  prisma.$transaction(async (tx) => {
    if (data.isDefault) {
      await tx.warehouse.updateMany({
        where: { restaurantId, isDefault: true },
        data: { isDefault: false },
      });
    }

    return tx.warehouse.create({
      data: {
        ...data,
        restaurantId,
        isDefault: data.isDefault ?? false,
      },
    });
  });

export const updateWarehouse = async (restaurantId, id, data) =>
  prisma.$transaction(async (tx) => {
    const warehouse = await tx.warehouse.findFirst({
      where: { id, restaurantId },
    });

    if (!warehouse) throw warehouseNotFound();

    if (data.isDefault === true) {
      await tx.warehouse.updateMany({
        where: { restaurantId, isDefault: true, id: { not: id } },
        data: { isDefault: false },
      });
    }

    return tx.warehouse.update({
      where: { id },
      data,
    });
  });

export const deleteWarehouse = async (restaurantId, id) =>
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

    const usage = warehouse._count;

    if (
      usage.stocks > 0 ||
      usage.movements > 0 ||
      usage.outgoingTransfers > 0 ||
      usage.incomingTransfers > 0 ||
      usage.orderInventoryConsumptions > 0
    ) {
      throw Object.assign(
        new Error(
          "Cannot delete a warehouse that has stock or transaction history",
        ),
        { statusCode: 409 },
      );
    }

    if (warehouse.isDefault) {
      throw Object.assign(
        new Error(
          "Set another warehouse as default before deleting this warehouse",
        ),
        { statusCode: 409 },
      );
    }

    return tx.warehouse.delete({
      where: { id },
    });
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

export const recordStockMovement = async (restaurantId, data) =>
  prisma.$transaction(async (tx) => {
    const [ingredient, warehouse] = await Promise.all([
      tx.ingredient.findFirst({
        where: { id: data.ingredientId, restaurantId },
      }),
      tx.warehouse.findFirst({
        where: { id: data.warehouseId, restaurantId },
      }),
    ]);

    if (!ingredient) {
      throw Object.assign(new Error("Ingredient not found"), {
        statusCode: 404,
      });
    }

    if (!warehouse) throw warehouseNotFound();

    const existingStock = await tx.warehouseStock.findUnique({
      where: {
        warehouseId_ingredientId: {
          warehouseId: data.warehouseId,
          ingredientId: data.ingredientId,
        },
      },
    });

    const currentStock = Number(existingStock?.quantity ?? 0);
    const quantity = Number(data.quantity);

    let nextStock;

    if (data.type === "PURCHASE" || data.type === "RETURN") {
      nextStock = currentStock + quantity;
    } else if (data.type === "USAGE" || data.type === "WASTE") {
      nextStock = currentStock - quantity;
    } else {
      nextStock = quantity;
    }

    if (nextStock < 0) {
      throw Object.assign(new Error("Insufficient warehouse stock"), {
        statusCode: 400,
      });
    }

    await tx.warehouseStock.upsert({
      where: {
        warehouseId_ingredientId: {
          warehouseId: data.warehouseId,
          ingredientId: data.ingredientId,
        },
      },
      create: {
        restaurantId,
        warehouseId: data.warehouseId,
        ingredientId: data.ingredientId,
        quantity: nextStock,
      },
      update: {
        quantity: nextStock,
      },
    });

    const aggregate = await tx.warehouseStock.aggregate({
      where: {
        restaurantId,
        ingredientId: data.ingredientId,
      },
      _sum: { quantity: true },
    });

    const totalStock = Number(aggregate._sum.quantity ?? 0);

    await tx.ingredient.update({
      where: { id: data.ingredientId },
      data: { currentStock: totalStock },
    });

    const movement = await tx.stockMovement.create({
      data: {
        restaurantId,
        ingredientId: data.ingredientId,
        warehouseId: data.warehouseId,
        type: data.type,
        quantity,
        notes: data.notes,
      },
    });

    return {
      stock: {
        warehouseId: data.warehouseId,
        ingredientId: data.ingredientId,
        quantity: nextStock,
      },
      totalIngredientStock: totalStock,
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
    include: {
      ingredient: {
        select: { id: true, name: true, unit: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
};

export const getLowStock = async (restaurantId) => {
  const ingredients = await prisma.ingredient.findMany({
    where: {
      restaurantId,
      isActive: true,
    },
    include: {
      warehouseStocks: {
        include: {
          warehouse: {
            select: { id: true, name: true },
          },
        },
      },
    },
    orderBy: { name: "asc" },
  });

  return ingredients
    .map((ingredient) => {
      const totalStock = ingredient.warehouseStocks.reduce(
        (sum, stock) => sum + Number(stock.quantity),
        0,
      );

      return {
        id: ingredient.id,
        name: ingredient.name,
        unit: ingredient.unit,
        currentStock: totalStock,
        lowStockThreshold: Number(ingredient.lowStockThreshold),
        warehouses: ingredient.warehouseStocks.map((stock) => ({
          warehouseId: stock.warehouseId,
          warehouseName: stock.warehouse.name,
          quantity: Number(stock.quantity),
        })),
      };
    })
    .filter(
      (ingredient) => ingredient.currentStock <= ingredient.lowStockThreshold,
    );
};
