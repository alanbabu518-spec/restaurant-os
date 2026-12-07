import bcrypt from "bcryptjs";
import prisma from "../../config/database.js";
import jwt from "jsonwebtoken";
import { randomBytes, createHash } from "crypto";

export const registerOwner = async ({
  name,
  email,
  password,
  restaurantName,
}) => {
  // 1. Check whether email already exists
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    const error = new Error("Email is already registered");
    error.statusCode = 409;
    throw error;
  }

  // 2. Hash the password
  const passwordHash = await bcrypt.hash(password, 12);

  // 3. Create restaurant and owner in one transaction
  const result = await prisma.$transaction(async (tx) => {
    const restaurant = await tx.restaurant.create({
      data: {
        name: restaurantName,
      },
    });

    const user = await tx.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: "OWNER",
        restaurantId: restaurant.id,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        restaurantId: true,
      },
    });

    return { restaurant, user };
  });

  return result;
};

// Generate access and refresh tokens
const generateTokens = async (user, tx = prisma) => {
  // 1. Generate short-lived access token
  const accessToken = jwt.sign(
    {
      sub: user.id,
      restaurantId: user.restaurantId,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "15m",
    },
  );

  // 2. Generate secure random refresh token
  const refreshToken = randomBytes(64).toString("hex");

  // 3. Hash refresh token before storing
  const tokenHash = createHash("sha256").update(refreshToken).digest("hex");

  // 4. Set refresh token expiry (7 days)
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  // 5. Store hashed refresh token in database
  await tx.refreshToken.create({
    data: {
      tokenHash,
      userId: user.id,
      expiresAt,
    },
  });

  return {
    accessToken,
    refreshToken,
  };
};

// Login user
export const loginUser = async ({ email, password }) => {
  // 1. Find user by email
  const user = await prisma.user.findUnique({
    where: { email },
  });

  // 2. Check whether user exists
  if (!user) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  // 3. Compare entered password with stored hash
  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

  if (!isPasswordValid) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  // 4. Generate both tokens
  const { accessToken, refreshToken } = await generateTokens(user);

  // 5. Return tokens and safe user information
  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      restaurantId: user.restaurantId,
    },
  };
};

// Refresh access and refresh tokens
export const refreshUserTokens = async (refreshToken) => {
  // 1. Check whether refresh token exists
  if (!refreshToken) {
    const error = new Error("Refresh token required");
    error.statusCode = 401;
    throw error;
  }

  // 2. Hash incoming refresh token
  const tokenHash = createHash("sha256").update(refreshToken).digest("hex");

  // 3. Find matching token
  const storedToken = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: true,
    },
  });

  // 4. Validate token
  if (
    !storedToken ||
    storedToken.revokedAt ||
    storedToken.expiresAt <= new Date()
  ) {
    const error = new Error("Invalid or expired refresh token");
    error.statusCode = 401;
    throw error;
  }

  // 5. Rotate tokens atomically
  return prisma.$transaction(async (tx) => {
    // Revoke old token
    const revoked = await tx.refreshToken.updateMany({
      where: {
        id: storedToken.id,
        revokedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
      data: {
        revokedAt: new Date(),
      },
    });

    if (revoked.count !== 1) {
      const error = new Error("Refresh token already used or expired");
      error.statusCode = 401;
      throw error;
    }

    // Generate and store new token pair
    const tokens = await generateTokens(storedToken.user, tx);

    return tokens;
  });
};
