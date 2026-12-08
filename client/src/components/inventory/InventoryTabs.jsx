import { NavLink } from "react-router-dom";

const tabs = [
  { to: "/inventory/products", label: "Products" },
  { to: "/inventory/categories", label: "Categories" },
  { to: "/inventory/warehouses", label: "Warehouses" },
  { to: "/inventory/stock", label: "Stock movements" },
  { to: "/inventory/purchase-orders", label: "Purchase orders" },
];

export default function InventoryTabs() {
  return (
    <div className="mb-6 flex gap-2 overflow-x-auto border-b border-stone-200 pb-3">
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          className={({ isActive }) =>
            `shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition ${
              isActive
                ? "bg-orange-500 text-white"
                : "bg-white text-stone-600 hover:bg-stone-100"
            }`
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </div>
  );
}
