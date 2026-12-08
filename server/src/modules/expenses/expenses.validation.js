import { z } from "zod";

const categories = [
  "RENT",
  "SALARY",
  "UTILITIES",
  "MAINTENANCE",
  "MARKETING",
  "TRANSPORT",
  "OTHER",
];

export const createExpenseSchema = z.object({
  title: z.string().trim().min(2).max(120),
  category: z.enum(categories).default("OTHER"),
  amount: z.coerce.number().positive().max(999999999),
  expenseDate: z.coerce.date().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const updateExpenseSchema = createExpenseSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });
