import prisma from "../config/database.js";

// Serializable transactions can fail with P2034 under concurrency; retry instead of returning 500
export const serializable = async (fn, retries = 3) => {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(fn, { isolationLevel: "Serializable" });
    } catch (error) {
      if (error.code !== "P2034" || attempt >= retries) throw error;
    }
  }
};
