import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import dashboardService from "../services/dashboardService";
import { Icon } from "../components/Icon";

/* ---------- formatters (unchanged behaviour) ---------- */
const currency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const compact = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Number(value || 0));

const number = (value) => Number(value || 0);

const dateLabel = (date) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

/* ---------- status badge colours for active orders ---------- */
const STATUS_STYLES = {
  pending: "bg-amber-50 text-amber-700 ring-amber-200",
  preparing: "bg-orange-50 text-orange-700 ring-orange-200",
  ready: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  served: "bg-sky-50 text-sky-700 ring-sky-200",
};
const statusStyle = (s) =>
  STATUS_STYLES[String(s || "").toLowerCase()] ||
  "bg-stone-100 text-stone-600 ring-stone-200";
const statusLabel = (s) =>
  String(s || "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/^\w/, (c) => c.toUpperCase());

/* ---------- chart geometry helpers ---------- */
// Map values onto an SVG box. padY keeps the line off the very top/bottom edge.
const buildPoints = (values, w, h, padY = 6) => {
  const max = Math.max(...values, 1);
  const step = values.length > 1 ? w / (values.length - 1) : 0;
  return values.map((v, i) => ({
    x: i * step,
    y: h - padY - (v / max) * (h - padY * 2),
  }));
};

// Horizontal-midpoint cubic curves give a smooth line that never overshoots the data.
const linePath = (pts) =>
  pts.reduce((d, p, i, a) => {
    if (i === 0) return `M${p.x},${p.y}`;
    const prev = a[i - 1];
    const cx = (prev.x + p.x) / 2;
    return `${d} C${cx},${prev.y} ${cx},${p.y} ${p.x},${p.y}`;
  }, "");

const areaPath = (pts, h) =>
  `${linePath(pts)} L${pts[pts.length - 1].x},${h} L0,${h} Z`;

/* ---------- shared building blocks ---------- */
const CARD =
  "rounded-2xl border border-stone-200/70 bg-white shadow-[0_1px_2px_rgba(28,25,23,0.04),0_12px_32px_-16px_rgba(28,25,23,0.12)]";

function Sparkline({ values }) {
  const w = 96;
  const h = 32;
  const pts = buildPoints(values, w, h, 3);
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="h-8 w-24 text-orange-500"
      fill="none"
      aria-hidden="true"
    >
      <path
        d={linePath(pts)}
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function StatCard({ title, value, subtitle, icon, trend }) {
  return (
    // On phones the row becomes a swipeable carousel, so each card needs a snap point and a min width.
    <div className={`${CARD} min-w-[78%] snap-start p-5 sm:min-w-0`}>
      <div className="flex items-center justify-between">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
          <Icon name={icon} className="h-5 w-5" />
        </span>
        {trend && trend.length > 1 && <Sparkline values={trend} />}
      </div>
      <p className="mt-4 text-sm font-medium text-stone-500">{title}</p>
      <h3 className="mt-1 text-[26px] font-bold tabular-nums tracking-tight text-stone-900">
        {value}
      </h3>
      {subtitle && <p className="mt-1 text-xs text-stone-500">{subtitle}</p>}
    </div>
  );
}

function Section({ title, subtitle, action, children, className = "" }) {
  return (
    <section className={`${CARD} p-5 sm:p-6 ${className}`}>
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-stone-900">{title}</h2>
          {subtitle && (
            <p className="mt-0.5 text-sm text-stone-500">{subtitle}</p>
          )}
        </div>
        {action && (
          <Link
            to={action.to}
            className="shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-orange-600 transition-colors hover:bg-orange-50 active:bg-orange-100"
          >
            {action.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function EmptyState({ message }) {
  return <p className="py-8 text-center text-sm text-stone-400">{message}</p>;
}

/* ---------- hero: dark interactive sales chart ---------- */
function SalesPanel({ data }) {
  const [active, setActive] = useState(null);

  const W = 720;
  const H = 220;
  const values = data.map((d) => number(d.sales));
  const pts = buildPoints(values, W, H, 16);

  const total = values.reduce((a, b) => a + b, 0);
  const average = total / values.length;
  const bestIdx = values.indexOf(Math.max(...values));

  // Pointer events cover mouse, touch and pen with one handler.
  const handleMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    const idx = Math.round(ratio * (values.length - 1));
    setActive(Math.min(values.length - 1, Math.max(0, idx)));
  };

  const point = active !== null ? pts[active] : null;
  const leftPct = point ? (point.x / W) * 100 : 0;
  const topPct = point ? (point.y / H) * 100 : 0;
  // Keep the tooltip inside the card near both edges.
  const tipShift = leftPct < 15 ? "0%" : leftPct > 85 ? "-100%" : "-50%";

  return (
    <section className="overflow-hidden rounded-2xl bg-stone-950 p-5 text-white shadow-[0_20px_40px_-20px_rgba(28,25,23,0.6)] sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold">Sales overview</h2>
          <p className="mt-0.5 text-sm text-stone-400">
            Fully paid orders, last 30 days
          </p>
          <p className="mt-4 text-3xl font-bold tabular-nums tracking-tight sm:text-4xl">
            {currency(total)}
          </p>
        </div>
        <dl className="flex gap-6 text-sm">
          <div>
            <dt className="text-stone-400">Daily average</dt>
            <dd className="mt-1 font-semibold tabular-nums">
              {currency(average)}
            </dd>
          </div>
          <div>
            <dt className="text-stone-400">Best day</dt>
            <dd className="mt-1 font-semibold tabular-nums">
              {dateLabel(data[bestIdx].date)} · {compact(values[bestIdx])}
            </dd>
          </div>
        </dl>
      </div>

      <div
        className="relative mt-6 h-48 select-none sm:h-56"
        style={{ touchAction: "pan-y" }} // horizontal drag scrubs the chart, vertical still scrolls the page
        onPointerMove={handleMove}
        onPointerDown={handleMove}
        onPointerLeave={() => setActive(null)}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
          role="img"
          aria-label="Daily sales for the last 30 days"
        >
          <defs>
            <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fb923c" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#fb923c" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((r) => (
            <line
              key={r}
              x1="0"
              x2={W}
              y1={H * r}
              y2={H * r}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="4 6"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path d={areaPath(pts, H)} fill="url(#salesFill)" />
          <path
            d={linePath(pts)}
            fill="none"
            stroke="#fb923c"
            strokeWidth="2.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {point && (
          <>
            {/* HTML overlays (not SVG) so the dot and text stay undistorted by preserveAspectRatio="none" */}
            <div
              className="pointer-events-none absolute inset-y-0 w-px bg-white/20"
              style={{ left: `${leftPct}%` }}
            />
            <div
              className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-stone-950 bg-orange-400 shadow-[0_0_0_4px_rgba(251,146,60,0.25)]"
              style={{ left: `${leftPct}%`, top: `${topPct}%` }}
            />
            <div
              className="pointer-events-none absolute top-0 whitespace-nowrap rounded-lg bg-white px-3 py-2 text-stone-900 shadow-xl"
              style={{
                left: `${leftPct}%`,
                transform: `translateX(${tipShift})`,
              }}
            >
              <p className="text-xs text-stone-500">
                {dateLabel(data[active].date)}
              </p>
              <p className="text-sm font-bold tabular-nums">
                {currency(values[active])}
              </p>
            </div>
          </>
        )}
      </div>

      <div className="mt-3 flex justify-between text-xs text-stone-500">
        <span>{dateLabel(data[0].date)}</span>
        <span>{dateLabel(data[Math.floor((data.length - 1) / 2)].date)}</span>
        <span>{dateLabel(data[data.length - 1].date)}</span>
      </div>
    </section>
  );
}

/* ---------- finance ---------- */
function FinancePanel({ expenses, purchases, cashFlowEstimate }) {
  const exp = number(expenses.thisMonth);
  const prev = number(expenses.previousMonth);
  const pur = number(purchases.thisMonth);
  const outflow = exp + pur;
  const expShare = outflow ? (exp / outflow) * 100 : 0;
  const change = prev ? ((exp - prev) / prev) * 100 : null;
  const positive = number(cashFlowEstimate) >= 0;

  return (
    <Section
      title="Financial overview"
      subtitle="Current month summary"
      className="h-full"
    >
      <p className="text-sm text-stone-500">Estimated cash-flow balance</p>
      <p
        className={`mt-1 text-3xl font-bold tabular-nums tracking-tight ${
          positive ? "text-emerald-600" : "text-red-600"
        }`}
      >
        {currency(cashFlowEstimate)}
      </p>

      <div className="mt-6">
        <div className="flex h-2.5 overflow-hidden rounded-full bg-stone-100">
          <div className="bg-red-500" style={{ width: `${expShare}%` }} />
          <div
            className="bg-orange-400"
            style={{ width: `${outflow ? 100 - expShare : 0}%` }}
          />
        </div>

        <div className="mt-4 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
              <div>
                <p className="text-sm font-medium text-stone-700">
                  Monthly expenses
                </p>
                <p className="text-xs text-stone-400">
                  Previous month: {currency(prev)}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="font-semibold tabular-nums text-stone-900">
                {currency(exp)}
              </p>
              {change !== null && (
                // For costs, an increase is the bad direction.
                <p
                  className={`text-xs font-medium ${change > 0 ? "text-red-600" : "text-emerald-600"}`}
                >
                  {change > 0 ? "+" : ""}
                  {change.toFixed(0)}% vs last month
                </p>
              )}
            </div>
          </div>

          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-orange-400" />
              <div>
                <p className="text-sm font-medium text-stone-700">
                  Monthly purchases
                </p>
                <p className="text-xs text-stone-400">
                  {number(purchases.count)} purchases this month
                </p>
              </div>
            </div>
            <p className="font-semibold tabular-nums text-stone-900">
              {currency(pur)}
            </p>
          </div>
        </div>
      </div>

      <p className="mt-6 rounded-lg bg-stone-50 p-3 text-xs leading-relaxed text-stone-500">
        Paid sales minus recorded expenses and purchases. This is not accounting
        profit or actual cash flow.
      </p>
    </Section>
  );
}

/* ---------- table occupancy donut ---------- */
const TABLE_SEGMENTS = [
  {
    key: "available",
    label: "Available",
    stroke: "stroke-emerald-500",
    dot: "bg-emerald-500",
  },
  {
    key: "occupied",
    label: "Occupied",
    stroke: "stroke-orange-500",
    dot: "bg-orange-500",
  },
  {
    key: "reserved",
    label: "Reserved",
    stroke: "stroke-sky-500",
    dot: "bg-sky-500",
  },
  {
    key: "cleaning",
    label: "Cleaning",
    stroke: "stroke-amber-400",
    dot: "bg-amber-400",
  },
];

function OccupancyPanel({ tableSummary, occupancy }) {
  const R = 42;
  const C = 2 * Math.PI * R;
  const total = number(tableSummary.total) || 1;
  let offset = 0;

  return (
    <Section
      title="Table occupancy"
      subtitle="Current table status"
      action={{ to: "/tables", label: "Manage tables" }}
    >
      <div className="flex flex-col items-center gap-6 sm:flex-row">
        <div className="relative h-40 w-40 shrink-0">
          <svg viewBox="0 0 100 100" className="-rotate-90" aria-hidden="true">
            <circle
              cx="50"
              cy="50"
              r={R}
              fill="none"
              strokeWidth="10"
              className="stroke-stone-100"
            />
            {TABLE_SEGMENTS.map((seg) => {
              const len = (number(tableSummary[seg.key]) / total) * C;
              const el = (
                <circle
                  key={seg.key}
                  cx="50"
                  cy="50"
                  r={R}
                  fill="none"
                  strokeWidth="10"
                  strokeDasharray={`${len} ${C - len}`}
                  strokeDashoffset={-offset}
                  className={seg.stroke}
                />
              );
              offset += len;
              return el;
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <p className="text-3xl font-bold tabular-nums text-stone-900">
              {occupancy}%
            </p>
            <p className="text-xs text-stone-500">
              {number(tableSummary.occupied)} of {number(tableSummary.total)} in
              use
            </p>
          </div>
        </div>

        <div className="grid w-full grid-cols-2 gap-3">
          {TABLE_SEGMENTS.map((seg) => (
            <div key={seg.key} className="rounded-xl bg-stone-50 p-3">
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${seg.dot}`} />
                <span className="text-xs text-stone-500">{seg.label}</span>
              </div>
              <p className="mt-1.5 text-xl font-semibold tabular-nums text-stone-900">
                {number(tableSummary[seg.key])}
              </p>
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

/* ---------- loading skeleton ---------- */
function DashboardSkeleton() {
  const block =
    "animate-pulse motion-reduce:animate-none rounded-2xl bg-stone-200/60";
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className={`${block} h-16 w-72`} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`${block} h-36`} />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className={`${block} h-80 xl:col-span-2`} />
        <div className={`${block} h-80`} />
      </div>
    </div>
  );
}

/* ---------- page ---------- */
function Dashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // Bumping this re-runs the effect, so "Try again" refetches instead of reloading the whole page.
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let mounted = true;

    const loadDashboard = async () => {
      try {
        setLoading(true);
        setError("");
        const data = await dashboardService.getDashboard();
        if (mounted) setDashboard(data);
      } catch (err) {
        if (mounted)
          setError(
            err.response?.data?.message || "Unable to load dashboard data.",
          );
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadDashboard();
    return () => {
      mounted = false;
    };
  }, [reloadKey]);

  if (loading) return <DashboardSkeleton />;

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
        <h2 className="font-semibold text-red-700">
          Dashboard could not be loaded
        </h2>
        <p className="mt-2 text-sm text-red-600">{error}</p>
        <button
          onClick={() => setReloadKey((k) => k + 1)}
          className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 active:bg-red-800"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!dashboard) return null;

  const {
    overview,
    activeOrders = [],
    tableSummary = {},
    lowStockItems = [],
    expenses = {},
    purchases = {},
    cashFlowEstimate = 0,
    supplierSummary = [],
    salesTrend = [],
  } = dashboard;

  const occupancy = tableSummary.total
    ? Math.round(
        (number(tableSummary.occupied) / number(tableSummary.total)) * 100,
      )
    : 0;

  const stockUnit = (item) => item.unit || "";
  const topSupplier = Math.max(
    ...supplierSummary.map((s) => number(s.totalPurchases)),
    1,
  );
  const trend = salesTrend.slice(-14).map((d) => number(d.sales));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm text-stone-500">
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
            {greeting()}
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Here is how your restaurant is performing.
          </p>
        </div>

        <div className="flex gap-2">
          <Link
            to="/orders"
            className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-orange-500/30 transition-all hover:bg-orange-600 active:scale-[0.97]"
          >
            <Icon name="plus" className="h-4 w-4" />
            New order
          </Link>
          <Link
            to="/invoices"
            className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition-all hover:bg-stone-50 active:scale-[0.97]"
          >
            <Icon name="invoice" className="h-4 w-4" />
            Upload invoice
          </Link>
        </div>
      </div>

      {/* KPI row: snap carousel on phones, grid from sm up */}
      <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-pl-4 gap-3 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 xl:grid-cols-4">
        <StatCard
          title="Total paid sales"
          value={currency(overview.totalPaidSales)}
          subtitle="All-time fully paid orders"
          icon="rupee"
          trend={trend}
        />
        <StatCard
          title="Sales this month"
          value={currency(overview.salesThisMonth)}
          subtitle="Fully paid orders"
          icon="trending"
        />
        <StatCard
          title="Today's orders"
          value={number(overview.todayOrders)}
          subtitle="Orders created today"
          icon="receipt"
        />
        <StatCard
          title="Active orders"
          value={number(overview.activeOrdersCount)}
          subtitle="Orders currently in progress"
          icon="utensils"
        />
      </div>

      {/* Sales hero and finance */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          {salesTrend.length ? (
            <SalesPanel data={salesTrend} />
          ) : (
            <Section
              title="Sales overview"
              subtitle="Sales trend for the last 30 days"
            >
              <EmptyState message="No sales data available yet. Paid orders will appear here." />
            </Section>
          )}
        </div>
        <FinancePanel
          expenses={expenses}
          purchases={purchases}
          cashFlowEstimate={cashFlowEstimate}
        />
      </div>

      {/* Occupancy and active orders */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <OccupancyPanel tableSummary={tableSummary} occupancy={occupancy} />

        <Section
          title="Active orders"
          subtitle="Latest orders requiring attention"
          action={{ to: "/orders", label: "View all" }}
        >
          {activeOrders.length === 0 ? (
            <EmptyState message="No active orders right now." />
          ) : (
            <div className="space-y-2.5">
              {activeOrders.map((order) => (
                <div
                  key={order.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-stone-100 bg-stone-50/60 p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-sm font-bold text-stone-700 ring-1 ring-stone-200">
                      {order.table?.tableNumber ?? "–"}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-stone-900">
                        {order.orderNumber ||
                          `Order ${String(order.id).slice(0, 8)}`}
                      </p>
                      <p className="mt-0.5 text-xs text-stone-500">
                        Table {order.table?.tableNumber ?? "N/A"} ·{" "}
                        {order.items?.length || 0} items
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${statusStyle(
                        order.status,
                      )}`}
                    >
                      {statusLabel(order.status)}
                    </span>
                    <p className="mt-1 text-sm font-semibold tabular-nums text-stone-800">
                      {currency(order.totalAmount)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>
      </div>

      {/* Inventory and suppliers */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Section
          title="Low stock alerts"
          subtitle={`${lowStockItems.length} ingredients need attention`}
          action={{ to: "/inventory/products", label: "View inventory" }}
        >
          {lowStockItems.length === 0 ? (
            <EmptyState message="All ingredients are above their stock thresholds." />
          ) : (
            <div className="space-y-4">
              {lowStockItems.slice(0, 8).map((item) => {
                const threshold = number(item.lowStockThreshold);
                const ratio =
                  threshold > 0
                    ? Math.min(number(item.currentStock) / threshold, 1)
                    : 0;
                const critical = ratio <= 0.25;
                return (
                  <div key={item.id}>
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="font-medium text-stone-800">{item.name}</p>
                      <p
                        className={`text-sm font-semibold tabular-nums ${critical ? "text-red-600" : "text-amber-600"}`}
                      >
                        {number(item.currentStock)} {stockUnit(item)}
                      </p>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-100">
                      <div
                        className={`h-full rounded-full ${critical ? "bg-red-500" : "bg-amber-400"}`}
                        style={{ width: `${Math.max(ratio * 100, 4)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-stone-400">
                      Minimum stock: {threshold} {stockUnit(item)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </Section>

        <Section
          title="Supplier summary"
          subtitle="Top suppliers by purchase value this month"
          action={{ to: "/suppliers", label: "All suppliers" }}
        >
          {supplierSummary.length === 0 ? (
            <EmptyState message="No supplier purchases this month." />
          ) : (
            <div className="space-y-4">
              {supplierSummary.map((supplier) => (
                <div key={supplier.id}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-medium text-stone-800">
                      {supplier.name}
                    </p>
                    <p className="shrink-0 font-semibold tabular-nums text-stone-900">
                      {currency(supplier.totalPurchases)}
                    </p>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-100">
                    <div
                      className="h-full rounded-full bg-orange-400"
                      style={{
                        width: `${Math.max((number(supplier.totalPurchases) / topSupplier) * 100, 4)}%`,
                      }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-stone-400">
                    {supplier.phone || "No phone number"} ·{" "}
                    {supplier.purchaseCount} purchases
                  </p>
                </div>
              ))}
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}

export default Dashboard;
