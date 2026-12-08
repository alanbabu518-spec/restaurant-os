import { z } from "zod";

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional(),
});

export const updateCategorySchema = categorySchema.partial();

export const warehouseSchema = z.object({
  name: z.string().trim().min(2).max(100),
  location: z.string().trim().max(200).optional(),
  isDefault: z.boolean().optional(),
});

export const updateWarehouseSchema = warehouseSchema.partial();

export const stockMovementSchema = z
  .object({
    ingredientId: z.string().uuid(),
    warehouseId: z.string().uuid(),
    type: z.enum(["PURCHASE", "USAGE", "ADJUSTMENT", "WASTE", "RETURN"]),
    quantity: z.coerce.number().min(0),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((data) => data.type === "ADJUSTMENT" || data.quantity > 0, {
    message: "Quantity must be greater than zero",
    path: ["quantity"],
  });
