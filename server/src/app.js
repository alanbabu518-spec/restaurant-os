import express from "express";
import cors from "cors";

import authRoutes from "./modules/auth/auth.routes.js";
import errorHandler from "./middlewares/errorHandler.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "RestaurantOS API is running",
  });
});

app.use("/api/auth", authRoutes);

// Centralized error handler must come after routes
app.use(errorHandler);

export default app;
