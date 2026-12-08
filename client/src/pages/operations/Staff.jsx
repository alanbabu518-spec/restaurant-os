import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  getStaff,
  createStaff,
  updateStaff,
  deleteStaff,
} from "../../services/staffService.js";

const roles = ["MANAGER", "CHEF", "WAITER", "CASHIER"];

const emptyForm = {
  name: "",
  email: "",
  password: "",
  role: "WAITER",
};

const Staff = () => {
  const { user } = useAuth();
  const canManage = ["OWNER", "MANAGER"].includes(user?.role);

  const [staff, setStaff] = useState([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadStaff = async () => {
    try {
      setError("");
      const data = await getStaff();
      setStaff(data);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load staff members.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStaff();
  }, []);

  const filteredStaff = useMemo(() => {
    const term = search.toLowerCase();

    return staff.filter((member) => {
      const matchesSearch =
        member.name?.toLowerCase().includes(term) ||
        member.email?.toLowerCase().includes(term);

      const matchesRole = roleFilter === "ALL" || member.role === roleFilter;

      return matchesSearch && matchesRole;
    });
  }, [staff, search, roleFilter]);

  const roleCounts = {
    ALL: staff.length,
    MANAGER: staff.filter((member) => member.role === "MANAGER").length,
    CHEF: staff.filter((member) => member.role === "CHEF").length,
    WAITER: staff.filter((member) => member.role === "WAITER").length,
    CASHIER: staff.filter((member) => member.role === "CASHIER").length,
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setError("");
    setShowForm(true);
  };

  const openEdit = (member) => {
    setEditing(member);
    setForm({
      name: member.name || "",
      email: member.email || "",
      password: "",
      role: member.role || "WAITER",
    });
    setError("");
    setShowForm(true);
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

    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        role: form.role,
      };

      if (form.password.trim()) {
        payload.password = form.password;
      }

      if (editing) {
        await updateStaff(editing.id, payload);
        setSuccess("Staff member updated successfully.");
      } else {
        if (!form.password.trim()) {
          setError("Password is required when creating a staff account.");
          setSaving(false);
          return;
        }

        await createStaff(payload);
        setSuccess("Staff member added successfully.");
      }

      closeForm();
      await loadStaff();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save staff member.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (member) => {
    const confirmed = window.confirm(
      `Delete ${member.name}'s staff account? This action cannot be undone.`,
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await deleteStaff(member.id);
      setSuccess(`${member.name} was removed successfully.`);
      await loadStaff();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete staff member.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-orange-600">
            Restaurant operations
          </p>
          <h1 className="mt-1 text-2xl font-bold text-stone-900">
            Staff Management
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Manage your restaurant team, staff accounts, and roles.
          </p>
        </div>

        {canManage && (
          <button
            onClick={openCreate}
            className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white hover:bg-orange-600"
          >
            + Add staff member
          </button>
        )}
      </div>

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

      <div className="rounded-xl border border-orange-100 bg-orange-50 px-4 py-3">
        <p className="text-xs text-stone-500">Logged in as</p>
        <p className="font-semibold text-stone-900">
          {user?.name || "User"} · {user?.role || "Staff"}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Object.entries(roleCounts).map(([role, count]) => (
          <button
            key={role}
            onClick={() => setRoleFilter(role)}
            className={`rounded-2xl border p-4 text-left transition ${
              roleFilter === role
                ? "border-orange-400 bg-orange-50"
                : "border-stone-200 bg-white hover:border-orange-300"
            }`}
          >
            <p className="text-sm text-stone-500">
              {role === "ALL" ? "Total staff" : role}
            </p>
            <p className="mt-2 text-2xl font-bold text-stone-900">{count}</p>
          </button>
        ))}
      </div>

      {showForm && canManage && (
        <section className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-stone-900">
                {editing ? "Edit staff member" : "Add staff member"}
              </h2>
              <p className="mt-1 text-sm text-stone-500">
                Enter the staff account details below.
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

          <form onSubmit={submitForm} className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-stone-700">
              Full name
              <input
                required
                minLength={2}
                maxLength={100}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Enter full name"
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-3 font-normal outline-none focus:border-orange-400"
              />
            </label>

            <label className="text-sm font-medium text-stone-700">
              Email address
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="staff@example.com"
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-3 font-normal outline-none focus:border-orange-400"
              />
            </label>

            <label className="text-sm font-medium text-stone-700">
              {editing ? "New password (optional)" : "Password"}
              <input
                required={!editing}
                type="password"
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={
                  editing
                    ? "Leave blank to keep current"
                    : "Minimum 8 characters"
                }
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-3 font-normal outline-none focus:border-orange-400"
              />
            </label>

            <label className="text-sm font-medium text-stone-700">
              Staff role
              <select
                required
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3 py-3 font-normal outline-none focus:border-orange-400"
              >
                {roles.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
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
                    : "Create staff account"}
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

      <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
        <div className="border-b border-stone-100 p-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or email..."
              className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-400"
            />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none focus:border-orange-400"
            >
              <option value="ALL">All roles</option>
              {roles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>
          <p className="mt-3 text-xs text-stone-500">
            Showing {filteredStaff.length} of {staff.length} team members
          </p>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-stone-500">
            Loading staff members...
          </div>
        ) : filteredStaff.length === 0 ? (
          <div className="p-10 text-center">
            <h3 className="font-semibold text-stone-800">
              No staff members found
            </h3>
            <p className="mt-1 text-sm text-stone-500">
              Try another search or role filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-5 py-4 font-semibold">Team member</th>
                  <th className="px-5 py-4 font-semibold">Email</th>
                  <th className="px-5 py-4 font-semibold">Role</th>
                  {canManage && (
                    <th className="px-5 py-4 text-right font-semibold">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredStaff.map((member) => (
                  <tr key={member.id} className="hover:bg-stone-50/70">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-stone-900">
                        {member.name}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-stone-600">{member.email}</td>
                    <td className="px-5 py-4">
                      <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700">
                        {member.role}
                      </span>
                    </td>
                    {canManage && (
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-3">
                          <button
                            onClick={() => openEdit(member)}
                            className="font-medium text-orange-600 hover:text-orange-700"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(member)}
                            className="font-medium text-red-600 hover:text-red-700"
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
      </section>
    </div>
  );
};

export default Staff;
