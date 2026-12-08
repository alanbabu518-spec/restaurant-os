import "dotenv/config";
import app from "./app.js";
import prisma from "./config/database.js";

const PORT = process.env.PORT || 5007;

const startServer = async () => {
  try {
    await prisma.$connect();

    const result = await prisma.$queryRaw`
  SELECT current_database() AS database,
         current_schema() AS schema
`;

    console.log("Connected database:", result);

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
