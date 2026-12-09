import prisma from "../../config/database.js";
import { serializable } from "../../utils/transaction.js";
import { documentNumber } from "../../utils/documentNumber.js";
import { httpError } from "../../utils/errors.js";
import { changeStock, findDefaultWarehouse } from "../../utils/stock.js";

const toCents = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    throw httpError("Invalid monetary amount", 400);
  }
  return Math.round(number * 100);
};

const fromCents = (value) => Number((value / 100).toFixed(2));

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

  if (!purchase) {
    throw httpError("Purchase not found", 404);
  }

  return purchase;
};

export const createPurchase = async (restaurantId, userId, data) => {
  if (!Array.isArray(data.items) || data.items.length === 0) {
    throw httpError(
      "Add at least one ingredient item to create an inventory purchase",
      400,
    );
  }

  try {
    return await prisma.$transaction(
      async (tx) => {
        const supplier = await tx.supplier.findFirst({
          where: {
            id: data.supplierId,
            restaurantId,
          },
        });

        if (!supplier) {
          throw httpError("Supplier not found", 404);
        }

        const warehouse = await findDefaultWarehouse(tx, restaurantId);

        if (!warehouse) {
          throw httpError("No default warehouse is configured", 400);
        }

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

        // Validate item IDs and prevent duplicate ingredient entries.
        const ingredientIds = data.items.map((item) => item.ingredientId);

        if (
          ingredientIds.some((id) => !id) ||
          new Set(ingredientIds).size !== ingredientIds.length
        ) {
          throw httpError(
            "Each purchase item must have a unique valid ingredient",
            400,
          );
        }

        const ingredients = await tx.ingredient.findMany({
          where: {
            id: { in: ingredientIds },
            restaurantId,
          },
          select: { id: true },
        });

        if (ingredients.length !== ingredientIds.length) {
          throw httpError("One or more ingredients are invalid", 400);
        }

        const supplierIngredients = await tx.supplierIngredient.findMany({
          where: {
            supplierId: data.supplierId,
            ingredientId: { in: ingredientIds },
          },
          select: { ingredientId: true },
        });

        const associatedIds = new Set(
          supplierIngredients.map((item) => item.ingredientId),
        );

        // A reviewed invoice is proof the supplier sells these items,
        // so create any missing supplier-ingredient links in one query.
        const missingLinkIds = ingredientIds.filter(
          (id) => !associatedIds.has(id),
        );

        if (missingLinkIds.length > 0) {
          await tx.supplierIngredient.createMany({
            data: missingLinkIds.map((ingredientId) => ({
              supplierId: data.supplierId,
              ingredientId,
            })),
            skipDuplicates: true,
          });
        }

        const items = data.items.map((item) => {
          const quantity = Number(item.quantity);
          const unitCostCents = toCents(item.unitCost);

          if (!Number.isFinite(quantity) || quantity <= 0) {
            throw httpError("Purchase quantity must be greater than zero", 400);
          }

          if (unitCostCents < 0) {
            throw httpError("Unit cost cannot be negative", 400);
          }

          const lineTotalCents = Math.round(quantity * unitCostCents);

          return {
            ingredientId: item.ingredientId,
            quantity,
            unitCost: fromCents(unitCostCents),
            lineTotal: fromCents(lineTotalCents),
          };
        });

        // The server always calculates the payable total:
        // total = sum of item lines + tax.
        // A client-supplied total is never trusted, so tax is counted once.
        // Item unit costs stay pre-tax, so stock valuation is not inflated.
        const subtotalCents = items.reduce(
          (sum, item) => sum + toCents(item.lineTotal),
          0,
        );

        const taxCents = toCents(data.taxAmount ?? 0);

        if (taxCents < 0) {
          throw httpError("Tax amount cannot be negative", 400);
        }

        const totalAmount = fromCents(subtotalCents + taxCents);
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
            // Optional: after adding these columns to the Prisma schema
            // and running a migration, uncomment to store the breakdown.
            // subtotalAmount: fromCents(subtotalCents),
            // taxAmount: fromCents(taxCents),
            totalAmount,
            items: {
              create: items,
            },
          },
          include: purchaseInclude,
        });

        if (data.invoiceDocumentId) {
          await tx.invoiceDocument.update({
            where: { id: data.invoiceDocumentId },
            data: {
              purchaseId: purchase.id,
              status: "SAVED",
            },
          });
        }

        // Update stock and record stock movements atomically.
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
      },
      {
        maxWait: 10000,
        timeout: 30000,
      },
    );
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
      where: {
        id: purchaseId,
        restaurantId,
      },
      include: {
        payments: true,
      },
    });

    if (!purchase) {
      throw httpError("Purchase not found", 404);
    }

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
        amount: fromCents(paymentAmountCents).toFixed(2),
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
      where: {
        id: purchaseId,
        restaurantId,
      },
      include: purchaseInclude,
    });
  });
