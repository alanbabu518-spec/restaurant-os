import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getMenuItems,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
} from "../../services/operationsService.js";

const emptyCategory = {
  name: "",
  description: "",
};

const emptyItem = {
  name: "",
  description: "",
  price: "",
  categoryId: "",
  imageUrl: "",
  prepTimeMinutes: "",
  isAvailable: true,
};

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const Menu = () => {
  const { user } = useAuth();
  const canManage = ["OWNER", "MANAGER"].includes(user?.role);

  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [availabilityFilter, setAvailabilityFilter] = useState("ALL");

  const [activeTab, setActiveTab] = useState("ITEMS");
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [showItemForm, setShowItemForm] = useState(false);

  const [editingCategory, setEditingCategory] = useState(null);
  const [editingItem, setEditingItem] = useState(null);

  const [categoryForm, setCategoryForm] = useState(emptyCategory);
  const [itemForm, setItemForm] = useState(emptyItem);

  const loadData = async (showLoader = false) => {
    try {
      if (showLoader) setLoading(true);
      setError("");

      const [categoryData, itemData] = await Promise.all([
        getCategories(),
        getMenuItems(),
      ]);

      setCategories(Array.isArray(categoryData) ? categoryData : []);
      setItems(Array.isArray(itemData) ? itemData : []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load menu data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(true);
  }, []);

  const stats = useMemo(() => {
    const available = items.filter((item) => item.isAvailable).length;

    return {
      totalItems: items.length,
      available,
      unavailable: items.length - available,
      categories: categories.length,
    };
  }, [items, categories]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items.filter((item) => {
      const matchesSearch =
        item.name?.toLowerCase().includes(query) ||
        item.description?.toLowerCase().includes(query) ||
        item.category?.name?.toLowerCase().includes(query);

      const matchesCategory =
        categoryFilter === "ALL" || item.categoryId === categoryFilter;

      const matchesAvailability =
        availabilityFilter === "ALL" ||
        (availabilityFilter === "AVAILABLE" && item.isAvailable) ||
        (availabilityFilter === "UNAVAILABLE" && !item.isAvailable);

      return matchesSearch && matchesCategory && matchesAvailability;
    });
  }, [items, search, categoryFilter, availabilityFilter]);

  const closeCategoryForm = () => {
    setShowCategoryForm(false);
    setEditingCategory(null);
    setCategoryForm(emptyCategory);
  };

  const closeItemForm = () => {
    setShowItemForm(false);
    setEditingItem(null);
    setItemForm(emptyItem);
  };

  const openCreateCategory = () => {
    setEditingCategory(null);
    setCategoryForm(emptyCategory);
    setShowCategoryForm(true);
    setError("");
    setSuccess("");
  };

  const openEditCategory = (category) => {
    setEditingCategory(category);
    setCategoryForm({
      name: category.name || "",
      description: category.description || "",
    });
    setShowCategoryForm(true);
    setError("");
    setSuccess("");
  };

  const openCreateItem = () => {
    setEditingItem(null);
    setItemForm(emptyItem);
    setShowItemForm(true);
    setError("");
    setSuccess("");
  };

  const openEditItem = (item) => {
    setEditingItem(item);
    setItemForm({
      name: item.name || "",
      description: item.description || "",
      price: item.price ?? "",
      categoryId: item.categoryId || "",
      imageUrl: item.imageUrl || "",
      prepTimeMinutes: item.prepTimeMinutes || "",
      isAvailable: Boolean(item.isAvailable),
    });
    setShowItemForm(true);
    setError("");
    setSuccess("");
  };

  const submitCategory = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        name: categoryForm.name.trim(),
        description: categoryForm.description.trim(),
      };

      if (editingCategory) {
        await updateCategory(editingCategory.id, payload);
        setSuccess("Category updated successfully.");
      } else {
        await createCategory(payload);
        setSuccess("Category created successfully.");
      }

      closeCategoryForm();
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save category.");
    } finally {
      setSaving(false);
    }
  };

  const submitItem = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        name: itemForm.name.trim(),
        description: itemForm.description.trim(),
        price: Number(itemForm.price),
        categoryId: itemForm.categoryId || null,
        imageUrl: itemForm.imageUrl.trim(),
        prepTimeMinutes: itemForm.prepTimeMinutes
          ? Number(itemForm.prepTimeMinutes)
          : undefined,
        isAvailable: itemForm.isAvailable,
      };

      if (editingItem) {
        await updateMenuItem(editingItem.id, payload);
        setSuccess("Menu item updated successfully.");
      } else {
        await createMenuItem(payload);
        setSuccess("Menu item created successfully.");
      }

      closeItemForm();
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save menu item.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async (category) => {
    if (!window.confirm(`Delete category "${category.name}"?`)) return;

    try {
      setError("");
      setSuccess("");
      await deleteCategory(category.id);
      setSuccess("Category deleted successfully.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete category.");
    }
  };

  const handleDisableItem = async (item) => {
    if (!window.confirm(`Make "${item.name}" unavailable?`)) return;

    try {
      setError("");
      setSuccess("");
      await deleteMenuItem(item.id);
      setSuccess("Menu item marked as unavailable.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update menu item.");
    }
  };

  return (
    <div className="min-w-0 space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-600">
            RESTAURANT OPERATIONS
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
            Menu Management
          </h1>
          <p className="mt-2 text-sm text-stone-500">
            Organize menu categories, manage dishes, update pricing and control
            availability.
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={openCreateCategory}
              className="rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-semibold text-stone-700 transition hover:bg-stone-50"
            >
              + Category
            </button>
            <button
              onClick={openCreateItem}
              className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
            >
              + Add Menu Item
            </button>
          </div>
        )}
      </div>

      {/* Alerts */}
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
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          ["Total Menu Items", stats.totalItems, "All registered dishes"],
          ["Available Items", stats.available, "Ready for ordering"],
          ["Unavailable Items", stats.unavailable, "Currently disabled"],
          ["Categories", stats.categories, "Menu organization"],
        ].map(([label, value, note]) => (
          <div
            key={label}
            className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm font-medium text-stone-500">{label}</p>
            <p className="mt-4 text-3xl font-bold text-stone-900">{value}</p>
            <p className="mt-1 text-xs text-stone-400">{note}</p>
          </div>
        ))}
      </div>

      {/* Category form */}
      {showCategoryForm && canManage && (
        <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
            <div>
              <h2 className="font-semibold text-stone-900">
                {editingCategory ? "Edit Category" : "Create Category"}
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Organize your restaurant menu.
              </p>
            </div>
            <button
              onClick={closeCategoryForm}
              className="rounded-lg px-3 py-2 text-sm text-stone-500 hover:bg-stone-100"
            >
              Close ✕
            </button>
          </div>

          <form
            onSubmit={submitCategory}
            className="grid gap-4 p-5 sm:grid-cols-2"
          >
            <div>
              <label className="mb-1.5 block text-sm font-medium text-stone-700">
                Category Name *
              </label>
              <input
                required
                minLength={2}
                maxLength={100}
                value={categoryForm.name}
                onChange={(e) =>
                  setCategoryForm({ ...categoryForm, name: e.target.value })
                }
                placeholder="e.g. Main Course"
                className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-stone-700">
                Description
              </label>
              <input
                maxLength={500}
                value={categoryForm.description}
                onChange={(e) =>
                  setCategoryForm({
                    ...categoryForm,
                    description: e.target.value,
                  })
                }
                placeholder="Short category description"
                className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
              />
            </div>

            <div className="flex gap-2 sm:col-span-2">
              <button
                disabled={saving}
                className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
              >
                {saving
                  ? "Saving..."
                  : editingCategory
                    ? "Save Changes"
                    : "Create Category"}
              </button>
              <button
                type="button"
                onClick={closeCategoryForm}
                className="rounded-xl border border-stone-200 px-5 py-3 text-sm font-semibold text-stone-600 hover:bg-stone-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Menu item form */}
      {showItemForm && canManage && (
        <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
            <div>
              <h2 className="font-semibold text-stone-900">
                {editingItem ? "Edit Menu Item" : "Create Menu Item"}
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Add dish information, pricing and availability.
              </p>
            </div>
            <button
              onClick={closeItemForm}
              className="rounded-lg px-3 py-2 text-sm text-stone-500 hover:bg-stone-100"
            >
              Close ✕
            </button>
          </div>

          <form onSubmit={submitItem} className="grid gap-4 p-5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-stone-700">
                Item Name *
              </label>
              <input
                required
                minLength={2}
                maxLength={150}
                value={itemForm.name}
                onChange={(e) =>
                  setItemForm({ ...itemForm, name: e.target.value })
                }
                placeholder="e.g. Chicken Biryani"
                className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-stone-700">
                Category
              </label>
              <select
                value={itemForm.categoryId}
                onChange={(e) =>
                  setItemForm({ ...itemForm, categoryId: e.target.value })
                }
                className="w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none focus:border-orange-400"
              >
                <option value="">No category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-stone-700">
                Price (₹) *
              </label>
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={itemForm.price}
                onChange={(e) =>
                  setItemForm({ ...itemForm, price: e.target.value })
                }
                placeholder="0.00"
                className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-400"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-stone-700">
                Preparation Time (minutes)
              </label>
              <input
                type="number"
                min="1"
                value={itemForm.prepTimeMinutes}
                onChange={(e) =>
                  setItemForm({
                    ...itemForm,
                    prepTimeMinutes: e.target.value,
                  })
                }
                placeholder="e.g. 20"
                className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-stone-700">
                Description
              </label>
              <textarea
                rows={3}
                value={itemForm.description}
                onChange={(e) =>
                  setItemForm({
                    ...itemForm,
                    description: e.target.value,
                  })
                }
                placeholder="Describe the dish..."
                className="w-full resize-y rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-stone-700">
                Image URL
              </label>
              <input
                type="url"
                value={itemForm.imageUrl}
                onChange={(e) =>
                  setItemForm({ ...itemForm, imageUrl: e.target.value })
                }
                placeholder="https://example.com/image.jpg"
                className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-400"
              />
            </div>

            <label className="flex items-center gap-3 rounded-xl bg-stone-50 p-4 text-sm text-stone-700 sm:col-span-2">
              <input
                type="checkbox"
                checked={itemForm.isAvailable}
                onChange={(e) =>
                  setItemForm({
                    ...itemForm,
                    isAvailable: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-orange-500"
              />
              <span>
                <strong className="block font-semibold">
                  Available for ordering
                </strong>
                <span className="mt-0.5 block text-xs text-stone-500">
                  Customers and staff can order this item when enabled.
                </span>
              </span>
            </label>

            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button
                disabled={saving}
                className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
              >
                {saving
                  ? "Saving..."
                  : editingItem
                    ? "Save Changes"
                    : "Create Menu Item"}
              </button>
              <button
                type="button"
                onClick={closeItemForm}
                className="rounded-xl border border-stone-200 px-5 py-3 text-sm font-semibold text-stone-600 hover:bg-stone-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Main content tabs */}
      <div className="flex gap-2 border-b border-stone-200">
        <button
          onClick={() => setActiveTab("ITEMS")}
          className={`border-b-2 px-4 py-3 text-sm font-semibold transition ${
            activeTab === "ITEMS"
              ? "border-orange-500 text-orange-600"
              : "border-transparent text-stone-500 hover:text-stone-800"
          }`}
        >
          Menu Items ({items.length})
        </button>
        <button
          onClick={() => setActiveTab("CATEGORIES")}
          className={`border-b-2 px-4 py-3 text-sm font-semibold transition ${
            activeTab === "CATEGORIES"
              ? "border-orange-500 text-orange-600"
              : "border-transparent text-stone-500 hover:text-stone-800"
          }`}
        >
          Categories ({categories.length})
        </button>
      </div>

      {activeTab === "ITEMS" ? (
        <>
          {/* Filters */}
          <section className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm lg:flex-row">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search menu items..."
              className="min-w-0 flex-1 rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            />

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none focus:border-orange-400"
            >
              <option value="ALL">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>

            <select
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value)}
              className="rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none focus:border-orange-400"
            >
              <option value="ALL">All availability</option>
              <option value="AVAILABLE">Available</option>
              <option value="UNAVAILABLE">Unavailable</option>
            </select>

            <button
              onClick={() => loadData(true)}
              className="rounded-xl border border-stone-200 px-4 py-3 text-sm font-semibold text-stone-600 hover:bg-stone-50"
            >
              ↻ Refresh
            </button>
          </section>

          {/* Menu item cards */}
          <section>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-stone-900">
                  Restaurant Menu
                </h2>
                <p className="mt-1 text-xs text-stone-500">
                  Showing {filteredItems.length} of {items.length} items
                </p>
              </div>
            </div>

            {loading ? (
              <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center text-sm text-stone-500">
                Loading menu items...
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center">
                <p className="font-semibold text-stone-800">
                  No menu items found
                </p>
                <p className="mt-1 text-sm text-stone-500">
                  Try changing your filters or add a new menu item.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filteredItems.map((item) => (
                  <article
                    key={item.id}
                    className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    {item.imageUrl ? (
                      <div className="h-40 overflow-hidden bg-stone-100">
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-full w-full object-cover"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      </div>
                    ) : (
                      <div className="flex h-32 items-center justify-center bg-gradient-to-br from-orange-50 to-stone-100">
                        <span className="text-4xl text-orange-300">♨</span>
                      </div>
                    )}

                    <div className="space-y-4 p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate font-semibold text-stone-900">
                            {item.name}
                          </h3>
                          <p className="mt-1 text-xs text-stone-500">
                            {item.category?.name || "Uncategorized"}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                            item.isAvailable
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-stone-100 text-stone-500"
                          }`}
                        >
                          {item.isAvailable ? "Available" : "Unavailable"}
                        </span>
                      </div>

                      <p className="min-h-10 text-sm leading-5 text-stone-500">
                        {item.description || "No description available."}
                      </p>

                      <div className="flex items-center justify-between border-t border-stone-100 pt-4">
                        <div>
                          <p className="text-xs text-stone-400">Menu price</p>
                          <p className="mt-1 text-lg font-bold text-stone-900">
                            {money(item.price)}
                          </p>
                        </div>
                        {item.prepTimeMinutes && (
                          <div className="text-right">
                            <p className="text-xs text-stone-400">Prep time</p>
                            <p className="mt-1 text-sm font-semibold text-stone-700">
                              {item.prepTimeMinutes} min
                            </p>
                          </div>
                        )}
                      </div>

                      {canManage && (
                        <div className="flex gap-2 border-t border-stone-100 pt-4">
                          <button
                            onClick={() => openEditItem(item)}
                            className="flex-1 rounded-xl border border-stone-200 px-3 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-50"
                          >
                            Edit Item
                          </button>
                          {item.isAvailable && (
                            <button
                              onClick={() => handleDisableItem(item)}
                              className="rounded-xl border border-red-100 px-3 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                            >
                              Disable
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      ) : (
        /* Categories */
        <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
            <div>
              <h2 className="font-semibold text-stone-900">Menu Categories</h2>
              <p className="mt-1 text-xs text-stone-500">
                Organize your dishes into categories.
              </p>
            </div>
            {canManage && (
              <button
                onClick={openCreateCategory}
                className="rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-600"
              >
                + Add Category
              </button>
            )}
          </div>

          {loading ? (
            <p className="p-10 text-center text-sm text-stone-500">
              Loading categories...
            </p>
          ) : categories.length === 0 ? (
            <p className="p-10 text-center text-sm text-stone-500">
              No categories have been created yet.
            </p>
          ) : (
            <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-3">
              {categories.map((category) => (
                <article
                  key={category.id}
                  className="rounded-xl border border-stone-200 p-5 transition hover:border-orange-200 hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-stone-900">
                        {category.name}
                      </h3>
                      <p className="mt-1 text-sm text-stone-500">
                        {category.description || "No description"}
                      </p>
                    </div>
                    <span className="rounded-lg bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-700">
                      {category._count?.menuItems ?? 0} items
                    </span>
                  </div>

                  {canManage && (
                    <div className="mt-5 flex gap-2 border-t border-stone-100 pt-4">
                      <button
                        onClick={() => openEditCategory(category)}
                        className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteCategory(category)}
                        className="rounded-lg border border-red-100 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default Menu;

