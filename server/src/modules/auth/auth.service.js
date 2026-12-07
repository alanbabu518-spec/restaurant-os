import bcrypt from "bcryptjs";
import prisma from "../../config/database.js";
import jwt from "jsonwebtoken";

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


// Keep your existing imports and registerOwner function.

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
  const isPasswordValid = await bcrypt.compare(
    password,
    user.passwordHash
  );

  if (!isPasswordValid) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  // 4. Generate JWT token
  const token = jwt.sign(
    {
      sub: user.id,
      restaurantId: user.restaurantId,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "1d",
    }
  );

  // 5. Return safe user information and token
  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      restaurantId: user.restaurantId,
    },
  };
};
