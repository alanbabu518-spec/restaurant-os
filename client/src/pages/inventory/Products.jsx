import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import InventoryTabs from "../../components/inventory/InventoryTabs.jsx";
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../../services/inventoryService.js";

const emptyForm = () => ({
  name: "",
  description: "",
  unit: "",
  currentStock: "0",
  lowStockThreshold: "0",
});

const inputClass =
  "w-full rounded-xl border border-stone-200 bg-white px-3.5 py-3 text-sm text-stone-800 outline-none transition placeholder:text-stone-400 focus:border-orange-400 focus:ring-2 focus:ring-orange-100";

const roleName = (user) => {
  const role = user?.role?.name || user?.role;
  return typeof role === "string" ? role.toUpperCase() : "";
};

export default function Products() {
  const { user } = useAuth();

  const role = roleName(user);
  const canManage = ["OWNER", "MANAGER"].includes(role);

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("ALL");
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadProducts = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await getProducts();
      setProducts(Array.isArray(response) ? response : []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load inventory products.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const isLowStock = (product) =>
    Number(product.currentStock || 0) <= Number(product.lowStockThreshold || 0);

  const lowStockCount = products.filter(isLowStock).length;

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        !query ||
        product.name?.toLowerCase().includes(query) ||
        product.description?.toLowerCase().includes(query) ||
        product.unit?.toLowerCase().includes(query);

      const matchesStock =
        stockFilter === "ALL" ||
        (stockFilter === "LOW" && isLowStock(product)) ||
        (stockFilter === "NORMAL" && !isLowStock(product));

      return matchesSearch && matchesStock;
    });
  }, [products, search, stockFilter]);

  const openCreateForm = () => {
    setEditingProduct(null);
    setForm(emptyForm());
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const openEditForm = (product) => {
    if (!canManage) return;

    setEditingProduct(product);
    setForm({
      name: product.name || "",
      description: product.description || "",
      unit: product.unit || "",
      currentStock: String(product.currentStock ?? 0),
      lowStockThreshold: String(product.lowStockThreshold ?? 0),
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingProduct(null);
    setForm(emptyForm());
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!canManage) return;

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        unit: form.unit.trim(),
        currentStock: Number(form.currentStock),
        lowStockThreshold: Number(form.lowStockThreshold),
      };

      if (editingProduct) {
        await updateProduct(editingProduct.id, payload);
        setSuccess("Product updated successfully.");
      } else {
        await createProduct(payload);
        setSuccess("Product created successfully.");
      }

      closeForm();
      await loadProducts();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save the product.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product) => {
    if (!canManage) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${product.name}"?`,
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      await deleteProduct(product.id);

      setSuccess("Product deleted successfully.");
      await loadProducts();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete the product.");
    }
  };

  return (
    <div className="space-y-6">
      <InventoryTabs />

      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 sm:flex-row sm:items-center sm:p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-600">
            Inventory management
          </p>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-stone-900">
            Products
          </h1>

          <p className="mt-1 text-sm text-stone-500">
            Manage your restaurant products and monitor stock levels.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700"
          >
            <span className="text-lg leading-none">+</span>
            Add product
          </button>
        )}
      </section>

      {error && <Alert type="error" message={error} />}
      {success && <Alert type="success" message={success} />}

      <section className="grid gap-4 sm:grid-cols-3">
        <SummaryCard
          label="Total products"
          value={products.length}
          hint="Products registered"
          icon="□"
        />

        <SummaryCard
          label="Low stock"
          value={lowStockCount}
          hint="Products at or below threshold"
          icon="!"
        />

        <SummaryCard
          label="Normal stock"
          value={products.length - lowStockCount}
          hint="Products above threshold"
          icon="✓"
        />
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-bold text-stone-900">Product inventory</h2>
            <p className="mt-1 text-xs text-stone-500">
              {filteredProducts.length} products found
            </p>
          </div>

          <button
            type="button"
            onClick={loadProducts}
            disabled={loading}
            className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-600 transition hover:bg-stone-50 disabled:opacity-50"
          >
            ↻ Refresh
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_180px]">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className={inputClass}
          />

          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value)}
            className={inputClass}
          >
            <option value="ALL">All stock levels</option>
            <option value="LOW">Low stock</option>
            <option value="NORMAL">Normal stock</option>
          </select>
        </div>

        {loading ? (
          <div className="py-14 text-center text-sm text-stone-500">
            Loading products...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-14 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-2xl text-orange-600">
              □
            </div>

            <p className="mt-3 font-semibold text-stone-800">
              No products found
            </p>

            <p className="mt-1 text-sm text-stone-500">
              {canManage
                ? "Try changing your search or add a new product."
                : "Try changing your search or filter."}
            </p>
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-y border-stone-100 bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-3 py-3 font-semibold">Product</th>
                  <th className="px-3 py-3 font-semibold">Unit</th>
                  <th className="px-3 py-3 text-right font-semibold">
                    Current stock
                  </th>
                  <th className="px-3 py-3 text-right font-semibold">
                    Low stock threshold
                  </th>
                  <th className="px-3 py-3 text-center font-semibold">
                    Status
                  </th>
                  {canManage && (
                    <th className="px-3 py-3 text-right font-semibold">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-stone-100">
                {filteredProducts.map((product) => {
                  const lowStock = isLowStock(product);

                  return (
                    <tr
                      key={product.id}
                      className="transition hover:bg-orange-50/30"
                    >
                      <td className="px-3 py-4">
                        <p className="font-semibold text-stone-800">
                          {product.name}
                        </p>

                        {product.description && (
                          <p className="mt-1 max-w-[220px] truncate text-xs text-stone-400">
                            {product.description}
                          </p>
                        )}
                      </td>

                      <td className="px-3 py-4 text-stone-600">
                        {product.unit || "—"}
                      </td>

                      <td className="px-3 py-4 text-right font-semibold text-stone-900">
                        {Number(product.currentStock || 0)}
                      </td>

                      <td className="px-3 py-4 text-right text-stone-600">
                        {Number(product.lowStockThreshold || 0)}
                      </td>

                      <td className="px-3 py-4 text-center">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            lowStock
                              ? "bg-red-50 text-red-700"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {lowStock ? "Low stock" : "Normal"}
                        </span>
                      </td>

                      {canManage && (
                        <td className="px-3 py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEditForm(product)}
                              className="rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-600 hover:border-orange-300 hover:text-orange-700"
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDelete(product)}
                              className="rounded-lg border border-red-100 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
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
      </section>

      {canManage && showForm && (
        <Modal
          title={editingProduct ? "Edit product" : "Add product"}
          subtitle="Enter the product and stock information."
          onClose={closeForm}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Product name">
              <input
                required
                minLength={2}
                maxLength={120}
                value={form.name}
                onChange={(e) =>
                  setForm((previous) => ({
                    ...previous,
                    name: e.target.value,
                  }))
                }
                placeholder="e.g. Basmati rice"
                className={inputClass}
              />
            </Field>

            <Field label="Description">
              <textarea
                rows={2}
                maxLength={500}
                value={form.description}
                onChange={(e) =>
                  setForm((previous) => ({
                    ...previous,
                    description: e.target.value,
                  }))
                }
                placeholder="Product description..."
                className={`${inputClass} resize-none`}
              />
            </Field>

            <Field label="Unit">
              <input
                required
                maxLength={30}
                value={form.unit}
                onChange={(e) =>
                  setForm((previous) => ({
                    ...previous,
                    unit: e.target.value,
                  }))
                }
                placeholder="e.g. kg, litre, pieces"
                className={inputClass}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Current stock">
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.currentStock}
                  onChange={(e) =>
                    setForm((previous) => ({
                      ...previous,
                      currentStock: e.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </Field>

              <Field label="Low stock threshold">
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.lowStockThreshold}
                  onChange={(e) =>
                    setForm((previous) => ({
                      ...previous,
                      lowStockThreshold: e.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="flex justify-end gap-3 border-t border-stone-100 pt-4">
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-600 hover:bg-stone-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editingProduct
                    ? "Save changes"
                    : "Create product"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function SummaryCard({ label, value, hint, icon }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-stone-500">{label}</p>

        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 font-bold text-orange-600">
          {icon}
        </span>
      </div>

      <p className="mt-4 text-2xl font-bold tracking-tight text-stone-900">
        {value}
      </p>

      <p className="mt-1 text-xs text-stone-400">{hint}</p>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-stone-700">
        {label}
      </span>
      {children}
    </label>
  );
}

function Alert({ type, message }) {
  const styles =
    type === "error"
      ? "border-red-200 bg-red-50 text-red-700"
      : "border-emerald-200 bg-emerald-50 text-emerald-700";

  return (
    <div className={`rounded-xl border px-4 py-3 text-sm ${styles}`}>
      {message}
    </div>
  );
}

function Modal({ title, subtitle, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-stone-950/50 p-4">
      <div className="my-auto w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-stone-900">{title}</h2>
            <p className="mt-1 text-sm text-stone-500">{subtitle}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 text-2xl leading-none text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
