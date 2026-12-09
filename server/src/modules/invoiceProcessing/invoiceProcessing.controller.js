import * as service from "./invoiceProcessing.service.js";

export const extractInvoice = async (req, res, next) => {
  try {
    const files = [
      ...(req.files?.invoice || []),
      ...(req.files?.invoices || []),
    ];

    if (!files.length) {
      return res.status(400).json({
        success: false,
        message: "Choose at least one invoice.",
      });
    }

    const results = await Promise.allSettled(
      files.map((file) =>
        service.extractAndStoreInvoice(
          req.user.restaurantId,
          req.user.id,
          file,
        ),
      ),
    );

    const documents = results.map((result, index) => {
      if (result.status === "fulfilled") {
        return {
          success: true,
          ...result.value,
        };
      }

      return {
        success: false,
        fileName: files[index].originalname,
        message: result.reason?.message || "Unable to process this invoice.",
      };
    });

    const successCount = documents.filter((item) => item.success).length;

    res.status(201).json({
      success: successCount > 0,
      message: `${successCount} of ${files.length} invoices processed successfully.`,
      data: {
        documents,
        total: files.length,
        succeeded: successCount,
        failed: files.length - successCount,
      },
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
