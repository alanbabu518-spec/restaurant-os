import { useState } from "react";
import { updateStaff } from "../../services/staffService.js";

const EditStaffModal = ({ staff, actorRole, onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    name: staff.name,
    email: staff.email,
    role: staff.role,
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const roles =
    actorRole === "OWNER"
      ? ["MANAGER", "CHEF", "WAITER", "CASHIER"]
      : ["CHEF", "WAITER", "CASHIER"];

  const handleChange = (event) => {
    setFormData({
      ...formData,
      [event.target.name]: event.target.value,
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const updateData = {
      name: formData.name,
      email: formData.email,
      role: formData.role,
    };

    if (formData.password.trim()) {
      updateData.password = formData.password;
    }

    try {
      setLoading(true);
      setError("");

      await updateStaff(staff.id, updateData);

      onSuccess();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update staff member.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-stone-900">
              Edit Staff Member
            </h2>
            <p className="mt-1 text-sm text-stone-500">
              Update staff information and role.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-xl text-stone-400 hover:text-stone-700"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-stone-700">
              Full Name
            </label>
            <input
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
              minLength={2}
              maxLength={100}
              className="w-full rounded-xl border border-stone-200 px-4 py-3 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-stone-700">
              Email Address
            </label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
              maxLength={100}
              className="w-full rounded-xl border border-stone-200 px-4 py-3 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-stone-700">
              Staff Role
            </label>
            <select
              name="role"
              value={formData.role}
              onChange={handleChange}
              className="w-full rounded-xl border border-stone-200 bg-white px-4 py-3 outline-none focus:border-orange-400"
            >
              {roles.map((role) => (
                <option key={role} value={role}>
                  {role.charAt(0) + role.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-stone-700">
              New Password (Optional)
            </label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              minLength={8}
              placeholder="Leave empty to keep current password"
              className="w-full rounded-xl border border-stone-200 px-4 py-3 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-xl border border-stone-200 px-5 py-2.5 text-sm font-semibold text-stone-600 hover:bg-stone-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
            >
              {loading ? "Updating..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditStaffModal;
