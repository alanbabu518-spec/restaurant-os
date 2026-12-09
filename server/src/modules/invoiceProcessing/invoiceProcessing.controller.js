import * as service from "./invoiceProcessing.service.js";

export const extractInvoice = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Choose an invoice file to upload.",
      });
    }

    const result = await service.extractAndStoreInvoice(
      req.user.restaurantId,
      req.user.id,
      req.file,
    );

    res.status(201).json({
      success: true,
      message:
        "Invoice uploaded and OCR extraction completed. Review the results.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const downloadInvoiceDocument = async (req, res, next) => {
  try {
    const document = await service.getInvoiceDocument(
      req.user.restaurantId,
      req.params.id,
    );
    res.setHeader("Content-Type", document.mimeType);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${encodeURIComponent(document.fileName)}"`,
    );
    res.setHeader("Content-Length", document.fileData.length);
    res.send(Buffer.from(document.fileData));
  } catch (error) {
    next(error);
  }
};

export const exportExpenseRegister = async (req, res, next) => {
  try {
    const buffer = await service.buildExpenseRegister(req.user.restaurantId);
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="RestaurantOS-Expense-Register.xlsx"',
    );
    res.send(buffer);
  } catch (error) {
    next(error);
  }
};
