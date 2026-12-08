import { useState } from "react";
import { deleteTable } from "../../services/tableService.js";

const DeleteTableModal = ({ table, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleDelete = async () => {
    try {
      setLoading(true);
      setError("");

      await deleteTable(table.id);
      await onSuccess();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete table.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl">
        <div className="p-6">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-xl">
            🗑️
          </div>

          <h2 className="text-xl font-bold text-stone-900">Delete Table</h2>

          <p className="mt-2 text-sm leading-6 text-stone-500">
            Are you sure you want to delete table{" "}
            <span className="font-semibold text-stone-900">
              {table.tableNumber}
            </span>
            ? This action cannot be undone.
          </p>

          {error && (
            <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
              {error}
            </p>
          )}

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-xl border border-stone-200 px-5 py-2.5 text-sm font-semibold text-stone-600 hover:bg-stone-50"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleDelete}
              disabled={loading}
              className="rounded-xl bg-red-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Deleting..." : "Delete Table"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeleteTableModal;
