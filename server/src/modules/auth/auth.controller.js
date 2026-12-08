import { registerOwner, loginUser, refreshUserTokens } from "./auth.service.js";
import prisma from "../../config/database.js";
import { createHash } from "crypto";

const sameSite = process.env.COOKIE_SAMESITE || "lax";

const accessCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite,
  path: "/",
  maxAge: 15 * 60 * 1000,
};

const refreshCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite,
  path: "/api/auth",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

const clearAuthCookies = (res) => {
  res.clearCookie("accessToken", { ...accessCookieOptions, maxAge: undefined });
  res.clearCookie("refreshToken", {
    ...refreshCookieOptions,
    maxAge: undefined,
  });
};

export const register = async (req, res, next) => {
  try {
    const result = await registerOwner(req.body);
    return res.status(201).json({
      success: true,
      message: "Restaurant registered successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const result = await loginUser(req.body);

    res.cookie("accessToken", result.accessToken, accessCookieOptions);
    res.cookie("refreshToken", result.refreshToken, refreshCookieOptions);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: { user: result.user },
    });
  } catch (error) {
    next(error);
  }
};

// Reads the user from the database so name/email are included and deleted users are rejected
export const getCurrentUser = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        restaurantId: true,
      },
    });

    if (!user) {
      clearAuthCookies(res);
      return res
        .status(401)
        .json({ success: false, message: "User no longer exists" });
    }

    return res.status(200).json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
};

export const refresh = async (req, res, next) => {
  try {
    const tokens = await refreshUserTokens(req.cookies?.refreshToken);

    res.cookie("accessToken", tokens.accessToken, accessCookieOptions);
    res.cookie("refreshToken", tokens.refreshToken, refreshCookieOptions);

    return res
      .status(200)
      .json({ success: true, message: "Tokens refreshed successfully" });
  } catch (error) {
    clearAuthCookies(res);
    next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    const refreshToken = req.cookies?.refreshToken;

    if (refreshToken) {
      const tokenHash = createHash("sha256").update(refreshToken).digest("hex");
      await prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    clearAuthCookies(res);
    return res
      .status(200)
      .json({ success: true, message: "Logout successful" });
  } catch (error) {
    next(error);
  }
};
