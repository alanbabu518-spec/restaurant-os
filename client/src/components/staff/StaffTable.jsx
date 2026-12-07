const StaffTable = ({ staff, onEdit, onDelete }) => {
  const getRoleStyle = (role) => {
    const styles = {
      MANAGER: "bg-purple-100 text-purple-700",
      CHEF: "bg-blue-100 text-blue-700",
      WAITER: "bg-green-100 text-green-700",
      CASHIER: "bg-orange-100 text-orange-700",
    };

    return styles[role] || "bg-stone-100 text-stone-700";
  };

  if (staff.length === 0) {
    return (
      <div className="p-10 text-center">
        <h3 className="font-semibold text-stone-800">No staff members found</h3>
        <p className="mt-1 text-sm text-stone-500">
          Try changing your search or role filter.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-stone-50 text-xs uppercase text-stone-500">
          <tr>
            <th className="px-6 py-4">Name</th>
            <th className="px-6 py-4">Email</th>
            <th className="px-6 py-4">Role</th>
            <th className="px-6 py-4">Joined</th>
            <th className="px-6 py-4 text-right">Actions</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-stone-100">
          {staff.map((member) => (
            <tr key={member.id} className="transition hover:bg-orange-50/40">
              <td className="whitespace-nowrap px-6 py-4 font-semibold text-stone-900">
                {member.name}
              </td>

              <td className="whitespace-nowrap px-6 py-4 text-stone-600">
                {member.email}
              </td>

              <td className="px-6 py-4">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${getRoleStyle(
                    member.role,
                  )}`}
                >
                  {member.role}
                </span>
              </td>

              <td className="whitespace-nowrap px-6 py-4 text-stone-500">
                {new Date(member.createdAt).toLocaleDateString()}
              </td>

              <td className="whitespace-nowrap px-6 py-4 text-right">
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => onEdit(member)}
                    className="rounded-lg border border-orange-200 px-3 py-1.5 text-xs font-semibold text-orange-600 transition hover:bg-orange-50"
                  >
                    Edit
                  </button>

                  <button
                    onClick={() => onDelete(member)}
                    className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default StaffTable;
