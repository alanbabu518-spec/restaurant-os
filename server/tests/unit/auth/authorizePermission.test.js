import { describe, it, expect, vi } from "vitest";

import authorizePermission from "../../../src/middlewares/authorizePermission.js";
import { ROLE_PERMISSIONS } from "../../../src/config/rolePermissions.js";

describe("authorizePermission middleware", () => {
  const roles = ["OWNER", "MANAGER", "CHEF", "WAITER", "CASHIER"];

  const permissions = Object.keys(ROLE_PERMISSIONS);

  roles.forEach((role) => {
    permissions.forEach((permission) => {
      it(`${role} should ${
        ROLE_PERMISSIONS[permission].includes(role)
          ? "access"
          : "be denied access to"
      } ${permission}`, () => {
        const req = {
          user: { role },
        };

        const res = {
          status: vi.fn().mockReturnThis(),
          json: vi.fn(),
        };

        const next = vi.fn();

        authorizePermission(permission)(req, res, next);

        if (ROLE_PERMISSIONS[permission].includes(role)) {
          expect(next).toHaveBeenCalledOnce();
          expect(res.status).not.toHaveBeenCalled();
        } else {
          expect(res.status).toHaveBeenCalledWith(403);
          expect(next).not.toHaveBeenCalled();
        }
      });
    });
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
