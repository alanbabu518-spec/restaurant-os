import { useState } from "react";
import { deleteStaff } from "../../services/staffService.js";

const DeleteStaffModal = ({ staff, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleDelete = async () => {
    try {
      setLoading(true);
      setError("");

      await deleteStaff(staff.id);

      onSuccess();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete staff member.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-xl font-bold text-stone-900">
          Delete Staff Member?
        </h2>

        <p className="mt-3 text-sm leading-6 text-stone-600">
          Are you sure you want to delete{" "}
          <span className="font-semibold text-stone-900">{staff.name}</span>?
          This action cannot be undone.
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
            className="rounded-xl border border-stone-200 px-5 py-2.5 text-sm font-semibold text-stone-600 hover:bg-stone-50 disabled:opacity-60"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleDelete}
            disabled={loading}
            className="rounded-xl bg-red-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Deleting..." : "Delete Staff"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeleteStaffModal;
