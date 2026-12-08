import { z } from "zod";

const units = ["KG", "G", "L", "ML", "PCS", "PACK", "BOTTLE"];

export const ingredientSchema = z.object({
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(500).optional(),
  unit: z.enum(units),
  currentStock: z.coerce.number().min(0).optional(),
  lowStockThreshold: z.coerce.number().min(0).optional(),
});

export const updateIngredientSchema = ingredientSchema.partial();

export const stockAdjustmentSchema = z.object({
  type: z.enum(["PURCHASE", "USAGE", "ADJUSTMENT", "WASTE", "RETURN"]),
  quantity: z.coerce.number().positive(),
  notes: z.string().trim().max(500).optional(),
});
