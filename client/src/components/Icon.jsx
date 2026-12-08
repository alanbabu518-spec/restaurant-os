// One shared icon set for the layout and every page.
// Inline SVG: no dependency, colour follows currentColor, one <path> per icon.
const ICONS = {
  grid: "M3 3h7v9H3z M14 3h7v5h-7z M14 12h7v9h-7z M3 16h7v5H3z",
  layers: "M12 2l10 5-10 5L2 7z M2 12l10 5 10-5 M2 17l10 5 10-5",
  // pedestal dining table
  table: "M12 9m-8 0a8 3 0 1 0 16 0a8 3 0 1 0-16 0 M12 12v8 M8 20h8",
  receipt:
    "M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z M14 8H8 M16 12H8 M13 16H8",
  book: "M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z",
  chef: "M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1z M6 17h12",
  leaf: "M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12",
  truck:
    "M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2 M15 18H9 M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14 M17 18m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M7 18m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0",
  users:
    "M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M22 20v-2a4 4 0 0 0-3-3.9 M16 3.1a3.5 3.5 0 0 1 0 6.8",
  box: "M21 8l-9-5-9 5v8l9 5 9-5z M3 8l9 5 9-5 M12 13v8",
  tag: "M3 12V3h9l9 9-9 9z M7.5 7.5h.01",
  warehouse: "M3 21V9l9-6 9 6v12 M9 21v-7h6v7",
  stock: "M7 4v16 M3 8l4-4 4 4 M17 20V4 M13 16l4 4 4-4",
  cart: "M3 4h2l2.5 11h11L21 7H6 M9 20h.01 M18 20h.01",
  wallet:
    "M3 7h16a2 2 0 0 1 2 2v10H5a2 2 0 0 1-2-2z M3 7V5a2 2 0 0 1 2-2h12 M16 14h2",
  invoice: "M14 3H6v18h12V7z M14 3v4h4 M9 13h6 M9 17h4",
  sparkle: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z",
  activity: "M3 12h4l3-8 4 16 3-8h4",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.3-4.3",
  menu: "M3 6h18 M3 12h18 M3 18h18",
  logout: "M9 21H5V3h4 M16 17l5-5-5-5 M21 12H9",
  chevron: "M6 9l6 6 6-6",
  chevronsLeft: "M11 17l-5-5 5-5 M18 17l-5-5 5-5",
  chevronsRight: "M6 17l5-5-5-5 M13 17l5-5-5-5",
  x: "M6 6l12 12 M18 6L6 18",
  // used by the dashboard page
  plus: "M12 5v14 M5 12h14",
  trending: "M3 17l6-6 4 4 8-8 M15 7h6v6",
  rupee: "M6 4h12 M6 9h12 M6 4c6 0 8 2 8 5s-2 5-8 5l7 7",
  utensils: "M7 3v8 M4 3v5a3 3 0 0 0 6 0V3 M7 11v10 M17 21V3c-2.5 1-4 4-4 8h4",
};

export function Icon({ name, className = "h-5 w-5" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={ICONS[name] || ICONS.grid} />
    </svg>
  );
}

export default Icon;
