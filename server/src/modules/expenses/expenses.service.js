import prisma from "../../config/database.js";

const notFound = () =>
  Object.assign(new Error("Expense not found"), { statusCode: 404 });

export const getExpenses = (restaurantId) =>
  prisma.expense.findMany({
    where: { restaurantId },
    include: {
      recordedBy: { select: { id: true, name: true } },
    },
    orderBy: { expenseDate: "desc" },
  });

export const createExpense = (restaurantId, userId, data) =>
  prisma.expense.create({
    data: {
      ...data,
      restaurantId,
      recordedById: userId,
      expenseDate: data.expenseDate ?? new Date(),
      notes: data.notes || null,
    },
    include: {
      recordedBy: { select: { id: true, name: true } },
    },
  });

export const updateExpense = async (restaurantId, id, data) => {
  const expense = await prisma.expense.findFirst({
    where: { id, restaurantId },
  });

  if (!expense) throw notFound();

  return prisma.expense.update({
    where: { id },
    data,
    include: {
      recordedBy: { select: { id: true, name: true } },
    },
  });
};

export const deleteExpense = async (restaurantId, id) => {
  const expense = await prisma.expense.findFirst({
    where: { id, restaurantId },
  });

  if (!expense) throw notFound();

  return prisma.expense.delete({ where: { id } });
};
