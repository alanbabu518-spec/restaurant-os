import prisma from "../../config/database.js";

export const getCategories = (restaurantId) =>
  prisma.menuCategory.findMany({
    where: { restaurantId },
    include: { _count: { select: { menuItems: true } } },
    orderBy: { name: "asc" },
  });

export const createCategory = (restaurantId, data) =>
  prisma.menuCategory.create({
    data: { ...data, restaurantId },
  });

export const updateCategory = async (restaurantId, id, data) => {
  const category = await prisma.menuCategory.findFirst({
    where: { id, restaurantId },
  });

  if (!category)
    throw Object.assign(new Error("Category not found"), { statusCode: 404 });

  return prisma.menuCategory.update({
    where: { id },
    data,
  });
};

export const deleteCategory = async (restaurantId, id) => {
  const category = await prisma.menuCategory.findFirst({
    where: { id, restaurantId },
  });

  if (!category)
    throw Object.assign(new Error("Category not found"), { statusCode: 404 });

  return prisma.menuCategory.delete({ where: { id } });
};

export const getMenuItems = (restaurantId) =>
  prisma.menuItem.findMany({
    where: { restaurantId },
    include: { category: true },
    orderBy: { createdAt: "desc" },
  });

export const createMenuItem = async (restaurantId, data) => {
  if (data.categoryId) {
    const category = await prisma.menuCategory.findFirst({
      where: { id: data.categoryId, restaurantId },
    });

    if (!category)
      throw Object.assign(new Error("Invalid category"), { statusCode: 400 });
  }

  return prisma.menuItem.create({
    data: {
      ...data,
      restaurantId,
      price: data.price,
      imageUrl: data.imageUrl || null,
    },
    include: { category: true },
  });
};

export const updateMenuItem = async (restaurantId, id, data) => {
  const item = await prisma.menuItem.findFirst({
    where: { id, restaurantId },
  });

  if (!item)
    throw Object.assign(new Error("Menu item not found"), { statusCode: 404 });

  if (data.categoryId) {
    const category = await prisma.menuCategory.findFirst({
      where: { id: data.categoryId, restaurantId },
    });

    if (!category)
      throw Object.assign(new Error("Invalid category"), { statusCode: 400 });
  }

  return prisma.menuItem.update({
    where: { id },
    data: {
      ...data,
      imageUrl: data.imageUrl === "" ? null : data.imageUrl,
    },
    include: { category: true },
  });
};

export const deleteMenuItem = async (restaurantId, id) => {
  const item = await prisma.menuItem.findFirst({
    where: { id, restaurantId },
  });

  if (!item) {
    throw Object.assign(new Error("Menu item not found"), {
      statusCode: 404,
    });
  }

  return prisma.menuItem.update({
    where: { id },
    data: { isAvailable: false },
  });
};
