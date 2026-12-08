import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  getExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
} from "../../services/operationsService.js";

const categories = [
  "RENT",
  "SALARY",
  "UTILITIES",
  "MAINTENANCE",
  "MARKETING",
  "TRANSPORT",
  "OTHER",
];

const currency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const dateLabel = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

const currentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const emptyForm = () => ({
  title: "",
  category: "OTHER",
  amount: "",
  expenseDate: new Date().toISOString().slice(0, 10),
  notes: "",
});

const inputClass =
  "w-full rounded-xl border border-stone-200 bg-white px-3.5 py-3 text-sm text-stone-800 outline-none transition placeholder:text-stone-400 focus:border-orange-400 focus:ring-2 focus:ring-orange-100";

export default function Expenses() {
  const { user } = useAuth();
  const canManage = ["OWNER", "MANAGER"].includes(user?.role);

  const [expenses, setExpenses] = useState([]);
  const [month, setMonth] = useState(currentMonth());
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm());

  const loadExpenses = async () => {
    try {
      setLoading(true);
      setError("");
      const data = await getExpenses();
      setExpenses(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load expenses.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExpenses();
  }, []);

  const monthExpenses = useMemo(
    () =>
      expenses.filter((expense) => {
        const d = new Date(expense.expenseDate);
        const expenseMonth = `${d.getFullYear()}-${String(
          d.getMonth() + 1,
        ).padStart(2, "0")}`;
        return expenseMonth === month;
      }),
    [expenses, month],
  );

  const filteredExpenses = useMemo(() => {
    const query = search.trim().toLowerCase();
    return monthExpenses.filter((expense) => {
      const matchesSearch =
        !query ||
        expense.title?.toLowerCase().includes(query) ||
        expense.notes?.toLowerCase().includes(query) ||
        expense.recordedBy?.name?.toLowerCase().includes(query);

      const matchesCategory =
        categoryFilter === "ALL" || expense.category === categoryFilter;

      return matchesSearch && matchesCategory;
    });
  }, [monthExpenses, search, categoryFilter]);

  const total = monthExpenses.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0,
  );

  const categoryTotals = useMemo(
    () =>
      categories
        .map((category) => ({
          category,
          amount: monthExpenses
            .filter((item) => item.category === category)
            .reduce((sum, item) => sum + Number(item.amount || 0), 0),
        }))
        .filter((item) => item.amount > 0)
        .sort((a, b) => b.amount - a.amount),
    [monthExpenses],
  );

  const monthTitle = month
    ? new Date(`${month}-02`).toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
      })
    : "Selected month";

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const openEdit = (expense) => {
    if (!canManage) return;

    setEditing(expense);
    setForm({
      title: expense.title || "",
      category: expense.category || "OTHER",
      amount: expense.amount ?? "",
      expenseDate: new Date(expense.expenseDate).toISOString().slice(0, 10),
      notes: expense.notes || "",
    });
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditing(null);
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
        title: form.title.trim(),
        category: form.category,
        amount: Number(form.amount),
        expenseDate: form.expenseDate,
        notes: form.notes.trim() || null,
      };

      if (editing) {
        await updateExpense(editing.id, payload);
        setSuccess("Expense updated successfully.");
      } else {
        await createExpense(payload);
        setSuccess("Expense recorded successfully.");
      }

      closeForm();
      await loadExpenses();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save expense.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (expense) => {
    if (!canManage) return;

    if (!window.confirm(`Delete "${expense.title}"? This cannot be undone.`))
      return;

    try {
      setError("");
      setSuccess("");
      await deleteExpense(expense.id);
      setSuccess("Expense deleted successfully.");
      await loadExpenses();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete expense.");
    }
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 sm:flex-row sm:items-center sm:p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-600">
            Finance management
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-stone-900">
            Operating Expenses
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Track, review and manage your restaurant's operating costs.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700"
          >
            <span className="text-lg leading-none">+</span> Add expense
          </button>
        )}
      </section>

      {error && <Alert type="error" message={error} />}
      {success && <Alert type="success" message={success} />}

      <section className="flex flex-col justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-semibold text-stone-900">Monthly overview</h2>
          <p className="mt-1 text-xs text-stone-500">
            Showing expense activity for {monthTitle}.
          </p>
        </div>

        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-orange-400"
        />
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <SummaryCard
          label="Total expenses"
          value={loading ? "—" : currency(total)}
          hint={monthTitle}
          icon="₹"
        />

        <SummaryCard
          label="Expense records"
          value={loading ? "—" : monthExpenses.length}
          hint="Transactions this month"
          icon="#"
        />

        <SummaryCard
          label="Highest category"
          value={loading ? "—" : categoryTotals[0]?.category || "—"}
          hint={
            categoryTotals[0]
              ? currency(categoryTotals[0].amount)
              : "No expenses recorded"
          }
          icon="↗"
        />
      </section>

      <section className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-bold text-stone-900">Spending by category</h2>
              <p className="mt-1 text-xs text-stone-500">
                Breakdown of this month's expenses
              </p>
            </div>

            <span className="rounded-lg bg-orange-50 px-2.5 py-1.5 text-xs font-semibold text-orange-700">
              {categoryTotals.length} categories
            </span>
          </div>

          {categoryTotals.length === 0 ? (
            <div className="py-12 text-center text-sm text-stone-400">
              No category data available for this month.
            </div>
          ) : (
            <div className="mt-6 space-y-5">
              {categoryTotals.map((item) => {
                const percentage = total ? (item.amount / total) * 100 : 0;

                return (
                  <div key={item.category}>
                    <div className="mb-2 flex justify-between gap-3 text-sm">
                      <span className="font-medium text-stone-700">
                        {item.category.replaceAll("_", " ")}
                      </span>
                      <span className="font-semibold text-stone-900">
                        {currency(item.amount)}
                      </span>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="h-full rounded-full bg-orange-500 transition-all"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>

                    <p className="mt-1 text-right text-[11px] text-stone-400">
                      {percentage.toFixed(1)}%
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-bold text-stone-900">Expense records</h2>
              <p className="mt-1 text-xs text-stone-500">
                {filteredExpenses.length} matching records
              </p>
            </div>

            <button
              type="button"
              onClick={loadExpenses}
              disabled={loading}
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-600 transition hover:bg-stone-50 disabled:opacity-50"
            >
              ↻ Refresh
            </button>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_170px]">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, notes or staff..."
              className={inputClass}
            />

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className={inputClass}
            >
              <option value="ALL">All categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="py-14 text-center text-sm text-stone-500">
              Loading expenses...
            </div>
          ) : filteredExpenses.length === 0 ? (
            <div className="py-14 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-xl text-orange-600">
                ₹
              </div>
              <p className="mt-3 font-semibold text-stone-800">
                No expenses found
              </p>
              <p className="mt-1 text-sm text-stone-500">
                {canManage
                  ? "Try changing your filters or add a new expense."
                  : "Try changing your filters."}
              </p>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="border-y border-stone-100 bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="px-3 py-3 font-semibold">Expense</th>
                    <th className="px-3 py-3 font-semibold">Category</th>
                    <th className="px-3 py-3 font-semibold">Date</th>
                    <th className="px-3 py-3 text-right font-semibold">
                      Amount
                    </th>
                    {canManage && (
                      <th className="px-3 py-3 text-right font-semibold">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-stone-100">
                  {filteredExpenses.map((expense) => (
                    <tr
                      key={expense.id}
                      className="transition hover:bg-orange-50/30"
                    >
                      <td className="px-3 py-4">
                        <p className="font-semibold text-stone-800">
                          {expense.title}
                        </p>
                        <p className="mt-1 max-w-[190px] truncate text-xs text-stone-400">
                          {expense.recordedBy?.name || expense.notes || "—"}
                        </p>
                      </td>

                      <td className="px-3 py-4">
                        <span className="rounded-full bg-orange-50 px-2.5 py-1 text-[11px] font-semibold text-orange-700">
                          {expense.category}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-3 py-4 text-stone-500">
                        {dateLabel(expense.expenseDate)}
                      </td>

                      <td className="whitespace-nowrap px-3 py-4 text-right font-semibold text-stone-900">
                        {currency(expense.amount)}
                      </td>

                      {canManage && (
                        <td className="px-3 py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEdit(expense)}
                              className="rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-600 hover:border-orange-300 hover:text-orange-700"
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDelete(expense)}
                              className="rounded-lg border border-red-100 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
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
      </section>

      {canManage && showForm && (
        <Modal
          title={editing ? "Edit expense" : "Record a new expense"}
          subtitle="Enter the details of this operating expense."
          onClose={closeForm}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Expense title">
              <input
                required
                minLength={2}
                maxLength={120}
                value={form.title}
                onChange={(e) =>
                  setForm((p) => ({ ...p, title: e.target.value }))
                }
                placeholder="e.g. Electricity bill"
                className={inputClass}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category">
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, category: e.target.value }))
                  }
                  className={inputClass}
                >
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Amount (₹)">
                <input
                  required
                  type="number"
                  min="0.01"
                  max="999999999"
                  step="0.01"
                  value={form.amount}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, amount: e.target.value }))
                  }
                  placeholder="0.00"
                  className={inputClass}
                />
              </Field>
            </div>

            <Field label="Expense date">
              <input
                required
                type="date"
                value={form.expenseDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, expenseDate: e.target.value }))
                }
                className={inputClass}
              />
            </Field>

            <Field label="Notes (optional)">
              <textarea
                rows={3}
                maxLength={500}
                value={form.notes}
                onChange={(e) =>
                  setForm((p) => ({ ...p, notes: e.target.value }))
                }
                placeholder="Add any useful details..."
                className={`${inputClass} resize-none`}
              />
            </Field>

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
                  : editing
                    ? "Save changes"
                    : "Add expense"}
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

      <p className="mt-4 break-words text-2xl font-bold tracking-tight text-stone-900">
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
