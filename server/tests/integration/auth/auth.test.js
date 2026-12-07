import { describe, it, expect, beforeAll, afterAll } from "vitest";

import request from "supertest";
import app from "../../../src/app.js";
import prisma from "../../../src/config/database.js";

describe("Authentication API", () => {
  const testUser = {
    name: "Test Owner",
    email: `test${Date.now()}@example.com`,
    password: "TestPassword123",
    restaurantName: "Test Restaurant",
  };

  let accessToken;

  // Clean database before tests
  beforeAll(async () => {
    await prisma.user.deleteMany();
    await prisma.restaurant.deleteMany();
  });

  // Clean database after tests
  afterAll(async () => {
    try {
      await prisma.user.deleteMany();
      await prisma.restaurant.deleteMany();
    } finally {
      await prisma.$disconnect();
    }
  });

  // Registration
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
      expect(response.body.success).toBe(false);
    });

    it("should reject duplicate email registration", async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .send(testUser);

      expect(response.status).toBe(409);
      expect(response.body.success).toBe(false);
    });
  });

  // Login
  describe("POST /api/auth/login", () => {
    it("should login with valid credentials", async () => {
      const response = await request(app).post("/api/auth/login").send({
        email: testUser.email,
        password: testUser.password,
      });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.token).toBeDefined();

      accessToken = response.body.data.token;
    });

    it("should reject incorrect password", async () => {
      const response = await request(app).post("/api/auth/login").send({
        email: testUser.email,
        password: "WrongPassword123",
      });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe("Invalid email or password");
    });

    it("should reject an unknown email", async () => {
      const response = await request(app).post("/api/auth/login").send({
        email: "unknown@example.com",
        password: "TestPassword123",
      });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe("Invalid email or password");
    });
  });

  // Protected route
  describe("GET /api/auth/me", () => {
    it("should return the authenticated user", async () => {
      const response = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${accessToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user.role).toBe("OWNER");
    });

    it("should reject requests without a token", async () => {
      const response = await request(app).get("/api/auth/me");

      expect(response.status).toBe(401);
      expect(response.body.message).toBe("Authentication required");
    });

    it("should reject an invalid token", async () => {
      const response = await request(app)
        .get("/api/auth/me")
        .set("Authorization", "Bearer invalid-token");

      expect(response.status).toBe(401);
    });
  });
});
