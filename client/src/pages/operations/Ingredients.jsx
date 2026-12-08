import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  getIngredients,
  createIngredient,
  updateIngredient,
  deleteIngredient,
  adjustStock,
  getStockMovements,
} from "../../services/operationsService.js";

const units = ["KG", "G", "L", "ML", "PCS", "PACK", "BOTTLE"];
const movementTypes = ["PURCHASE", "USAGE", "ADJUSTMENT", "WASTE", "RETURN"];

const emptyForm = {
  name: "",
  description: "",
  unit: "PCS",
  currentStock: 0,
  lowStockThreshold: 0,
};

const emptyStockForm = {
  type: "PURCHASE",
  quantity: "",
  notes: "",
};

const number = (value) => Number(value || 0);

const statusStyle = (low) =>
  low
    ? "bg-red-50 text-red-700 ring-red-100"
    : "bg-emerald-50 text-emerald-700 ring-emerald-100";

const movementStyle = (type) => {
  if (["PURCHASE", "RETURN"].includes(type))
    return "bg-emerald-50 text-emerald-700";
  if (["USAGE", "WASTE"].includes(type)) return "bg-red-50 text-red-700";
  return "bg-blue-50 text-blue-700";
};

const Ingredients = () => {
  const { user } = useAuth();

  const canManage = ["OWNER", "MANAGER"].includes(user?.role);
  const canAdjust = ["OWNER", "MANAGER", "CHEF"].includes(user?.role);

  const [ingredients, setIngredients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("ALL");

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [adjusting, setAdjusting] = useState(null);
  const [stockForm, setStockForm] = useState(emptyStockForm);
  const [stockSaving, setStockSaving] = useState(false);

  const [historyIngredient, setHistoryIngredient] = useState(null);
  const [movements, setMovements] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadData = async (showLoader = false) => {
    try {
      if (showLoader) setLoading(true);
      setError("");
      const data = await getIngredients();
      setIngredients(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load ingredients.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(true);
  }, []);

  const stats = useMemo(() => {
    const lowStock = ingredients.filter(
      (item) => number(item.currentStock) <= number(item.lowStockThreshold),
    );

    return {
      total: ingredients.length,
      low: lowStock.length,
      healthy: ingredients.length - lowStock.length,
      recipes: ingredients.reduce(
        (sum, item) => sum + number(item._count?.recipeIngredients),
        0,
      ),
    };
  }, [ingredients]);

  const filteredIngredients = useMemo(() => {
    const query = search.trim().toLowerCase();

    return ingredients.filter((item) => {
      const matchesSearch =
        item.name?.toLowerCase().includes(query) ||
        item.description?.toLowerCase().includes(query);

      const low = number(item.currentStock) <= number(item.lowStockThreshold);

      const matchesStock =
        stockFilter === "ALL" ||
        (stockFilter === "LOW" && low) ||
        (stockFilter === "HEALTHY" && !low);

      return matchesSearch && matchesStock;
    });
  }, [ingredients, search, stockFilter]);

  const openCreateForm = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
    setError("");
    setSuccess("");
  };

  const openEditForm = (ingredient) => {
    setEditing(ingredient);
    setForm({
      name: ingredient.name || "",
      description: ingredient.description || "",
      unit: ingredient.unit || "PCS",
      currentStock: number(ingredient.currentStock),
      lowStockThreshold: number(ingredient.lowStockThreshold),
    });
    setShowForm(true);
    setError("");
    setSuccess("");
  };

  const closeForm = () => {
    setShowForm(false);
    setEditing(null);
    setForm(emptyForm);
  };

  const submitIngredient = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        unit: form.unit,
        lowStockThreshold: number(form.lowStockThreshold),
        ...(editing ? {} : { currentStock: number(form.currentStock) }),
      };

      if (editing) {
        await updateIngredient(editing.id, payload);
        setSuccess("Ingredient updated successfully.");
      } else {
        await createIngredient(payload);
        setSuccess("Ingredient created successfully.");
      }

      closeForm();
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save ingredient.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ingredient) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${ingredient.name}?`,
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");
      await deleteIngredient(ingredient.id);
      setSuccess("Ingredient deleted successfully.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete ingredient.");
    }
  };

  const openAdjustment = (ingredient) => {
    setAdjusting(ingredient);
    setStockForm(emptyStockForm);
    setError("");
    setSuccess("");
  };

  const submitStockAdjustment = async (event) => {
    event.preventDefault();

    if (!adjusting) return;

    try {
      setStockSaving(true);
      setError("");
      setSuccess("");

      await adjustStock(adjusting.id, {
        ...stockForm,
        quantity: number(stockForm.quantity),
      });

      setSuccess(`Stock updated for ${adjusting.name}.`);
      setAdjusting(null);
      setStockForm(emptyStockForm);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to adjust stock.");
    } finally {
      setStockSaving(false);
    }
  };

  const openHistory = async (ingredient) => {
    try {
      setHistoryIngredient(ingredient);
      setMovements([]);
      setHistoryLoading(true);
      setError("");

      const data = await getStockMovements(ingredient.id);
      setMovements(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load stock movement history.",
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  const closeHistory = () => {
    setHistoryIngredient(null);
    setMovements([]);
  };

  return (
    <div className="min-w-0 space-y-6">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-600">
            RESTAURANT OPERATIONS
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
            Ingredients
          </h1>
          <p className="mt-2 text-sm text-stone-500">
            Manage kitchen ingredients, monitor stock levels and track inventory
            movements.
          </p>
        </div>

        {canManage && (
          <button
            onClick={openCreateForm}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
          >
            <span className="text-lg leading-none">+</span>
            Add Ingredient
          </button>
        )}
      </div>

      {/* Alerts */}
      {error && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button
            onClick={() => setError("")}
            className="font-semibold"
            aria-label="Dismiss error"
          >
            ✕
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <span>{success}</span>
          <button
            onClick={() => setSuccess("")}
            className="font-semibold"
            aria-label="Dismiss success"
          >
            ✕
          </button>
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total Ingredients",
            value: stats.total,
            note: "Registered ingredients",
            icon: "◈",
          },
          {
            label: "Low Stock",
            value: stats.low,
            note: "Needs attention",
            icon: "!",
          },
          {
            label: "Healthy Stock",
            value: stats.healthy,
            note: "Above threshold",
            icon: "✓",
          },
          {
            label: "Recipe Links",
            value: stats.recipes,
            note: "Ingredient relationships",
            icon: "≋",
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-stone-500">{card.label}</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-lg font-bold text-orange-600">
                {card.icon}
              </span>
            </div>
            <p className="mt-4 text-3xl font-bold tracking-tight text-stone-900">
              {card.value}
            </p>
            <p className="mt-1 text-xs text-stone-400">{card.note}</p>
          </div>
        ))}
      </div>

      {/* Create / edit form */}
      {showForm && canManage && (
        <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="font-semibold text-stone-900">
                {editing ? "Edit Ingredient" : "Create Ingredient"}
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Enter the ingredient details below.
              </p>
            </div>
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg px-3 py-2 text-sm text-stone-500 hover:bg-stone-100"
            >
              Close ✕
            </button>
          </div>

          <form
            onSubmit={submitIngredient}
            className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6"
          >
            <div>
              <label className="mb-1.5 block text-sm font-medium text-stone-700">
                Ingredient Name *
              </label>
              <input
                required
                minLength={2}
                maxLength={150}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Basmati Rice"
                className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-stone-700">
                Measurement Unit *
              </label>
              <select
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
              >
                {units.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </div>

            {!editing && (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">
                  Initial Stock
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.001"
                  value={form.currentStock}
                  onChange={(e) =>
                    setForm({ ...form, currentStock: e.target.value })
                  }
                  className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-sm font-medium text-stone-700">
                Low Stock Threshold
              </label>
              <input
                type="number"
                min="0"
                step="0.001"
                value={form.lowStockThreshold}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lowStockThreshold: e.target.value,
                  })
                }
                className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-stone-700">
                Description
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="Add ingredient details..."
                className="w-full resize-y rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
              />
            </div>

            {editing && (
              <p className="text-xs text-stone-500 sm:col-span-2">
                Current stock is managed separately through stock adjustments.
              </p>
            )}

            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button
                disabled={saving}
                className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving
                  ? "Saving..."
                  : editing
                    ? "Save Changes"
                    : "Create Ingredient"}
              </button>
              <button
                type="button"
                onClick={closeForm}
                className="rounded-xl border border-stone-200 px-5 py-3 text-sm font-semibold text-stone-600 transition hover:bg-stone-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Search and filters */}
      <section className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400">
            ⌕
          </span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ingredients..."
            className="w-full rounded-xl border border-stone-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
          />
        </div>

        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none focus:border-orange-400"
        >
          <option value="ALL">All stock levels</option>
          <option value="LOW">Low stock</option>
          <option value="HEALTHY">Healthy stock</option>
        </select>

        <button
          onClick={() => loadData(true)}
          className="rounded-xl border border-stone-200 px-4 py-3 text-sm font-semibold text-stone-600 transition hover:bg-stone-50"
        >
          ↻ Refresh
        </button>
      </section>

      {/* Ingredients table */}
      <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-2 border-b border-stone-100 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="font-semibold text-stone-900">
              Ingredient Inventory
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              {filteredIngredients.length} of {ingredients.length} ingredients
            </p>
          </div>
          <span className="text-xs text-stone-400">
            Stock levels update after adjustments and purchases
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-stone-500">
            Loading ingredients...
          </div>
        ) : filteredIngredients.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-xl text-stone-400">
              ◈
            </div>
            <h3 className="mt-4 font-semibold text-stone-800">
              No ingredients found
            </h3>
            <p className="mt-1 text-sm text-stone-500">
              {search || stockFilter !== "ALL"
                ? "Try changing your search or filter."
                : "Add your first ingredient to get started."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-5 py-4 font-semibold">Ingredient</th>
                  <th className="px-5 py-4 font-semibold">Current Stock</th>
                  <th className="px-5 py-4 font-semibold">Threshold</th>
                  <th className="px-5 py-4 font-semibold">Stock Status</th>
                  <th className="px-5 py-4 font-semibold">Relationships</th>
                  <th className="px-5 py-4 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredIngredients.map((item) => {
                  const stock = number(item.currentStock);
                  const threshold = number(item.lowStockThreshold);
                  const low = stock <= threshold;

                  return (
                    <tr
                      key={item.id}
                      className="transition hover:bg-stone-50/70"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-stone-900">
                          {item.name}
                        </p>
                        <p className="mt-1 max-w-[220px] truncate text-xs text-stone-500">
                          {item.description || "No description"}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <span className="font-semibold tabular-nums text-stone-900">
                          {stock.toLocaleString("en-IN")}
                        </span>
                        <span className="ml-1 text-xs text-stone-500">
                          {item.unit}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-stone-600">
                        {threshold.toLocaleString("en-IN")} {item.unit}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${statusStyle(low)}`}
                        >
                          {low ? "Low stock" : "In stock"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-2 text-xs text-stone-500">
                          <span className="rounded-lg bg-stone-100 px-2 py-1">
                            {number(item._count?.recipeIngredients)} recipes
                          </span>
                          <span className="rounded-lg bg-stone-100 px-2 py-1">
                            {number(item._count?.suppliers)} suppliers
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          {canAdjust && (
                            <>
                              <button
                                onClick={() => openAdjustment(item)}
                                className="rounded-lg border border-orange-200 px-3 py-2 text-xs font-semibold text-orange-700 transition hover:bg-orange-50"
                              >
                                Adjust
                              </button>
                              <button
                                onClick={() => openHistory(item)}
                                className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-600 transition hover:bg-stone-100"
                              >
                                History
                              </button>
                            </>
                          )}
                          {canManage && (
                            <>
                              <button
                                onClick={() => openEditForm(item)}
                                className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-600 transition hover:bg-stone-100"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => handleDelete(item)}
                                className="rounded-lg border border-red-100 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Stock adjustment panel */}
      {adjusting && canAdjust && (
        <section className="rounded-2xl border border-orange-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-orange-100 bg-orange-50/70 px-5 py-4 sm:px-6">
            <div>
              <h2 className="font-semibold text-stone-900">Stock Adjustment</h2>
              <p className="mt-1 text-xs text-stone-500">
                Update stock for {adjusting.name}
              </p>
            </div>
            <button
              onClick={() => setAdjusting(null)}
              className="rounded-lg px-3 py-2 text-sm text-stone-500 hover:bg-white"
            >
              ✕
            </button>
          </div>

          <form
            onSubmit={submitStockAdjustment}
            className="space-y-4 p-5 sm:p-6"
          >
            <div className="rounded-xl bg-stone-50 p-4">
              <p className="text-xs text-stone-500">Current available stock</p>
              <p className="mt-1 text-2xl font-bold text-stone-900">
                {number(adjusting.currentStock).toLocaleString("en-IN")}{" "}
                <span className="text-sm font-medium text-stone-500">
                  {adjusting.unit}
                </span>
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">
                  Movement Type
                </label>
                <select
                  value={stockForm.type}
                  onChange={(e) =>
                    setStockForm({ ...stockForm, type: e.target.value })
                  }
                  className="w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none focus:border-orange-400"
                >
                  {movementTypes.map((type) => (
                    <option key={type} value={type}>
                      {type.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">
                  {stockForm.type === "ADJUSTMENT"
                    ? `New stock quantity (${adjusting.unit})`
                    : `Quantity (${adjusting.unit})`}
                </label>
                <input
                  required
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={stockForm.quantity}
                  onChange={(e) =>
                    setStockForm({
                      ...stockForm,
                      quantity: e.target.value,
                    })
                  }
                  placeholder="Enter quantity"
                  className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-400"
                />
              </div>
            </div>

            {stockForm.type === "ADJUSTMENT" && (
              <p className="text-xs text-blue-700">
                Adjustment sets the stock to the quantity entered. Other
                movement types add or subtract stock according to the movement
                type.
              </p>
            )}

            <div>
              <label className="mb-1.5 block text-sm font-medium text-stone-700">
                Notes
              </label>
              <input
                maxLength={500}
                value={stockForm.notes}
                onChange={(e) =>
                  setStockForm({ ...stockForm, notes: e.target.value })
                }
                placeholder="Reason for this stock movement..."
                className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-400"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                disabled={stockSaving}
                className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:opacity-60"
              >
                {stockSaving ? "Saving..." : "Save Adjustment"}
              </button>
              <button
                type="button"
                onClick={() => setAdjusting(null)}
                className="rounded-xl border border-stone-200 px-5 py-3 text-sm font-semibold text-stone-600 hover:bg-stone-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Movement history */}
      {historyIngredient && (
        <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="font-semibold text-stone-900">
                Stock Movement History
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                {historyIngredient.name}
              </p>
            </div>
            <button
              onClick={closeHistory}
              className="rounded-lg px-3 py-2 text-sm text-stone-500 hover:bg-stone-100"
            >
              Close ✕
            </button>
          </div>

          {historyLoading ? (
            <p className="p-8 text-center text-sm text-stone-500">
              Loading movement history...
            </p>
          ) : movements.length === 0 ? (
            <p className="p-8 text-center text-sm text-stone-500">
              No stock movements recorded for this ingredient.
            </p>
          ) : (
            <div className="divide-y divide-stone-100">
              {movements.map((movement) => (
                <div
                  key={movement.id}
                  className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6"
                >
                  <div>
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${movementStyle(movement.type)}`}
                    >
                      {movement.type?.replaceAll("_", " ")}
                    </span>
                    <p className="mt-2 text-sm text-stone-700">
                      {movement.notes || "No notes provided"}
                    </p>
                    <p className="mt-1 text-xs text-stone-400">
                      {movement.createdAt
                        ? new Date(movement.createdAt).toLocaleString("en-IN")
                        : "Date unavailable"}
                    </p>
                  </div>
                  <p className="font-semibold tabular-nums text-stone-900">
                    {number(movement.quantity).toLocaleString("en-IN")}{" "}
                    {historyIngredient.unit}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default Ingredients;
