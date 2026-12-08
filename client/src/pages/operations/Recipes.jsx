import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  getRecipes,
  getMenuItems,
  getIngredients,
  createRecipe,
  updateRecipe,
  deleteRecipe,
} from "../../services/operationsService.js";

const emptyForm = {
  menuItemId: "",
  instructions: "",
  preparationTimeMinutes: "",
  servings: "1",
  ingredients: [{ ingredientId: "", quantity: "" }],
};

export default function Recipes() {
  const { user } = useAuth();
  const canManage = ["OWNER", "MANAGER", "CHEF"].includes(user?.role);

  const [recipes, setRecipes] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [ingredients, setIngredients] = useState([]);

  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = async () => {
    try {
      setError("");

      const [recipeData, menuData, ingredientData] = await Promise.all([
        getRecipes(),
        getMenuItems(),
        getIngredients(),
      ]);

      setRecipes(recipeData);
      setMenuItems(menuData);
      setIngredients(ingredientData);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load recipes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredRecipes = useMemo(() => {
    const term = search.toLowerCase();

    return recipes.filter((recipe) => {
      const menuName = recipe.menuItem?.name?.toLowerCase() || "";
      const ingredientNames = recipe.ingredients
        ?.map((item) => item.ingredient?.name?.toLowerCase() || "")
        .join(" ");

      return menuName.includes(term) || ingredientNames.includes(term);
    });
  }, [recipes, search]);

  const totalIngredientsUsed = recipes.reduce(
    (total, recipe) => total + (recipe.ingredients?.length || 0),
    0,
  );

  const resetForm = () => {
    setForm(emptyForm);
    setEditing(null);
    setShowForm(false);
  };

  const changeIngredient = (index, field, value) => {
    setForm((previous) => ({
      ...previous,
      ingredients: previous.ingredients.map((item, i) =>
        i === index ? { ...item, [field]: value } : item,
      ),
    }));
  };

  const addIngredientRow = () => {
    setForm((previous) => ({
      ...previous,
      ingredients: [
        ...previous.ingredients,
        { ingredientId: "", quantity: "" },
      ],
    }));
  };

  const removeIngredientRow = (index) => {
    setForm((previous) => ({
      ...previous,
      ingredients: previous.ingredients.filter((_, i) => i !== index),
    }));
  };

  const startEdit = (recipe) => {
    setEditing(recipe);
    setForm({
      menuItemId: recipe.menuItemId,
      instructions: recipe.instructions || "",
      preparationTimeMinutes: recipe.preparationTimeMinutes ?? "",
      servings: String(recipe.servings || 1),
      ingredients: recipe.ingredients?.length
        ? recipe.ingredients.map((item) => ({
            ingredientId: item.ingredientId,
            quantity: String(Number(item.quantity)),
          }))
        : [{ ingredientId: "", quantity: "" }],
    });
    setShowForm(true);
    setError("");
    setSuccess("");
  };

  const submitRecipe = async (event) => {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload = {
        menuItemId: form.menuItemId,
        instructions: form.instructions.trim(),
        preparationTimeMinutes: form.preparationTimeMinutes
          ? Number(form.preparationTimeMinutes)
          : undefined,
        servings: Number(form.servings),
        ingredients: form.ingredients.map((item) => ({
          ingredientId: item.ingredientId,
          quantity: Number(item.quantity),
        })),
      };

      if (editing) {
        await updateRecipe(editing.id, payload);
        setSuccess("Recipe updated successfully.");
      } else {
        await createRecipe(payload);
        setSuccess("Recipe created successfully.");
      }

      resetForm();
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save recipe.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (recipe) => {
    if (
      !window.confirm(
        `Delete the recipe for "${recipe.menuItem?.name || "this menu item"}"?`,
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      await deleteRecipe(recipe.id);
      setSuccess("Recipe deleted successfully.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete recipe.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-orange-600">
            Restaurant operations
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-stone-900">
            Recipe Management
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Manage preparation instructions and ingredient requirements for your
            menu items.
          </p>
        </div>

        {canManage && (
          <button
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
          >
            + Create recipe
          </button>
        )}
      </div>

      {/* Feedback */}
      {error && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button onClick={() => setError("")} className="font-semibold">
            ✕
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <span>{success}</span>
          <button onClick={() => setSuccess("")} className="font-semibold">
            ✕
          </button>
        </div>
      )}

      {/* Summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="text-sm text-stone-500">Total recipes</p>
          <p className="mt-2 text-3xl font-bold text-stone-900">
            {recipes.length}
          </p>
          <p className="mt-1 text-xs text-stone-400">Configured menu recipes</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="text-sm text-stone-500">Ingredients used</p>
          <p className="mt-2 text-3xl font-bold text-orange-600">
            {totalIngredientsUsed}
          </p>
          <p className="mt-1 text-xs text-stone-400">
            Ingredient entries across recipes
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="text-sm text-stone-500">Available menu items</p>
          <p className="mt-2 text-3xl font-bold text-stone-900">
            {menuItems.filter((item) => item.isAvailable).length}
          </p>
          <p className="mt-1 text-xs text-stone-400">
            Items currently available
          </p>
        </div>
      </div>

      {/* Recipe form */}
      {showForm && canManage && (
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-stone-900">
                {editing ? "Edit recipe" : "Create new recipe"}
              </h2>
              <p className="mt-1 text-sm text-stone-500">
                Define the menu item, ingredients and preparation details.
              </p>
            </div>

            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-stone-200 px-3 py-2 text-sm text-stone-600 hover:bg-stone-50"
            >
              Close
            </button>
          </div>

          <form onSubmit={submitRecipe} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-stone-700 sm:col-span-2">
                Menu item *
                <select
                  required
                  value={form.menuItemId}
                  onChange={(e) =>
                    setForm({ ...form, menuItemId: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3 py-3 font-normal outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                >
                  <option value="">Select menu item</option>
                  {menuItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-sm font-medium text-stone-700">
                Preparation time (minutes)
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={form.preparationTimeMinutes}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      preparationTimeMinutes: e.target.value,
                    })
                  }
                  placeholder="e.g. 20"
                  className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-3 font-normal outline-none focus:border-orange-400"
                />
              </label>

              <label className="text-sm font-medium text-stone-700">
                Servings *
                <input
                  required
                  type="number"
                  min="1"
                  step="1"
                  value={form.servings}
                  onChange={(e) =>
                    setForm({ ...form, servings: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-3 font-normal outline-none focus:border-orange-400"
                />
              </label>

              <label className="text-sm font-medium text-stone-700 sm:col-span-2">
                Preparation instructions
                <textarea
                  rows={4}
                  maxLength={5000}
                  value={form.instructions}
                  onChange={(e) =>
                    setForm({ ...form, instructions: e.target.value })
                  }
                  placeholder="Describe the preparation steps..."
                  className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-3 font-normal outline-none focus:border-orange-400"
                />
              </label>
            </div>

            {/* Ingredients */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-stone-900">
                    Recipe ingredients
                  </h3>
                  <p className="mt-1 text-xs text-stone-500">
                    Add the ingredients and quantities required for this recipe.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={addIngredientRow}
                  className="rounded-lg border border-orange-200 px-3 py-2 text-sm font-semibold text-orange-700 hover:bg-orange-50"
                >
                  + Add ingredient
                </button>
              </div>

              {form.ingredients.map((item, index) => (
                <div
                  key={index}
                  className="grid gap-3 rounded-xl bg-stone-50 p-3 sm:grid-cols-[1fr_150px_auto]"
                >
                  <select
                    required
                    value={item.ingredientId}
                    onChange={(e) =>
                      changeIngredient(index, "ingredientId", e.target.value)
                    }
                    className="min-w-0 rounded-lg border border-stone-200 bg-white px-3 py-3 text-sm outline-none focus:border-orange-400"
                  >
                    <option value="">Select ingredient</option>
                    {ingredients.map((ingredient) => (
                      <option key={ingredient.id} value={ingredient.id}>
                        {ingredient.name} ({ingredient.unit})
                      </option>
                    ))}
                  </select>

                  <input
                    required
                    type="number"
                    min="0.001"
                    step="0.001"
                    placeholder="Quantity"
                    value={item.quantity}
                    onChange={(e) =>
                      changeIngredient(index, "quantity", e.target.value)
                    }
                    className="rounded-lg border border-stone-200 bg-white px-3 py-3 text-sm outline-none focus:border-orange-400"
                  />

                  <button
                    type="button"
                    disabled={form.ingredients.length === 1}
                    onClick={() => removeIngredientRow(index)}
                    className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            {menuItems.length === 0 && (
              <p className="rounded-lg bg-orange-50 p-3 text-sm text-orange-700">
                Add a menu item before creating a recipe.
              </p>
            )}

            {ingredients.length === 0 && (
              <p className="rounded-lg bg-orange-50 p-3 text-sm text-orange-700">
                Add ingredients before creating a recipe.
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                disabled={
                  saving || menuItems.length === 0 || ingredients.length === 0
                }
                className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving
                  ? "Saving..."
                  : editing
                    ? "Save changes"
                    : "Create recipe"}
              </button>

              <button
                type="button"
                onClick={resetForm}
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
          placeholder="Search by menu item or ingredient..."
          className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
        />
      </section>

      {/* Recipe cards */}
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-stone-900">All recipes</h2>
            <p className="mt-1 text-xs text-stone-500">
              Showing {filteredRecipes.length} of {recipes.length} recipes
            </p>
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
            Loading recipes...
          </div>
        ) : filteredRecipes.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center">
            <h3 className="font-semibold text-stone-800">No recipes found</h3>
            <p className="mt-1 text-sm text-stone-500">
              Create a recipe or adjust your search.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {filteredRecipes.map((recipe) => (
              <article
                key={recipe.id}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:shadow-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wide text-orange-600">
                      Recipe
                    </span>
                    <h3 className="mt-1 text-lg font-bold text-stone-900">
                      {recipe.menuItem?.name || "Menu item"}
                    </h3>
                    <p className="mt-1 text-sm text-stone-500">
                      {recipe.preparationTimeMinutes
                        ? `${recipe.preparationTimeMinutes} minutes`
                        : "Preparation time not set"}{" "}
                      · {recipe.servings} servings
                    </p>
                  </div>

                  {canManage && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => startEdit(recipe)}
                        className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(recipe)}
                        className="rounded-lg border border-red-100 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-5">
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
                    Ingredients
                  </h4>

                  {recipe.ingredients?.length ? (
                    <div className="divide-y divide-stone-100 rounded-xl border border-stone-100">
                      {recipe.ingredients.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                        >
                          <span className="text-stone-700">
                            {item.ingredient?.name || "Ingredient"}
                          </span>
                          <span className="font-semibold text-stone-900">
                            {Number(item.quantity)} {item.ingredient?.unit}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-stone-500">
                      No ingredients added.
                    </p>
                  )}
                </div>

                {recipe.instructions && (
                  <div className="mt-5 border-t border-stone-100 pt-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                      Preparation instructions
                    </h4>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-stone-600">
                      {recipe.instructions}
                    </p>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
