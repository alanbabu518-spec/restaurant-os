import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";

import app from "../../../src/app.js";
import prisma from "../../../src/config/database.js";

describe("Table Management API", () => {
  let restaurant;
  let otherRestaurant;

  let ownerToken;
  let managerToken;
  let chefToken;
  let waiterToken;
  let cashierToken;

  let createdTableId;
  let otherRestaurantTableId;

  const createToken = (role, restaurantId) => {
    return jwt.sign(
      {
        sub: randomUUID(),
        restaurantId,
        role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "15m" },
    );
  };

  const auth = (token) => ({
    Cookie: `accessToken=${token}`,
  });

  beforeAll(async () => {
    restaurant = await prisma.restaurant.create({
      data: {
        name: "Table Test Restaurant",
      },
    });

    otherRestaurant = await prisma.restaurant.create({
      data: {
        name: "Other Table Test Restaurant",
      },
    });

    ownerToken = createToken("OWNER", restaurant.id);
    managerToken = createToken("MANAGER", restaurant.id);
    chefToken = createToken("CHEF", restaurant.id);
    waiterToken = createToken("WAITER", restaurant.id);
    cashierToken = createToken("CASHIER", restaurant.id);

    const otherTable = await prisma.restaurantTable.create({
      data: {
        tableNumber: "OTHER-01",
        capacity: 4,
        restaurantId: otherRestaurant.id,
      },
    });

    otherRestaurantTableId = otherTable.id;
  });

  afterAll(async () => {
    await prisma.restaurant.deleteMany({
      where: {
        id: {
          in: [restaurant.id, otherRestaurant.id],
        },
      },
    });
  });

  // CREATE TABLE TESTS

  describe("POST /api/tables", () => {
    it("should allow OWNER to create a table", async () => {
      const response = await request(app)
        .post("/api/tables")
        .set(auth(ownerToken))
        .send({
          tableNumber: "T01",
          capacity: 4,
          section: "Indoor",
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.tableNumber).toBe("T01");
      expect(response.body.data.capacity).toBe(4);
      expect(response.body.data.status).toBe("AVAILABLE");

      createdTableId = response.body.data.id;
    });

    it("should allow MANAGER to create a table", async () => {
      const response = await request(app)
        .post("/api/tables")
        .set(auth(managerToken))
        .send({
          tableNumber: "T02",
          capacity: 6,
          section: "Outdoor",
        });

      expect(response.status).toBe(201);
      expect(response.body.data.tableNumber).toBe("T02");
    });

    it("should reject duplicate table numbers in the same restaurant", async () => {
      const response = await request(app)
        .post("/api/tables")
        .set(auth(ownerToken))
        .send({
          tableNumber: "T01",
          capacity: 2,
        });

      expect(response.status).toBe(409);
    });

    it("should reject invalid capacity", async () => {
      const response = await request(app)
        .post("/api/tables")
        .set(auth(ownerToken))
        .send({
          tableNumber: "INVALID-01",
          capacity: 0,
        });

      expect(response.status).toBe(400);
    });

    it("should reject capacity greater than 50", async () => {
      const response = await request(app)
        .post("/api/tables")
        .set(auth(ownerToken))
        .send({
          tableNumber: "INVALID-02",
          capacity: 60,
        });

      expect(response.status).toBe(400);
    });

    it("should reject invalid table status", async () => {
      const response = await request(app)
        .post("/api/tables")
        .set(auth(ownerToken))
        .send({
          tableNumber: "INVALID-03",
          capacity: 4,
          status: "BROKEN",
        });

      expect(response.status).toBe(400);
    });

    it("should reject missing table number", async () => {
      const response = await request(app)
        .post("/api/tables")
        .set(auth(ownerToken))
        .send({
          capacity: 4,
        });

      expect(response.status).toBe(400);
    });

    it("should prevent CHEF from creating tables", async () => {
      const response = await request(app)
        .post("/api/tables")
        .set(auth(chefToken))
        .send({
          tableNumber: "CHEF-01",
          capacity: 4,
        });

      expect(response.status).toBe(403);
    });

    it("should prevent WAITER from creating tables", async () => {
      const response = await request(app)
        .post("/api/tables")
        .set(auth(waiterToken))
        .send({
          tableNumber: "WAITER-01",
          capacity: 4,
        });

      expect(response.status).toBe(403);
    });

    it("should prevent CASHIER from creating tables", async () => {
      const response = await request(app)
        .post("/api/tables")
        .set(auth(cashierToken))
        .send({
          tableNumber: "CASHIER-01",
          capacity: 4,
        });

      expect(response.status).toBe(403);
    });
  });

  // GET ALL TABLES TESTS

  describe("GET /api/tables", () => {
    it("should allow OWNER to view restaurant tables", async () => {
      const response = await request(app)
        .get("/api/tables")
        .set(auth(ownerToken));

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it("should allow MANAGER to view restaurant tables", async () => {
      const response = await request(app)
        .get("/api/tables")
        .set(auth(managerToken));

      expect(response.status).toBe(200);
    });

    it.each([
      ["CHEF", () => chefToken],
      ["WAITER", () => waiterToken],
      ["CASHIER", () => cashierToken],
    ])("should allow %s to view restaurant tables", async (_, getToken) => {
      const response = await request(app)
        .get("/api/tables")
        .set(auth(getToken()));

      expect(response.status).toBe(200);
    });

    it("should return only tables belonging to the logged-in restaurant", async () => {
      const response = await request(app)
        .get("/api/tables")
        .set(auth(ownerToken));

      expect(response.status).toBe(200);

      const ids = response.body.data.map((table) => table.id);

      expect(ids).not.toContain(otherRestaurantTableId);
    });
  });

  // GET TABLE BY ID TESTS

  describe("GET /api/tables/:id", () => {
    it("should return a table by ID", async () => {
      const response = await request(app)
        .get(`/api/tables/${createdTableId}`)
        .set(auth(ownerToken));

      expect(response.status).toBe(200);
      expect(response.body.data.id).toBe(createdTableId);
    });

    it("should return 404 for a table belonging to another restaurant", async () => {
      const response = await request(app)
        .get(`/api/tables/${otherRestaurantTableId}`)
        .set(auth(ownerToken));

      expect(response.status).toBe(404);
    });

    it("should return 404 for a nonexistent table", async () => {
      const response = await request(app)
        .get(`/api/tables/${randomUUID()}`)
        .set(auth(ownerToken));

      expect(response.status).toBe(404);
    });
  });

  // UPDATE TABLE TESTS

  describe("PATCH /api/tables/:id", () => {
    it("should allow OWNER to update table details", async () => {
      const response = await request(app)
        .patch(`/api/tables/${createdTableId}`)
        .set(auth(ownerToken))
        .send({
          tableNumber: "T01-UPDATED",
          capacity: 6,
          section: "VIP",
        });

      expect(response.status).toBe(200);
      expect(response.body.data.tableNumber).toBe("T01-UPDATED");
      expect(response.body.data.capacity).toBe(6);
      expect(response.body.data.section).toBe("VIP");
    });

    it("should allow MANAGER to update table status", async () => {
      const response = await request(app)
        .patch(`/api/tables/${createdTableId}`)
        .set(auth(managerToken))
        .send({
          status: "OCCUPIED",
        });

      expect(response.status).toBe(200);
      expect(response.body.data.status).toBe("OCCUPIED");
    });

    it("should allow setting table section to null", async () => {
      const response = await request(app)
        .patch(`/api/tables/${createdTableId}`)
        .set(auth(ownerToken))
        .send({
          section: null,
        });

      expect(response.status).toBe(200);
      expect(response.body.data.section).toBeNull();
    });

    it("should reject invalid table status", async () => {
      const response = await request(app)
        .patch(`/api/tables/${createdTableId}`)
        .set(auth(ownerToken))
        .send({
          status: "BROKEN",
        });

      expect(response.status).toBe(400);
    });

    it("should reject an empty update request", async () => {
      const response = await request(app)
        .patch(`/api/tables/${createdTableId}`)
        .set(auth(ownerToken))
        .send({});

      expect(response.status).toBe(400);
    });

    it("should prevent CHEF from updating tables", async () => {
      const response = await request(app)
        .patch(`/api/tables/${createdTableId}`)
        .set(auth(chefToken))
        .send({
          status: "CLEANING",
        });

      expect(response.status).toBe(403);
    });

    it("should prevent WAITER from updating tables", async () => {
      const response = await request(app)
        .patch(`/api/tables/${createdTableId}`)
        .set(auth(waiterToken))
        .send({
          status: "CLEANING",
        });

      expect(response.status).toBe(403);
    });

    it("should return 404 when updating another restaurant's table", async () => {
      const response = await request(app)
        .patch(`/api/tables/${otherRestaurantTableId}`)
        .set(auth(ownerToken))
        .send({
          status: "OCCUPIED",
        });

      expect(response.status).toBe(404);
    });
  });

  // DELETE TABLE TESTS

  describe("DELETE /api/tables/:id", () => {
    it("should prevent CHEF from deleting tables", async () => {
      const response = await request(app)
        .delete(`/api/tables/${createdTableId}`)
        .set(auth(chefToken));

      expect(response.status).toBe(403);
    });

    it("should prevent WAITER from deleting tables", async () => {
      const response = await request(app)
        .delete(`/api/tables/${createdTableId}`)
        .set(auth(waiterToken));

      expect(response.status).toBe(403);
    });

    it("should prevent CASHIER from deleting tables", async () => {
      const response = await request(app)
        .delete(`/api/tables/${createdTableId}`)
        .set(auth(cashierToken));

      expect(response.status).toBe(403);
    });

    it("should prevent deleting a table belonging to another restaurant", async () => {
      const response = await request(app)
        .delete(`/api/tables/${otherRestaurantTableId}`)
        .set(auth(ownerToken));

      expect(response.status).toBe(404);
    });

    it("should allow OWNER to delete a table", async () => {
      const response = await request(app)
        .delete(`/api/tables/${createdTableId}`)
        .set(auth(ownerToken));

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe("Table deleted successfully");
    });

    it("should return 404 when deleting an already deleted table", async () => {
      const response = await request(app)
        .delete(`/api/tables/${createdTableId}`)
        .set(auth(ownerToken));

      expect(response.status).toBe(404);
    });
  });

  // AUTHENTICATION TESTS

  describe("Authentication", () => {
    it("should reject requests without authentication", async () => {
      const response = await request(app).get("/api/tables");

      expect(response.status).toBe(401);
    });

    it("should reject an invalid token", async () => {
      const response = await request(app)
        .get("/api/tables")
        .set(auth("invalid-token"));

      expect(response.status).toBe(401);
    });
  });
});
