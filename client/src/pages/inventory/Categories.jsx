import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import InventoryTabs from "../../components/inventory/InventoryTabs.jsx";
import {
  getInventoryCategories,
  createInventoryCategory,
  updateInventoryCategory,
  deleteInventoryCategory,
} from "../../services/inventoryService.js";

export default function Categories() {
  const { user } = useAuth();
  const canManage = ["OWNER", "MANAGER"].includes(user?.role);

  const [categories, setCategories] = useState([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setError("");
      setCategories(await getInventoryCategories());
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load categories");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const reset = () => {
    setName("");
    setDescription("");
    setEditingId(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const payload = { name: name.trim(), description: description.trim() };

      if (editingId) {
        await updateInventoryCategory(editingId, payload);
      } else {
        await createInventoryCategory(payload);
      }

      reset();
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save category");
    }
  };

  const edit = (category) => {
    setEditingId(category.id);
    setName(category.name);
    setDescription(category.description || "");
  };

  const remove = async (category) => {
    if (!window.confirm(`Delete category "${category.name}"?`)) return;

    try {
      setError("");
      await deleteInventoryCategory(category.id);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete category");
    }
  };

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm text-stone-500">Inventory management</p>
        <h2 className="mt-1 text-2xl font-bold text-stone-900">Categories</h2>
        <p className="mt-1 text-sm text-stone-500">
          Organize your inventory categories.
        </p>
      </div>

      <InventoryTabs />

      {canManage && (
        <form
          onSubmit={submit}
          className="mb-6 rounded-2xl border border-stone-200 bg-white p-5"
        >
          <h3 className="mb-4 font-semibold text-stone-900">
            {editingId ? "Edit category" : "Add category"}
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-stone-700">
              Category name
              <input
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Dairy products"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal"
              />
            </label>

            <label className="text-sm font-medium text-stone-700">
              Description
              <input
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal"
              />
            </label>
          </div>

          <div className="mt-4 flex gap-2">
            <button className="rounded-lg bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600">
              {editingId ? "Update category" : "Add category"}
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

      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
        <div className="border-b border-stone-100 p-4">
          <h3 className="font-semibold text-stone-900">Category list</h3>
        </div>

        {loading ? (
          <p className="p-6 text-sm text-stone-500">Loading categories...</p>
        ) : categories.length === 0 ? (
          <p className="p-6 text-sm text-stone-500">
            No inventory categories found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Description</th>
                  <th className="px-5 py-3">Products assigned</th>
                  {canManage && <th className="px-5 py-3">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {categories.map((category) => (
                  <tr key={category.id}>
                    <td className="px-5 py-4 font-medium text-stone-900">
                      {category.name}
                    </td>
                    <td className="px-5 py-4 text-stone-600">
                      {category.description || "—"}
                    </td>
                    <td className="px-5 py-4">
                      {category._count?.ingredients ?? 0}
                    </td>
                    {canManage && (
                      <td className="px-5 py-4">
                        <div className="flex gap-3">
                          <button
                            onClick={() => edit(category)}
                            className="font-medium text-orange-600"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => remove(category)}
                            className="font-medium text-red-600"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    )}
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
