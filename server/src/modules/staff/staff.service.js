import bcrypt from "bcryptjs";
import prisma from "../../config/database.js";

// Helper for application errors
const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

// Create a staff member
export const createStaff = async ({
  name,
  email,
  password,
  role,
  restaurantId,
  actorRole,
}) => {
  // Managers cannot create another manager
  if (actorRole === "MANAGER" && role === "MANAGER") {
    throw createError("Managers cannot create another manager", 403);
  }

  // Check duplicate email
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    throw createError("Email is already registered", 409);
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, 12);

  // Create staff member
  return prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role,
      restaurantId,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      restaurantId: true,
      createdAt: true,
    },
  });
};

// Get all staff members in a restaurant
export const getAllStaff = async (restaurantId) => {
  return prisma.user.findMany({
    where: {
      restaurantId,
      role: {
        not: "OWNER",
      },
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
};

// Get one staff member
export const getStaffById = async (id, restaurantId) => {
  const staff = await prisma.user.findFirst({
    where: {
      id,
      restaurantId,
      role: {
        not: "OWNER",
      },
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
  });

  if (!staff) {
    throw createError("Staff member not found", 404);
  }

  return staff;
};

// Update staff member
export const updateStaff = async (id, restaurantId, data, actorRole) => {
  const existingStaff = await prisma.user.findFirst({
    where: {
      id,
      restaurantId,
      role: {
        not: "OWNER",
      },
    },
  });

  if (!existingStaff) {
    throw createError("Staff member not found", 404);
  }

  // Managers cannot promote staff to manager
  if (actorRole === "MANAGER" && data.role === "MANAGER") {
    throw createError("Managers cannot assign the MANAGER role", 403);
  }

  const updateData = {};

  if (data.name !== undefined) {
    updateData.name = data.name;
  }

  if (data.email !== undefined) {
    updateData.email = data.email;
  }

  if (data.role !== undefined) {
    updateData.role = data.role;
  }

  if (data.password !== undefined) {
    updateData.passwordHash = await bcrypt.hash(data.password, 12);
  }

  return prisma.user.update({
    where: { id },
    data: updateData,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      restaurantId: true,
      updatedAt: true,
    },
  });
};

// Delete staff member
export const deleteStaff = async (id, restaurantId, currentUserId) => {
  if (id === currentUserId) {
    throw createError("You cannot delete your own account", 403);
  }

  const existingStaff = await prisma.user.findFirst({
    where: {
      id,
      restaurantId,
      role: {
        not: "OWNER",
      },
    },
  });

  if (!existingStaff) {
    throw createError("Staff member not found", 404);
  }

  await prisma.user.delete({
    where: { id },
  });

  return { message: "Staff member deleted successfully" };
};
