import ExcelJS from "exceljs";
import prisma from "../../config/database.js";
import { httpError } from "../../utils/errors.js";

const AI_SERVICE_URL = (
  process.env.AI_SERVICE_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

export const extractAndStoreInvoice = async (restaurantId, userId, file) => {
  if (!process.env.AI_SERVICE_TOKEN) {
    throw httpError("AI invoice service is not configured.", 503);
  }

  const form = new FormData();
  form.append(
    "file",
    new Blob([file.buffer], { type: file.mimetype }),
    file.originalname,
  );

  let response;
  try {
    response = await fetch(`${AI_SERVICE_URL}/api/v1/invoices/extract`, {
      method: "POST",
      headers: { "X-Internal-Token": process.env.AI_SERVICE_TOKEN },
      body: form,
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw httpError(
      "AI service is unavailable. Start the FastAPI service and retry.",
      503,
    );
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success || !result.data) {
    throw httpError(
      result.detail ||
        result.message ||
        "Invoice OCR could not process this file.",
      response.status === 401 ? 503 : 422,
    );
  }

  const document = await prisma.invoiceDocument.create({
    data: {
      restaurantId,
      uploadedById: userId,
      fileName: (file.originalname || "supplier-invoice")
        .replace(/^.*[\\/]/, "")
        .replace(/[\r\n"]/g, "_")
        .slice(0, 255),
      mimeType: file.mimetype,
      fileData: file.buffer,
      extractedData: result.data,
      rawText: result.data.raw_text || null,
      status: "REVIEW",
    },
    select: {
      id: true,
      fileName: true,
      status: true,
      createdAt: true,
    },
  });

  const extraction = { ...result.data };
  delete extraction.raw_text;
  return {
    documentId: document.id,
    fileName: document.fileName,
    status: document.status,
    extraction,
  };
};

export const getInvoiceDocument = async (restaurantId, id) => {
  const document = await prisma.invoiceDocument.findFirst({
    where: { id, restaurantId },
    select: { fileName: true, mimeType: true, fileData: true },
  });
  if (!document) throw httpError("Invoice document not found.", 404);
  return document;
};

export const buildExpenseRegister = async (restaurantId) => {
  const [purchases, expenses] = await Promise.all([
    prisma.purchase.findMany({
      where: { restaurantId },
      include: {
        supplier: { select: { name: true } },
        items: {
          include: { ingredient: { select: { name: true, unit: true } } },
        },
        payments: { select: { amount: true } },
        invoiceDocument: { select: { extractedData: true } },
      },
      orderBy: { purchaseDate: "asc" },
    }),
    prisma.expense.findMany({
      where: { restaurantId },
      include: { recordedBy: { select: { name: true } } },
      orderBy: { expenseDate: "asc" },
    }),
  ]);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "RestaurantOS";
  workbook.created = new Date();

  const invoiceSheet = workbook.addWorksheet("Supplier Invoices");
  invoiceSheet.columns = [
    { header: "Purchase Number", key: "purchaseNumber", width: 20 },
    { header: "Invoice Number", key: "invoiceNumber", width: 20 },
    { header: "Supplier", key: "supplier", width: 26 },
    { header: "Invoice Date", key: "invoiceDate", width: 16 },
    { header: "Due Date", key: "dueDate", width: 16 },
    { header: "Ingredient", key: "ingredient", width: 25 },
    { header: "Quantity", key: "quantity", width: 14 },
    { header: "Unit", key: "unit", width: 12 },
    { header: "Unit Cost (INR)", key: "unitCost", width: 18 },
    { header: "Line Total (INR)", key: "lineTotal", width: 18 },
    { header: "Taxable Amount (INR)", key: "subtotal", width: 21 },
    { header: "Tax Amount (INR)", key: "taxAmount", width: 18 },
    { header: "Invoice Total (INR)", key: "invoiceTotal", width: 20 },
    { header: "Paid (INR)", key: "paid", width: 16 },
    { header: "Payment Status", key: "paymentStatus", width: 18 },
  ];
  invoiceSheet.getRow(1).font = { bold: true };
  for (const purchase of purchases) {
    const paid = purchase.payments.reduce(
      (sum, payment) => sum + Number(payment.amount),
      0,
    );
    const ocr = purchase.invoiceDocument?.extractedData || {};
    if (!purchase.items.length) {
      invoiceSheet.addRow({
        purchaseNumber: purchase.purchaseNumber,
        invoiceNumber: purchase.invoiceNumber || "",
        supplier: purchase.supplier.name,
        invoiceDate: purchase.invoiceDate,
        dueDate: purchase.dueDate,
        subtotal: ocr.subtotal ?? null,
        taxAmount: ocr.tax_amount ?? null,
        invoiceTotal: Number(purchase.totalAmount),
        paid,
        paymentStatus: purchase.paymentStatus,
      });
    }
    for (const item of purchase.items) {
      invoiceSheet.addRow({
        purchaseNumber: purchase.purchaseNumber,
        invoiceNumber: purchase.invoiceNumber || "",
        supplier: purchase.supplier.name,
        invoiceDate: purchase.invoiceDate,
        dueDate: purchase.dueDate,
        ingredient: item.ingredient.name,
        quantity: Number(item.quantity),
        unit: item.ingredient.unit,
        unitCost: Number(item.unitCost),
        lineTotal: Number(item.lineTotal),
        subtotal: ocr.subtotal ?? null,
        taxAmount: ocr.tax_amount ?? null,
        invoiceTotal: Number(purchase.totalAmount),
        paid,
        paymentStatus: purchase.paymentStatus,
      });
    }
  }
  invoiceSheet.autoFilter = { from: "A1", to: "O1" };
  invoiceSheet.views = [{ state: "frozen", ySplit: 1 }];

  const expenseSheet = workbook.addWorksheet("Operating Expenses");
  expenseSheet.columns = [
    { header: "Date", key: "date", width: 16 },
    { header: "Title", key: "title", width: 30 },
    { header: "Category", key: "category", width: 20 },
    { header: "Amount (INR)", key: "amount", width: 18 },
    { header: "Notes", key: "notes", width: 40 },
    { header: "Recorded By", key: "recordedBy", width: 24 },
  ];
  expenseSheet.getRow(1).font = { bold: true };
  for (const expense of expenses) {
    expenseSheet.addRow({
      date: expense.expenseDate,
      title: expense.title,
      category: expense.category,
      amount: Number(expense.amount),
      notes: expense.notes || "",
      recordedBy: expense.recordedBy?.name || "",
    });
  }
  expenseSheet.autoFilter = { from: "A1", to: "F1" };
  expenseSheet.views = [{ state: "frozen", ySplit: 1 }];

  return Buffer.from(await workbook.xlsx.writeBuffer());
};
