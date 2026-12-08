import { httpError } from "./errors.js";

const round3 = (value) => Math.round(Number(value) * 1000) / 1000;

const stockKey = (warehouseId, ingredientId) => ({
  warehouseId_ingredientId: { warehouseId, ingredientId },
});

export const findDefaultWarehouse = async (tx, restaurantId) => {
  const warehouse = await tx.warehouse.findFirst({
    where: { restaurantId, isDefault: true, isActive: true },
  });
  if (!warehouse) throw httpError("No active default warehouse found", 400);
  return warehouse;
};

// Atomic signed change. Uses increment/decrement (not read-then-write) so concurrent
// requests cannot overwrite each other, and the decrement is guarded against going negative.
export const changeStock = async (
  tx,
  { restaurantId, warehouseId, ingredientId, delta },
) => {
  const change = round3(delta);
  if (change === 0) return;

  await tx.warehouseStock.upsert({
    where: stockKey(warehouseId, ingredientId),
    create: { restaurantId, warehouseId, ingredientId, quantity: 0 },
    update: {},
  });

  if (change < 0) {
    const result = await tx.warehouseStock.updateMany({
      where: { warehouseId, ingredientId, quantity: { gte: -change } },
      data: { quantity: { decrement: -change } },
    });
    if (result.count !== 1)
      throw httpError("Insufficient warehouse stock", 400);
  } else {
    await tx.warehouseStock.update({
      where: stockKey(warehouseId, ingredientId),
      data: { quantity: { increment: change } },
    });
  }

  await tx.ingredient.update({
    where: { id: ingredientId },
    data: { currentStock: { increment: change } },
  });
};

// ADJUSTMENT = "set stock to X". Row is locked, then the real difference is applied.
export const setStock = async (
  tx,
  { restaurantId, warehouseId, ingredientId, target },
) => {
  await tx.warehouseStock.upsert({
    where: stockKey(warehouseId, ingredientId),
    create: { restaurantId, warehouseId, ingredientId, quantity: 0 },
    update: {},
  });

  const rows = await tx.$queryRaw`
    SELECT "quantity" FROM "WarehouseStock"
    WHERE "warehouseId" = ${warehouseId} AND "ingredientId" = ${ingredientId}
    FOR UPDATE`;

  const delta = round3(Number(target) - Number(rows[0]?.quantity ?? 0));
  await changeStock(tx, { restaurantId, warehouseId, ingredientId, delta });
  return delta;
};

// One shared implementation for every manual stock movement
export const applyMovement = async (
  tx,
  { restaurantId, warehouseId, ingredientId, type, quantity, notes },
) => {
  const base = { restaurantId, warehouseId, ingredientId };
  let logged = Number(quantity);

  if (type === "PURCHASE" || type === "RETURN") {
    await changeStock(tx, { ...base, delta: logged });
  } else if (type === "USAGE" || type === "WASTE") {
    await changeStock(tx, { ...base, delta: -logged });
  } else {
    // Log the real change, not the absolute target
    logged = await setStock(tx, { ...base, target: quantity });
    notes = [`Adjusted to ${quantity}`, notes].filter(Boolean).join(" - ");
  }

  const movement = await tx.stockMovement.create({
    data: {
      restaurantId,
      ingredientId,
      warehouseId,
      type,
      quantity: logged,
      notes,
    },
  });

  const [stock, ingredient] = await Promise.all([
    tx.warehouseStock.findUnique({
      where: stockKey(warehouseId, ingredientId),
    }),
    tx.ingredient.findUnique({ where: { id: ingredientId } }),
  ]);

  return { movement, stock, ingredient };
};
