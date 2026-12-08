import "dotenv/config";
import app from "./app.js";
import prisma from "./config/database.js";

// One timezone for "today" / "this month" on the dashboard and its SQL
process.env.TZ = process.env.TZ || "Asia/Kolkata";

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is missing. Set it in server/.env");
  process.exit(1);
}

const PORT = process.env.PORT || 5007;

const startServer = async () => {
  try {
    await prisma.$connect();

    const server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });

    const shutdown = async () => {
      server.close(async () => {
        await prisma.$disconnect();
        process.exit(0);
      });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
