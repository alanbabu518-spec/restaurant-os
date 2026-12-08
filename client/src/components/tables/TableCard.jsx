const TableCard = ({ table, canManageTables, onEdit, onDelete }) => {
  const getStatusStyle = (status) => {
    const styles = {
      AVAILABLE: "bg-green-100 text-green-700",
      OCCUPIED: "bg-red-100 text-red-700",
      RESERVED: "bg-blue-100 text-blue-700",
      CLEANING: "bg-orange-100 text-orange-700",
    };

    return styles[status] || "bg-stone-100 text-stone-700";
  };

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-5 transition hover:border-orange-300 hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-stone-500">Table</p>

          <h3 className="mt-1 text-xl font-bold text-stone-900">
            {table.tableNumber}
          </h3>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(
            table.status,
          )}`}
        >
          {table.status}
        </span>
      </div>

      <div className="mt-5 space-y-2 text-sm text-stone-600">
        <p>
          <span className="font-medium text-stone-800">Capacity:</span>{" "}
          {table.capacity} people
        </p>

        <p>
          <span className="font-medium text-stone-800">Section:</span>{" "}
          {table.section || "Not assigned"}
        </p>
      </div>

      {canManageTables && (
        <div className="mt-5 flex justify-end gap-2 border-t border-stone-100 pt-4">
          <button
            type="button"
            onClick={() => onEdit(table)}
            className="rounded-lg border border-orange-200 px-3 py-1.5 text-xs font-semibold text-orange-600 transition hover:bg-orange-50"
          >
            Edit
          </button>

          <button
            type="button"
            onClick={() => onDelete(table)}
            className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
};

export default TableCard;
