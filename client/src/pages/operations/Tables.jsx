import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  getTables,
  createTable,
  updateTable,
  deleteTable,
} from "../../services/tableService.js";

const statuses = ["AVAILABLE", "OCCUPIED", "RESERVED", "CLEANING"];

const emptyForm = {
  tableNumber: "",
  capacity: "2",
  section: "",
  status: "AVAILABLE",
};

const statusStyles = {
  AVAILABLE: "bg-green-50 text-green-700 border-green-100",
  OCCUPIED: "bg-orange-50 text-orange-700 border-orange-100",
  RESERVED: "bg-blue-50 text-blue-700 border-blue-100",
  CLEANING: "bg-stone-100 text-stone-600 border-stone-200",
};

export default function Tables() {
  const { user } = useAuth();
  const canManage = ["OWNER", "MANAGER"].includes(user?.role);

  const [tables, setTables] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showForm, setShowForm] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadTables = async () => {
    try {
      setError("");
      const data = await getTables();
      setTables(data);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load restaurant tables.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTables();
  }, []);

  const counts = useMemo(
    () => ({
      ALL: tables.length,
      AVAILABLE: tables.filter((table) => table.status === "AVAILABLE").length,
      OCCUPIED: tables.filter((table) => table.status === "OCCUPIED").length,
      RESERVED: tables.filter((table) => table.status === "RESERVED").length,
      CLEANING: tables.filter((table) => table.status === "CLEANING").length,
    }),
    [tables],
  );

  const filteredTables = useMemo(() => {
    const query = search.trim().toLowerCase();

    return tables.filter((table) => {
      const matchesSearch =
        String(table.tableNumber || "")
          .toLowerCase()
          .includes(query) ||
        (table.section || "").toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "ALL" || table.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [tables, search, statusFilter]);

  const openCreateForm = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
    setError("");
    setSuccess("");
  };

  const openEditForm = (table) => {
    setEditing(table);
    setForm({
      tableNumber: String(table.tableNumber || ""),
      capacity: String(table.capacity || 2),
      section: table.section || "",
      status: table.status || "AVAILABLE",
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

  const submitForm = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    const payload = {
      tableNumber: form.tableNumber.trim(),
      capacity: Number(form.capacity),
      section: form.section.trim() || undefined,
      status: form.status,
    };

    try {
      if (editing) {
        await updateTable(editing.id, payload);
        setSuccess("Table updated successfully.");
      } else {
        await createTable(payload);
        setSuccess("Table created successfully.");
      }

      closeForm();
      await loadTables();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save table.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (table) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete table ${table.tableNumber}?`,
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await deleteTable(table.id);
      setSuccess(`Table ${table.tableNumber} deleted successfully.`);
      await loadTables();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete table.");
    }
  };

  const changeStatus = async (table, status) => {
    setError("");
    setSuccess("");

    try {
      await updateTable(table.id, { status });
      setSuccess(`Table ${table.tableNumber} status updated.`);
      await loadTables();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update table status.");
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-orange-600">
            Restaurant operations
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-stone-900">
            Table Management
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Monitor table availability, occupancy and floor sections.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openCreateForm}
            className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-orange-600"
          >
            + Add table
          </button>
        )}
      </header>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{error}</span>
          {!showForm && (
            <button
              type="button"
              onClick={loadTables}
              className="font-semibold underline"
            >
              Try again
            </button>
          )}
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-sm text-green-700">
          {success}
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Object.entries(counts).map(([status, count]) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`rounded-xl border p-4 text-left transition ${
              statusFilter === status
                ? "border-orange-300 bg-orange-50"
                : "border-stone-200 bg-white hover:border-orange-200"
            }`}
          >
            <p className="text-xs font-medium text-stone-500">
              {status === "ALL"
                ? "Total tables"
                : status.charAt(0) + status.slice(1).toLowerCase()}
            </p>
            <p className="mt-2 text-2xl font-bold text-stone-900">{count}</p>
          </button>
        ))}
      </section>

      {showForm && canManage && (
        <form
          onSubmit={submitForm}
          className="space-y-4 rounded-2xl border border-orange-100 bg-white p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-stone-900">
                {editing ? "Edit table" : "Add a new table"}
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Enter the table details below.
              </p>
            </div>
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg px-3 py-2 text-sm text-stone-500 hover:bg-stone-100"
            >
              Close
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-stone-700">
              Table number
              <input
                required
                maxLength={30}
                value={form.tableNumber}
                onChange={(event) =>
                  setForm({ ...form, tableNumber: event.target.value })
                }
                placeholder="e.g. T01"
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2.5 font-normal outline-none focus:border-orange-400"
              />
            </label>

            <label className="text-sm font-medium text-stone-700">
              Seating capacity
              <input
                required
                type="number"
                min="1"
                max="100"
                value={form.capacity}
                onChange={(event) =>
                  setForm({ ...form, capacity: event.target.value })
                }
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2.5 font-normal outline-none focus:border-orange-400"
              />
            </label>

            <label className="text-sm font-medium text-stone-700">
              Section
              <input
                maxLength={100}
                value={form.section}
                onChange={(event) =>
                  setForm({ ...form, section: event.target.value })
                }
                placeholder="e.g. Indoor, Outdoor"
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2.5 font-normal outline-none focus:border-orange-400"
              />
            </label>

            <label className="text-sm font-medium text-stone-700">
              Status
              <select
                value={form.status}
                onChange={(event) =>
                  setForm({ ...form, status: event.target.value })
                }
                className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 font-normal outline-none focus:border-orange-400"
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {status.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
            >
              {saving ? "Saving..." : editing ? "Save changes" : "Create table"}
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg border border-stone-200 px-5 py-2.5 text-sm font-semibold text-stone-600 hover:bg-stone-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-stone-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-stone-900">Restaurant tables</h2>
            <p className="mt-1 text-xs text-stone-500">
              Showing {filteredTables.length} of {tables.length} tables
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search table or section..."
              className="rounded-lg border border-stone-200 px-3 py-2 text-sm outline-none focus:border-orange-400"
            />
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm outline-none focus:border-orange-400"
            >
              <option value="ALL">All statuses</option>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-stone-500">
            Loading tables...
          </div>
        ) : filteredTables.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-medium text-stone-700">No tables found</p>
            <p className="mt-1 text-sm text-stone-500">
              {search || statusFilter !== "ALL"
                ? "Try changing your search or filter."
                : "Add your first restaurant table to get started."}
            </p>
          </div>
        ) : (
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredTables.map((table) => (
              <article
                key={table.id}
                className="rounded-xl border border-stone-200 p-4 transition hover:border-orange-200"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-stone-500">
                      {table.section || "General section"}
                    </p>
                    <h3 className="mt-1 text-xl font-bold text-stone-900">
                      Table {table.tableNumber}
                    </h3>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                      statusStyles[table.status] ||
                      "border-stone-200 bg-stone-100 text-stone-600"
                    }`}
                  >
                    {(table.status || "UNKNOWN").replaceAll("_", " ")}
                  </span>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3">
                  <span className="text-sm text-stone-500">
                    Seating capacity
                  </span>
                  <span className="font-semibold text-stone-900">
                    {table.capacity} guests
                  </span>
                </div>

                {canManage && (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditForm(table)}
                      className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(table)}
                      className="rounded-lg border border-red-100 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      Delete
                    </button>
                    <select
                      value={table.status}
                      onChange={(event) =>
                        changeStatus(table, event.target.value)
                      }
                      aria-label={`Change status for table ${table.tableNumber}`}
                      className="min-w-0 flex-1 rounded-lg border border-stone-200 bg-white px-2 py-2 text-xs"
                    >
                      {statuses.map((status) => (
                        <option key={status} value={status}>
                          {status.replaceAll("_", " ")}
                        </option>
                      ))}
                    </select>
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
