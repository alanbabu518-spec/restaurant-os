import { z } from "zod";

const staffRoles = ["MANAGER", "CHEF", "WAITER", "CASHIER"];

export const createStaffSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must contain at least 2 characters")
    .max(100, "Name cannot exceed 100 characters"),

  email: z
    .string()
    .trim()
    .email("Please provide a valid email")
    .max(100)
    .toLowerCase(),

  password: z.string().min(8, "Password must contain at least 8 characters"),

  role: z.enum(staffRoles),
});

export const updateStaffSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),

    email: z.string().trim().email().max(100).toLowerCase().optional(),

    password: z.string().min(8).optional(),

    role: z.enum(staffRoles).optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field must be provided",
  );
