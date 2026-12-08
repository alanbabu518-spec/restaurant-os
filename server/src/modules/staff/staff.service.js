import bcrypt from "bcryptjs";
import prisma from "../../config/database.js";

const createError = (message, statusCode) =>
  Object.assign(new Error(message), { statusCode });

const safeSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
};

// A Manager may only manage non-manager staff. Only the Owner manages Managers.
const assertCanManage = (actorRole, target) => {
  if (actorRole === "MANAGER" && target.role === "MANAGER") {
    throw createError("Managers cannot modify another manager", 403);
  }
};

const findStaff = async (id, restaurantId) => {
  const staff = await prisma.user.findFirst({
    where: { id, restaurantId, role: { not: "OWNER" } },
  });
  if (!staff) throw createError("Staff member not found", 404);
  return staff;
};

export const createStaff = async ({
  name,
  email,
  password,
  role,
  restaurantId,
  actorRole,
}) => {
  if (actorRole === "MANAGER" && role === "MANAGER") {
    throw createError("Managers cannot create another manager", 403);
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) throw createError("Email is already registered", 409);

  const passwordHash = await bcrypt.hash(password, 12);

  return prisma.user.create({
    data: { name, email, passwordHash, role, restaurantId },
    select: { ...safeSelect, restaurantId: true },
  });
};

export const getAllStaff = (restaurantId) =>
  prisma.user.findMany({
    where: { restaurantId, role: { not: "OWNER" } },
    select: safeSelect,
    orderBy: { createdAt: "desc" },
  });

export const getStaffById = async (id, restaurantId) => {
  const staff = await findStaff(id, restaurantId);
  const { id: sid, name, email, role, createdAt } = staff;
  return { id: sid, name, email, role, createdAt };
};

export const updateStaff = async (id, restaurantId, data, actorRole) => {
  const existing = await findStaff(id, restaurantId);

  assertCanManage(actorRole, existing);

  if (actorRole === "MANAGER" && data.role === "MANAGER") {
    throw createError("Managers cannot assign the MANAGER role", 403);
  }

  const updateData = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.email !== undefined) updateData.email = data.email;
  if (data.role !== undefined) updateData.role = data.role;
  if (data.password !== undefined)
    updateData.passwordHash = await bcrypt.hash(data.password, 12);

  return prisma.user.update({
    where: { id },
    data: updateData,
    select: { ...safeSelect, restaurantId: true, updatedAt: true },
  });
};

export const deleteStaff = async (
  id,
  restaurantId,
  currentUserId,
  actorRole,
) => {
  if (id === currentUserId)
    throw createError("You cannot delete your own account", 403);

  const existing = await findStaff(id, restaurantId);
  assertCanManage(actorRole, existing);

  try {
    await prisma.user.delete({ where: { id } });
  } catch (error) {
    // Staff who created orders/purchases are referenced by those records
    if (error.code === "P2003") {
      throw createError(
        "This staff member has order or purchase history and cannot be deleted",
        409,
      );
    }
    throw error;
  }

  return { message: "Staff member deleted successfully" };
};
