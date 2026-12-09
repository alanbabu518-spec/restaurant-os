import { Router } from "express";
import multer from "multer";
import authenticate from "../../middlewares/authenticate.js";
import authorizePermission from "../../middlewares/authorizePermission.js";
import * as controller from "./invoiceProcessing.controller.js";

const router = Router();

const allowedMimeTypes = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/tiff",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 10,
  },
  fileFilter: (req, file, callback) => {
    if (!allowedMimeTypes.has(file.mimetype)) {
      const error = new Error(
        "Upload PDF, JPG, PNG, WEBP or TIFF invoices only.",
      );
      error.statusCode = 400;
      return callback(error);
    }

    callback(null, true);
  },
});

router.use(authenticate);

router.post(
  "/extract",
  authorizePermission("managePurchases"),
  upload.fields([
    { name: "invoice", maxCount: 1 },
    { name: "invoices", maxCount: 10 },
  ]),
  controller.extractInvoice,
);

router.get(
  "/documents/:id",
  authorizePermission("purchases"),
  controller.downloadInvoiceDocument,
);

router.get(
  "/export",
  authorizePermission("purchases"),
  controller.exportExpenseRegister,
);

export default router;
