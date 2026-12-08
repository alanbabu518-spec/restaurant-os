import bcrypt from "bcryptjs";
import prisma from "../../config/database.js";
import jwt from "jsonwebtoken";
import { randomBytes, createHash } from "crypto";

// Used so login takes the same time when the email does not exist
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

const unauthorized = (message) =>
  Object.assign(new Error(message), { statusCode: 401 });

export const registerOwner = async ({
  name,
  email,
  password,
  restaurantName,
}) => {
  const existingUser = await prisma.user.findUnique({ where: { email } });

  if (existingUser) {
    throw Object.assign(new Error("Email is already registered"), {
      statusCode: 409,
    });
  }

  const passwordHash = await bcrypt.hash(password, 12);

  return prisma.$transaction(async (tx) => {
    const restaurant = await tx.restaurant.create({
      data: { name: restaurantName },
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

    // Every stock operation needs a default warehouse, so a new restaurant gets one immediately
    await tx.warehouse.create({
      data: {
        name: "Main Warehouse",
        isDefault: true,
        restaurantId: restaurant.id,
      },
    });

    return { restaurant, user };
  });
};

const generateTokens = async (user, tx = prisma) => {
  const accessToken = jwt.sign(
    { sub: user.id, restaurantId: user.restaurantId, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "15m", algorithm: "HS256" },
  );

  const refreshToken = randomBytes(64).toString("hex");
  const tokenHash = createHash("sha256").update(refreshToken).digest("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await tx.refreshToken.create({
    data: { tokenHash, userId: user.id, expiresAt },
  });

  return { accessToken, refreshToken };
};

export const loginUser = async ({ email, password }) => {
  const user = await prisma.user.findUnique({ where: { email } });

  const isPasswordValid = await bcrypt.compare(
    password,
    user?.passwordHash ?? DUMMY_HASH,
  );

  if (!user || !isPasswordValid)
    throw unauthorized("Invalid email or password");

  const { accessToken, refreshToken } = await generateTokens(user);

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

export const refreshUserTokens = async (refreshToken) => {
  if (!refreshToken) throw unauthorized("Refresh token required");

  const tokenHash = createHash("sha256").update(refreshToken).digest("hex");

  const storedToken = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (
    !storedToken ||
    storedToken.revokedAt ||
    storedToken.expiresAt <= new Date()
  ) {
    throw unauthorized("Invalid or expired refresh token");
  }

  return prisma.$transaction(async (tx) => {
    const revoked = await tx.refreshToken.updateMany({
      where: {
        id: storedToken.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { revokedAt: new Date() },
    });

    if (revoked.count !== 1)
      throw unauthorized("Refresh token already used or expired");

    return generateTokens(storedToken.user, tx);
  });
};
