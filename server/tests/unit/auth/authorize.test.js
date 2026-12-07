import { describe, it, expect, vi } from "vitest";
import authorizeRoles from "../../../src/middlewares/authorize.js";

describe("authorizeRoles middleware", () => {
  it("should allow users with permitted roles", () => {
    const req = {
      user: { role: "OWNER" },
    };

    const res = {};
    const next = vi.fn();

    authorizeRoles("OWNER", "MANAGER")(req, res, next);

    expect(next).toHaveBeenCalledOnce();
  });

  it("should reject users with unauthorized roles", () => {
    const req = {
      user: { role: "WAITER" },
    };

    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };

    const next = vi.fn();

    authorizeRoles("OWNER", "MANAGER")(req, res, next);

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

    authorizeRoles("OWNER")(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
});
