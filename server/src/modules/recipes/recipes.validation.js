import { z } from "zod";

const recipeIngredientSchema = z.object({
  ingredientId: z.string().min(1),
  quantity: z.coerce.number().positive(),
});

export const recipeSchema = z.object({
  menuItemId: z.string().min(1),
  instructions: z.string().trim().max(5000).optional(),
  preparationTimeMinutes: z.coerce.number().int().positive().optional(),
  servings: z.coerce.number().int().positive().optional(),
  ingredients: z.array(recipeIngredientSchema).min(1),
});

export const updateRecipeSchema = recipeSchema.partial().extend({
  ingredients: z.array(recipeIngredientSchema).min(1).optional(),
});
