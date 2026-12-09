import { useCallback, useEffect, useMemo, useState } from "react";
import { getAIInsights } from "../../services/aiService.js";

/* ---------- helpers ---------- */

const money = (value) => {
  if (value === null || value === undefined) return "Not available";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
};

const number = (value, digits = 2) =>
  Number(value ?? 0).toLocaleString("en-IN", { maximumFractionDigits: digits });

const formatDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
};

const SEVERITY_RANK = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };

// Severity is shown by orange intensity + the label, matching the design.
const TONES = {
  high: { badge: "bg-orange-500 text-white ring-orange-500", bar: "bg-orange-600" },
  medium: { badge: "bg-orange-100 text-orange-800 ring-orange-100", bar: "bg-orange-400" },
  low: { badge: "bg-white text-orange-800 ring-orange-300", bar: "bg-orange-300" },
};

const toneOf = (severity) =>
  severity === "CRITICAL" || severity === "HIGH"
    ? TONES.high
    : severity === "MEDIUM"
      ? TONES.medium
      : TONES.low;

// Tap feedback on :active (works on touch), hover only where a real pointer exists.
const pressable =
  "touch-manipulation select-none transition active:scale-[0.97] [-webkit-tap-highlight-color:transparent]";
const hoverOnly = "[@media(hover:hover)]:hover:";

/* ---------- small UI pieces ---------- */

function Badge({ severity, children }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${toneOf(severity).badge}`}
    >
      {children ?? severity}
    </span>
  );
}

function Meter({ value, max, severity }) {
  const pct = Math.max(0, Math.min(100, (Number(value ?? 0) / max) * 100));
  return (
    <div className="h-1.5 w-full min-w-16 overflow-hidden rounded-full bg-stone-100">
      <div
        className={`h-full rounded-full ${toneOf(severity).bar}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function Panel({ title, description, children }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-orange-200 bg-white">
      <div className="border-b border-orange-100 px-4 py-4 sm:px-5">
        <h3 className="font-semibold text-stone-900">{title}</h3>
        <p className="mt-1 text-sm text-stone-500">{description}</p>
      </div>
      {children}
    </section>
  );
}

function EmptyState({ children }) {
  return (
    <p className="px-5 py-10 text-center text-sm text-stone-500">{children}</p>
  );
}

function RefreshIcon({ spinning }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-4 w-4 ${spinning ? "animate-spin" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 1 1-3-6.7" />
      <path d="M21 4v5h-5" />
    </svg>
  );
}

/**
 * One column config renders two layouts: a table on md+ and stacked cards on
 * phones. Tables force sideways scrolling on a phone; cards don't.
 *  - primary: card title   - badge: pill beside the title
 *  - full: spans both card columns
 */
function DataTable({ columns, rows, rowKey }) {
  const primary = columns.find((c) => c.primary) ?? columns[0];
  const badge = columns.find((c) => c.badge);
  const rest = columns.filter((c) => c !== primary && c !== badge);

  return (
    <>
      <ul className="divide-y divide-orange-100 md:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold text-stone-900">
                {primary.render(row)}
              </p>
              {badge && <div className="shrink-0">{badge.render(row)}</div>}
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
              {rest.map((c) => (
                <div key={c.header} className={c.full ? "col-span-2" : ""}>
                  <dt className="text-xs text-stone-500">{c.header}</dt>
                  <dd className="mt-0.5 text-sm text-stone-800">
                    {c.render(row)}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-orange-50 text-xs uppercase text-orange-900/70">
            <tr>
              {columns.map((c) => (
                <th key={c.header} className="px-5 py-3 font-medium">
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-orange-100">
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                className={`${hoverOnly}bg-transparent ${hoverOnly}hover:bg-orange-50`}
              >
                {columns.map((c) => (
                  <td
                    key={c.header}
                    className={`px-5 py-4 align-top ${
                      c === primary ? "font-medium text-stone-900" : ""
                    }`}
                  >
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Skeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading insights">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 rounded-2xl bg-orange-100/70 motion-safe:animate-pulse"
          />
        ))}
      </div>
      <div className="h-11 rounded-xl bg-orange-100/70 motion-safe:animate-pulse" />
      <div className="h-64 rounded-2xl bg-orange-100/70 motion-safe:animate-pulse" />
      <p className="text-center text-sm text-stone-500">
        Analyzing your restaurant data...
      </p>
    </div>
  );
}

/* ---------- table column configs (module level = stable references) ---------- */

const shortageColumns = [
  {
    header: "Ingredient",
    primary: true,
    render: (i) => i.ingredient_name,
  },
  {
    header: "Risk",
    badge: true,
    render: (i) => <Badge severity={i.risk} />,
  },
  {
    header: "Current stock",
    render: (i) => `${number(i.current_stock)} ${i.unit}`,
  },
  {
    header: "Daily usage",
    render: (i) => `${number(i.average_daily_usage)} ${i.unit}`,
  },
  {
    header: "Days remaining",
    full: true,
    render: (i) =>
      i.estimated_days_remaining === null ? (
        "Unknown"
      ) : (
        <div className="space-y-1.5">
          <span className="font-semibold">
            {number(i.estimated_days_remaining, 1)} days
          </span>
          {/* 14 days matches the reorder target, so a full bar = comfortably stocked */}
          <Meter value={i.estimated_days_remaining} max={14} severity={i.risk} />
        </div>
      ),
  },
];

const reorderColumns = [
  { header: "Ingredient", primary: true, render: (i) => i.ingredient_name },
  {
    header: "Suggested quantity",
    badge: true,
    render: (i) => (
      <span className="font-semibold text-stone-900">
        {number(i.recommended_order_quantity)} {i.unit}
      </span>
    ),
  },
  {
    header: "Current stock",
    render: (i) => `${number(i.current_stock)} ${i.unit}`,
  },
  { header: "Estimated cost", render: (i) => money(i.estimated_cost) },
];

const priceDelta = (item) => {
  if (item.suggested_price == null || item.current_price == null) return null;
  const diff = item.suggested_price - item.current_price;
  if (diff === 0) return null;
  return (
    <span
      className={`block text-xs font-medium ${diff > 0 ? "text-orange-600" : "text-stone-600"}`}
    >
      {diff > 0 ? "+" : "−"}
      {money(Math.abs(diff))}
    </span>
  );
};

const pricingColumns = [
  { header: "Menu item", primary: true, render: (i) => i.menu_item_name },
  {
    header: "Status",
    badge: true,
    render: (i) => (
      <span className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-medium text-orange-900">
        {i.status.replaceAll("_", " ")}
      </span>
    ),
  },
  {
    header: "Ingredient cost / serving",
    render: (i) => money(i.ingredient_cost_per_serving),
  },
  { header: "Current price", render: (i) => money(i.current_price) },
  {
    header: "Suggested price",
    full: true,
    render: (i) => (
      <>
        <span className="font-semibold text-stone-900">
          {money(i.suggested_price)}
        </span>
        {priceDelta(i)}
        {i.missing_ingredients?.length > 0 && (
          <span className="mt-1 block text-xs text-orange-600">
            Missing costs: {i.missing_ingredients.join(", ")}
          </span>
        )}
      </>
    ),
  },
];

const wasteSeverity = (pct) => (pct >= 15 ? "HIGH" : pct >= 5 ? "MEDIUM" : "LOW");

const wasteColumns = [
  { header: "Ingredient", primary: true, render: (i) => i.ingredient_name },
  {
    header: "Waste percentage",
    badge: true,
    render: (i) => (
      <Badge severity={wasteSeverity(i.waste_percentage)}>
        {number(i.waste_percentage)}%
      </Badge>
    ),
  },
  { header: "Used", render: (i) => `${number(i.used_quantity)} ${i.unit}` },
  { header: "Wasted", render: (i) => `${number(i.wasted_quantity)} ${i.unit}` },
  {
    header: "Recommendation",
    full: true,
    render: (i) => <span className="text-stone-600">{i.recommendation}</span>,
  },
];

/* ---------- main component ---------- */

export default function AIInsights() {
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("recommendations");
  const [severityFilter, setSeverityFilter] = useState("ALL");

  const loadInsights = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");

    try {
      setInsights(await getAIInsights());
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to generate insights. Please check the AI service.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadInsights();
  }, [loadInsights]);

  const recommendations = useMemo(
    () =>
      [...(insights?.recommendations ?? [])].sort(
        (a, b) =>
          (SEVERITY_RANK[a.severity] ?? 3) - (SEVERITY_RANK[b.severity] ?? 3),
      ),
    [insights],
  );

  const visibleRecommendations = useMemo(() => {
    if (severityFilter === "ALL") return recommendations;
    return recommendations.filter((r) =>
      severityFilter === "HIGH"
        ? r.severity === "HIGH" || r.severity === "CRITICAL"
        : severityFilter === "MEDIUM"
          ? r.severity === "MEDIUM"
          : r.severity !== "HIGH" &&
            r.severity !== "CRITICAL" &&
            r.severity !== "MEDIUM",
    );
  }, [recommendations, severityFilter]);

  if (loading) return <Skeleton />;

  const summary = insights?.summary ?? {};
  const shortages = insights?.shortages ?? [];
  const reorders = insights?.reorder_recommendations ?? [];
  const pricing = insights?.pricing_suggestions ?? [];
  const prep = insights?.preparation_estimates ?? [];
  const waste = insights?.waste_analysis ?? [];

  const tabs = [
    { id: "recommendations", label: "Priority", count: recommendations.length },
    { id: "shortages", label: "Shortages", count: shortages.length },
    { id: "reorder", label: "Reorder", count: reorders.length },
    { id: "pricing", label: "Pricing", count: pricing.length },
    { id: "prep", label: "Prep time", count: prep.length },
    { id: "waste", label: "Waste", count: waste.length },
  ];

  const stats = [
    { label: "Ingredients analyzed", value: summary.ingredients_analyzed, dot: "bg-stone-400" },
    { label: "Shortage alerts", value: summary.shortage_alerts, dot: "bg-orange-600", go: "shortages" },
    { label: "Reorder suggestions", value: summary.reorder_suggestions, dot: "bg-orange-500", go: "reorder" },
    { label: "Waste alerts", value: summary.waste_alerts, dot: "bg-orange-300", go: "waste" },
  ];

  const filters = [
    { id: "ALL", label: "All" },
    { id: "HIGH", label: "High" },
    { id: "MEDIUM", label: "Medium" },
    { id: "LOW", label: "Low" },
  ];

  return (
    <div className="pb-[env(safe-area-inset-bottom,0px)]">
      {/* Header */}
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-stone-500">Restaurant intelligence</p>
          <h2 className="mt-1 text-2xl font-bold text-stone-900">AI Insights</h2>
          <p className="mt-1 text-sm text-stone-500">
            Inventory, pricing, preparation and waste recommendations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadInsights(true)}
          disabled={refreshing}
          aria-label="Refresh insights"
          className={`${pressable} ${hoverOnly}hover:bg-orange-600 inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white disabled:opacity-60`}
        >
          <RefreshIcon spinning={refreshing} />
          <span className="hidden sm:inline">
            {refreshing ? "Analyzing..." : "Refresh insights"}
          </span>
        </button>
      </div>

      {/* Error (keeps the last good data visible underneath) */}
      {error && (
        <div
          role="alert"
          className="mb-5 flex flex-col gap-3 rounded-xl border border-orange-300 bg-orange-50 p-4 text-sm text-orange-900 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => loadInsights(true)}
            className={`${pressable} min-h-11 rounded-lg bg-white px-4 font-semibold text-orange-600 ring-1 ring-inset ring-orange-300`}
          >
            Try again
          </button>
        </div>
      )}

      {!insights && !error && (
        <EmptyState>No insights are available yet.</EmptyState>
      )}

      {insights && (
        <>
          {/* Summary: tapping an alert card jumps to its tab */}
          <div className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
            {stats.map((s) => {
              const body = (
                <>
                  <p className="flex items-center gap-2 text-xs text-stone-500 sm:text-sm">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${s.dot}`} />
                    {s.label}
                  </p>
                  <p className="mt-2 text-2xl font-bold text-orange-600">
                    {s.value ?? 0}
                  </p>
                </>
              );
              const base = "rounded-2xl border border-orange-200 bg-white p-4 text-left";
              return s.go ? (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setTab(s.go)}
                  className={`${base} ${pressable} ${hoverOnly}hover:border-orange-300`}
                >
                  {body}
                </button>
              ) : (
                <div key={s.label} className={base}>
                  {body}
                </div>
              );
            })}
          </div>

          {/* Tabs: swipeable on phones, one section at a time instead of a very long scroll */}
          <div
            role="tablist"
            aria-label="Insight sections"
            className="mb-5 flex snap-x gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {tabs.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.id)}
                  className={`${pressable} inline-flex min-h-11 shrink-0 snap-start items-center gap-2 rounded-full px-4 text-sm font-medium ring-1 ring-inset ${
                    active
                      ? "bg-orange-500 text-white ring-orange-500"
                      : `bg-white text-stone-700 ring-orange-100 ${hoverOnly}hover:bg-orange-50`
                  }`}
                >
                  {t.label}
                  <span
                    className={`rounded-full px-1.5 text-xs ${
                      active ? "bg-white/20" : "bg-orange-50 text-orange-800"
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div role="tabpanel">
            {tab === "recommendations" && (
              <Panel
                title="Priority recommendations"
                description="Actions based on your current stock, recorded usage and waste."
              >
                {recommendations.length === 0 ? (
                  <EmptyState>No priority recommendations at the moment.</EmptyState>
                ) : (
                  <>
                    <div className="flex gap-2 overflow-x-auto border-b border-orange-100 px-4 py-3 [scrollbar-width:none] sm:px-5 [&::-webkit-scrollbar]:hidden">
                      {filters.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setSeverityFilter(f.id)}
                          aria-pressed={severityFilter === f.id}
                          className={`${pressable} min-h-9 shrink-0 rounded-full px-3.5 text-xs font-semibold ${
                            severityFilter === f.id
                              ? "bg-orange-500 text-white"
                              : `bg-orange-50 text-orange-900 ${hoverOnly}hover:bg-orange-100`
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    {visibleRecommendations.length === 0 ? (
                      <EmptyState>No recommendations at this level.</EmptyState>
                    ) : (
                      <ul className="divide-y divide-orange-100">
                        {visibleRecommendations.map((item, index) => (
                          <li
                            key={`${item.category}-${item.entity_id}-${index}`}
                            className="p-4 sm:p-5"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-semibold text-stone-900">
                                {item.title}
                              </h4>
                              <Badge severity={item.severity} />
                            </div>
                            <p className="mt-2 text-sm text-stone-600">
                              {item.description}
                            </p>
                            <p className="mt-3 rounded-lg bg-orange-50 px-3 py-2 text-sm font-medium text-orange-900">
                              <span className="text-orange-600">Do this: </span>
                              {item.recommendation}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </Panel>
            )}

            {tab === "shortages" && (
              <Panel
                title="Ingredient shortage prediction"
                description="Uses the last 30 days of recorded stock usage and current stock."
              >
                {shortages.length === 0 ? (
                  <EmptyState>No shortage risks detected.</EmptyState>
                ) : (
                  <DataTable
                    columns={shortageColumns}
                    rows={shortages}
                    rowKey={(i) => i.ingredient_id}
                  />
                )}
              </Panel>
            )}

            {tab === "reorder" && (
              <Panel
                title="Recommended stock reorders"
                description="Targets 14 days of usage plus the configured low-stock threshold."
              >
                {reorders.length === 0 ? (
                  <EmptyState>
                    No reorder quantities can be calculated. Record ingredient
                    usage to build a usage history.
                  </EmptyState>
                ) : (
                  <DataTable
                    columns={reorderColumns}
                    rows={reorders}
                    rowKey={(i) => i.ingredient_id}
                  />
                )}
              </Panel>
            )}

            {tab === "pricing" && (
              <Panel
                title="Menu pricing suggestions"
                description="Compares recipe ingredient cost with the current selling price."
              >
                {pricing.length === 0 ? (
                  <EmptyState>
                    Add recipes with ingredients to calculate menu pricing.
                  </EmptyState>
                ) : (
                  <DataTable
                    columns={pricingColumns}
                    rows={pricing}
                    rowKey={(i) => i.menu_item_id}
                  />
                )}
              </Panel>
            )}

            {tab === "prep" && (
              <Panel
                title="Food preparation time estimates"
                description="Uses the preparation time configured on each recipe or menu item."
              >
                {prep.length === 0 ? (
                  <EmptyState>No menu items found.</EmptyState>
                ) : (
                  <ul className="divide-y divide-orange-100">
                    {prep.map((item) => (
                      <li
                        key={item.menu_item_id}
                        className="flex items-center justify-between gap-3 px-4 py-4 sm:px-5"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-stone-900">
                            {item.menu_item_name}
                          </p>
                          <p className="text-xs text-stone-500">
                            {item.source.replaceAll("_", " ")}
                          </p>
                        </div>
                        {item.estimated_preparation_minutes === null ? (
                          <span className="shrink-0 rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-800">
                            Not configured
                          </span>
                        ) : (
                          <span className="shrink-0 rounded-full bg-orange-50 px-3 py-1 text-sm font-semibold text-orange-900">
                            {item.estimated_preparation_minutes} min
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            )}

            {tab === "waste" && (
              <Panel
                title="Ingredient waste analysis"
                description="Compares recorded waste with recorded usage over the last 30 days."
              >
                {waste.length === 0 ? (
                  <EmptyState>No recorded ingredient waste found.</EmptyState>
                ) : (
                  <DataTable
                    columns={wasteColumns}
                    rows={waste}
                    rowKey={(i) => i.ingredient_id}
                  />
                )}
              </Panel>
            )}
          </div>

          <p className="mt-5 text-xs text-stone-500">
            Updated {formatDate(insights.generated_at)}
            {" · "}Estimates depend on the accuracy and completeness of recorded
            restaurant data.
          </p>
        </>
      )}
    </div>
  );
}