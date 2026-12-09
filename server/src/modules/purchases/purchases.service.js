import prisma from "../../config/database.js";
import { serializable } from "../../utils/transaction.js";
import { documentNumber } from "../../utils/documentNumber.js";
import { httpError } from "../../utils/errors.js";
import { changeStock, findDefaultWarehouse } from "../../utils/stock.js";

const toCents = (value) => Math.round(Number(value) * 100);

const purchaseInclude = {
  supplier: true,
  recordedBy: { select: { id: true, name: true } },
  items: { include: { ingredient: true } },
  payments: {
    include: { recordedBy: { select: { id: true, name: true } } },
    orderBy: { paymentDate: "desc" },
  },
  invoiceDocument: { select: { id: true, fileName: true, status: true } },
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
    take: 200,
  });

export const getPurchaseById = async (restaurantId, id) => {
  const purchase = await prisma.purchase.findFirst({
    where: { id, restaurantId },
    include: purchaseInclude,
  });
  if (!purchase) throw httpError("Purchase not found", 404);
  return purchase;
};

export const createPurchase = async (restaurantId, userId, data) => {
  try {
    return await prisma.$transaction(async (tx) => {
      const supplier = await tx.supplier.findFirst({
        where: { id: data.supplierId, restaurantId },
      });
      if (!supplier) throw httpError("Supplier not found", 404);

      const warehouse = await findDefaultWarehouse(tx, restaurantId);

      if (data.invoiceDocumentId) {
        const invoiceDocument = await tx.invoiceDocument.findFirst({
          where: {
            id: data.invoiceDocumentId,
            restaurantId,
            status: "REVIEW",
            purchaseId: null,
          },
        });
        if (!invoiceDocument) {
          throw httpError(
            "Invoice document is invalid, already used, or belongs to another restaurant",
            400,
          );
        }
      }

      const ingredientIds = data.items.map((item) => item.ingredientId);

      const ingredients = await tx.ingredient.findMany({
        where: { id: { in: ingredientIds }, restaurantId },
      });
      if (ingredients.length !== ingredientIds.length) {
        throw httpError("One or more ingredients are invalid", 400);
      }

      const supplierIngredients = await tx.supplierIngredient.findMany({
        where: {
          supplierId: data.supplierId,
          ingredientId: { in: ingredientIds },
        },
      });
      if (supplierIngredients.length !== ingredientIds.length) {
        throw httpError(
          "This supplier is not associated with every selected ingredient",
          400,
        );
      }

      const items = data.items.map((item) => ({
        ingredientId: item.ingredientId,
        quantity: item.quantity,
        unitCost: item.unitCost,
        lineTotal: Number((item.quantity * item.unitCost).toFixed(2)),
      }));

      const totalAmount = Number(
        items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2),
      );

      const purchaseNumber = documentNumber("PUR");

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
          items: { create: items },
        },
        include: purchaseInclude,
      });

      if (data.invoiceDocumentId) {
        await tx.invoiceDocument.update({
          where: { id: data.invoiceDocumentId },
          data: { purchaseId: purchase.id, status: "SAVED" },
        });
      }

      for (const item of items) {
        await changeStock(tx, {
          restaurantId,
          warehouseId: warehouse.id,
          ingredientId: item.ingredientId,
          delta: item.quantity,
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

      return tx.purchase.findUnique({
        where: { id: purchase.id },
        include: purchaseInclude,
      });
    });
  } catch (error) {
    if (error.code === "P2002" && data.invoiceNumber) {
      throw httpError(
        "This invoice number is already recorded for this supplier",
        409,
      );
    }
    throw error;
  }
};

export const recordPurchasePayment = (restaurantId, userId, purchaseId, data) =>
  serializable(async (tx) => {
    const purchase = await tx.purchase.findFirst({
      where: { id: purchaseId, restaurantId },
      include: { payments: true },
    });

    if (!purchase) throw httpError("Purchase not found", 404);

    if (purchase.paymentStatus === "REFUNDED") {
      throw httpError("Cannot record payment for a refunded purchase", 400);
    }

    const totalAmountCents = toCents(purchase.totalAmount);
    const totalPaidCents = purchase.payments.reduce(
      (sum, payment) => sum + toCents(payment.amount),
      0,
    );
    const paymentAmountCents = toCents(data.amount);

    if (paymentAmountCents <= 0) {
      throw httpError("Payment amount must be greater than zero", 400);
    }

    if (totalPaidCents + paymentAmountCents > totalAmountCents) {
      throw httpError("Payment exceeds the outstanding invoice balance", 409);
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

    await tx.purchase.update({
      where: { id: purchaseId },
      data: {
        paymentStatus: getPaymentStatus(
          totalAmountCents,
          totalPaidCents + paymentAmountCents,
        ),
      },
    });

    return tx.purchase.findFirst({
      where: { id: purchaseId, restaurantId },
      include: purchaseInclude,
    });
  });
