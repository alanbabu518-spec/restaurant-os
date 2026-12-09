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
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    if (!allowedMimeTypes.has(file.mimetype)) {
      const error = new Error("Upload a PDF, JPG, PNG, WEBP or TIFF invoice.");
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
  upload.single("invoice"),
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