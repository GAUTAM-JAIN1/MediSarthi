import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useLang } from "../context/LanguageContext";
import "./Layout.css";

// ── Gold particles ambient background ────────────────────────────────────
export function GoldParticles({ count = 18 }) {
  const particles = Array.from({ length: count }, (_, i) => ({
    id: i,
    left: `${5 + ((i * 37 + i * i * 13) % 90)}%`,
    top: `${5 + ((i * 53 + i * 7) % 88)}%`,
    size: 2 + (i % 3),
    delay: `${(i * 0.7) % 6}s`,
    duration: `${8 + (i % 6)}s`,
  }));
  return (
    <div className="ms-particles" aria-hidden="true">
      {particles.map((p) => (
        <span
          key={p.id}
          className="ms-particle"
          style={{
            left: p.left,
            top: p.top,
            width: p.size,
            height: p.size,
            animationDelay: p.delay,
            animationDuration: p.duration,
          }}
        />
      ))}
    </div>
  );
}

// ── Ambient background ────────────────────────────────────────────────────
export function AmbientBackground() {
  return (
    <div className="ms-ambient" aria-hidden="true">
      <div className="ms-ambient-orb ms-ambient-orb--1" />
      <div className="ms-ambient-orb ms-ambient-orb--2" />
    </div>
  );
}

// ── Logo mark ──────────────────────────────────────────────────────────────
export function LogoMark({ size = 32, accent = false, center = false }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      style={{ display: "block", margin: center ? "0 auto" : undefined }}
    >
      <circle
        cx="16" cy="16" r="12"
        stroke={accent ? "var(--ms-soft-gold)" : "var(--ms-luxury-brown)"}
        strokeWidth="2" fill="none"
      />
      <circle
        cx="16" cy="16" r="5"
        fill={accent ? "var(--ms-soft-gold)" : "var(--ms-luxury-brown)"}
        opacity="0.85"
      />
      <line x1="16" y1="4"  x2="16" y2="10" stroke={accent ? "var(--ms-soft-gold)" : "var(--ms-luxury-brown)"} strokeWidth="2" strokeLinecap="round" />
      <line x1="16" y1="22" x2="16" y2="28" stroke={accent ? "var(--ms-soft-gold)" : "var(--ms-luxury-brown)"} strokeWidth="2" strokeLinecap="round" />
      <line x1="4"  y1="16" x2="10" y2="16" stroke={accent ? "var(--ms-soft-gold)" : "var(--ms-luxury-brown)"} strokeWidth="2" strokeLinecap="round" />
      <line x1="22" y1="16" x2="28" y2="16" stroke={accent ? "var(--ms-soft-gold)" : "var(--ms-luxury-brown)"} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// ── Bilingual segmented toggle ─────────────────────────────────────────────
export function LanguageToggle({ compact = false }) {
  const { lang, setLang } = useLang();

  return (
    <div
      className={`ms-lang-toggle${compact ? " ms-lang-toggle--compact" : ""}`}
      role="group"
      aria-label="Language toggle"
    >
      <button
        type="button"
        className={`ms-lang-opt${lang === "en" ? " active" : ""}`}
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
      >
        EN
      </button>
      <button
        type="button"
        className={`ms-lang-opt${lang === "hi" ? " active" : ""}`}
        onClick={() => setLang("hi")}
        aria-pressed={lang === "hi"}
      >
        हिंदी
      </button>
    </div>
  );
}

// ── Main Layout ─────────────────────────────────────────────────────────────
export default function Layout({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { common } = useLang();
  const [menuOpen, setMenuOpen] = useState(false);

  const storedName = localStorage.getItem("ms_user_name");
  const storedToken = localStorage.getItem("ms_token");
  const userName = storedName && storedToken ? storedName : null;

  const navLinks = [
    { to: "/find-medicine", label: common.nav.findSafety },
    { to: "/lab-report", label: common.nav.labReport },
    { to: "/compare", label: common.nav.compare },
    { to: "/appointments", label: common.nav.appointments },
    { to: "/health-info", label: common.nav.healthInfo },
  ];

  const handleLogout = () => {
    localStorage.removeItem("ms_token");
    localStorage.removeItem("ms_user_id");
    localStorage.removeItem("ms_user_name");
    navigate("/auth");
  };

  return (
    <div className="ms-root">
      <AmbientBackground />
      <GoldParticles />

      {/* ── Nav ── */}
      <nav className="ms-nav">
        <Link to="/" className="ms-nav-brand" onClick={() => setMenuOpen(false)}>
          <LogoMark size={28} />
          <span className="ms-nav-brand-name">{common.brand}</span>
        </Link>

        {/* Desktop links (5 core destinations, no Donor) */}
        <div className="ms-nav-links">
          {navLinks.map(({ to, label }) => {
            const isActive =
              location.pathname === to ||
              (to === "/find-medicine" && location.pathname === "/medicine-check");
            return (
              <Link
                key={to}
                to={to}
                className={`ms-nav-link${isActive ? " active" : ""}`}
              >
                {label}
              </Link>
            );
          })}
        </div>

        {/* Auth & language area */}
        <div className="ms-nav-auth">
          <LanguageToggle />
          {userName ? (
            <>
              <span className="ms-nav-username">✦ {userName.split(" ")[0]}</span>
              <button type="button" className="ms-nav-logout" onClick={handleLogout}>
                {common.auth.logout}
              </button>
            </>
          ) : (
            <Link to="/auth" className="ms-btn-primary ms-nav-login-btn">
              {common.auth.login}
            </Link>
          )}
        </div>

        {/* Mobile controls */}
        <div className="ms-nav-mobile-right">
          <LanguageToggle compact />
          <button
            type="button"
            className="ms-nav-hamburger"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
          >
            <span /><span /><span />
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="ms-mobile-menu">
          {navLinks.map(({ to, label }) => {
            const isActive =
              location.pathname === to ||
              (to === "/find-medicine" && location.pathname === "/medicine-check");
            return (
              <Link
                key={to}
                to={to}
                className={`ms-mobile-link${isActive ? " active" : ""}`}
                onClick={() => setMenuOpen(false)}
              >
                {label}
              </Link>
            );
          })}
          <div className="ms-mobile-auth">
            {userName ? (
              <>
                <span className="ms-nav-username">✦ {userName.split(" ")[0]}</span>
                <button
                  type="button"
                  className="ms-nav-logout"
                  onClick={() => {
                    handleLogout();
                    setMenuOpen(false);
                  }}
                >
                  {common.auth.logout}
                </button>
              </>
            ) : (
              <Link to="/auth" className="ms-btn-primary" onClick={() => setMenuOpen(false)}>
                {common.auth.login}
              </Link>
            )}
          </div>
        </div>
      )}

      {/* ── Page content ── */}
      <main className="ms-main">{children}</main>
    </div>
  );
}
