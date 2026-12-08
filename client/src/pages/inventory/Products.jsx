import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import InventoryTabs from "../../components/inventory/InventoryTabs.jsx";
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../../services/inventoryService.js";

const units = ["KG", "G", "L", "ML", "PCS", "PACK", "BOTTLE"];

const emptyForm = {
  name: "",
  description: "",
  unit: "PCS",
  currentStock: "0",
  lowStockThreshold: "0",
};

export default function Products() {
  const { user } = useAuth();
  const canManage = ["OWNER", "MANAGER"].includes(user?.role);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadProducts = async () => {
    try {
      setError("");
      setProducts(await getProducts());
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const filteredProducts = useMemo(
    () =>
      products.filter((product) =>
        product.name.toLowerCase().includes(search.toLowerCase()),
      ),
    [products, search],
  );

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const startEdit = (product) => {
    setEditingId(product.id);
    setForm({
      name: product.name || "",
      description: product.description || "",
      unit: product.unit,
      currentStock: String(product.currentStock ?? 0),
      lowStockThreshold: String(product.lowStockThreshold ?? 0),
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      unit: form.unit,
      lowStockThreshold: Number(form.lowStockThreshold),
    };

    try {
      if (editingId) {
        await updateProduct(editingId, payload);
      } else {
        payload.currentStock = Number(form.currentStock);
        await createProduct(payload);
      }

      resetForm();
      await loadProducts();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save product");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product) => {
    if (!window.confirm(`Delete ${product.name}?`)) return;

    try {
      setError("");
      await deleteProduct(product.id);
      await loadProducts();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete product");
    }
  };

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm text-stone-500">Inventory management</p>
        <h2 className="mt-1 text-2xl font-bold text-stone-900">Products</h2>
        <p className="mt-1 text-sm text-stone-500">
          Manage ingredients, units and stock thresholds.
        </p>
      </div>

      <InventoryTabs />

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-sm text-stone-500">Total products</p>
          <p className="mt-1 text-2xl font-bold text-stone-900">
            {products.length}
          </p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-sm text-stone-500">Low stock</p>
          <p className="mt-1 text-2xl font-bold text-orange-600">
            {
              products.filter(
                (p) => Number(p.currentStock) <= Number(p.lowStockThreshold),
              ).length
            }
          </p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-sm text-stone-500">Units used</p>
          <p className="mt-1 text-2xl font-bold text-stone-900">
            {new Set(products.map((p) => p.unit)).size}
          </p>
        </div>
      </div>

      {canManage && (
        <form
          onSubmit={handleSubmit}
          className="mb-6 rounded-2xl border border-stone-200 bg-white p-5"
        >
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-stone-900">
              {editingId ? "Edit product" : "Add product"}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-sm text-stone-500 hover:text-stone-900"
              >
                Cancel edit
              </button>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-sm font-medium text-stone-700">
              Product name
              <input
                required
                minLength={2}
                maxLength={150}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                placeholder="e.g. Basmati rice"
              />
            </label>

            <label className="text-sm font-medium text-stone-700">
              Unit
              <select
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal"
              >
                {units.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </label>

            {!editingId && (
              <label className="text-sm font-medium text-stone-700">
                Initial stock
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.currentStock}
                  onChange={(e) =>
                    setForm({ ...form, currentStock: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal"
                />
              </label>
            )}

            <label className="text-sm font-medium text-stone-700">
              Low-stock threshold
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.lowStockThreshold}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lowStockThreshold: e.target.value,
                  })
                }
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal"
              />
            </label>

            <label className="text-sm font-medium text-stone-700 sm:col-span-2">
              Description
              <input
                maxLength={500}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal"
                placeholder="Optional description"
              />
            </label>
          </div>

          <button
            disabled={saving}
            className="mt-4 rounded-lg bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
          >
            {saving
              ? "Saving..."
              : editingId
                ? "Update product"
                : "Add product"}
          </button>
        </form>
      )}

      <div className="rounded-2xl border border-stone-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-stone-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="font-semibold text-stone-900">Product list</h3>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="rounded-lg border border-stone-200 px-3 py-2 text-sm outline-none focus:border-orange-400"
          />
        </div>

        {error && (
          <p className="m-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {loading ? (
          <p className="p-6 text-sm text-stone-500">Loading products...</p>
        ) : filteredProducts.length === 0 ? (
          <p className="p-6 text-sm text-stone-500">No products found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Unit</th>
                  <th className="px-5 py-3">Current stock</th>
                  <th className="px-5 py-3">Threshold</th>
                  <th className="px-5 py-3">Status</th>
                  {canManage && <th className="px-5 py-3">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredProducts.map((product) => {
                  const low =
                    Number(product.currentStock) <=
                    Number(product.lowStockThreshold);

                  return (
                    <tr key={product.id}>
                      <td className="px-5 py-4">
                        <p className="font-medium text-stone-900">
                          {product.name}
                        </p>
                        <p className="text-xs text-stone-500">
                          {product.description || "—"}
                        </p>
                      </td>
                      <td className="px-5 py-4">{product.unit}</td>
                      <td className="px-5 py-4 font-medium">
                        {Number(product.currentStock).toLocaleString()}
                      </td>
                      <td className="px-5 py-4">
                        {Number(product.lowStockThreshold).toLocaleString()}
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
                      {canManage && (
                        <td className="px-5 py-4">
                          <div className="flex gap-3">
                            <button
                              onClick={() => startEdit(product)}
                              className="font-medium text-orange-600 hover:text-orange-700"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDelete(product)}
                              className="font-medium text-red-600 hover:text-red-700"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
