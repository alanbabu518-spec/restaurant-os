import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import InventoryTabs from "../../components/inventory/InventoryTabs.jsx";
import {
  getProducts,
  getWarehouses,
  getWarehouseStock,
  getWarehouseMovements,
  recordStockMovement,
  getLowStock,
} from "../../services/inventoryService.js";

const movementTypes = ["PURCHASE", "USAGE", "ADJUSTMENT", "WASTE", "RETURN"];

export default function StockManagement() {
  const { user } = useAuth();
  const canManage = ["OWNER", "MANAGER"].includes(user?.role);

  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [warehouseId, setWarehouseId] = useState("");
  const [stock, setStock] = useState([]);
  const [movements, setMovements] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [form, setForm] = useState({
    ingredientId: "",
    type: "PURCHASE",
    quantity: "",
    notes: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const loadInitial = async () => {
      try {
        const [productData, warehouseData, lowStockData] = await Promise.all([
          getProducts(),
          getWarehouses(),
          getLowStock(),
        ]);

        setProducts(productData);
        setWarehouses(warehouseData);
        setLowStock(lowStockData);

        const defaultWarehouse =
          warehouseData.find((w) => w.isDefault) || warehouseData[0];

        if (defaultWarehouse) setWarehouseId(defaultWarehouse.id);
      } catch (err) {
        setError(err.response?.data?.message || "Unable to load inventory");
      } finally {
        setLoading(false);
      }
    };

    loadInitial();
  }, []);

  const loadWarehouseData = async () => {
    if (!warehouseId) {
      setStock([]);
      setMovements([]);
      return;
    }

    try {
      const [stockData, movementData] = await Promise.all([
        getWarehouseStock(warehouseId),
        getWarehouseMovements(warehouseId),
      ]);

      setStock(stockData);
      setMovements(movementData);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load warehouse stock");
    }
  };

  useEffect(() => {
    loadWarehouseData();
  }, [warehouseId]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await recordStockMovement({
        ingredientId: form.ingredientId,
        warehouseId,
        type: form.type,
        quantity: Number(form.quantity),
        notes: form.notes.trim(),
      });

      setForm({
        ingredientId: "",
        type: "PURCHASE",
        quantity: "",
        notes: "",
      });

      setSuccess("Stock movement recorded successfully.");
      await loadWarehouseData();
      setLowStock(await getLowStock());
      setProducts(await getProducts());
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to record stock movement",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm text-stone-500">Inventory management</p>
        <h2 className="mt-1 text-2xl font-bold text-stone-900">
          Stock in and out
        </h2>
        <p className="mt-1 text-sm text-stone-500">
          Record stock movements and monitor warehouse quantities.
        </p>
      </div>

      <InventoryTabs />

      {error && (
        <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {success && (
        <p className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">
          {success}
        </p>
      )}

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-sm text-stone-500">Products</p>
          <p className="mt-1 text-2xl font-bold">{products.length}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-sm text-stone-500">Warehouses</p>
          <p className="mt-1 text-2xl font-bold">{warehouses.length}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-sm text-stone-500">Low-stock products</p>
          <p className="mt-1 text-2xl font-bold text-orange-600">
            {lowStock.length}
          </p>
        </div>
      </div>

      <div className="mb-6 rounded-2xl border border-stone-200 bg-white p-5">
        <label className="block max-w-md text-sm font-medium text-stone-700">
          Select warehouse
          <select
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
          >
            <option value="">Select a warehouse</option>
            {warehouses.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.name}
                {warehouse.isDefault ? " (Default)" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      {canManage && (
        <form
          onSubmit={submit}
          className="mb-6 rounded-2xl border border-stone-200 bg-white p-5"
        >
          <h3 className="mb-4 font-semibold text-stone-900">
            Record stock movement
          </h3>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm font-medium text-stone-700">
              Product
              <select
                required
                value={form.ingredientId}
                onChange={(e) =>
                  setForm({ ...form, ingredientId: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal"
              >
                <option value="">Select product</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-medium text-stone-700">
              Movement type
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal"
              >
                {movementTypes.map((type) => (
                  <option key={type} value={type}>
                    {type.replace("_", " ")}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-medium text-stone-700">
              Quantity
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal"
              />
            </label>

            <label className="text-sm font-medium text-stone-700">
              Notes
              <input
                maxLength={500}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Optional"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal"
              />
            </label>
          </div>

          <button
            disabled={saving || !warehouseId}
            className="mt-4 rounded-lg bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Record movement"}
          </button>
        </form>
      )}

      <div className="mb-6 overflow-hidden rounded-2xl border border-stone-200 bg-white">
        <div className="border-b border-stone-100 p-4">
          <h3 className="font-semibold text-stone-900">Warehouse stock</h3>
        </div>

        {loading ? (
          <p className="p-5 text-sm text-stone-500">Loading inventory...</p>
        ) : !warehouseId ? (
          <p className="p-5 text-sm text-stone-500">
            Create or select a warehouse to view stock.
          </p>
        ) : stock.length === 0 ? (
          <p className="p-5 text-sm text-stone-500">
            No stock records in this warehouse.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Quantity</th>
                  <th className="px-5 py-3">Threshold</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {stock.map((item) => {
                  const low =
                    Number(item.quantity) <=
                    Number(item.ingredient.lowStockThreshold);

                  return (
                    <tr key={item.id}>
                      <td className="px-5 py-4 font-medium text-stone-900">
                        {item.ingredient.name}
                      </td>
                      <td className="px-5 py-4">
                        {Number(item.quantity).toLocaleString()}{" "}
                        {item.ingredient.unit}
                      </td>
                      <td className="px-5 py-4">
                        {Number(
                          item.ingredient.lowStockThreshold,
                        ).toLocaleString()}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            low
                              ? "bg-orange-50 text-orange-700"
                              : "bg-green-50 text-green-700"
                          }`}
                        >
                          {low ? "Low stock" : "In stock"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
        <div className="border-b border-stone-100 p-4">
          <h3 className="font-semibold text-stone-900">Recent movements</h3>
        </div>

        {movements.length === 0 ? (
          <p className="p-5 text-sm text-stone-500">
            No stock movements found for this warehouse.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Quantity</th>
                  <th className="px-5 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {movements.map((movement) => (
                  <tr key={movement.id}>
                    <td className="whitespace-nowrap px-5 py-4">
                      {new Date(movement.createdAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-4 font-medium">
                      {movement.ingredient?.name || "—"}
                    </td>
                    <td className="px-5 py-4">{movement.type}</td>
                    <td className="px-5 py-4">
                      {Number(movement.quantity).toLocaleString()}
                    </td>
                    <td className="px-5 py-4 text-stone-500">
                      {movement.notes || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
