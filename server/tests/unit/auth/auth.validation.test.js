import { describe, it, expect } from "vitest";
import {
  registerSchema,
  loginSchema,
} from "../../../src/modules/auth/auth.validation.js";

describe("Authentication Validation", () => {
  describe("Register Schema", () => {
    it("should accept valid registration data", () => {
      const result = registerSchema.safeParse({
        name: "Test Owner",
        email: "owner@example.com",
        password: "Password123",
        restaurantName: "Test Restaurant",
      });

      expect(result.success).toBe(true);
    });

    it("should reject an invalid email", () => {
      const result = registerSchema.safeParse({
        name: "Test Owner",
        email: "invalid-email",
        password: "Password123",
        restaurantName: "Test Restaurant",
      });

      expect(result.success).toBe(false);
    });

    it("should reject a password shorter than 8 characters", () => {
      const result = registerSchema.safeParse({
        name: "Test Owner",
        email: "owner@example.com",
        password: "123",
        restaurantName: "Test Restaurant",
      });

      expect(result.success).toBe(false);
    });

    it("should convert email to lowercase", () => {
      const result = registerSchema.safeParse({
        name: "Test Owner",
        email: "OWNER@EXAMPLE.COM",
        password: "Password123",
        restaurantName: "Test Restaurant",
      });

      expect(result.success).toBe(true);
      expect(result.data.email).toBe("owner@example.com");
    });
  });

  describe("Login Schema", () => {
    it("should accept valid login data", () => {
      const result = loginSchema.safeParse({
        email: "owner@example.com",
        password: "Password123",
      });

      expect(result.success).toBe(true);
    });

    it("should reject an invalid email", () => {
      const result = loginSchema.safeParse({
        email: "invalid-email",
        password: "Password123",
      });

      expect(result.success).toBe(false);
    });

    it("should reject an empty password", () => {
      const result = loginSchema.safeParse({
        email: "owner@example.com",
        password: "",
      });

      expect(result.success).toBe(false);
    });
  });
});
