import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";

import app from "../../../src/app.js";
import prisma from "../../../src/config/database.js";

describe("Purchases and Supplier Invoice API", () => {
  const unique = Date.now();

  const testUser = {
    name: "Purchase Test Owner",
    email: `purchase-test-${unique}@example.com`,
    password: "TestPassword123",
    restaurantName: `Purchase Test Restaurant ${unique}`,
  };

  const otherUser = {
    name: "Other Restaurant Owner",
    email: `other-purchase-${unique}@example.com`,
    password: "TestPassword123",
    restaurantName: `Other Purchase Restaurant ${unique}`,
  };

  let restaurantId;
  let otherRestaurantId;
  let supplierId;
  let ingredientId;
  let purchaseId;
  let warehouseId;
  let authCookie;
  let otherAuthCookie;

  beforeAll(async () => {
    // Register primary test restaurant.
    const registerResponse = await request(app)
      .post("/api/auth/register")
      .send(testUser);

    expect(registerResponse.status).toBe(201);

    const user = await prisma.user.findUnique({
      where: { email: testUser.email },
    });

    expect(user).toBeTruthy();
    restaurantId = user.restaurantId;

    // Login primary restaurant owner.
    const loginResponse = await request(app).post("/api/auth/login").send({
      email: testUser.email,
      password: testUser.password,
    });

    expect(loginResponse.status).toBe(200);

    const accessCookie = (loginResponse.headers["set-cookie"] || []).find(
      (cookie) => cookie.startsWith("accessToken="),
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
        name: `Test Supplier ${unique}`,
        email: `supplier-${unique}@example.com`,
        restaurantId,
      },
    });

    supplierId = supplier.id;

    // Create ingredient with initial stock.
    const ingredient = await prisma.ingredient.create({
      data: {
        name: `Test Ingredient ${unique}`,
        unit: "KG",
        currentStock: 10,
        lowStockThreshold: 2,
        restaurantId,
      },
    });

    ingredientId = ingredient.id;

    // Create warehouse stock.
    await prisma.warehouseStock.create({
      data: {
        restaurantId,
        warehouseId,
        ingredientId,
        quantity: 10,
      },
    });

    // Associate ingredient with supplier.
    await prisma.supplierIngredient.create({
      data: {
        supplierId,
        ingredientId,
        unitCost: 100,
      },
    });

    // Register another restaurant for tenant-isolation testing.
    const otherRegisterResponse = await request(app)
      .post("/api/auth/register")
      .send(otherUser);

    expect(otherRegisterResponse.status).toBe(201);

    const otherDbUser = await prisma.user.findUnique({
      where: { email: otherUser.email },
    });

    expect(otherDbUser).toBeTruthy();
    otherRestaurantId = otherDbUser.restaurantId;

    // Login second restaurant owner.
    const otherLoginResponse = await request(app).post("/api/auth/login").send({
      email: otherUser.email,
      password: otherUser.password,
    });

    expect(otherLoginResponse.status).toBe(200);

    const otherAccessCookie = (
      otherLoginResponse.headers["set-cookie"] || []
    ).find((cookie) => cookie.startsWith("accessToken="));

    expect(otherAccessCookie).toBeTruthy();
    otherAuthCookie = otherAccessCookie.split(";")[0];
  });

  afterAll(async () => {
    // Clean up primary restaurant.
    if (restaurantId) {
      await prisma.purchasePayment.deleteMany({
        where: { restaurantId },
      });

      await prisma.purchase.deleteMany({
        where: { restaurantId },
      });

      await prisma.stockMovement.deleteMany({
        where: { restaurantId },
      });

      await prisma.supplierIngredient.deleteMany({
        where: { supplierId },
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

  // CREATE PURCHASE
  describe("POST /api/purchases", () => {
    it("should create a purchase and update ingredient and warehouse stock", async () => {
      const response = await request(app)
        .post("/api/purchases")
        .set("Cookie", authCookie)
        .send({
          supplierId,
          invoiceNumber: `INV-${unique}`,
          invoiceDate: "2026-12-07T00:00:00.000Z",
          dueDate: "2026-12-20T00:00:00.000Z",
          purchaseDate: "2026-12-07T00:00:00.000Z",
          notes: "Automated purchase test",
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
      expect(response.body.data.totalAmount).toBe("500");
      expect(response.body.data.paymentStatus).toBe("PENDING");
      expect(response.body.data.invoiceNumber).toBe(`INV-${unique}`);

      purchaseId = response.body.data.id;

      // Verify aggregate ingredient stock.
      const updatedIngredient = await prisma.ingredient.findUnique({
        where: { id: ingredientId },
      });

      expect(Number(updatedIngredient.currentStock)).toBe(15);

      // Verify warehouse stock.
      const updatedWarehouseStock = await prisma.warehouseStock.findUnique({
        where: {
          warehouseId_ingredientId: {
            warehouseId,
            ingredientId,
          },
        },
      });

      expect(Number(updatedWarehouseStock.quantity)).toBe(15);

      // Verify stock movement history.
      const stockMovement = await prisma.stockMovement.findFirst({
        where: {
          ingredientId,
          type: "PURCHASE",
        },
      });

      expect(stockMovement).toBeTruthy();
      expect(stockMovement.warehouseId).toBe(warehouseId);
      expect(Number(stockMovement.quantity)).toBe(5);
    });

    it("should reject an invalid supplier UUID", async () => {
      const response = await request(app)
        .post("/api/purchases")
        .set("Cookie", authCookie)
        .send({
          supplierId: "invalid-id",
          items: [
            {
              ingredientId,
              quantity: 1,
              unitCost: 100,
            },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it("should reject purchase creation without authentication", async () => {
      const response = await request(app)
        .post("/api/purchases")
        .send({
          supplierId,
          items: [
            {
              ingredientId,
              quantity: 1,
              unitCost: 100,
            },
          ],
        });

      expect(response.status).toBe(401);
    });
  });

  // RECORD PARTIAL PAYMENT
  describe("POST /api/purchases/:id/payments", () => {
    it("should record a partial payment", async () => {
      const response = await request(app)
        .post(`/api/purchases/${purchaseId}/payments`)
        .set("Cookie", authCookie)
        .send({
          amount: 200,
          paymentMethod: "UPI",
          reference: `UPI-${unique}`,
          notes: "First partial payment",
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.paymentStatus).toBe("PARTIALLY_PAID");
      expect(response.body.data.payments).toHaveLength(1);
      expect(Number(response.body.data.payments[0].amount)).toBe(200);
    });

    it("should reject payment greater than the outstanding balance", async () => {
      const response = await request(app)
        .post(`/api/purchases/${purchaseId}/payments`)
        .set("Cookie", authCookie)
        .send({
          amount: 400,
          paymentMethod: "CASH",
        });

      expect(response.status).toBe(409);
      expect(response.body.success).toBe(false);
    });

    it("should reject zero payment", async () => {
      const response = await request(app)
        .post(`/api/purchases/${purchaseId}/payments`)
        .set("Cookie", authCookie)
        .send({
          amount: 0,
          paymentMethod: "CASH",
        });

      expect(response.status).toBe(400);
    });

    it("should complete the invoice after the remaining payment", async () => {
      const response = await request(app)
        .post(`/api/purchases/${purchaseId}/payments`)
        .set("Cookie", authCookie)
        .send({
          amount: 300,
          paymentMethod: "BANK_TRANSFER",
          reference: `BANK-${unique}`,
        });

      expect(response.status).toBe(201);
      expect(response.body.data.paymentStatus).toBe("PAID");

      const totalPaid = response.body.data.payments.reduce(
        (sum, payment) => sum + Number(payment.amount),
        0,
      );

      expect(totalPaid).toBe(500);
    });
  });

  // READ PURCHASES
  describe("GET /api/purchases", () => {
    it("should return purchases for the authenticated restaurant", async () => {
      const response = await request(app)
        .get("/api/purchases")
        .set("Cookie", authCookie);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      expect(
        response.body.data.some((purchase) => purchase.id === purchaseId),
      ).toBe(true);
    });

    it("should return purchase details including invoice and payment history", async () => {
      const response = await request(app)
        .get(`/api/purchases/${purchaseId}`)
        .set("Cookie", authCookie);

      expect(response.status).toBe(200);
      expect(response.body.data.invoiceNumber).toBe(`INV-${unique}`);
      expect(response.body.data.paymentStatus).toBe("PAID");
      expect(response.body.data.payments).toHaveLength(2);
    });

    it("should prevent another restaurant from accessing or paying for the purchase", async () => {
      const getResponse = await request(app)
        .get(`/api/purchases/${purchaseId}`)
        .set("Cookie", otherAuthCookie);

      expect(getResponse.status).toBe(404);

      const paymentResponse = await request(app)
        .post(`/api/purchases/${purchaseId}/payments`)
        .set("Cookie", otherAuthCookie)
        .send({
          amount: 1,
          paymentMethod: "CASH",
        });

      expect(paymentResponse.status).toBe(404);

      const payments = await prisma.purchasePayment.findMany({
        where: { purchaseId },
      });

      expect(payments).toHaveLength(2);
    });

    it("should reject requests without authentication", async () => {
      const response = await request(app).get("/api/purchases");

      expect(response.status).toBe(401);
    });
  });
});
