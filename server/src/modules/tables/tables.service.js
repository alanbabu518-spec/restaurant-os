import prisma from "../../config/database.js";

const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const handlePrismaError = (error) => {
  if (error.code === "P2002") {
    throw createError(
      "This table number already exists in your restaurant",
      409,
    );
  }

  throw error;
};

// CREATE TABLE
export const createTable = async ({
  tableNumber,
  capacity,
  section,
  status,
  restaurantId,
}) => {
  try {
    return await prisma.restaurantTable.create({
      data: {
        tableNumber,
        capacity,
        section,
        status,
        restaurantId,
      },
    });
  } catch (error) {
    handlePrismaError(error);
  }
};

// GET ALL TABLES
export const getAllTables = async (restaurantId) => {
  return prisma.restaurantTable.findMany({
    where: { restaurantId },
    orderBy: { createdAt: "desc" },
  });
};

// GET TABLE BY ID
export const getTableById = async (id, restaurantId) => {
  const table = await prisma.restaurantTable.findFirst({
    where: {
      id,
      restaurantId,
    },
  });

  if (!table) {
    throw createError("Table not found", 404);
  }

  return table;
};

// UPDATE TABLE
export const updateTable = async (id, restaurantId, data) => {
  const existingTable = await prisma.restaurantTable.findFirst({
    where: {
      id,
      restaurantId,
    },
  });

  if (!existingTable) {
    throw createError("Table not found", 404);
  }

  try {
    return await prisma.restaurantTable.update({
      where: { id },
      data,
    });
  } catch (error) {
    handlePrismaError(error);
  }
};

// DELETE TABLE
export const deleteTable = async (id, restaurantId) => {
  const existingTable = await prisma.restaurantTable.findFirst({
    where: {
      id,
      restaurantId,
    },
  });

  if (!existingTable) {
    throw createError("Table not found", 404);
  }

  await prisma.restaurantTable.delete({
    where: { id },
  });

  return {
    message: "Table deleted successfully",
  };
};
