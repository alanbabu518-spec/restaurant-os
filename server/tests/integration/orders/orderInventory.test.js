import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";

import app from "../../../src/app.js";
import prisma from "../../../src/config/database.js";

describe("Order Inventory Automation API", () => {
  const unique = Date.now();

  const testUser = {
    name: "Order Inventory Test Owner",
    email: `order-inventory-${unique}@example.com`,
    password: "TestPassword123",
    restaurantName: `Order Inventory Restaurant ${unique}`,
  };

  const otherUser = {
    name: "Other Restaurant Owner",
    email: `other-order-${unique}@example.com`,
    password: "TestPassword123",
    restaurantName: `Other Order Restaurant ${unique}`,
  };

  let restaurantId;
  let userId;
  let warehouseId;
  let ingredientId;
  let menuItemId;
  let recipeId;
  let authCookie;
  let orderId;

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

    userId = user.id;
    restaurantId = user.restaurantId;

    // Login and capture authentication cookie.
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

    // Find or create the default warehouse.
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

    // Create an ingredient with 10 KG stock.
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

    await prisma.warehouseStock.create({
      data: {
        restaurantId,
        warehouseId,
        ingredientId,
        quantity: 10,
      },
    });

    // Create a menu item.
    const menuItem = await prisma.menuItem.create({
      data: {
        name: `Test Menu Item ${unique}`,
        price: 200,
        restaurantId,
        isAvailable: true,
      },
    });

    menuItemId = menuItem.id;

    // Create a recipe.
    // 2 KG per 2 servings = 1 KG per menu item.
    const recipe = await prisma.recipe.create({
      data: {
        restaurantId,
        menuItemId,
        servings: 2,
        instructions: "Test recipe",
      },
    });

    recipeId = recipe.id;

    await prisma.recipeIngredient.create({
      data: {
        recipeId,
        ingredientId,
        quantity: 2,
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
      await prisma.order.deleteMany({
        where: { restaurantId },
      });

      await prisma.stockMovement.deleteMany({
        where: { restaurantId },
      });

      await prisma.recipe.deleteMany({
        where: { restaurantId },
      });

      await prisma.menuItem.deleteMany({
        where: { restaurantId },
      });

      await prisma.warehouseStock.deleteMany({
        where: { restaurantId },
      });

      await prisma.ingredient.deleteMany({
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

    // Clean up the second restaurant.
    if (otherRestaurantId) {
      await prisma.user.deleteMany({
        where: { restaurantId: otherRestaurantId },
      });

      await prisma.restaurant.delete({
        where: { id: otherRestaurantId },
      });
    }
  });

  // CREATE ORDER
  it("should create an order successfully", async () => {
    const response = await request(app)
      .post("/api/orders")
      .set("Cookie", authCookie)
      .send({
        items: [
          {
            menuItemId,
            quantity: 3,
          },
        ],
      });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);

    expect(response.body.data.status).toBe("PLACED");
    expect(response.body.data.items).toHaveLength(1);

    orderId = response.body.data.id;
  });

  // TENANT ISOLATION
  it("should prevent another restaurant from accessing or updating the order", async () => {
    // Another restaurant must not view this order.
    const getResponse = await request(app)
      .get(`/api/orders/${orderId}`)
      .set("Cookie", otherAuthCookie);

    expect(getResponse.status).toBe(404);

    // Another restaurant must not cancel or update this order.
    const updateResponse = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Cookie", otherAuthCookie)
      .send({
        status: "CANCELLED",
      });

    expect(updateResponse.status).toBe(404);

    // Confirm the original order remains unchanged.
    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(order).toBeTruthy();
    expect(order.status).toBe("PLACED");
    expect(order.restaurantId).toBe(restaurantId);
  });

  // AUTOMATIC INVENTORY DEDUCTION
  it("should deduct recipe ingredients when an order enters PREPARING", async () => {
    const response = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Cookie", authCookie)
      .send({
        status: "PREPARING",
      });

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe("PREPARING");

    // 3 menu items require 3 KG.
    const ingredient = await prisma.ingredient.findUnique({
      where: { id: ingredientId },
    });

    expect(Number(ingredient.currentStock)).toBe(7);

    const warehouseStock = await prisma.warehouseStock.findUnique({
      where: {
        warehouseId_ingredientId: {
          warehouseId,
          ingredientId,
        },
      },
    });

    expect(Number(warehouseStock.quantity)).toBe(7);

    // Verify inventory consumption record.
    const consumption = await prisma.orderInventoryConsumption.findUnique({
      where: {
        orderId_ingredientId: {
          orderId,
          ingredientId,
        },
      },
    });

    expect(consumption).toBeTruthy();
    expect(Number(consumption.quantity)).toBe(3);
    expect(consumption.restoredAt).toBeNull();

    // Verify stock movement history.
    const movement = await prisma.stockMovement.findFirst({
      where: {
        restaurantId,
        ingredientId,
        type: "USAGE",
      },
    });

    expect(movement).toBeTruthy();
    expect(movement.warehouseId).toBe(warehouseId);
    expect(Number(movement.quantity)).toBe(3);
  });

  // RESTORE INVENTORY
  it("should restore inventory when a PREPARING order is cancelled", async () => {
    const response = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Cookie", authCookie)
      .send({
        status: "CANCELLED",
      });

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe("CANCELLED");

    const ingredient = await prisma.ingredient.findUnique({
      where: { id: ingredientId },
    });

    expect(Number(ingredient.currentStock)).toBe(10);

    const warehouseStock = await prisma.warehouseStock.findUnique({
      where: {
        warehouseId_ingredientId: {
          warehouseId,
          ingredientId,
        },
      },
    });

    expect(Number(warehouseStock.quantity)).toBe(10);

    // Verify consumption is marked as restored.
    const consumption = await prisma.orderInventoryConsumption.findUnique({
      where: {
        orderId_ingredientId: {
          orderId,
          ingredientId,
        },
      },
    });

    expect(consumption.restoredAt).toBeTruthy();

    // Verify RETURN movement.
    const returnMovement = await prisma.stockMovement.findFirst({
      where: {
        restaurantId,
        ingredientId,
        type: "RETURN",
      },
    });

    expect(returnMovement).toBeTruthy();
    expect(Number(returnMovement.quantity)).toBe(3);
  });

  // INSUFFICIENT STOCK
  it("should reject preparation when ingredient stock is insufficient", async () => {
    const createResponse = await request(app)
      .post("/api/orders")
      .set("Cookie", authCookie)
      .send({
        items: [
          {
            menuItemId,
            quantity: 11,
          },
        ],
      });

    expect(createResponse.status).toBe(201);

    const insufficientOrderId = createResponse.body.data.id;

    const response = await request(app)
      .patch(`/api/orders/${insufficientOrderId}/status`)
      .set("Cookie", authCookie)
      .send({
        status: "PREPARING",
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);

    // Stock must remain unchanged.
    const ingredient = await prisma.ingredient.findUnique({
      where: { id: ingredientId },
    });

    expect(Number(ingredient.currentStock)).toBe(10);

    const warehouseStock = await prisma.warehouseStock.findUnique({
      where: {
        warehouseId_ingredientId: {
          warehouseId,
          ingredientId,
        },
      },
    });

    expect(Number(warehouseStock.quantity)).toBe(10);

    // Failed transaction must not create consumption records.
    const consumption = await prisma.orderInventoryConsumption.findFirst({
      where: {
        orderId: insufficientOrderId,
        restaurantId,
      },
    });

    expect(consumption).toBeNull();
  });

  // AUTHENTICATION
  it("should reject order inventory updates without authentication", async () => {
    const response = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .send({
        status: "PREPARING",
      });

    expect(response.status).toBe(401);
  });
});

