import { Routes, Route } from "react-router-dom";

import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";

import ProtectedRoute from "./components/ProtectedRoute.jsx";
import HomeRedirect from "./components/HomeRedirect.jsx";
import DashboardLayout from "./components/DashboardLayout.jsx";

import Dashboard from "./pages/Dashboard.jsx";
import Staff from "./pages/operations/Staff.jsx";
import Tables from "./pages/operations/Tables.jsx";
import Orders from "./pages/operations/Orders.jsx";
import Menu from "./pages/operations/Menu.jsx";
import Recipes from "./pages/operations/Recipes.jsx";
import Ingredients from "./pages/operations/Ingredients.jsx";
import Suppliers from "./pages/operations/Suppliers.jsx";

import Products from "./pages/inventory/Products.jsx";
import Categories from "./pages/inventory/Categories.jsx";
import Warehouses from "./pages/inventory/Warehouses.jsx";
import StockManagement from "./pages/inventory/StockManagement.jsx";
import PurchaseOrders from "./pages/inventory/PurchaseOrders.jsx";

import Expenses from "./pages/finance/Expenses.jsx";
import SupplierInvoices from "./pages/finance/SupplierInvoices.jsx";
import AIInsights from "./pages/ai/AIInsights.jsx";

const MGMT = ["OWNER", "MANAGER"];

const App = () => {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route element={<ProtectedRoute roles={MGMT} />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/staff" element={<Staff />} />
            <Route path="/suppliers" element={<Suppliers />} />
            <Route path="/invoices" element={<SupplierInvoices />} />
            <Route path="/ai/insights" element={<AIInsights />} />
            <Route path="/inventory/categories" element={<Categories />} />
            <Route path="/inventory/warehouses" element={<Warehouses />} />
            <Route
              path="/inventory/purchase-orders"
              element={<PurchaseOrders />}
            />
          </Route>

          <Route
            element={<ProtectedRoute roles={["OWNER", "MANAGER", "CHEF"]} />}
          >
            <Route path="/recipes" element={<Recipes />} />
            <Route path="/ingredients" element={<Ingredients />} />
            <Route path="/inventory/products" element={<Products />} />
            <Route path="/inventory/stock" element={<StockManagement />} />
          </Route>

          <Route
            element={<ProtectedRoute roles={["OWNER", "MANAGER", "WAITER"]} />}
          >
            <Route path="/tables" element={<Tables />} />
          </Route>

          <Route
            element={
              <ProtectedRoute roles={["OWNER", "MANAGER", "CHEF", "WAITER"]} />
            }
          >
            <Route path="/menu" element={<Menu />} />
          </Route>

          <Route
            element={<ProtectedRoute roles={["OWNER", "MANAGER", "CASHIER"]} />}
          >
            <Route path="/expenses" element={<Expenses />} />
          </Route>

          <Route path="/orders" element={<Orders />} />
        </Route>
      </Route>

      <Route path="/" element={<HomeRedirect />} />
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
};

export default App;
