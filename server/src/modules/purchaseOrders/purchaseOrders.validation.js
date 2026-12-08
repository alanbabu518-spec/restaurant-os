import { z } from "zod";

export const createPurchaseOrderSchema = z.object({
  supplierId: z.string().uuid(),
  expectedDate: z.coerce.date().optional(),
  notes: z.string().trim().max(500).optional(),
  items: z
    .array(
      z.object({
        ingredientId: z.string().uuid(),
        quantity: z.coerce.number().positive(),
        unitCost: z.coerce.number().positive(),
      }),
    )
    .min(1)
    .max(100)
    .superRefine((items, ctx) => {
      const ids = items.map((item) => item.ingredientId);
      if (new Set(ids).size !== ids.length) {
        ctx.addIssue({
          code: "custom",
          message: "Duplicate ingredients are not allowed",
        });
      }
    }),
});

export const updatePurchaseOrderStatusSchema = z.object({
  status: z.enum(["SENT", "APPROVED", "CANCELLED"]),
});

export const receivePurchaseOrderSchema = z.object({
  warehouseId: z.string().uuid(),
  items: z
    .array(
      z.object({
        itemId: z.string().uuid(),
        quantity: z.coerce.number().positive(),
      }),
    )
    .min(1),
});
