import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  LuSearch,
  LuMic,
  LuFileText,
  LuShieldCheck,
  LuPill,
  LuFlaskConical,
  LuShuffle,
  LuCalendar,
  LuFolderHeart,
  LuMessageCircle,
  LuChevronRight,
} from "react-icons/lu";
import Layout, { LogoMark } from "../components/Layout.jsx";
import { useDemo } from "../hooks/useDemo.js";
import { useLang } from "../context/LanguageContext.jsx";
import "./Hero_Page.css";

const MotionDiv = motion.div;
const MotionSection = motion.section;

const DONUT_PATHS = [
  "M -83.89,-181.56 A 200,200 0 0 1 83.89,-181.56 L 39.85,-86.24 A 95,95 0 0 0 -39.85,-86.24 Z",
  "M 115.29,-163.43 A 200,200 0 0 1 199.18,-18.13 L 94.61,-8.61 A 95,95 0 0 0 54.76,-77.63 Z",
  "M 199.18,18.13 A 200,200 0 0 1 115.29,163.43 L 54.76,77.63 A 95,95 0 0 0 94.61,8.61 Z",
  "M 83.89,181.56 A 200,200 0 0 1 -83.89,181.56 L -39.85,86.24 A 95,95 0 0 0 39.85,86.24 Z",
  "M -115.29,163.43 A 200,200 0 0 1 -199.18,18.13 L -94.61,8.61 A 95,95 0 0 0 -54.76,77.63 Z",
  "M -199.18,-18.13 A 200,200 0 0 1 -115.29,-163.43 L -54.76,-77.63 A 95,95 0 0 0 -94.61,-8.61 Z",
];

export default function Hero_Page() {
  const { startDemo, loading, message, isHidden } = useDemo();
  const { pick } = useLang();
  const [heroQuery, setHeroQuery] = useState("");
  const navigate = useNavigate();

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const q = heroQuery.trim();
    if (q) {
      navigate(`/find-medicine?tab=describe&q=${encodeURIComponent(q)}`);
    } else {
      navigate("/find-medicine");
    }
  };

  const segments = [
    {
      key: "medicines",
      icon: <LuPill />,
      title: pick("Find & Safety", "दवा और सुरक्षा"),
      sub: pick("Triage & Rx", "लक्षण व पर्चा"),
      x: 0,
      y: -147.5,
      path: "/find-medicine",
    },
    {
      key: "interactions",
      icon: <LuShieldCheck />,
      title: pick("Safety Check", "रिएक्शन जांच"),
      sub: pick("Allergies & mix", "दवा सुरक्षा"),
      x: 127.7,
      y: -73.7,
      path: "/find-medicine?tab=interactions",
    },
    {
      key: "compare",
      icon: <LuShuffle />,
      title: pick("Compare", "कीमत तुलना"),
      sub: pick("Jan Aushadhi", "जन औषधि"),
      x: 127.7,
      y: 73.7,
      path: "/compare",
    },
    {
      key: "appointments",
      icon: <LuCalendar />,
      title: pick("Appointments", "अपॉइंटमेंट"),
      sub: pick("AI Clinic Call", "अस्पताल व कॉल"),
      x: 0,
      y: 147.5,
      path: "/appointments",
    },
    {
      key: "records",
      icon: <LuFolderHeart />,
      title: pick("Health Vault", "हेल्थ वॉल्ट"),
      sub: pick("Emergency & QR", "QR व रिकॉर्ड"),
      x: -127.7,
      y: 73.7,
      path: "/health-info",
    },
    {
      key: "labs",
      icon: <LuFlaskConical />,
      title: pick("Lab Report", "लैब रिपोर्ट"),
      sub: pick("OCR & Trends", "जांच व ट्रेंड"),
      x: -127.7,
      y: -73.8,
      path: "/lab-report",
    },
  ];

  const stats = [
    {
      key: "medicines",
      icon: <LuPill />,
      num: "2,445",
      label: pick("PMBJP Jan Aushadhi listings", "PMBJP जन औषधि दवाएं"),
    },
    {
      key: "qr",
      icon: <LuFolderHeart />,
      num: pick("Instant QR", "त्वरित QR"),
      label: pick("Emergency ID & 24h Doctor summary", "इमरजेंसी व डॉक्टर सारांश"),
    },
    {
      key: "safety",
      icon: <LuMessageCircle />,
      num: pick("Safety First", "सुरक्षा पहले"),
      label: pick("Triage, allergy & drug interactions", "लक्षण, एलर्जी व रिएक्शन जांच"),
    },
  ];

  return (
    <Layout>
      <section className="ms-hero">
        <MotionDiv
          className="ms-hero-left"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="ms-badge">
            <svg viewBox="0 0 24 24" fill="currentColor" width="13" height="13">
              <path d="M12 2c1.5 2 1.5 4.5 0 6.5C10.5 6.5 10.5 4 12 2Z" />
              <path d="M12 22c-1.5-2-1.5-4.5 0-6.5 1.5 2 1.5 4.5 0 6.5Z" />
              <path d="M2 12c2-1.5 4.5-1.5 6.5 0-2 1.5-4.5 1.5-6.5 0Z" />
              <path d="M22 12c-2 1.5-4.5 1.5-6.5 0 2-1.5 4.5-1.5 6.5 0Z" />
            </svg>
            {pick("Welcome to MediSarthi", "MediSarthi में आपका स्वागत है")}
          </div>

          <h1 className="ms-headline">
            {pick("Intelligent care,", "समझदार स्वास्थ्य देखभाल,")}
            <br />
            <span className="ms-accent">{pick("simplified", "सरल और स्पष्ट")}</span>{" "}
            {pick("for you.", "आपके लिए।")}
          </h1>

          <p className="ms-hero-desc">
            {pick(
              "Understand prescriptions and lab reports, check medicine safety, compare Jan Aushadhi generic prices, or book clinic calls — all in one calm workspace.",
              "पर्चे और लैब रिपोर्ट समझें, दवाओं की सुरक्षा जांचें, जन औषधि कीमतें देखें और अपॉइंटमेंट कॉल बुक करें — सब कुछ एक जगह।"
            )}
          </p>

          {!isHidden && (
            <div className="ms-demo-container" style={{ margin: "0 0 1.15rem 0" }}>
              <button
                type="button"
                onClick={startDemo}
                disabled={loading}
                className="ms-demo-btn"
              >
                {loading
                  ? pick("Starting demo...", "डेमो शुरू हो रहा है...")
                  : pick("Try demo (fictional data)", "डेमो आज़माएं (काल्पनिक डेटा)")}
              </button>
              {message && (
                <span className="ms-demo-message ms-demo-message--err">{message}</span>
              )}
            </div>
          )}
          {isHidden && message && (
            <div className="ms-demo-message ms-demo-message--muted">{message}</div>
          )}

          <form className="ms-search-bar" onSubmit={handleHeroSearch}>
            <LuSearch className="ms-icon" />
            <input
              type="text"
              value={heroQuery}
              onChange={(e) => setHeroQuery(e.target.value)}
              placeholder={pick(
                "Describe symptoms or health query...",
                "अपने लक्षण या स्वास्थ्य सवाल लिखें..."
              )}
            />
            <button type="submit">
              <svg className="ms-search-sparkle" viewBox="0 0 24 24" fill="currentColor" width="14" height="14">
                <path d="M12 2c1.2 1.8 1.2 3.8 0 5.5C10.8 5.8 10.8 3.8 12 2Z" />
                <path d="M2 12c1.8-1.2 3.8-1.2 5.5 0C5.8 13.2 3.8 13.2 2 12Z" />
                <path d="M12 22c1.2-1.8 1.2-3.8 0-5.5 1.2 1.7 1.2 3.7 0 5.5Z" />
                <path d="M22 12c-1.8 1.2-3.8 1.2-5.5 0 1.7-1.2 3.7-1.2 5.5 0Z" />
              </svg>
              {pick("Ask MediSarthi", "सलाह लें")}
            </button>
          </form>

          <MotionDiv
            className="ms-quick-actions"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.14 }}
          >
            <Link to="/find-medicine?tab=voice" className="ms-qa-chip">
              <span className="ms-qa-icon">
                <span className="ms-qa-icon-ring" aria-hidden="true" />
                <LuMic />
              </span>
              <span className="ms-qa-text">
                <span className="ms-qa-title">{pick("Voice search", "आवाज़ से पूछें")}</span>
                <span className="ms-qa-sub">{pick("Tap to speak", "बोलकर बताएं")}</span>
              </span>
              <LuChevronRight size={14} className="ms-qa-arrow" />
            </Link>
            <Link to="/find-medicine?tab=scan" className="ms-qa-chip">
              <span className="ms-qa-icon">
                <LuFileText />
              </span>
              <span className="ms-qa-text">
                <span className="ms-qa-title">{pick("Scan prescription", "पर्चा स्कैन")}</span>
                <span className="ms-qa-sub">{pick("Upload & analyze", "अपलोड व विश्लेषण")}</span>
              </span>
              <LuChevronRight size={14} className="ms-qa-arrow" />
            </Link>
            <Link to="/find-medicine?tab=interactions" className="ms-qa-chip">
              <span className="ms-qa-icon">
                <LuShieldCheck />
              </span>
              <span className="ms-qa-text">
                <span className="ms-qa-title">{pick("Safety check", "दवा सुरक्षा")}</span>
                <span className="ms-qa-sub">{pick("Drug interactions", "रिएक्शन जांचें")}</span>
              </span>
              <LuChevronRight size={14} className="ms-qa-arrow" />
            </Link>
          </MotionDiv>
        </MotionDiv>

        {/* Right: Signature Ceramic Donut Wheel */}
        <MotionDiv
          className="ms-hero-right"
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="ms-ring-stage">
            <div className="ms-podium" />

            <div className="ms-donut-wrap">
              <svg className="ms-donut-svg" viewBox="-210 -210 420 420">
                <defs>
                  <linearGradient id="msSegGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FCFAF6" />
                    <stop offset="100%" stopColor="#EFE5D6" />
                  </linearGradient>
                  <filter id="msSegShadow" x="-50%" y="-50%" width="200%" height="200%">
                    <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#9C6B45" floodOpacity="0.22" />
                  </filter>
                </defs>
                <g filter="url(#msSegShadow)">
                  {DONUT_PATHS.map((d, i) => (
                    <path key={i} className="ms-donut-seg" d={d} fill="url(#msSegGrad)" />
                  ))}
                </g>
              </svg>

              <div className="ms-seg-content-orbit">
                {segments.map((seg) => (
                  <Link
                    key={seg.key}
                    to={seg.path}
                    className="ms-seg-content"
                    style={{ left: `calc(50% + ${seg.x}px)`, top: `calc(50% + ${seg.y}px)` }}
                  >
                    <div className="ms-ic">{seg.icon}</div>
                    <div className="ms-t">{seg.title}</div>
                    <div className="ms-s">{seg.sub}</div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="ms-ring-center">
              <div className="ms-glow-pulse" />
              <LogoMark size={36} accent="#D7B895" center="#9C6B45" />
            </div>
          </div>
        </MotionDiv>
      </section>

      <MotionSection
        className="ms-stats-bar"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.2 }}
      >
        {stats.map((s, i) => (
          <React.Fragment key={s.key}>
            <div className="ms-stat-item">
              <div className="ms-stat-icon">{s.icon}</div>
              <div>
                <div className="ms-stat-num">{s.num}</div>
                <div className="ms-stat-label">{s.label}</div>
              </div>
            </div>
            {i < stats.length - 1 && <div className="ms-stat-divider" />}
          </React.Fragment>
        ))}
      </MotionSection>
    </Layout>
  );
}
