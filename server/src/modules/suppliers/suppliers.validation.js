import { z } from "zod";

export const supplierSchema = z.object({
  name: z.string().trim().min(2).max(150),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(500).optional(),
  contactPerson: z.string().trim().max(150).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const updateSupplierSchema = supplierSchema.partial();

export const supplierIngredientSchema = z.object({
  ingredientId: z.string().min(1),
  unitCost: z.coerce.number().positive().optional(),
  supplierProductCode: z.string().trim().max(100).optional(),
});
