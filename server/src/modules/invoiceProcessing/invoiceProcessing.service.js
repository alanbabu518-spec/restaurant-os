import ExcelJS from "exceljs";
import prisma from "../../config/database.js";
import { httpError } from "../../utils/errors.js";

const AI_SERVICE_URL = (
  process.env.AI_SERVICE_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

const getValue = (data, ...keys) => {
  for (const key of keys) {
    const value = data?.[key];

    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }

  return null;
};

const toExcelDate = (value) => {
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? String(value) : date;
};

const toExcelNumber = (value) => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
};

const formatHeader = (sheet) => {
  const header = sheet.getRow(1);

  header.font = {
    bold: true,
    color: { argb: "FFFFFFFF" },
  };

  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFEA580C" },
  };

  header.alignment = {
    vertical: "middle",
    wrapText: true,
  };

  header.height = 30;

  sheet.views = [{ state: "frozen", ySplit: 1 }];
};

const addFilters = (sheet) => {
  if (sheet.rowCount > 1) {
    sheet.autoFilter = {
      from: "A1",
      to: `${sheet.getColumn(sheet.columnCount).letter}1`,
    };
  }
};

export const extractAndStoreInvoice = async (restaurantId, userId, file) => {
  if (!process.env.AI_SERVICE_TOKEN) {
    throw httpError("AI invoice service is not configured.", 503);
  }

  if (!file?.buffer || !file.mimetype) {
    throw httpError("Invalid invoice file.", 400);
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
      headers: {
        "X-Internal-Token": process.env.AI_SERVICE_TOKEN,
      },
      body: form,
      signal: AbortSignal.timeout(180000),
    });
  } catch (error) {
    console.error("AI invoice service request failed:", error);

    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw httpError("Invoice extraction timed out. Please try again.", 504);
    }

    throw httpError(
      "AI service is unavailable. Check the FastAPI service.",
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
    where: {
      id,
      restaurantId,
    },
    select: {
      fileName: true,
      mimeType: true,
      fileData: true,
    },
  });

  if (!document) {
    throw httpError("Invoice document not found.", 404);
  }

  return document;
};

export const buildExpenseRegister = async (restaurantId) => {
  const [purchases, expenses, invoiceDocuments] = await Promise.all([
    prisma.purchase.findMany({
      where: { restaurantId },
      include: {
        supplier: { select: { name: true } },
        items: {
          include: {
            ingredient: {
              select: { name: true, unit: true },
            },
          },
        },
        payments: {
          select: { amount: true },
        },
        invoiceDocument: {
          select: { extractedData: true },
        },
      },
      orderBy: { purchaseDate: "asc" },
    }),

    prisma.expense.findMany({
      where: { restaurantId },
      include: {
        recordedBy: { select: { name: true } },
      },
      orderBy: { expenseDate: "asc" },
    }),

    // Include all uploaded invoices, not only invoices
    // that have already been converted into purchases.
    prisma.invoiceDocument.findMany({
      where: { restaurantId },
      select: {
        id: true,
        fileName: true,
        status: true,
        createdAt: true,
        extractedData: true,
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const workbook = new ExcelJS.Workbook();

  workbook.creator = "RestaurantOS";
  workbook.created = new Date();

  workbook.properties.subject = "Restaurant Expense Register";
  workbook.properties.title = "RestaurantOS Expense Register";

  // --------------------------------------------------
  // SHEET 1: SUPPLIER INVOICES
  // --------------------------------------------------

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

  for (const purchase of purchases) {
    const paid = purchase.payments.reduce(
      (sum, payment) => sum + Number(payment.amount),
      0,
    );

    const ocr = purchase.invoiceDocument?.extractedData || {};

    const common = {
      purchaseNumber: purchase.purchaseNumber,
      invoiceNumber: purchase.invoiceNumber || "",
      supplier: purchase.supplier.name,
      invoiceDate: purchase.invoiceDate,
      dueDate: purchase.dueDate,
      subtotal: toExcelNumber(ocr.subtotal),
      taxAmount: toExcelNumber(ocr.tax_amount),
      invoiceTotal: Number(purchase.totalAmount),
      paid,
      paymentStatus: purchase.paymentStatus,
    };

    if (!purchase.items.length) {
      invoiceSheet.addRow(common);
    }

    for (const item of purchase.items) {
      invoiceSheet.addRow({
        ...common,
        ingredient: item.ingredient.name,
        quantity: Number(item.quantity),
        unit: item.ingredient.unit,
        unitCost: Number(item.unitCost),
        lineTotal: Number(item.lineTotal),
      });
    }
  }

  formatHeader(invoiceSheet);
  addFilters(invoiceSheet);

  // --------------------------------------------------
  // SHEET 2: OPERATING EXPENSES
  // --------------------------------------------------

  const expenseSheet = workbook.addWorksheet("Operating Expenses");

  expenseSheet.columns = [
    { header: "Date", key: "date", width: 16 },
    { header: "Title", key: "title", width: 30 },
    { header: "Category", key: "category", width: 20 },
    { header: "Amount (INR)", key: "amount", width: 18 },
    { header: "Notes", key: "notes", width: 40 },
    { header: "Recorded By", key: "recordedBy", width: 24 },
  ];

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

  formatHeader(expenseSheet);
  addFilters(expenseSheet);

  // --------------------------------------------------
  // SHEET 3: ALL EXTRACTED INVOICES
  // --------------------------------------------------

  const extractedSheet = workbook.addWorksheet("Extracted Invoices");

  extractedSheet.columns = [
    { header: "Document ID", key: "documentId", width: 24 },
    { header: "File Name", key: "fileName", width: 32 },
    { header: "Upload Date", key: "uploadDate", width: 18 },
    { header: "Status", key: "status", width: 16 },
    { header: "Invoice Number", key: "invoiceNumber", width: 20 },
    { header: "Supplier", key: "supplier", width: 28 },
    { header: "Invoice Date", key: "invoiceDate", width: 18 },
    { header: "Due Date", key: "dueDate", width: 18 },
    { header: "Subtotal (INR)", key: "subtotal", width: 18 },
    { header: "Tax (INR)", key: "tax", width: 16 },
    { header: "Total (INR)", key: "total", width: 18 },
    { header: "Currency", key: "currency", width: 12 },
    { header: "Extracted Data", key: "extractedData", width: 60 },
  ];

  for (const document of invoiceDocuments) {
    const data = document.extractedData || {};

    const extracted = {
      documentId: document.id,
      fileName: document.fileName,
      uploadDate: document.createdAt,
      status: document.status,

      invoiceNumber: getValue(
        data,
        "invoice_number",
        "invoiceNumber",
        "invoice_no",
        "bill_number",
      ),

      supplier: getValue(
        data,
        "supplier_name",
        "supplier",
        "vendor_name",
        "seller_name",
        "seller",
      ),

      invoiceDate: toExcelDate(
        getValue(data, "invoice_date", "invoiceDate", "date"),
      ),

      dueDate: toExcelDate(getValue(data, "due_date", "dueDate")),

      subtotal: toExcelNumber(
        getValue(data, "subtotal", "net_amount", "net_total"),
      ),

      tax: toExcelNumber(getValue(data, "tax_amount", "tax", "vat_amount")),

      total: toExcelNumber(
        getValue(data, "total_amount", "total", "gross_total", "grand_total"),
      ),

      currency: getValue(data, "currency") || "INR",

      extractedData: JSON.stringify(data, null, 2),
    };

    extractedSheet.addRow(extracted);
  }

  formatHeader(extractedSheet);
  addFilters(extractedSheet);

  // Format monetary values.
  for (const sheet of [invoiceSheet, expenseSheet, extractedSheet]) {
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;

      row.alignment = {
        vertical: "middle",
        wrapText: true,
      };
    });
  }

  for (const sheet of [invoiceSheet, expenseSheet, extractedSheet]) {
    sheet.eachRow((row) => {
      row.eachCell((cell) => {
        if (cell.value instanceof Date) {
          cell.numFmt = "dd-mmm-yyyy";
        }
      });
    });
  }

  return Buffer.from(await workbook.xlsx.writeBuffer());
};
