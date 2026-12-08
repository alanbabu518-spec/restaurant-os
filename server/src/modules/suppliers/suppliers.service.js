import prisma from "../../config/database.js";

const notFound = () =>
  Object.assign(new Error("Supplier not found"), { statusCode: 404 });

export const getSuppliers = (restaurantId) =>
  prisma.supplier.findMany({
    where: { restaurantId },
    include: {
      ingredients: {
        include: { ingredient: true },
      },
    },
    orderBy: { name: "asc" },
  });

export const createSupplier = (restaurantId, data) =>
  prisma.supplier.create({
    data: { ...data, restaurantId, email: data.email || null },
  });

export const updateSupplier = async (restaurantId, id, data) => {
  const supplier = await prisma.supplier.findFirst({
    where: { id, restaurantId },
  });

  if (!supplier) throw notFound();

  return prisma.supplier.update({
    where: { id },
    data: { ...data, email: data.email === "" ? null : data.email },
  });
};

export const deleteSupplier = async (restaurantId, id) => {
  const supplier = await prisma.supplier.findFirst({
    where: { id, restaurantId },
  });

  if (!supplier) throw notFound();

  return prisma.supplier.delete({ where: { id } });
};

export const addSupplierIngredient = async (restaurantId, supplierId, data) => {
  const supplier = await prisma.supplier.findFirst({
    where: { id: supplierId, restaurantId },
  });

  if (!supplier) throw notFound();

  const ingredient = await prisma.ingredient.findFirst({
    where: { id: data.ingredientId, restaurantId },
  });

  if (!ingredient) {
    throw Object.assign(new Error("Ingredient not found"), { statusCode: 404 });
  }

  return prisma.supplierIngredient.create({
    data: {
      supplierId,
      ingredientId: data.ingredientId,
      unitCost: data.unitCost,
      supplierProductCode: data.supplierProductCode,
    },
    include: { ingredient: true, supplier: true },
  });
};

export const removeSupplierIngredient = async (
  restaurantId,
  supplierId,
  ingredientId,
) => {
  const supplier = await prisma.supplier.findFirst({
    where: { id: supplierId, restaurantId },
  });

  if (!supplier) throw notFound();

  const relation = await prisma.supplierIngredient.findFirst({
    where: {
      supplierId,
      ingredientId,
      ingredient: { restaurantId },
    },
  });

  if (!relation) {
    throw Object.assign(
      new Error("Supplier ingredient association not found"),
      { statusCode: 404 },
    );
  }

  return prisma.supplierIngredient.delete({
    where: { id: relation.id },
  });
};
