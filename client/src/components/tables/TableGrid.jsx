import TableCard from "./TableCard.jsx";

const TableGrid = ({ tables, canManageTables, onEdit, onDelete }) => {
  if (tables.length === 0) {
    return (
      <div className="p-10 text-center">
        <div className="mb-3 text-4xl">🪑</div>

        <h3 className="font-semibold text-stone-800">No tables found</h3>

        <p className="mt-1 text-sm text-stone-500">
          Try changing your search or status filter.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
      {tables.map((table) => (
        <TableCard
          key={table.id}
          table={table}
          canManageTables={canManageTables}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
};

export default TableGrid;
