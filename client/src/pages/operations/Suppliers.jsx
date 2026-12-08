import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  getSuppliers,
  getIngredients,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  addSupplierIngredient,
  removeSupplierIngredient,
} from "../../services/operationsService.js";

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  address: "",
  contactPerson: "",
  notes: "",
};

const emptyLinkForm = {
  ingredientId: "",
  unitCost: "",
  supplierProductCode: "",
};

const Suppliers = () => {
  const { user } = useAuth();
  const canManage = ["OWNER", "MANAGER"].includes(user?.role);

  const [suppliers, setSuppliers] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [search, setSearch] = useState("");

  const [form, setForm] = useState(emptyForm);
  const [linkForm, setLinkForm] = useState(emptyLinkForm);

  const [editing, setEditing] = useState(null);
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = async () => {
    try {
      setError("");

      const [supplierData, ingredientData] = await Promise.all([
        getSuppliers(),
        getIngredients(),
      ]);

      setSuppliers(supplierData);
      setIngredients(ingredientData);

      setSelectedSupplier((current) =>
        current
          ? supplierData.find((supplier) => supplier.id === current.id) || null
          : null,
      );
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load suppliers.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredSuppliers = useMemo(() => {
    const term = search.toLowerCase();

    return suppliers.filter((supplier) => {
      return (
        supplier.name?.toLowerCase().includes(term) ||
        supplier.email?.toLowerCase().includes(term) ||
        supplier.phone?.toLowerCase().includes(term) ||
        supplier.contactPerson?.toLowerCase().includes(term)
      );
    });
  }, [suppliers, search]);

  const linkedIngredientCount = suppliers.reduce(
    (total, supplier) => total + (supplier.ingredients?.length || 0),
    0,
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
    setError("");
  };

  const openEdit = (supplier) => {
    setEditing(supplier);
    setForm({
      name: supplier.name || "",
      email: supplier.email || "",
      phone: supplier.phone || "",
      address: supplier.address || "",
      contactPerson: supplier.contactPerson || "",
      notes: supplier.notes || "",
    });
    setShowForm(true);
    setError("");
  };

  const closeForm = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(false);
  };

  const submitSupplier = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        contactPerson: form.contactPerson.trim(),
        notes: form.notes.trim(),
      };

      if (editing) {
        await updateSupplier(editing.id, payload);
        setSuccess("Supplier updated successfully.");
      } else {
        await createSupplier(payload);
        setSuccess("Supplier created successfully.");
      }

      closeForm();
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save supplier.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (supplier) => {
    const confirmed = window.confirm(`Delete supplier "${supplier.name}"?`);

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await deleteSupplier(supplier.id);

      if (selectedSupplier?.id === supplier.id) {
        setSelectedSupplier(null);
      }

      setSuccess("Supplier deleted successfully.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete supplier.");
    }
  };

  const openLinkForm = (supplier) => {
    setSelectedSupplier(supplier);
    setLinkForm(emptyLinkForm);
    setError("");
  };

  const submitIngredientLink = async (event) => {
    event.preventDefault();

    if (!selectedSupplier) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await addSupplierIngredient(selectedSupplier.id, {
        ingredientId: linkForm.ingredientId,
        unitCost: linkForm.unitCost ? Number(linkForm.unitCost) : undefined,
        supplierProductCode: linkForm.supplierProductCode.trim() || undefined,
      });

      setSuccess("Ingredient linked to supplier successfully.");
      setLinkForm(emptyLinkForm);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to link ingredient.");
    } finally {
      setSaving(false);
    }
  };

  const unlinkIngredient = async (supplier, ingredientId) => {
    const confirmed = window.confirm(
      "Remove this ingredient from the supplier?",
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await removeSupplierIngredient(supplier.id, ingredientId);
      setSuccess("Ingredient association removed.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to remove ingredient.");
    }
  };

  const closeLinkPanel = () => {
    setSelectedSupplier(null);
    setLinkForm(emptyLinkForm);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-orange-600">
            Restaurant operations
          </p>
          <h1 className="mt-1 text-2xl font-bold text-stone-900">
            Supplier Management
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Manage supplier details and the ingredients they provide.
          </p>
        </div>

        {canManage && (
          <button
            onClick={openCreate}
            className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white hover:bg-orange-600"
          >
            + Add supplier
          </button>
        )}
      </div>

      {/* Feedback */}
      {error && (
        <div className="flex justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button onClick={() => setError("")}>✕</button>
        </div>
      )}

      {success && (
        <div className="flex justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <span>{success}</span>
          <button onClick={() => setSuccess("")}>✕</button>
        </div>
      )}

      {/* Summary */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="text-sm text-stone-500">Total suppliers</p>
          <p className="mt-2 text-3xl font-bold text-stone-900">
            {suppliers.length}
          </p>
          <p className="mt-1 text-xs text-stone-400">Registered suppliers</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="text-sm text-stone-500">Linked ingredients</p>
          <p className="mt-2 text-3xl font-bold text-orange-600">
            {linkedIngredientCount}
          </p>
          <p className="mt-1 text-xs text-stone-400">
            Supplier ingredient associations
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="text-sm text-stone-500">Available ingredients</p>
          <p className="mt-2 text-3xl font-bold text-stone-900">
            {ingredients.length}
          </p>
          <p className="mt-1 text-xs text-stone-400">
            Ingredients in your inventory
          </p>
        </div>
      </div>

      {/* Supplier form */}
      {showForm && canManage && (
        <section className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-stone-900">
                {editing ? "Edit supplier" : "Add supplier"}
              </h2>
              <p className="mt-1 text-sm text-stone-500">
                Enter the supplier's contact information.
              </p>
            </div>
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg border border-stone-200 px-3 py-2 text-sm text-stone-600 hover:bg-stone-50"
            >
              Close
            </button>
          </div>

          <form onSubmit={submitSupplier} className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-stone-700">
              Supplier name
              <input
                required
                minLength={2}
                maxLength={150}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Business or supplier name"
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-3 font-normal outline-none focus:border-orange-400"
              />
            </label>

            <label className="text-sm font-medium text-stone-700">
              Email address
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="supplier@example.com"
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-3 font-normal outline-none focus:border-orange-400"
              />
            </label>

            <label className="text-sm font-medium text-stone-700">
              Phone number
              <input
                maxLength={30}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="Contact number"
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-3 font-normal outline-none focus:border-orange-400"
              />
            </label>

            <label className="text-sm font-medium text-stone-700">
              Contact person
              <input
                maxLength={150}
                value={form.contactPerson}
                onChange={(e) =>
                  setForm({ ...form, contactPerson: e.target.value })
                }
                placeholder="Contact person's name"
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-3 font-normal outline-none focus:border-orange-400"
              />
            </label>

            <label className="text-sm font-medium text-stone-700 sm:col-span-2">
              Address
              <textarea
                rows={2}
                maxLength={500}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Supplier address"
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-3 font-normal outline-none focus:border-orange-400"
              />
            </label>

            <label className="text-sm font-medium text-stone-700 sm:col-span-2">
              Notes
              <textarea
                rows={2}
                maxLength={1000}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Additional supplier information"
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-3 font-normal outline-none focus:border-orange-400"
              />
            </label>

            <div className="flex gap-2 sm:col-span-2">
              <button
                disabled={saving}
                className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
              >
                {saving
                  ? "Saving..."
                  : editing
                    ? "Save changes"
                    : "Create supplier"}
              </button>
              <button
                type="button"
                onClick={closeForm}
                className="rounded-xl border border-stone-200 px-5 py-2.5 text-sm font-semibold text-stone-600 hover:bg-stone-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Search */}
      <section className="rounded-2xl border border-stone-200 bg-white p-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search supplier, email, phone or contact person..."
          className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
        />
        <p className="mt-3 text-xs text-stone-500">
          Showing {filteredSuppliers.length} of {suppliers.length} suppliers
        </p>
      </section>

      {/* Supplier cards */}
      {loading ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
          Loading suppliers...
        </div>
      ) : filteredSuppliers.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center">
          <h3 className="font-semibold text-stone-800">No suppliers found</h3>
          <p className="mt-1 text-sm text-stone-500">
            Try another search or add a new supplier.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {filteredSuppliers.map((supplier) => (
            <article
              key={supplier.id}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="break-words text-lg font-bold text-stone-900">
                    {supplier.name}
                  </h2>
                  <p className="mt-1 text-sm text-stone-500">
                    {supplier.contactPerson || "No contact person"}
                  </p>
                </div>

                {canManage && (
                  <div className="flex shrink-0 gap-3 text-sm">
                    <button
                      onClick={() => openEdit(supplier)}
                      className="font-medium text-orange-600 hover:text-orange-700"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(supplier)}
                      className="font-medium text-red-600 hover:text-red-700"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-4 grid gap-2 text-sm text-stone-600">
                <p>
                  <span className="font-medium text-stone-800">Email:</span>{" "}
                  {supplier.email || "Not provided"}
                </p>
                <p>
                  <span className="font-medium text-stone-800">Phone:</span>{" "}
                  {supplier.phone || "Not provided"}
                </p>
                <p>
                  <span className="font-medium text-stone-800">Address:</span>{" "}
                  {supplier.address || "Not provided"}
                </p>
              </div>

              {supplier.notes && (
                <p className="mt-3 rounded-lg bg-stone-50 p-3 text-sm text-stone-600">
                  {supplier.notes}
                </p>
              )}

              <div className="mt-5 border-t border-stone-100 pt-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-stone-900">
                    Supplied ingredients
                  </h3>
                  <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-600">
                    {supplier.ingredients?.length || 0} linked
                  </span>
                </div>

                {supplier.ingredients?.length ? (
                  <div className="space-y-2">
                    {supplier.ingredients.map((relation) => (
                      <div
                        key={relation.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-stone-50 px-3 py-2"
                      >
                        <div>
                          <p className="text-sm font-medium text-stone-800">
                            {relation.ingredient?.name || "Ingredient"}
                          </p>
                          <p className="text-xs text-stone-500">
                            {relation.unitCost != null
                              ? `Unit cost: ₹${Number(relation.unitCost).toFixed(2)}`
                              : "No unit cost set"}
                            {relation.supplierProductCode
                              ? ` · Code: ${relation.supplierProductCode}`
                              : ""}
                          </p>
                        </div>

                        {canManage && (
                          <button
                            onClick={() =>
                              unlinkIngredient(supplier, relation.ingredientId)
                            }
                            className="text-xs font-semibold text-red-600 hover:text-red-700"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-stone-400">
                    No ingredients linked to this supplier.
                  </p>
                )}

                {canManage && (
                  <button
                    onClick={() => openLinkForm(supplier)}
                    className="mt-4 text-sm font-semibold text-orange-600 hover:text-orange-700"
                  >
                    + Link ingredient
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Link ingredient panel */}
      {selectedSupplier && canManage && (
        <section className="rounded-2xl border border-orange-200 bg-orange-50/60 p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-orange-700">
                Supplier association
              </p>
              <h2 className="mt-1 font-semibold text-stone-900">
                Link ingredient — {selectedSupplier.name}
              </h2>
              <p className="mt-1 text-sm text-stone-500">
                Choose an ingredient and enter its supplier-specific details.
              </p>
            </div>
            <button
              type="button"
              onClick={closeLinkPanel}
              className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-600 hover:bg-stone-50"
            >
              Close
            </button>
          </div>

          <form
            onSubmit={submitIngredientLink}
            className="grid gap-3 sm:grid-cols-3"
          >
            <select
              required
              value={linkForm.ingredientId}
              onChange={(e) =>
                setLinkForm({ ...linkForm, ingredientId: e.target.value })
              }
              className="rounded-xl border border-stone-200 bg-white px-3 py-3 text-sm outline-none focus:border-orange-400"
            >
              <option value="">Select ingredient</option>
              {ingredients
                .filter(
                  (ingredient) =>
                    !selectedSupplier.ingredients?.some(
                      (relation) => relation.ingredientId === ingredient.id,
                    ),
                )
                .map((ingredient) => (
                  <option key={ingredient.id} value={ingredient.id}>
                    {ingredient.name} ({ingredient.unit})
                  </option>
                ))}
            </select>

            <input
              type="number"
              min="0.01"
              step="0.01"
              placeholder="Unit cost (optional)"
              value={linkForm.unitCost}
              onChange={(e) =>
                setLinkForm({ ...linkForm, unitCost: e.target.value })
              }
              className="rounded-xl border border-stone-200 bg-white px-3 py-3 text-sm outline-none focus:border-orange-400"
            />

            <input
              maxLength={100}
              placeholder="Supplier product code (optional)"
              value={linkForm.supplierProductCode}
              onChange={(e) =>
                setLinkForm({
                  ...linkForm,
                  supplierProductCode: e.target.value,
                })
              }
              className="rounded-xl border border-stone-200 bg-white px-3 py-3 text-sm outline-none focus:border-orange-400"
            />

            <div className="sm:col-span-3">
              <button
                disabled={
                  saving ||
                  ingredients.every((ingredient) =>
                    selectedSupplier.ingredients?.some(
                      (relation) => relation.ingredientId === ingredient.id,
                    ),
                  )
                }
                className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? "Linking..." : "Link ingredient"}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
};

export default Suppliers;
