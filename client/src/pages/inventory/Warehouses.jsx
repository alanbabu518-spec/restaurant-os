import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import InventoryTabs from "../../components/inventory/InventoryTabs.jsx";
import {
  getWarehouses,
  createWarehouse,
  updateWarehouse,
  deleteWarehouse,
} from "../../services/inventoryService.js";

const initialForm = { name: "", location: "", isDefault: false };

export default function Warehouses() {
  const { user } = useAuth();
  const canManage = ["OWNER", "MANAGER"].includes(user?.role);

  const [warehouses, setWarehouses] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setError("");
      setWarehouses(await getWarehouses());
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load warehouses");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const reset = () => {
    setForm(initialForm);
    setEditingId(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const payload = {
        name: form.name.trim(),
        location: form.location.trim(),
        isDefault: form.isDefault,
      };

      if (editingId) {
        await updateWarehouse(editingId, payload);
      } else {
        await createWarehouse(payload);
      }

      reset();
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save warehouse");
    }
  };

  const edit = (warehouse) => {
    setEditingId(warehouse.id);
    setForm({
      name: warehouse.name,
      location: warehouse.location || "",
      isDefault: warehouse.isDefault,
    });
  };

  const remove = async (warehouse) => {
    if (!window.confirm(`Delete warehouse "${warehouse.name}"?`)) return;

    try {
      setError("");
      await deleteWarehouse(warehouse.id);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete warehouse");
    }
  };

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm text-stone-500">Inventory management</p>
        <h2 className="mt-1 text-2xl font-bold text-stone-900">Warehouses</h2>
        <p className="mt-1 text-sm text-stone-500">
          Manage storage locations and your default warehouse.
        </p>
      </div>

      <InventoryTabs />

      {canManage && (
        <form
          onSubmit={submit}
          className="mb-6 rounded-2xl border border-stone-200 bg-white p-5"
        >
          <h3 className="mb-4 font-semibold text-stone-900">
            {editingId ? "Edit warehouse" : "Add warehouse"}
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-stone-700">
              Warehouse name
              <input
                required
                minLength={2}
                maxLength={100}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Main storage"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal"
              />
            </label>

            <label className="text-sm font-medium text-stone-700">
              Location
              <input
                maxLength={200}
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Optional location"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal"
              />
            </label>
          </div>

          <label className="mt-4 flex items-center gap-2 text-sm text-stone-700">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) =>
                setForm({ ...form, isDefault: e.target.checked })
              }
              className="h-4 w-4 accent-orange-500"
            />
            Set as default warehouse
          </label>

          <div className="mt-4 flex gap-2">
            <button className="rounded-lg bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600">
              {editingId ? "Update warehouse" : "Add warehouse"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={reset}
                className="rounded-lg border border-stone-300 px-4 py-2 text-sm"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {error && (
        <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {loading ? (
          <p className="text-sm text-stone-500">Loading warehouses...</p>
        ) : warehouses.length === 0 ? (
          <p className="text-sm text-stone-500">No warehouses found.</p>
        ) : (
          warehouses.map((warehouse) => (
            <div
              key={warehouse.id}
              className="rounded-2xl border border-stone-200 bg-white p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-stone-900">
                    {warehouse.name}
                  </h3>
                  <p className="mt-1 text-sm text-stone-500">
                    {warehouse.location || "Location not specified"}
                  </p>
                </div>
                {warehouse.isDefault && (
                  <span className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-medium text-orange-700">
                    Default
                  </span>
                )}
              </div>

              <div className="mt-5 border-t border-stone-100 pt-4">
                <p className="text-sm text-stone-500">Stock records</p>
                <p className="mt-1 text-xl font-semibold text-stone-900">
                  {warehouse._count?.stocks ?? 0}
                </p>
              </div>

              {canManage && (
                <div className="mt-4 flex gap-3">
                  <button
                    onClick={() => edit(warehouse)}
                    className="text-sm font-medium text-orange-600"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => remove(warehouse)}
                    className="text-sm font-medium text-red-600"
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
