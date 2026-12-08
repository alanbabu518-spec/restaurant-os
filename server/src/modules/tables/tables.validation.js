import { z } from "zod";

const tableStatuses = ["AVAILABLE", "OCCUPIED", "RESERVED", "CLEANING"];

export const createTableSchema = z.object({
  tableNumber: z
    .string()
    .trim()
    .min(1, "Table number is required")
    .max(20, "Table number cannot exceed 20 characters"),

  capacity: z
    .number()
    .int("Capacity must be a whole number")
    .min(1, "Capacity must be at least 1")
    .max(50, "Capacity cannot exceed 50"),

  section: z
    .string()
    .trim()
    .min(2, "Section must contain at least 2 characters")
    .max(50, "Section cannot exceed 50 characters")
    .optional(),

  status: z.enum(tableStatuses).optional(),
});

export const updateTableSchema = z
  .object({
    tableNumber: z.string().trim().min(1).max(20).optional(),

    capacity: z.number().int().min(1).max(50).optional(),

    section: z.string().trim().min(2).max(50).nullable().optional(),

    status: z.enum(tableStatuses).optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field must be provided",
  );
