import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

import app from "../../../src/app.js";
import prisma from "../../../src/config/database.js";

describe("Staff Management API", () => {
  const uniqueId = Date.now();

  let restaurant;
  let otherRestaurant;
  let owner;
  let otherRestaurantStaff;
  let staffId;

  const ownerToken = () =>
    jwt.sign(
      {
        sub: owner.id,
        restaurantId: restaurant.id,
        role: "OWNER",
      },
      process.env.JWT_SECRET,
    );

  const managerToken = () =>
    jwt.sign(
      {
        sub: "test-manager-id",
        restaurantId: restaurant.id,
        role: "MANAGER",
      },
      process.env.JWT_SECRET,
    );

  const chefToken = () =>
    jwt.sign(
      {
        sub: "test-chef-id",
        restaurantId: restaurant.id,
        role: "CHEF",
      },
      process.env.JWT_SECRET,
    );

  const staffData = {
    name: "Test Chef",
    email: `chef${uniqueId}@example.com`,
    password: "TestPassword123",
    role: "CHEF",
  };

  beforeAll(async () => {
    restaurant = await prisma.restaurant.create({
      data: {
        name: `Staff Test Restaurant ${uniqueId}`,
      },
    });

    otherRestaurant = await prisma.restaurant.create({
      data: {
        name: `Other Test Restaurant ${uniqueId}`,
      },
    });

    owner = await prisma.user.create({
      data: {
        name: "Test Owner",
        email: `owner${uniqueId}@example.com`,
        passwordHash: "test-password-hash",
        role: "OWNER",
        restaurantId: restaurant.id,
      },
    });

    otherRestaurantStaff = await prisma.user.create({
      data: {
        name: "Other Restaurant Chef",
        email: `otherchef${uniqueId}@example.com`,
        passwordHash: "test-password-hash",
        role: "CHEF",
        restaurantId: otherRestaurant.id,
      },
    });
  });

  afterAll(async () => {
    try {
      await prisma.user.deleteMany({
        where: {
          restaurantId: {
            in: [restaurant.id, otherRestaurant.id],
          },
        },
      });

      await prisma.restaurant.deleteMany({
        where: {
          id: {
            in: [restaurant.id, otherRestaurant.id],
          },
        },
      });
    } finally {
      await prisma.$disconnect();
    }
  });

  // CREATE STAFF
  describe("POST /api/staff", () => {
    it("should allow OWNER to create a staff member", async () => {
      const response = await request(app)
        .post("/api/staff")
        .set("Cookie", `accessToken=${ownerToken()}`)
        .send(staffData);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe(staffData.name);
      expect(response.body.data.role).toBe("CHEF");
      expect(response.body.data.passwordHash).toBeUndefined();

      staffId = response.body.data.id;

      const savedStaff = await prisma.user.findUnique({
        where: { id: staffId },
      });

      expect(savedStaff).toBeDefined();
      expect(savedStaff.passwordHash).not.toBe(staffData.password);
    });

    it("should reject duplicate email", async () => {
      const response = await request(app)
        .post("/api/staff")
        .set("Cookie", `accessToken=${ownerToken()}`)
        .send(staffData);

      expect(response.status).toBe(409);
    });

    it("should reject invalid role", async () => {
      const response = await request(app)
        .post("/api/staff")
        .set("Cookie", `accessToken=${ownerToken()}`)
        .send({
          ...staffData,
          email: `invalid${uniqueId}@example.com`,
          role: "OWNER",
        });

      expect(response.status).toBe(400);
    });

    it("should reject invalid staff data", async () => {
      const response = await request(app)
        .post("/api/staff")
        .set("Cookie", `accessToken=${ownerToken()}`)
        .send({
          name: "A",
          email: "invalid-email",
          password: "123",
          role: "CHEF",
        });

      expect(response.status).toBe(400);
    });

    it("should allow MANAGER to create permitted staff", async () => {
      const response = await request(app)
        .post("/api/staff")
        .set("Cookie", `accessToken=${managerToken()}`)
        .send({
          ...staffData,
          email: `waiter${uniqueId}@example.com`,
          role: "WAITER",
        });

      expect(response.status).toBe(201);
      expect(response.body.data.role).toBe("WAITER");
    });

    it("should prevent MANAGER from creating another MANAGER", async () => {
      const response = await request(app)
        .post("/api/staff")
        .set("Cookie", `accessToken=${managerToken()}`)
        .send({
          ...staffData,
          email: `manager${uniqueId}@example.com`,
          role: "MANAGER",
        });

      expect(response.status).toBe(403);
    });
  });

  // GET ALL STAFF
  describe("GET /api/staff", () => {
    it("should return staff belonging to the restaurant", async () => {
      const response = await request(app)
        .get("/api/staff")
        .set("Cookie", `accessToken=${ownerToken()}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      const ids = response.body.data.map((staff) => staff.id);

      expect(ids).toContain(staffId);
      expect(ids).not.toContain(owner.id);
      expect(ids).not.toContain(otherRestaurantStaff.id);
    });
  });

  // GET STAFF BY ID
  describe("GET /api/staff/:id", () => {
    it("should return a staff member by ID", async () => {
      const response = await request(app)
        .get(`/api/staff/${staffId}`)
        .set("Cookie", `accessToken=${ownerToken()}`);

      expect(response.status).toBe(200);
      expect(response.body.data.id).toBe(staffId);
    });

    it("should not return staff from another restaurant", async () => {
      const response = await request(app)
        .get(`/api/staff/${otherRestaurantStaff.id}`)
        .set("Cookie", `accessToken=${ownerToken()}`);

      expect(response.status).toBe(404);
    });

    it("should not return the restaurant owner as staff", async () => {
      const response = await request(app)
        .get(`/api/staff/${owner.id}`)
        .set("Cookie", `accessToken=${ownerToken()}`);

      expect(response.status).toBe(404);
    });
  });

  // UPDATE STAFF
  describe("PATCH /api/staff/:id", () => {
    it("should allow OWNER to update staff details", async () => {
      const response = await request(app)
        .patch(`/api/staff/${staffId}`)
        .set("Cookie", `accessToken=${ownerToken()}`)
        .send({
          name: "Updated Chef",
        });

      expect(response.status).toBe(200);
      expect(response.body.data.name).toBe("Updated Chef");
    });

    it("should prevent MANAGER from assigning MANAGER role", async () => {
      const response = await request(app)
        .patch(`/api/staff/${staffId}`)
        .set("Cookie", `accessToken=${managerToken()}`)
        .send({
          role: "MANAGER",
        });

      expect(response.status).toBe(403);
    });

    it("should not allow updating the restaurant owner", async () => {
      const response = await request(app)
        .patch(`/api/staff/${owner.id}`)
        .set("Cookie", `accessToken=${ownerToken()}`)
        .send({
          name: "Changed Owner",
        });

      expect(response.status).toBe(404);
    });

    it("should reject an empty update", async () => {
      const response = await request(app)
        .patch(`/api/staff/${staffId}`)
        .set("Cookie", `accessToken=${ownerToken()}`)
        .send({});

      expect(response.status).toBe(400);
    });
  });

  // DELETE STAFF
  describe("DELETE /api/staff/:id", () => {
    it("should prevent deleting the restaurant owner", async () => {
      const response = await request(app)
        .delete(`/api/staff/${owner.id}`)
        .set("Cookie", `accessToken=${ownerToken()}`);

      expect(response.status).toBe(403);
    });

    it("should allow OWNER to delete a staff member", async () => {
      const response = await request(app)
        .delete(`/api/staff/${staffId}`)
        .set("Cookie", `accessToken=${ownerToken()}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      const deletedStaff = await prisma.user.findUnique({
        where: { id: staffId },
      });

      expect(deletedStaff).toBeNull();
    });
  });

  // AUTHORIZATION
  describe("Staff API authorization", () => {
    it("should reject requests without authentication", async () => {
      const response = await request(app).get("/api/staff");

      expect(response.status).toBe(401);
    });

    it("should reject invalid access tokens", async () => {
      const response = await request(app)
        .get("/api/staff")
        .set("Cookie", "accessToken=invalid-token");

      expect(response.status).toBe(401);
    });

    it("should deny CHEF access to staff management", async () => {
      const response = await request(app)
        .get("/api/staff")
        .set("Cookie", `accessToken=${chefToken()}`);

      expect(response.status).toBe(403);
    });
  });
});
