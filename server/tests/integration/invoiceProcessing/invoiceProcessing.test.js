import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";

import app from "../../../src/app.js";
import prisma from "../../../src/config/database.js";

describe("AI Invoice Processing API", () => {
  const unique = Date.now();
  const user = {
    name: "Invoice Processing Owner",
    email: `invoice-processing-${unique}@example.com`,
    password: "TestPassword123",
    restaurantName: `Invoice Processing Restaurant ${unique}`,
  };

  let restaurantId;
  let authCookie;

  beforeAll(async () => {
    const register = await request(app).post("/api/auth/register").send(user);
    expect(register.status).toBe(201);

    const dbUser = await prisma.user.findUnique({ where: { email: user.email } });
    restaurantId = dbUser.restaurantId;

    const login = await request(app).post("/api/auth/login").send({
      email: user.email,
      password: user.password,
    });
    expect(login.status).toBe(200);

    const accessCookie = (login.headers["set-cookie"] || []).find((value) =>
      value.startsWith("accessToken="),
    );
    expect(accessCookie).toBeTruthy();
    authCookie = accessCookie.split(";")[0];
  });

  afterAll(async () => {
    if (restaurantId) {
      await prisma.user.deleteMany({ where: { restaurantId } });
      await prisma.restaurant.delete({ where: { id: restaurantId } });
    }
  });

  it("requires authentication to export the expense register", async () => {
    const response = await request(app).get("/api/invoice-processing/export");
    expect(response.status).toBe(401);
  });

  it("exports an Excel expense register for an authenticated owner", async () => {
    const response = await request(app)
      .get("/api/invoice-processing/export")
      .set("Cookie", authCookie)
      .buffer(true)
      .parse((res, callback) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => callback(null, Buffer.concat(chunks)));
      });

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toContain(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(Buffer.isBuffer(response.body)).toBe(true);
    expect(response.body.length).toBeGreaterThan(0);
  });

  it("requires an invoice file for OCR extraction", async () => {
    const response = await request(app)
      .post("/api/invoice-processing/extract")
      .set("Cookie", authCookie);

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });
});