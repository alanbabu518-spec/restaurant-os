import { useEffect, useMemo, useState } from "react";

import { useAuth } from "../context/AuthContext.jsx";
import { getStaff } from "../services/staffService.js";

import StaffTable from "../components/staff/StaffTable.jsx";
import StaffForm from "../components/staff/StaffForm.jsx";
import EditStaffModal from "../components/staff/EditStaffModal.jsx";
import DeleteStaffModal from "../components/staff/DeleteStaffModal.jsx";

const Staff = () => {
  const { user } = useAuth();

  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");

  const [showForm, setShowForm] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [selectedStaff, setSelectedStaff] = useState(null);

  // Fetch staff members
  const fetchStaff = async () => {
    try {
      setLoading(true);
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
    fetchStaff();
  }, []);

  // Search and role filtering
  const filteredStaff = useMemo(() => {
    return staff.filter((member) => {
      const matchesSearch =
        member.name.toLowerCase().includes(search.toLowerCase()) ||
        member.email.toLowerCase().includes(search.toLowerCase());

      const matchesRole = roleFilter === "ALL" || member.role === roleFilter;

      return matchesSearch && matchesRole;
    });
  }, [staff, search, roleFilter]);

  // Role counts
  const roleCounts = {
    ALL: staff.length,
    MANAGER: staff.filter((member) => member.role === "MANAGER").length,
    CHEF: staff.filter((member) => member.role === "CHEF").length,
    WAITER: staff.filter((member) => member.role === "WAITER").length,
    CASHIER: staff.filter((member) => member.role === "CASHIER").length,
  };

  return (
    <main className="min-h-screen bg-orange-50/40 px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-orange-600">
              RestaurantOS
            </p>

            <h1 className="mt-2 text-3xl font-bold text-stone-900">
              Staff Management
            </h1>

            <p className="mt-2 text-sm text-stone-500">
              Manage your restaurant team and their roles.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border border-orange-100 bg-white px-5 py-3 shadow-sm">
              <p className="text-xs text-stone-500">Logged in as</p>
              <p className="font-semibold text-stone-900">
                {user?.name} · {user?.role}
              </p>
            </div>

            {(user?.role === "OWNER" || user?.role === "MANAGER") && (
              <button
                onClick={() => setShowForm(true)}
                className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
              >
                + Add Staff
              </button>
            )}
          </div>
        </div>

        {/* Staff Summary */}
        <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {Object.entries(roleCounts).map(([role, count]) => (
            <button
              key={role}
              onClick={() => setRoleFilter(role)}
              className={`rounded-2xl border p-4 text-left transition ${
                roleFilter === role
                  ? "border-orange-400 bg-orange-100"
                  : "border-stone-200 bg-white hover:border-orange-300"
              }`}
            >
              <p className="text-sm text-stone-500">
                {role === "ALL" ? "Total Staff" : role}
              </p>

              <p className="mt-2 text-2xl font-bold text-stone-900">{count}</p>
            </button>
          ))}
        </div>

        {/* Search and Filter */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            placeholder="Search by name or email..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
          />

          <select
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            className="rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none focus:border-orange-400"
          >
            <option value="ALL">All Roles</option>
            <option value="MANAGER">Manager</option>
            <option value="CHEF">Chef</option>
            <option value="WAITER">Waiter</option>
            <option value="CASHIER">Cashier</option>
          </select>
        </div>

        {/* Staff Table */}
        <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          <div className="border-b border-stone-100 px-6 py-5">
            <h2 className="font-semibold text-stone-900">
              Team Members ({filteredStaff.length})
            </h2>
          </div>

          {loading ? (
            <div className="p-10 text-center text-stone-500">
              Loading staff members...
            </div>
          ) : error ? (
            <div className="p-10 text-center">
              <p className="text-sm text-red-600">{error}</p>

              <button
                onClick={fetchStaff}
                className="mt-4 rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600"
              >
                Try Again
              </button>
            </div>
          ) : (
            <StaffTable
              staff={filteredStaff}
              onEdit={(member) => setEditingStaff(member)}
              onDelete={(member) => setSelectedStaff(member)}
            />
          )}
        </section>
      </div>

      {/* Create Staff Modal */}
      {showForm && (
        <StaffForm
          actorRole={user?.role}
          onClose={() => setShowForm(false)}
          onSuccess={fetchStaff}
        />
      )}

      {/* Edit Staff Modal */}
      {editingStaff && (
        <EditStaffModal
          staff={editingStaff}
          actorRole={user?.role}
          onClose={() => setEditingStaff(null)}
          onSuccess={fetchStaff}
        />
      )}

      {/* Delete Staff Modal */}
      {selectedStaff && (
        <DeleteStaffModal
          staff={selectedStaff}
          onClose={() => setSelectedStaff(null)}
          onSuccess={fetchStaff}
        />
      )}
    </main>
  );
};

export default Staff;
