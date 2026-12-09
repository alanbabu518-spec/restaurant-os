import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";

// Middleware
import errorHandler from "./middlewares/errorHandler.js";

// Routes
import authRoutes from "./modules/auth/auth.routes.js";
import staffRoutes from "./modules/staff/staff.routes.js";
import tableRoutes from "./modules/tables/tables.routes.js";
import menuRoutes from "./modules/menu/menu.routes.js";
import ingredientRoutes from "./modules/ingredients/ingredients.routes.js";
import supplierRoutes from "./modules/suppliers/suppliers.routes.js";
import recipeRoutes from "./modules/recipes/recipes.routes.js";
import orderRoutes from "./modules/orders/orders.routes.js";
import dashboardRoutes from "./modules/dashboard/dashboard.routes.js";
import expenseRoutes from "./modules/expenses/expenses.routes.js";
import purchaseRoutes from "./modules/purchases/purchases.routes.js";
import inventoryRoutes from "./modules/inventory/inventory.routes.js";
import purchaseOrderRoutes from "./modules/purchaseOrders/purchaseOrders.routes.js";
import invoiceProcessingRoutes from "./modules/invoiceProcessing/invoiceProcessing.routes.js";
import aiRoutes from "./modules/ai/ai.routes.js";

const app = express();

// behind nginx/a proxy (Docker, Render...) set TRUST_PROXY=1 so rate limits see real client IPs
app.set("trust proxy", Number(process.env.TRUST_PROXY ?? 0));
app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "RestaurantOS API is running",
  });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/tables", tableRoutes);
app.use("/api/menu", menuRoutes);
app.use("/api/ingredients", ingredientRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use("/api/recipes", recipeRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/purchases", purchaseRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/purchase-orders", purchaseOrderRoutes);
app.use("/api/invoice-processing", invoiceProcessingRoutes);
app.use("/api/ai", aiRoutes);

// Centralized error handler must come after all routes
app.use(errorHandler);

export default app;