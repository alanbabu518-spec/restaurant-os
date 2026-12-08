import { describe, it, expect, beforeAll, afterAll } from "vitest";

import request from "supertest";
import jwt from "jsonwebtoken";

import app from "../../../src/app.js";
import prisma from "../../../src/config/database.js";
import { ROLE_PERMISSIONS } from "../../../src/config/rolePermissions.js";

describe("Authentication and RBAC API", () => {
  const testUser = {
    name: "Test Owner",
    email: `test${Date.now()}@example.com`,
    password: "TestPassword123",
    restaurantName: "Test Restaurant",
  };

  let authCookie;

  beforeAll(async () => {
    await prisma.user.deleteMany();
    await prisma.restaurant.deleteMany();
  });

  afterAll(async () => {
    try {
      await prisma.user.deleteMany();
      await prisma.restaurant.deleteMany();
    } finally {
      await prisma.$disconnect();
    }
  });

  // REGISTRATION
  describe("POST /api/auth/register", () => {
    it("should register a new restaurant owner", async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .send(testUser);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user.email).toBe(testUser.email);
      expect(response.body.data.user.role).toBe("OWNER");
      expect(response.body.data.user.passwordHash).toBeUndefined();
    });

    it("should reject registration with invalid email", async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .send({
          ...testUser,
          email: "invalid-email",
        });

      expect(response.status).toBe(400);
    });

    it("should reject duplicate email registration", async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .send(testUser);

      expect(response.status).toBe(409);
    });
  });

  // LOGIN
  describe("POST /api/auth/login", () => {
    it("should login with valid credentials", async () => {
      const response = await request(app).post("/api/auth/login").send({
        email: testUser.email,
        password: testUser.password,
      });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.headers["set-cookie"]).toBeDefined();

      const cookies = response.headers["set-cookie"];

      const accessCookie = cookies.find((cookie) =>
        cookie.startsWith("accessToken="),
      );

      expect(accessCookie).toBeDefined();

      authCookie = accessCookie.split(";")[0];

      expect(authCookie).toContain("accessToken=");
    });

    it("should reject incorrect password", async () => {
      const response = await request(app).post("/api/auth/login").send({
        email: testUser.email,
        password: "WrongPassword123",
      });

      expect(response.status).toBe(401);
    });

    it("should reject unknown email", async () => {
      const response = await request(app).post("/api/auth/login").send({
        email: "unknown@example.com",
        password: "TestPassword123",
      });

      expect(response.status).toBe(401);
    });
  });

  // AUTHENTICATED USER
  describe("GET /api/auth/me", () => {
    it("should return the authenticated user", async () => {
      const response = await request(app)
        .get("/api/auth/me")
        .set("Cookie", authCookie);

      expect(response.status).toBe(200);
      expect(response.body.data.user.role).toBe("OWNER");
    });

    it("should reject requests without a token", async () => {
      const response = await request(app).get("/api/auth/me");

      expect(response.status).toBe(401);
    });

    it("should reject invalid tokens", async () => {
      const response = await request(app)
        .get("/api/auth/me")
        .set("Cookie", "accessToken=invalid-token");

      expect(response.status).toBe(401);
    });
  });

  // RBAC: FEATURE ACCESS
  describe("RBAC Feature Routes", () => {
    // Only include feature routes currently mounted in app.js.
    const FEATURE_ROUTES = {
      staff: "/api/staff",
      menu: "/api/menu/categories",
      tables: "/api/tables",
      orders: "/api/orders",
      ingredients: "/api/ingredients",
      recipes: "/api/recipes",
      suppliers: "/api/suppliers",
    };

    const roles = ["OWNER", "MANAGER", "CHEF", "WAITER", "CASHIER"];

    Object.entries(FEATURE_ROUTES).forEach(([feature, route]) => {
      roles.forEach((role) => {
        it(`${role} should ${
          ROLE_PERMISSIONS[feature].includes(role)
            ? "access"
            : "be denied access to"
        } ${feature}`, async () => {
          const token = jwt.sign(
            {
              sub: "test-user-id",
              restaurantId: "test-restaurant-id",
              role,
            },
            process.env.JWT_SECRET,
          );

          const response = await request(app)
            .get(route)
            .set("Cookie", `accessToken=${token}`);

          if (ROLE_PERMISSIONS[feature].includes(role)) {
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
          } else {
            expect(response.status).toBe(403);
          }
        });
      });
    });

    it("should reject access without a token", async () => {
      const response = await request(app).get("/api/staff");

      expect(response.status).toBe(401);
    });

    it("should reject access with an invalid token", async () => {
      const response = await request(app)
        .get("/api/staff")
        .set("Cookie", "accessToken=invalid-token");

      expect(response.status).toBe(401);
    });
  });
});
