import { useEffect, useState } from "react";
import "../auth.css";

/* ------------------------------------------------------------------ Icons */
const PATHS = {
  utensils: (
    <>
      <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
      <path d="M7 2v20" />
      <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
    </>
  ),
  mail: (
    <>
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </>
  ),
  lock: (
    <>
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </>
  ),
  user: (
    <>
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </>
  ),
  store: (
    <>
      <path d="M3 9l1.5-5h15L21 9" />
      <path d="M4 9v11h16V9" />
      <path d="M3 9h18" />
      <path d="M9 20v-6h6v6" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="2" x2="22" y1="2" y2="22" />
    </>
  ),
  checkCircle: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </>
  ),
  arrowRight: (
    <>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </>
  ),
  check: <path d="M20 6 9 17l-5-5" />,
  trendingUp: (
    <>
      <path d="m22 7-8.5 8.5-5-5L2 17" />
      <path d="M16 7h6v6" />
    </>
  ),
};

export const Icon = ({ name, size = 20, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {PATHS[name]}
  </svg>
);

/* ----------------------------------------------------------------- Fields */
export const Field = ({ label, icon, id, trailing, ...inputProps }) => (
  <div>
    <label htmlFor={id} className="auth-label">
      {label}
    </label>
    <div className="auth-control">
      <Icon name={icon} className="auth-icon" />
      <input
        id={id}
        className={`auth-input${trailing ? " auth-input--trailing" : ""}`}
        {...inputProps}
      />
      {trailing}
    </div>
  </div>
);

export const PasswordField = ({
  label = "Password",
  id = "password",
  ...inputProps
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <Field
      id={id}
      label={label}
      icon="lock"
      type={visible ? "text" : "password"}
      trailing={
        <button
          type="button"
          className="auth-eye"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
        >
          <Icon name={visible ? "eyeOff" : "eye"} />
        </button>
      }
      {...inputProps}
    />
  );
};

export const Alert = ({ type = "error", children }) => (
  <div
    className={`auth-alert auth-alert--${type}`}
    role={type === "error" ? "alert" : "status"}
  >
    <Icon name={type === "error" ? "alert" : "checkCircle"} size={18} />
    <span>{children}</span>
  </div>
);

export const SubmitButton = ({ submitting, idle, busy }) => (
  <button type="submit" disabled={submitting} className="auth-btn">
    {submitting ? (
      <>
        <span className="auth-spinner" aria-hidden="true" />
        {busy}
      </>
    ) : (
      <>
        {idle}
        <Icon name="arrowRight" size={18} />
      </>
    )}
  </button>
);

/* ----------------------------------------------------------------- Layout */
const Logo = () => (
  <div className="auth-logo">
    <Icon name="utensils" size={22} />
  </div>
);

const FEATURES = [
  "Orders and tables, always up to date",
  "Know what’s running low before it runs out",
  "Suppliers, invoices and expenses, organised",
];

/* ----------------------------------------------------------- Photo slides */
const SLIDES = [
  { src: "/images/auth-kitchen.webp", pos: "58% 50%" },
  { src: "/images/auth-pos.webp", pos: "30% 50%" },
  { src: "/images/auth-inventory.webp", pos: "35% 50%" },
  { src: "/images/auth-chef.webp", pos: "38% 50%" },
  { src: "/images/auth-dining.webp", pos: "50% 50%" },
];

// Capability query as a hook, so only ONE brand panel is mounted (no double image loads).
const useMediaQuery = (query) => {
  const [matches, setMatches] = useState(
    () => window.matchMedia(query).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = (e) => setMatches(e.matches);
    setMatches(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return matches;
};

const PhotoSlides = () => {
  const [active, setActive] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    // First photo paints immediately; the rest load after the page settles.
    const wait = setTimeout(() => setReady(true), 1200);
    const id = reduce
      ? null
      : setInterval(() => setActive((i) => (i + 1) % SLIDES.length), 6000);
    return () => {
      clearTimeout(wait);
      if (id) clearInterval(id);
    };
  }, []);

  return (
    <div className="auth-photos" aria-hidden="true">
      {SLIDES.map(
        (s, i) =>
          (i === 0 || ready) && (
            <div
              key={s.src}
              className={`auth-photo${i === active ? " is-active" : ""}`}
              style={{
                backgroundImage: `url(${s.src})`,
                backgroundPosition: s.pos,
              }}
            />
          ),
      )}
    </div>
  );
};

const AuthLayout = ({ title, subtitle, footer, children }) => {
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  // On phones the top of the page is a dark photo, so tint the status bar to match.
  // Restores the original colours when leaving the auth screens.
  useEffect(() => {
    if (isDesktop) return;
    const metas = [...document.querySelectorAll('meta[name="theme-color"]')];
    const prev = metas.map((m) => m.content);
    metas.forEach((m) => (m.content = "#1c1917"));
    return () => metas.forEach((m, i) => (m.content = prev[i]));
  }, [isDesktop]);

  return (
    <div className="auth-root">
      {isDesktop ? (
        /* Desktop: brand panel */
        <aside className="auth-brand auth-side">
          <PhotoSlides />
          <div
            className="flex items-center gap-3 auth-rise"
            style={{ "--i": 0 }}
          >
            <Logo />
            <span className="text-xl font-bold tracking-tight">
              RestaurantOS
            </span>
          </div>

          <div>
            <p className="auth-display auth-rise" style={{ "--i": 1 }}>
              Your restaurant, perfectly in sync.
            </p>
            <ul className="auth-features">
              {FEATURES.map((text, i) => (
                <li key={text} className="auth-rise" style={{ "--i": 2 + i }}>
                  <Icon name="check" size={18} />
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <p className="text-sm" style={{ color: "rgba(255,255,255,0.75)" }}>
            &copy; 2026 RestaurantOS
          </p>
        </aside>
      ) : (
        /* Mobile: photo hero */
        <header className="auth-brand auth-hero">
          <PhotoSlides />
          <div
            className="flex items-center gap-3 auth-rise"
            style={{ "--i": 0 }}
          >
            <Logo />
            <div>
              <div className="text-xl font-bold leading-tight tracking-tight">
                RestaurantOS
              </div>
              <div className="auth-hero-tag">Run your restaurant with ease</div>
            </div>
          </div>
        </header>
      )}

      <main className="auth-main">
        <div className="auth-sheet">
          <div className="auth-rise" style={{ "--i": 0 }}>
            <h1 className="auth-title">{title}</h1>
            <p className="auth-subtitle">{subtitle}</p>
          </div>

          {children}

          <p
            className="auth-rise mt-8 text-center text-sm"
            style={{ "--i": 7, color: "#78716c" }}
          >
            {footer}
          </p>
        </div>
      </main>
    </div>
  );
};

export default AuthLayout;
