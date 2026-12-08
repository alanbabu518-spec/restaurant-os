import { useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { Icon } from "./Icon.jsx";
import { useAuth } from "../context/AuthContext.jsx";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const displayName = (user) =>
  user?.name ||
  user?.fullName ||
  [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
  user?.username ||
  user?.email?.split("@")[0] ||
  "Account";

const roleName = (user) => {
  const role = user?.role?.name || user?.role;
  return typeof role === "string" ? role.toLowerCase() : "";
};

const initials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "U";

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */

const BUILT = new Set([
  "/dashboard",

  // Restaurant Operations
  "/restaurant-operations",
  "/tables",
  "/orders",
  "/menu",
  "/recipes",
  "/ingredients",
  "/suppliers",
  "/staff",

  // Inventory Management
  "/inventory/products",
  "/inventory/categories",
  "/inventory/warehouses",
  "/inventory/stock",
  "/inventory/purchase-orders",

  // Finance
  "/expenses",
  "/invoices",
]);

const MGMT = ["owner", "manager"];

const HOME = {
  to: "/dashboard",
  text: "Dashboard",
  icon: "grid",
  roles: MGMT,
};

const NAV = [
  {
    label: "Restaurant operations",
    items: [
      {
        to: "/tables",
        text: "Tables",
        icon: "table",
        roles: ["owner", "manager", "waiter"],
      },
      {
        to: "/orders",
        text: "Orders",
        icon: "receipt",
        roles: ["owner", "manager", "chef", "waiter", "cashier"],
      },
      {
        to: "/menu",
        text: "Menu",
        icon: "book",
        roles: ["owner", "manager", "chef", "waiter"],
      },
      {
        to: "/recipes",
        text: "Recipes",
        icon: "chef",
        roles: ["owner", "manager", "chef"],
      },
      {
        to: "/ingredients",
        text: "Ingredients",
        icon: "leaf",
        roles: ["owner", "manager", "chef"],
      },
      {
        to: "/suppliers",
        text: "Suppliers",
        icon: "truck",
        roles: ["owner", "manager"],
      },
      {
        to: "/staff",
        text: "Staff",
        icon: "users",
        roles: MGMT,
      },
    ],
  },
  {
    label: "Inventory management",
    items: [
      {
        to: "/inventory/products",
        text: "Products",
        icon: "box",
        roles: ["owner", "manager", "chef"],
      },
      {
        to: "/inventory/categories",
        text: "Categories",
        icon: "tag",
        roles: MGMT,
      },
      {
        to: "/inventory/warehouses",
        text: "Warehouses",
        icon: "warehouse",
        roles: MGMT,
      },
      {
        to: "/inventory/stock",
        text: "Stock in and out",
        icon: "stock",
        roles: ["owner", "manager", "chef"],
      },
      {
        to: "/inventory/purchase-orders",
        text: "Purchase orders",
        icon: "cart",
        roles: MGMT,
      },
    ],
  },
  {
    label: "Finance",
    items: [
      {
        to: "/expenses",
        text: "Expenses",
        icon: "wallet",
        roles: ["owner", "manager", "cashier"],
      },
      {
        to: "/expenses/categories",
        text: "Expense categories",
        icon: "tag",
        roles: MGMT,
      },
      {
        to: "/invoices",
        text: "Supplier invoices",
        icon: "invoice",
        roles: ["owner", "manager", "cashier"],
      },
    ],
  },
  {
    label: "Intelligence",
    items: [
      {
        to: "/ai/insights",
        text: "AI insights",
        icon: "sparkle",
        roles: MGMT,
      },
      {
        to: "/activity",
        text: "Activity log",
        icon: "activity",
        roles: ["owner"],
      },
    ],
  },
];

const matches = (pathname, to) =>
  pathname === to || pathname.startsWith(`${to}/`);

/* ------------------------------------------------------------------ */
/* Sidebar navigation item                                             */
/* ------------------------------------------------------------------ */

function NavItem({ item, collapsed, onNavigate, focusable = true }) {
  const base = `relative flex min-h-10 items-center rounded-lg text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-orange-400 ${
    collapsed ? "justify-center" : "gap-3 px-3"
  }`;

  const iconClass = "h-[18px] w-[18px] shrink-0";

  if (!BUILT.has(item.to)) {
    return (
      <div
        aria-disabled="true"
        title={`${item.text} (coming soon)`}
        className={`${base} cursor-not-allowed text-stone-600`}
      >
        <Icon name={item.icon} className={iconClass} />

        {!collapsed && (
          <>
            <span className="flex-1 truncate">{item.text}</span>
            <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-medium text-stone-500">
              Soon
            </span>
          </>
        )}
      </div>
    );
  }

  return (
    <NavLink
      to={item.to}
      end={item.to === "/dashboard"}
      onClick={onNavigate}
      tabIndex={focusable ? 0 : -1}
      title={collapsed ? item.text : undefined}
      className={({ isActive }) =>
        `${base} ${
          isActive
            ? "bg-white/[0.08] text-white"
            : "text-stone-400 hover:bg-white/5 hover:text-stone-100 active:bg-white/10"
        }`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span className="absolute -left-3 inset-y-2 w-[3px] rounded-r-full bg-orange-500" />
          )}

          <Icon
            name={item.icon}
            className={`${iconClass} ${isActive ? "text-orange-400" : ""}`}
          />

          {!collapsed && <span className="truncate">{item.text}</span>}
        </>
      )}
    </NavLink>
  );
}

/* ------------------------------------------------------------------ */
/* Sidebar                                                             */
/* ------------------------------------------------------------------ */

function Sidebar({
  groups,
  user,
  collapsed = false,
  onToggle,
  onClose,
  onNavigate,
  onLogout,
}) {
  const { pathname } = useLocation();

  const name = displayName(user);
  const role = roleName(user);

  const activeGroup = groups.find((group) =>
    group.items.some((item) => matches(pathname, item.to)),
  );

  const [open, setOpen] = useState(() => ({
    [(activeGroup || groups[0])?.label]: true,
  }));

  useEffect(() => {
    if (activeGroup) {
      setOpen((previous) =>
        previous[activeGroup.label]
          ? previous
          : { ...previous, [activeGroup.label]: true },
      );
    }
  }, [activeGroup]);

  const showHome = !role || HOME.roles.includes(role);

  return (
    <div className="flex h-full flex-col bg-stone-950 text-stone-300">
      {/* Brand */}
      <div
        className={`flex h-16 shrink-0 items-center border-b border-white/5 ${
          collapsed ? "justify-center" : "gap-3 px-5"
        }`}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 text-white shadow-lg shadow-orange-950/50">
          <Icon name="utensils" className="h-5 w-5" />
        </span>

        {!collapsed && (
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[15px] font-semibold text-white">
              RestaurantOS
            </p>
            <p className="truncate text-xs text-stone-500">
              Kitchen to counter
            </p>
          </div>
        )}

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="-mr-2 rounded-lg p-2 text-stone-400 active:bg-white/10"
          >
            <Icon name="x" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav
        aria-label="Main"
        className="flex-1 overflow-y-auto overscroll-contain px-3 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {showHome && (
          <NavItem item={HOME} collapsed={collapsed} onNavigate={onNavigate} />
        )}

        {collapsed ? (
          groups.map((group) => (
            <div
              key={group.label}
              className="mt-2 space-y-0.5 border-t border-white/5 pt-2"
            >
              {group.items.map((item) => (
                <NavItem
                  key={item.to}
                  item={item}
                  collapsed
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          ))
        ) : (
          <div className="mt-3 space-y-1">
            {groups.map((group) => {
              const isOpen = !!open[group.label];

              return (
                <div key={group.label}>
                  <button
                    type="button"
                    onClick={() =>
                      setOpen((previous) => ({
                        ...previous,
                        [group.label]: !previous[group.label],
                      }))
                    }
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-[15px] font-semibold text-stone-200 transition-colors hover:text-white active:bg-white/5"
                  >
                    {group.label}

                    <Icon
                      name="chevron"
                      className={`h-4 w-4 text-stone-500 transition-transform duration-200 ${
                        isOpen ? "" : "-rotate-90"
                      }`}
                    />
                  </button>

                  <div
                    className={`grid transition-[grid-template-rows] duration-200 ${
                      isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="space-y-0.5 pb-1">
                        {group.items.map((item) => (
                          <NavItem
                            key={item.to}
                            item={item}
                            onNavigate={onNavigate}
                            focusable={isOpen}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </nav>

      {/* Account footer */}
      <div className="shrink-0 space-y-2 border-t border-white/5 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={`flex min-h-10 w-full items-center rounded-lg text-sm font-medium text-stone-500 transition-colors hover:bg-white/5 hover:text-stone-200 ${
              collapsed ? "justify-center" : "gap-3 px-3"
            }`}
          >
            <Icon
              name={collapsed ? "chevronsRight" : "chevronsLeft"}
              className="h-[18px] w-[18px] shrink-0"
            />

            {!collapsed && "Collapse"}
          </button>
        )}

        <div
          className={`flex items-center rounded-xl bg-white/5 ${
            collapsed ? "flex-col gap-2 p-2" : "gap-3 p-2.5"
          }`}
        >
          <span
            title={collapsed ? name : undefined}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-500/20 text-sm font-semibold text-orange-300"
          >
            {initials(name)}
          </span>

          {!collapsed && (
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-medium text-white">{name}</p>

              {role && (
                <p className="truncate text-xs capitalize text-stone-500">
                  {role}
                </p>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onLogout}
            title="Log out"
            className="rounded-lg p-2 text-stone-400 outline-none transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-orange-400 active:bg-white/15"
          >
            <Icon name="logout" className="h-[18px] w-[18px]" />
            <span className="sr-only">Log out</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dashboard layout                                                    */
/* ------------------------------------------------------------------ */

export default function DashboardLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const { user, logout: logoutUser } = useAuth();

  const [drawerOpen, setDrawerOpen] = useState(false);

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("sidebar-collapsed") === "1";
    } catch {
      return false;
    }
  });

  const role = roleName(user);

  const groups = useMemo(
    () =>
      NAV.map((group) => ({
        ...group,
        items: group.items.filter((item) => !role || item.roles.includes(role)),
      })).filter((group) => group.items.length),
    [role],
  );

  const current = useMemo(() => {
    let best = matches(pathname, HOME.to) ? { group: null, item: HOME } : null;

    for (const group of NAV) {
      for (const item of group.items) {
        if (
          matches(pathname, item.to) &&
          (!best || item.to.length > best.item.to.length)
        ) {
          best = { group, item };
        }
      }
    }

    return best;
  }, [pathname]);

  const toggleCollapsed = () => {
    setCollapsed((previous) => {
      const next = !previous;

      try {
        localStorage.setItem("sidebar-collapsed", next ? "1" : "0");
      } catch {
        // Sidebar still works for the current session.
      }

      return next;
    });
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
    } finally {
      navigate("/login", { replace: true });
    }
  };

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? "hidden" : "";

    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return;

    const onKey = (event) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
      }
    };

    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  return (
    <div className="min-h-screen bg-[#faf8f5]">
      {/* Desktop sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-200 lg:block ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        <Sidebar
          groups={groups}
          user={user}
          collapsed={collapsed}
          onToggle={toggleCollapsed}
          onLogout={handleLogout}
        />
      </aside>

      {/* Mobile drawer */}
      <div
        className={`fixed inset-0 z-40 lg:hidden ${
          drawerOpen ? "visible" : "invisible transition-[visibility] delay-300"
        }`}
      >
        <div
          onClick={() => setDrawerOpen(false)}
          className={`absolute inset-0 bg-stone-950/60 backdrop-blur-sm transition-opacity duration-300 ${
            drawerOpen ? "opacity-100" : "opacity-0"
          }`}
        />

        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
          className={`absolute inset-y-0 left-0 w-72 max-w-[85%] bg-stone-950 pt-[env(safe-area-inset-top,0px)] shadow-2xl transition-transform duration-300 ease-out ${
            drawerOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <Sidebar
            groups={groups}
            user={user}
            onClose={() => setDrawerOpen(false)}
            onNavigate={() => setDrawerOpen(false)}
            onLogout={handleLogout}
          />
        </aside>
      </div>

      {/* Main content */}
      <div
        className={`transition-[padding-left] duration-200 ${
          collapsed ? "lg:pl-[72px]" : "lg:pl-64"
        }`}
      >
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-[calc(4rem+env(safe-area-inset-top,0px))] items-center gap-3 border-b border-stone-200/70 bg-white/80 px-4 pt-[env(safe-area-inset-top,0px)] backdrop-blur-xl sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="-ml-2 rounded-lg p-2 text-stone-600 hover:bg-stone-100 active:bg-stone-200 lg:hidden"
          >
            <Icon name="menu" />
            <span className="sr-only">Open navigation</span>
          </button>

          <div className="min-w-0 leading-tight">
            {current?.group && (
              <p className="truncate text-xs text-stone-500">
                {current.group.label}
              </p>
            )}

            <h1 className="truncate text-base font-semibold text-stone-900">
              {current?.item.text || "RestaurantOS"}
            </h1>
          </div>

          <div className="relative ml-auto hidden w-full max-w-sm md:block">
            <Icon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
            />

            <input
              type="search"
              placeholder="Search orders, tables, ingredients"
              className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-sm text-stone-800 outline-none placeholder:text-stone-400 focus:border-orange-400 focus:bg-white focus:ring-2 focus:ring-orange-100 [@media(pointer:coarse)]:text-base"
            />
          </div>

          <span className="ml-auto flex h-9 w-9 items-center justify-center rounded-full bg-orange-500 text-sm font-semibold text-white md:hidden">
            {initials(displayName(user))}
          </span>
        </header>

        <main className="mx-auto max-w-[1500px] p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
