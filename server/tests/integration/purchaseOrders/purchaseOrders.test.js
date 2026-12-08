import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";

import app from "../../../src/app.js";
import prisma from "../../../src/config/database.js";

describe("Purchase Order API", () => {
  const unique = Date.now();

  const testUser = {
    name: "Purchase Order Test Owner",
    email: `po-test-${unique}@example.com`,
    password: "TestPassword123",
    restaurantName: `Purchase Order Restaurant ${unique}`,
  };

  const otherUser = {
    name: "Other Purchase Restaurant Owner",
    email: `other-po-${unique}@example.com`,
    password: "TestPassword123",
    restaurantName: `Other Purchase Restaurant ${unique}`,
  };

  let restaurantId;
  let warehouseId;
  let supplierId;
  let ingredientId;
  let purchaseOrderId;
  let purchaseOrderItemId;
  let authCookie;

  let otherRestaurantId;
  let otherAuthCookie;

  beforeAll(async () => {
    // Register the primary restaurant owner.
    const registerResponse = await request(app)
      .post("/api/auth/register")
      .send(testUser);

    expect(registerResponse.status).toBe(201);

    const user = await prisma.user.findUnique({
      where: { email: testUser.email },
    });

    expect(user).toBeTruthy();
    restaurantId = user.restaurantId;

    // Login and capture access cookie.
    const loginResponse = await request(app).post("/api/auth/login").send({
      email: testUser.email,
      password: testUser.password,
    });

    expect(loginResponse.status).toBe(200);

    const cookies = loginResponse.headers["set-cookie"] || [];
    const accessCookie = cookies.find((cookie) =>
      cookie.startsWith("accessToken="),
    );

    expect(accessCookie).toBeTruthy();
    authCookie = accessCookie.split(";")[0];

    // Find or create default warehouse.
    let warehouse = await prisma.warehouse.findFirst({
      where: {
        restaurantId,
        isDefault: true,
      },
    });

    if (!warehouse) {
      warehouse = await prisma.warehouse.create({
        data: {
          name: `Main Warehouse ${unique}`,
          isDefault: true,
          restaurantId,
        },
      });
    }

    warehouseId = warehouse.id;

    // Create supplier.
    const supplier = await prisma.supplier.create({
      data: {
        name: `PO Test Supplier ${unique}`,
        email: `po-supplier-${unique}@example.com`,
        restaurantId,
      },
    });

    supplierId = supplier.id;

    // Create ingredient with initial stock of 10 KG.
    const ingredient = await prisma.ingredient.create({
      data: {
        name: `PO Test Ingredient ${unique}`,
        unit: "KG",
        currentStock: 10,
        lowStockThreshold: 2,
        restaurantId,
      },
    });

    ingredientId = ingredient.id;

    await prisma.warehouseStock.create({
      data: {
        restaurantId,
        warehouseId,
        ingredientId,
        quantity: 10,
      },
    });

    // Register a second restaurant owner for tenant-isolation tests.
    const otherRegisterResponse = await request(app)
      .post("/api/auth/register")
      .send(otherUser);

    expect(otherRegisterResponse.status).toBe(201);

    const otherDbUser = await prisma.user.findUnique({
      where: { email: otherUser.email },
    });

    expect(otherDbUser).toBeTruthy();
    otherRestaurantId = otherDbUser.restaurantId;

    // Login as the second restaurant owner.
    const otherLoginResponse = await request(app).post("/api/auth/login").send({
      email: otherUser.email,
      password: otherUser.password,
    });

    expect(otherLoginResponse.status).toBe(200);

    const otherCookies = otherLoginResponse.headers["set-cookie"] || [];
    const otherAccessCookie = otherCookies.find((cookie) =>
      cookie.startsWith("accessToken="),
    );

    expect(otherAccessCookie).toBeTruthy();
    otherAuthCookie = otherAccessCookie.split(";")[0];
  });

  afterAll(async () => {
    // Clean up primary restaurant records.
    if (restaurantId) {
      await prisma.stockMovement.deleteMany({
        where: { restaurantId },
      });

      await prisma.purchaseOrder.deleteMany({
        where: { restaurantId },
      });

      await prisma.warehouseStock.deleteMany({
        where: { restaurantId },
      });

      await prisma.ingredient.deleteMany({
        where: { restaurantId },
      });

      await prisma.supplier.deleteMany({
        where: { restaurantId },
      });

      await prisma.warehouse.deleteMany({
        where: { restaurantId },
      });

      await prisma.user.deleteMany({
        where: { restaurantId },
      });

      await prisma.restaurant.delete({
        where: { id: restaurantId },
      });
    }

    // Clean up second restaurant.
    if (otherRestaurantId) {
      await prisma.user.deleteMany({
        where: { restaurantId: otherRestaurantId },
      });

      await prisma.restaurant.delete({
        where: { id: otherRestaurantId },
      });
    }
  });

  // CREATE PURCHASE ORDER
  it("should create a purchase order in DRAFT status", async () => {
    const response = await request(app)
      .post("/api/purchase-orders")
      .set("Cookie", authCookie)
      .send({
        supplierId,
        expectedDate: "2026-12-20T00:00:00.000Z",
        notes: "Automated purchase order test",
        items: [
          {
            ingredientId,
            quantity: 5,
            unitCost: 100,
          },
        ],
      });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);

    expect(response.body.data.status).toBe("DRAFT");
    expect(Number(response.body.data.totalAmount)).toBe(500);
    expect(response.body.data.items).toHaveLength(1);

    purchaseOrderId = response.body.data.id;
    purchaseOrderItemId = response.body.data.items[0].id;

    expect(purchaseOrderItemId).toBeTruthy();
    expect(Number(response.body.data.items[0].quantity)).toBe(5);
  });

  // TENANT ISOLATION
  it("should prevent another restaurant from accessing or updating the purchase order", async () => {
    // Another restaurant must not view this purchase order.
    const getResponse = await request(app)
      .get(`/api/purchase-orders/${purchaseOrderId}`)
      .set("Cookie", otherAuthCookie);

    expect(getResponse.status).toBe(404);

    // Another restaurant must not change its status.
    const updateResponse = await request(app)
      .patch(`/api/purchase-orders/${purchaseOrderId}/status`)
      .set("Cookie", otherAuthCookie)
      .send({
        status: "SENT",
      });

    expect(updateResponse.status).toBe(404);

    // Confirm the original purchase order remains unchanged.
    const purchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id: purchaseOrderId },
    });

    expect(purchaseOrder).toBeTruthy();
    expect(purchaseOrder.status).toBe("DRAFT");
    expect(purchaseOrder.restaurantId).toBe(restaurantId);
  });

  // STATUS TRANSITIONS
  it("should move the purchase order from DRAFT to SENT", async () => {
    const response = await request(app)
      .patch(`/api/purchase-orders/${purchaseOrderId}/status`)
      .set("Cookie", authCookie)
      .send({ status: "SENT" });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe("SENT");
  });

  it("should move the purchase order from SENT to APPROVED", async () => {
    const response = await request(app)
      .patch(`/api/purchase-orders/${purchaseOrderId}/status`)
      .set("Cookie", authCookie)
      .send({ status: "APPROVED" });

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe("APPROVED");
  });

  it("should reject an invalid purchase order status transition", async () => {
    const response = await request(app)
      .patch(`/api/purchase-orders/${purchaseOrderId}/status`)
      .set("Cookie", authCookie)
      .send({ status: "SENT" });

    expect(response.status).toBe(409);
    expect(response.body.success).toBe(false);
  });

  // PARTIAL RECEIVING
  it("should receive part of the purchase order quantity", async () => {
    const response = await request(app)
      .post(`/api/purchase-orders/${purchaseOrderId}/receive`)
      .set("Cookie", authCookie)
      .send({
        warehouseId,
        items: [
          {
            itemId: purchaseOrderItemId,
            quantity: 2,
          },
        ],
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe("PARTIALLY_RECEIVED");

    const receivedItem = response.body.data.items.find(
      (item) => item.id === purchaseOrderItemId,
    );

    expect(Number(receivedItem.receivedQuantity)).toBe(2);

    // Warehouse stock: 10 + 2 = 12.
    const warehouseStock = await prisma.warehouseStock.findUnique({
      where: {
        warehouseId_ingredientId: {
          warehouseId,
          ingredientId,
        },
      },
    });

    expect(Number(warehouseStock.quantity)).toBe(12);

    // Aggregate ingredient stock.
    const ingredient = await prisma.ingredient.findUnique({
      where: { id: ingredientId },
    });

    expect(Number(ingredient.currentStock)).toBe(12);
  });

  // OVER-RECEIVING
  it("should reject receiving more than the outstanding quantity", async () => {
    const response = await request(app)
      .post(`/api/purchase-orders/${purchaseOrderId}/receive`)
      .set("Cookie", authCookie)
      .send({
        warehouseId,
        items: [
          {
            itemId: purchaseOrderItemId,
            quantity: 4,
          },
        ],
      });

    // Only 3 units remain.
    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);

    // Failed transaction must not change stock.
    const warehouseStock = await prisma.warehouseStock.findUnique({
      where: {
        warehouseId_ingredientId: {
          warehouseId,
          ingredientId,
        },
      },
    });

    expect(Number(warehouseStock.quantity)).toBe(12);
  });

  // COMPLETE RECEIVING
  it("should mark the purchase order RECEIVED after receiving the balance", async () => {
    const response = await request(app)
      .post(`/api/purchase-orders/${purchaseOrderId}/receive`)
      .set("Cookie", authCookie)
      .send({
        warehouseId,
        items: [
          {
            itemId: purchaseOrderItemId,
            quantity: 3,
          },
        ],
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe("RECEIVED");

    const receivedItem = response.body.data.items.find(
      (item) => item.id === purchaseOrderItemId,
    );

    expect(Number(receivedItem.receivedQuantity)).toBe(5);

    // Final stock: 10 + 2 + 3 = 15.
    const warehouseStock = await prisma.warehouseStock.findUnique({
      where: {
        warehouseId_ingredientId: {
          warehouseId,
          ingredientId,
        },
      },
    });

    expect(Number(warehouseStock.quantity)).toBe(15);

    const ingredient = await prisma.ingredient.findUnique({
      where: { id: ingredientId },
    });

    expect(Number(ingredient.currentStock)).toBe(15);

    // Verify stock movement history.
    const movements = await prisma.stockMovement.findMany({
      where: {
        restaurantId,
        ingredientId,
        type: "PURCHASE",
      },
    });

    expect(movements).toHaveLength(2);

    const totalReceived = movements.reduce(
      (sum, movement) => sum + Number(movement.quantity),
      0,
    );

    expect(totalReceived).toBe(5);
    expect(
      movements.every((movement) => movement.warehouseId === warehouseId),
    ).toBe(true);
  });

  // READ PURCHASE ORDERS
  it("should return purchase orders for the authenticated restaurant", async () => {
    const response = await request(app)
      .get("/api/purchase-orders")
      .set("Cookie", authCookie);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    expect(
      response.body.data.some((order) => order.id === purchaseOrderId),
    ).toBe(true);
  });

  it("should return purchase order details", async () => {
    const response = await request(app)
      .get(`/api/purchase-orders/${purchaseOrderId}`)
      .set("Cookie", authCookie);

    expect(response.status).toBe(200);
    expect(response.body.data.id).toBe(purchaseOrderId);
    expect(response.body.data.status).toBe("RECEIVED");
    expect(response.body.data.items).toHaveLength(1);
  });

  // VALIDATION AND AUTHENTICATION
  it("should reject duplicate ingredients in a purchase order", async () => {
    const response = await request(app)
      .post("/api/purchase-orders")
      .set("Cookie", authCookie)
      .send({
        supplierId,
        items: [
          { ingredientId, quantity: 2, unitCost: 100 },
          { ingredientId, quantity: 3, unitCost: 100 },
        ],
      });

    expect(response.status).toBe(400);
  });

  it("should reject purchase order requests without authentication", async () => {
    const response = await request(app).get("/api/purchase-orders");

    expect(response.status).toBe(401);
  });
});
