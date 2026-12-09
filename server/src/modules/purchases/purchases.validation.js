import { z } from "zod";

export const createPurchaseSchema = z
  .object({
    supplierId: z.string().uuid(),
    invoiceDocumentId: z.string().uuid().optional(),
    purchaseDate: z.coerce.date().optional(),

    invoiceNumber: z.string().trim().max(100).nullable().optional(),
    invoiceDate: z.coerce.date().nullable().optional(),
    dueDate: z.coerce.date().nullable().optional(),
    // replace:  invoiceDocumentUrl: z.string().url().max(1000).nullable().optional(),
    invoiceDocumentUrl: z
      .string()
      .url()
      .max(1000)
      .refine(
        (v) => /^https?:\/\//i.test(v),
        "URL must start with http:// or https://",
      )
      .nullable()
      .optional(),

    notes: z.string().trim().max(500).nullable().optional(),

    items: z
      .array(
        z.object({
          ingredientId: z.string().uuid(),
          quantity: z.coerce.number().positive().max(999999999),
          unitCost: z.coerce.number().positive().max(999999999),
        }),
      )
      .min(1)
      .max(100),
  })
  .superRefine((data, ctx) => {
    const ids = data.items.map((item) => item.ingredientId);

    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({
        code: "custom",
        path: ["items"],
        message: "An ingredient can only appear once per purchase",
      });
    }

    if (data.invoiceDate && data.dueDate && data.dueDate < data.invoiceDate) {
      ctx.addIssue({
        code: "custom",
        path: ["dueDate"],
        message: "Due date cannot be before invoice date",
      });
    }
  });

export const createPurchasePaymentSchema = z.object({
  amount: z.coerce.number().positive().max(999999999),
  paymentDate: z.coerce.date().optional(),
  paymentMethod: z
    .enum(["CASH", "CARD", "UPI", "BANK_TRANSFER", "CHEQUE", "OTHER"])
    .default("OTHER"),
  reference: z.string().trim().max(150).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});
