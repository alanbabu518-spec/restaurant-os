import prisma from "../../config/database.js";

const notFound = (message) =>
  Object.assign(new Error(message), { statusCode: 404 });

const badRequest = (message) =>
  Object.assign(new Error(message), { statusCode: 400 });

const conflict = (message) =>
  Object.assign(new Error(message), { statusCode: 409 });

const toCents = (value) => Math.round(Number(value) * 100);

const purchaseInclude = {
  supplier: true,
  recordedBy: {
    select: { id: true, name: true },
  },
  items: {
    include: {
      ingredient: true,
    },
  },
  payments: {
    include: {
      recordedBy: {
        select: { id: true, name: true },
      },
    },
    orderBy: {
      paymentDate: "desc",
    },
  },
};

const getPaymentStatus = (totalAmount, totalPaid) => {
  if (totalPaid <= 0) return "PENDING";
  if (totalPaid >= totalAmount) return "PAID";
  return "PARTIALLY_PAID";
};

export const getPurchases = (restaurantId) =>
  prisma.purchase.findMany({
    where: { restaurantId },
    include: purchaseInclude,
    orderBy: { purchaseDate: "desc" },
  });

export const getPurchaseById = async (restaurantId, id) => {
  const purchase = await prisma.purchase.findFirst({
    where: { id, restaurantId },
    include: purchaseInclude,
  });

  if (!purchase) throw notFound("Purchase not found");

  return purchase;
};

export const createPurchase = async (restaurantId, userId, data) => {
  return prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.findFirst({
      where: {
        id: data.supplierId,
        restaurantId,
      },
    });

    if (!supplier) throw notFound("Supplier not found");

    const ingredientIds = data.items.map((item) => item.ingredientId);

    const ingredients = await tx.ingredient.findMany({
      where: {
        id: { in: ingredientIds },
        restaurantId,
      },
    });

    if (ingredients.length !== ingredientIds.length) {
      throw badRequest("One or more ingredients are invalid");
    }

    const supplierIngredients = await tx.supplierIngredient.findMany({
      where: {
        supplierId: data.supplierId,
        ingredientId: { in: ingredientIds },
      },
    });

    if (supplierIngredients.length !== ingredientIds.length) {
      throw badRequest(
        "This supplier is not associated with every selected ingredient",
      );
    }

    const items = data.items.map((item) => {
      const lineTotal = Number((item.quantity * item.unitCost).toFixed(2));

      return {
        ingredientId: item.ingredientId,
        quantity: item.quantity,
        unitCost: item.unitCost,
        lineTotal,
      };
    });

    const totalAmount = Number(
      items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2),
    );

    const purchaseNumber = `PUR-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const purchase = await tx.purchase.create({
      data: {
        purchaseNumber,
        restaurantId,
        supplierId: data.supplierId,
        recordedById: userId,
        purchaseDate: data.purchaseDate ?? new Date(),

        invoiceNumber: data.invoiceNumber || null,
        invoiceDate: data.invoiceDate ?? null,
        dueDate: data.dueDate ?? null,
        invoiceDocumentUrl: data.invoiceDocumentUrl || null,

        paymentStatus: "PENDING",
        notes: data.notes || null,
        totalAmount,
        items: {
          create: items,
        },
      },
      include: purchaseInclude,
    });

    const warehouse = await tx.warehouse.findFirst({
      where: { restaurantId, isDefault: true, isActive: true },
    });

    if (!warehouse) {
      throw badRequest("No active default warehouse found");
    }

    for (const item of items) {
      const existing = await tx.warehouseStock.findUnique({
        where: {
          warehouseId_ingredientId: {
            warehouseId: warehouse.id,
            ingredientId: item.ingredientId,
          },
        },
      });

      const nextWarehouseStock =
        Number(existing?.quantity ?? 0) + item.quantity;

      await tx.warehouseStock.upsert({
        where: {
          warehouseId_ingredientId: {
            warehouseId: warehouse.id,
            ingredientId: item.ingredientId,
          },
        },
        create: {
          restaurantId,
          warehouseId: warehouse.id,
          ingredientId: item.ingredientId,
          quantity: nextWarehouseStock,
        },
        update: { quantity: nextWarehouseStock },
      });

      const aggregate = await tx.warehouseStock.aggregate({
        where: {
          restaurantId,
          ingredientId: item.ingredientId,
        },
        _sum: { quantity: true },
      });

      await tx.ingredient.update({
        where: { id: item.ingredientId },
        data: {
          currentStock: Number(aggregate._sum.quantity ?? 0),
        },
      });

      await tx.stockMovement.create({
        data: {
          ingredientId: item.ingredientId,
          restaurantId,
          warehouseId: warehouse.id,
          type: "PURCHASE",
          quantity: item.quantity,
          notes: `Supplier invoice ${purchaseNumber}`,
        },
      });
    }

    return purchase;
  });
};

export const recordPurchasePayment = async (
  restaurantId,
  userId,
  purchaseId,
  data,
) => {
  return prisma.$transaction(
    async (tx) => {
      const purchase = await tx.purchase.findFirst({
        where: {
          id: purchaseId,
          restaurantId,
        },
        include: {
          payments: true,
        },
      });

      if (!purchase) throw notFound("Purchase not found");

      if (purchase.paymentStatus === "REFUNDED") {
        throw badRequest("Cannot record payment for a refunded purchase");
      }

      const totalAmountCents = toCents(purchase.totalAmount);

      const totalPaidCents = purchase.payments.reduce(
        (sum, payment) => sum + toCents(payment.amount),
        0,
      );

      const paymentAmountCents = toCents(data.amount);

      if (paymentAmountCents <= 0) {
        throw badRequest("Payment amount must be greater than zero");
      }

      if (totalPaidCents + paymentAmountCents > totalAmountCents) {
        throw conflict("Payment exceeds the outstanding invoice balance");
      }

      await tx.purchasePayment.create({
        data: {
          purchaseId,
          restaurantId,
          recordedById: userId,
          amount: (paymentAmountCents / 100).toFixed(2),
          paymentDate: data.paymentDate ?? new Date(),
          paymentMethod: data.paymentMethod,
          reference: data.reference || null,
          notes: data.notes || null,
        },
      });

      const newTotalPaidCents = totalPaidCents + paymentAmountCents;

      await tx.purchase.update({
        where: { id: purchaseId },
        data: {
          paymentStatus: getPaymentStatus(totalAmountCents, newTotalPaidCents),
        },
      });

      return tx.purchase.findFirst({
        where: {
          id: purchaseId,
          restaurantId,
        },
        include: purchaseInclude,
      });
    },
    {
      isolationLevel: "Serializable",
    },
  );
};
