import { describe, it, expect, vi } from "vitest";
import authorizePermission from "../../../src/middlewares/authorizePermission.js";

describe("authorizePermission middleware", () => {
  it("should allow OWNER to access dashboard", () => {
    const req = {
      user: { role: "OWNER" },
    };

    const res = {};
    const next = vi.fn();

    authorizePermission("dashboard")(req, res, next);

    expect(next).toHaveBeenCalledOnce();
  });

  it("should allow WAITER to access tables", () => {
    const req = {
      user: { role: "WAITER" },
    };

    const res = {};
    const next = vi.fn();

    authorizePermission("tables")(req, res, next);

    expect(next).toHaveBeenCalledOnce();
  });

  it("should reject WAITER from accessing billing", () => {
    const req = {
      user: { role: "WAITER" },
    };

    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };

    const next = vi.fn();

    authorizePermission("billing")(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("should reject unauthenticated users", () => {
    const req = {};

    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };

    const next = vi.fn();

    authorizePermission("dashboard")(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("should reject unknown permissions", () => {
    const req = {
      user: { role: "OWNER" },
    };

    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };

    const next = vi.fn();

    authorizePermission("unknown")(req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(next).not.toHaveBeenCalled();
  });
});
