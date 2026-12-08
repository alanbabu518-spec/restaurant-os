import { NavLink } from "react-router-dom";

const tabs = [
  { to: "/tables", label: "Tables" },
  { to: "/orders", label: "Orders" },
  { to: "/menu", label: "Menu" },
  { to: "/recipes", label: "Recipes" },
  { to: "/ingredients", label: "Ingredients" },
  { to: "/suppliers", label: "Suppliers" },
  { to: "/staff", label: "Staff" },
];

export default function OperationsTabs() {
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
