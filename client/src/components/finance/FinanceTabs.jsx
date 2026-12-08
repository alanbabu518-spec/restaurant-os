import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";

const tabs = [
  {
    to: "/expenses",
    label: "Expenses",
    roles: ["OWNER", "MANAGER", "CASHIER"],
  },
  { to: "/invoices", label: "Supplier Invoices", roles: ["OWNER", "MANAGER"] },
];

export default function FinanceTabs() {
  const { user } = useAuth();

  return (
    <div className="mb-6 flex gap-2 overflow-x-auto border-b border-stone-200 pb-3">
      {tabs
        .filter((tab) => tab.roles.includes(user?.role))
        .map((tab) => (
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
