import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import authRoutes from "./modules/auth/auth.routes.js";
import errorHandler from "./middlewares/errorHandler.js";
import staffRoutes from "./modules/staff/staff.routes.js";

const app = express();

app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());
app.use("/api/staff", staffRoutes);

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
