import { z } from "zod";

const httpUrl = z
  .string()
  .url()
  .refine(
    (value) => /^https?:\/\//i.test(value),
    "URL must start with http:// or https://",
  );

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional(),
});

export const updateCategorySchema = categorySchema.partial();

export const menuItemSchema = z.object({
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(1000).optional(),
  price: z.coerce.number().positive(),
  imageUrl: httpUrl.optional().or(z.literal("")),
  isAvailable: z.boolean().optional(),
  prepTimeMinutes: z.coerce.number().int().positive().optional(),
  categoryId: z.string().optional().nullable(),
});

export const updateMenuItemSchema = menuItemSchema.partial();
