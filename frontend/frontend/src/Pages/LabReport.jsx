import { API_BASE } from "../config";
import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  LuUpload,
  LuFileText,
  LuX,
  LuLoader,
  LuTriangleAlert,
  LuCheck,
  LuShieldCheck,
  LuFlaskConical,
  LuChevronDown,
  LuChevronUp,
  LuBrain,
  LuLock,
  LuFolderOpen,
  LuDroplet,
  LuDroplets,
  LuTestTube,
  LuClipboardList,
  LuActivity,
  LuHeartPulse,
  LuChevronRight,
  LuFile,
  LuHighlighter,
  LuZoomIn,
  LuMinus,
  LuPlus,
  LuDownload,
  LuSend,
  LuArrowRight,
  LuSun,
  LuSparkles,
  LuHistory,
  LuTrendingUp,
  LuTrendingDown,
  LuCalendar,
  LuInfo,
  LuPill,
  LuTrash2,
} from "react-icons/lu";
import Layout from "../components/Layout.jsx";
import { useUser } from "../hooks/useUser";
import { useLang } from "../context/LanguageContext.jsx";
import "./LabReport.css";

const extractErrorMessage = (detail, fallback) => {
  if (!detail) return fallback;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail.map((d) => (typeof d === "string" ? d : d?.msg || JSON.stringify(d))).join(", ");
  }
  if (typeof detail === "object" && detail.msg) return detail.msg;
  return fallback;
};

const STATUS_CONFIG = {
  Normal: { color: "green", label: "Normal" },
  Low: { color: "yellow", label: "Low" },
  High: { color: "yellow", label: "High" },
  "Critical Low": { color: "red", label: "Critical Low" },
  "Critical High": { color: "red", label: "Critical High" },
  Unknown: { color: "grey", label: "Unknown" },
};

const URGENCY_RANK = {
  "Critical Low": 0,
  "Critical High": 0,
  Low: 1,
  High: 1,
  Unknown: 2,
  Normal: 3,
};

const ACTION_CONFIG = {
  "No action needed": { icon: "✓", color: "green" },
  "Mention to doctor at next visit": { icon: "→", color: "yellow" },
  "Consult doctor soon": { icon: "!", color: "orange" },
  "Seek care today": { icon: "!!", color: "red" },
};

function LabHeroIllustration() {
  return (
    <svg
      className="ms-lr-hero-illustration-svg"
      viewBox="0 0 250 230"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lrSheetGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#FBF6EF" />
        </linearGradient>
        <linearGradient id="lrBeamGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="rgba(156,107,69,0)" />
          <stop offset="50%" stopColor="rgba(156,107,69,0.55)" />
          <stop offset="100%" stopColor="rgba(156,107,69,0)" />
        </linearGradient>
        <radialGradient id="lrGlassGrad" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.88)" />
          <stop offset="65%" stopColor="rgba(215,184,149,0.22)" />
          <stop offset="100%" stopColor="rgba(156,107,69,0.12)" />
        </radialGradient>
      </defs>

      {/* Soft orbital halo behind report */}
      <circle
        className="ms-lr-orbit-ring"
        cx="120"
        cy="112"
        r="88"
        stroke="var(--ms-soft-gold)"
        strokeWidth="1.2"
        strokeDasharray="6 8"
        opacity="0.55"
      />

      {/* Levitating lab report card */}
      <g className="ms-lr-float-doc">
        <g transform="rotate(-5 104 108)">
          <rect
            x="48"
            y="28"
            width="112"
            height="154"
            rx="12"
            fill="url(#lrSheetGrad)"
            stroke="var(--ms-soft-gold)"
            strokeWidth="1.4"
          />
          <rect x="62" y="44" width="52" height="7" rx="3.5" fill="var(--ms-luxury-brown)" opacity="0.55" />
          <circle cx="136" cy="47.5" r="5.5" fill="rgba(46, 125, 79, 0.16)" stroke="#2E7D4F" strokeWidth="1.3" />

          {/* Lab marker lines + mini range pills */}
          <rect x="62" y="64" width="60" height="4" rx="2" fill="var(--ms-soft-gold)" opacity="0.7" />
          <rect x="128" y="62.5" width="16" height="7" rx="3.5" fill="rgba(46, 125, 79, 0.2)" />

          <rect x="62" y="80" width="52" height="4" rx="2" fill="var(--ms-soft-gold)" opacity="0.55" />
          <rect x="122" y="78.5" width="22" height="7" rx="3.5" fill="rgba(192, 57, 43, 0.18)" />

          <rect x="62" y="96" width="66" height="4" rx="2" fill="var(--ms-soft-gold)" opacity="0.65" />
          <rect x="62" y="112" width="44" height="4" rx="2" fill="var(--ms-luxury-brown)" opacity="0.45" />

          {/* Mini biomarker bars */}
          <rect x="64" y="132" width="8" height="24" rx="4" fill="rgba(156,107,69,0.22)" />
          <rect x="78" y="124" width="8" height="32" rx="4" fill="rgba(156,107,69,0.45)" />
          <rect x="92" y="138" width="8" height="18" rx="4" fill="rgba(46,125,79,0.45)" />
          <rect x="106" y="128" width="8" height="28" rx="4" fill="var(--ms-luxury-brown)" opacity="0.75" />

          {/* Sweeping AI scanner beam across sheet */}
          <g className="ms-lr-scan-beam">
            <rect x="52" y="42" width="104" height="18" rx="4" fill="url(#lrBeamGrad)" />
            <line x1="54" y1="51" x2="154" y2="51" stroke="var(--ms-luxury-brown)" strokeWidth="1.5" opacity="0.8" />
          </g>
        </g>
      </g>

      {/* Floating magnifying lens with live EKG trace */}
      <g className="ms-lr-magnifier">
        <line x1="178" y1="146" x2="206" y2="174" stroke="#6F472D" strokeWidth="7" strokeLinecap="round" />
        <line x1="178" y1="146" x2="206" y2="174" stroke="#D7B895" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
        <circle cx="152" cy="120" r="39" fill="url(#lrGlassGrad)" stroke="#6F472D" strokeWidth="3" />
        <circle cx="152" cy="120" r="33" stroke="rgba(215,184,149,0.65)" strokeWidth="1" />
        <path
          className="ms-lr-ekg-trace"
          d="M126 122h11l5-11 6 20 5-13 4 4h19"
          stroke="#9C6B45"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M133 102c5-6 13-9 21-8" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
      </g>

      {/* Twinkling telemetry stars */}
      <g className="ms-lr-sparkle-dot">
        <path d="M196 42l2.5 5.5 5.5 2.5-5.5 2.5-2.5 5.5-2.5-5.5-5.5-2.5 5.5-2.5z" fill="#9C6B45" />
      </g>
      <circle className="ms-lr-sparkle-dot ms-lr-sparkle-dot--delayed" cx="44" cy="176" r="4" fill="#D7B895" />
    </svg>
  );
}

function pickNoteIcon(name = "") {
  const n = name.toLowerCase();
  if (n.includes("hemoglobin") || n.includes("blood") || n.includes("rbc") || n.includes("platelet") || n.includes("wbc")) {
    return <LuDroplet />;
  }
  if (n.includes("vitamin d")) return <LuSun />;
  if (n.includes("sgpt") || n.includes("sgot") || n.includes("liver") || n.includes("alt") || n.includes("ast")) {
    return <LuFlaskConical />;
  }
  if (n.includes("sugar") || n.includes("glucose") || n.includes("hba1c")) return <LuDroplets />;
  if (n.includes("thyroid") || n.includes("tsh")) return <LuActivity />;
  if (n.includes("cholesterol") || n.includes("lipid") || n.includes("hdl") || n.includes("ldl") || n.includes("triglyceride")) {
    return <LuHeartPulse />;
  }
  if (n.includes("creatinine") || n.includes("kidney") || n.includes("urea")) return <LuTestTube />;
  return <LuClipboardList />;
}

function TestResultCard({ test }) {
  const [expanded, setExpanded] = useState(false);
  const statusCfg = STATUS_CONFIG[test.status] || { color: "grey", label: test.status };
  const actionCfg = ACTION_CONFIG[test.action_needed] || { icon: "→", color: "grey" };
  const isCritical = test.status === "Critical Low" || test.status === "Critical High";

  return (
    <div className={`ms-lr-test-card ${isCritical ? "ms-lr-test-card--critical" : ""}`}>
      <div className="ms-lr-test-header" onClick={() => setExpanded((v) => !v)}>
        <div className="ms-lr-test-left">
          <span className={`ms-lr-status-dot ms-lr-status-dot--${statusCfg.color}`} />
          <span className="ms-lr-test-name">{test.test_name}</span>
          <span className={`ms-lr-status-badge ms-lr-status-badge--${statusCfg.color}`}>
            {statusCfg.label}
          </span>
        </div>
        <div className="ms-lr-test-right">
          <span className="ms-lr-test-value">{test.value}</span>
          {test.normal_range && test.normal_range !== "Not provided" && (
            <span className="ms-lr-test-range">({test.normal_range})</span>
          )}
          {expanded ? <LuChevronUp size={16} /> : <LuChevronDown size={16} />}
        </div>
      </div>

      {expanded && (
        <div className="ms-lr-test-body">
          <p className="ms-lr-test-explanation">{test.plain_explanation}</p>
          {test.action_needed && (
            <div className={`ms-lr-action ms-lr-action--${actionCfg.color}`}>
              <span className="ms-lr-action-icon">{actionCfg.icon}</span>
              <span>{test.action_needed}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function LabAnalysisResult({ analysis, rawText, userId, onSaved, authFetch }) {
  const { pick } = useLang();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");

  if (!analysis || !analysis.overall_summary) return null;

  const handleSave = async () => {
    setSaving(true);
    setSaveError("");
    try {
      const payload = {
        user_id: userId,
        report_type: analysis.report_type || "Unknown",
        overall_summary: analysis.overall_summary,
        tests: analysis.tests || [],
        urgent_flags: analysis.urgent_flags || [],
        has_urgent_values: !!analysis.has_urgent_values,
        next_steps: analysis.next_steps || "",
        disclaimer: analysis.disclaimer || "",
        raw_text: rawText || "",
        report_date: analysis.report_date || "",
      };
      const res = await authFetch(API_BASE + "/lab/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveError(extractErrorMessage(data.detail, pick("Save failed.", "सेव नहीं हो सका।")));
      } else {
        setSaved(true);
        onSaved?.();
      }
    } catch {
      setSaveError(pick("Unable to reach server.", "बैकएंड से कनेक्ट नहीं हो पा रहा।"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ms-lr-result">
      <div className="ms-lr-report-type">
        <LuFlaskConical size={16} />
        <span>{analysis.report_type}</span>
      </div>

      {analysis.has_urgent_values && (
        <div className="ms-lr-urgent-banner">
          <LuTriangleAlert size={18} />
          <div>
            <strong>{pick("Critical values detected:", "गंभीर मान मिले हैं:")}</strong>{" "}
            {(analysis.urgent_flags || []).join(", ")} —{" "}
            {pick("please speak to your doctor today.", "कृपया आज ही डॉक्टर से बात करें।")}
          </div>
        </div>
      )}

      <div className="ms-lr-summary-box">
        <div className="ms-lr-section-label">{pick("Overall Summary", "कुल सारांश")}</div>
        <p>{analysis.overall_summary}</p>
      </div>

      <div className="ms-lr-section-label" style={{ marginTop: "1rem" }}>
        {pick(`Test Results (${(analysis.tests || []).length})`, `टेस्ट परिणाम (${(analysis.tests || []).length})`)}
      </div>
      <div className="ms-lr-tests-list">
        {(analysis.tests || []).map((test, i) => (
          <TestResultCard key={i} test={test} />
        ))}
      </div>

      {analysis.next_steps && (
        <div className="ms-lr-next-steps">
          <div className="ms-lr-section-label">{pick("Next Steps", "आगे क्या करें")}</div>
          <p>{analysis.next_steps}</p>
        </div>
      )}

      {analysis.disclaimer && (
        <div className="ms-lr-disclaimer">
          <LuShieldCheck size={15} />
          <span>{analysis.disclaimer}</span>
        </div>
      )}

      <div className="ms-lr-save-row">
        {saveError && <p className="ms-lr-error">{saveError}</p>}
        {saved ? (
          <span className="ms-lr-saved-chip">
            <LuCheck size={14} /> {pick("Saved to your records", "आपके रिकॉर्ड में सेव हो गया")}
          </span>
        ) : (
          <button
            type="button"
            className="ms-btn-secondary"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? (
              <>
                <LuLoader className="ms-lr-spin" /> {pick("Saving...", "सेव हो रहा है...")}
              </>
            ) : (
              pick("Save to your records", "अपने रिकॉर्ड में सेव करें")
            )}
          </button>
        )}
      </div>
    </div>
  );
}

const formatShortDate = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const formatFullDate = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

function buildTrendInsight(trend, pick) {
  const chain = trend.points.map((p) => p.value).join(" → ");
  const latest = trend.latest_status;
  let verdict;
  if (latest === "Normal") {
    const wasEverAbnormal = trend.points.some((p) => p.status !== "Normal");
    verdict = wasEverAbnormal
      ? pick("it's now back within the normal range.", "अब यह सामान्य सीमा में वापस आ गया है।")
      : pick("it's been staying within the normal range.", "यह सामान्य सीमा के भीतर बना हुआ है।");
  } else if (latest === "Critical Low" || latest === "Critical High") {
    verdict = pick(
      "it's currently at a critical level — please talk to your doctor soon.",
      "यह अभी गंभीर स्तर पर है — कृपया जल्द डॉक्टर से मिलें।"
    );
  } else if (latest === "Low" || latest === "High") {
    verdict =
      trend.trend_direction === (latest === "Low" ? "up" : "down")
        ? pick(
            "it's moving in the right direction, still worth mentioning to your doctor.",
            "सुधार की दिशा में है, फिर भी डॉक्टर को ज़रूर दिखाएं।"
          )
        : pick(
            `it's currently ${latest.toLowerCase()} — worth keeping an eye on.`,
            "यह अभी सामान्य सीमा से बाहर है — इस पर नज़र रखें।"
          );
  } else {
    verdict = pick("keep tracking this alongside your doctor.", "डॉक्टर के साथ इस पर नज़र रखें।");
  }
  return `${chain} — ${verdict}`;
}

const DOT_COLORS = { green: "#2E7D4F", yellow: "#B7791F", red: "#C0392B", grey: "#999", orange: "#D35400" };
const ANNOTATION_COLOR = "#D35400";
const MAX_RENDERED_ANNOTATIONS = 3;

function annotationXPosition(coords, startDateIso) {
  if (!coords.length) return null;
  const startTime = new Date(startDateIso).getTime();
  if (Number.isNaN(startTime)) return null;

  if (startTime <= new Date(coords[0].date).getTime()) return coords[0].x;
  if (startTime >= new Date(coords[coords.length - 1].date).getTime()) return coords[coords.length - 1].x;

  for (let i = 0; i < coords.length - 1; i++) {
    const t1 = new Date(coords[i].date).getTime();
    const t2 = new Date(coords[i + 1].date).getTime();
    if (startTime >= t1 && startTime <= t2) {
      const frac = t2 === t1 ? 0 : (startTime - t1) / (t2 - t1);
      return coords[i].x + frac * (coords[i + 1].x - coords[i].x);
    }
  }
  return coords[coords.length - 1].x;
}

function dedupeAnnotations(annotations = []) {
  const seen = new Set();
  const out = [];
  for (const a of annotations) {
    const key = `${a.medicine_name}|${a.start_date}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(a);
  }
  return out;
}

function buildDeltaBadge(annotation, numericPoints) {
  const startTime = new Date(annotation.start_date).getTime();
  if (Number.isNaN(startTime)) return null;

  const afterStart = numericPoints.filter((p) => new Date(p.date).getTime() >= startTime);
  if (afterStart.length < 1) return null;

  const beforePoints = numericPoints.filter((p) => new Date(p.date).getTime() < startTime);
  const baseline = beforePoints.length ? beforePoints[beforePoints.length - 1] : afterStart[0];
  const latest = numericPoints[numericPoints.length - 1];

  if (baseline.numeric_value === latest.numeric_value && afterStart.length < 2) {
    if (beforePoints.length === 0) return null;
  }

  const delta = latest.numeric_value - baseline.numeric_value;
  const rankBefore = URGENCY_RANK[baseline.status] ?? 2;
  const rankLatest = URGENCY_RANK[latest.status] ?? 2;
  const improving = rankLatest > rankBefore || (rankLatest === rankBefore && rankLatest === 3);

  return {
    medicineName: annotation.medicine_name,
    fromValue: baseline.value,
    toValue: latest.value,
    delta,
    improving,
    unchanged: delta === 0,
  };
}

function TestTrendChart({ trend }) {
  const width = 560;
  const height = 150;
  const padX = 26;
  const padY = 22;
  const topMargin = 20;
  const points = trend.points;

  const numericPoints = points.filter((p) => typeof p.numeric_value === "number");

  if (numericPoints.length < 2) {
    return (
      <div className="ms-lr-trend-fallback">
        {points.map((p, i) => {
          const cfg = STATUS_CONFIG[p.status] || { color: "grey", label: p.status };
          return (
            <div key={i} className="ms-lr-trend-fallback-item">
              <span className={`ms-lr-status-badge ms-lr-status-badge--${cfg.color}`}>{p.value || "—"}</span>
              <span className="ms-lr-trend-fallback-date">{formatShortDate(p.date)}</span>
            </div>
          );
        })}
      </div>
    );
  }

  const values = numericPoints.map((p) => p.numeric_value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || Math.abs(max) || 1;
  const lo = min - range * 0.15;
  const hi = max + range * 0.15;
  const span = hi - lo || 1;
  const plotTop = padY + topMargin;

  const coords = points.map((p, i) => {
    const x = padX + (i * (width - 2 * padX)) / Math.max(points.length - 1, 1);
    const v = typeof p.numeric_value === "number" ? p.numeric_value : lo;
    const y = height - padY - ((v - lo) / span) * (height - plotTop - padY);
    return { x, y, ...p };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;
  const gradientId = `ms-lr-trend-grad-${(trend.test_name || "x").replace(/[^a-zA-Z0-9]/g, "")}`;
  const annotations = dedupeAnnotations(trend.annotations).slice(0, MAX_RENDERED_ANNOTATIONS);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="ms-lr-trend-svg" preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--ms-soft-gold)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--ms-soft-gold)" stopOpacity="0" />
        </linearGradient>
      </defs>

      <path d={areaPath} fill={`url(#${gradientId})`} stroke="none" />

      {annotations.map((a, i) => {
        const x = annotationXPosition(coords, a.start_date);
        if (x === null) return null;
        const anchor = i === 0 ? "start" : "middle";
        const labelX = i === 0 ? Math.min(x + 4, width - 100) : x;
        return (
          <g key={`${a.medicine_name}-${a.start_date}`} className="ms-lr-trend-annotation">
            <line
              x1={x}
              y1={plotTop - 6}
              x2={x}
              y2={height - padY}
              stroke={ANNOTATION_COLOR}
              strokeWidth="1.5"
              strokeDasharray="4 3"
              opacity="0.8"
            />
            <text
              x={labelX}
              y={plotTop - 10}
              textAnchor={anchor}
              className="ms-lr-trend-annotation-label"
            >
              {a.medicine_name}
            </text>
          </g>
        );
      })}

      <path d={linePath} fill="none" stroke="var(--ms-soft-gold)" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />

      {coords.map((c, i) => {
        const cfg = STATUS_CONFIG[c.status] || { color: "grey" };
        const isEndpoint = i === coords.length - 1;
        return (
          <g key={i}>
            <circle
              cx={c.x}
              cy={c.y}
              r={isEndpoint ? 6.5 : 5.5}
              fill={DOT_COLORS[cfg.color] || "#999"}
              stroke="#fff"
              strokeWidth={isEndpoint ? 2 : 1.5}
            />
            <text x={c.x} y={height - 4} textAnchor="middle" className="ms-lr-trend-axis-label">
              {formatShortDate(c.date)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function TrendDeltaBadges({ trend }) {
  const { pick } = useLang();
  const numericPoints = trend.points.filter((p) => typeof p.numeric_value === "number");
  const annotations = dedupeAnnotations(trend.annotations);
  if (!annotations.length || numericPoints.length < 2) return null;

  const badges = annotations.map((a) => buildDeltaBadge(a, numericPoints)).filter(Boolean);
  if (!badges.length) return null;

  return (
    <div className="ms-lr-delta-badge-row">
      {badges.map((b, i) => {
        const Icon = b.unchanged ? null : b.improving ? LuTrendingUp : LuTrendingDown;
        const tone = b.unchanged ? "grey" : b.improving ? "green" : "yellow";
        return (
          <div key={i} className={`ms-lr-delta-badge ms-lr-delta-badge--${tone}`}>
            <LuPill size={12} />
            <span className="ms-lr-delta-badge-text">
              {pick("Since", "जब से")} <strong>{b.medicineName}</strong>: {b.fromValue} → {b.toValue}
            </span>
            {Icon && <Icon size={13} />}
          </div>
        );
      })}
    </div>
  );
}

const PACE_TONE = {
  "On track": "green",
  "Too early to tell": "grey",
  "Slower than typical, still within expected window": "yellow",
  "Not responding as expected": "red",
};

function EffectivenessCard({ userId, testName, normalRange, annotation, numericPoints, authFetch }) {
  const { pick } = useLang();
  const [loading, setLoading] = useState(false);
  const [checked, setChecked] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const handleCheck = async () => {
    setLoading(true);
    setError("");
    try {
      const payload = {
        user_id: userId,
        medicine_name: annotation.medicine_name,
        test_name: testName,
        start_date: annotation.start_date,
        points: numericPoints.map((p) => ({
          date: p.date,
          value: p.value,
          numeric_value: p.numeric_value,
          status: p.status,
        })),
        normal_range: normalRange || "",
      };
      const res = await authFetch(API_BASE + "/medicine/effectiveness", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(extractErrorMessage(data.detail, pick("Pace check failed.", "असर जांच नहीं हो पाई।")));
      } else {
        setResult(data.effectiveness || null);
      }
    } catch {
      setError(pick("Unable to reach server.", "बैकएंड से कनेक्ट नहीं हो पा रहा।"));
    } finally {
      setLoading(false);
      setChecked(true);
    }
  };

  if (!checked) {
    return (
      <button
        type="button"
        className="ms-lr-effectiveness-check-btn"
        onClick={handleCheck}
        disabled={loading}
      >
        {loading ? (
          <>
            <LuLoader className="ms-lr-spin" size={13} /> {pick("Checking pace...", "गति जांच हो रही है...")}
          </>
        ) : (
          <>
            <LuBrain size={13} />{" "}
            {pick(
              `Check ${annotation.medicine_name}'s response pace`,
              `${annotation.medicine_name} के असर की गति जांचें`
            )}
          </>
        )}
      </button>
    );
  }

  if (error) {
    return (
      <div className="ms-lr-effectiveness-card ms-lr-effectiveness-card--error">
        <p className="ms-lr-error">{error}</p>
        <button
          type="button"
          className="ms-lr-effectiveness-check-btn"
          onClick={() => setChecked(false)}
        >
          {pick("Try again", "दोबारा कोशिश करें")}
        </button>
      </div>
    );
  }

  if (!result || !result.pace_verdict) return null;

  const tone = PACE_TONE[result.pace_verdict] || "grey";

  return (
    <div className={`ms-lr-effectiveness-card ms-lr-effectiveness-card--${tone}`}>
      <div className="ms-lr-effectiveness-head">
        <LuBrain size={14} />
        <span className="ms-lr-effectiveness-medicine">{annotation.medicine_name}</span>
        <span className={`ms-lr-effectiveness-verdict ms-lr-effectiveness-verdict--${tone}`}>
          {result.pace_verdict}
        </span>
      </div>
      <p className="ms-lr-effectiveness-explanation">{result.plain_explanation}</p>
      {result.doctor_talk_recommended && (
        <div className="ms-lr-effectiveness-doctor-flag">
          <LuTriangleAlert size={13} />{" "}
          {pick("Worth mentioning to your doctor on the next visit.", "अगली डॉक्टर विज़िट में इस पर बात करना उचित रहेगा।")}
        </div>
      )}
      {result.disclaimer && (
        <div className="ms-lr-disclaimer">
          <LuShieldCheck size={13} />
          <span>{result.disclaimer}</span>
        </div>
      )}
    </div>
  );
}

function TrendCard({ trend, userId, authFetch }) {
  const { pick } = useLang();
  const cfg = STATUS_CONFIG[trend.latest_status] || { color: "grey", label: trend.latest_status };
  const TrendIcon =
    trend.trend_direction === "up"
      ? LuTrendingUp
      : trend.trend_direction === "down"
      ? LuTrendingDown
      : null;

  const numericPoints = trend.points.filter((p) => typeof p.numeric_value === "number");
  const annotations = dedupeAnnotations(trend.annotations);
  const showEffectivenessRow = annotations.length > 0 && numericPoints.length >= 2;

  return (
    <div className="ms-lr-trend-card">
      <div className="ms-lr-trend-card-head">
        <div className="ms-lr-trend-card-title">
          {pickNoteIcon(trend.test_name)}
          <span>{trend.test_name}</span>
        </div>
        <div className="ms-lr-trend-card-right">
          {TrendIcon && <TrendIcon size={15} className={`ms-lr-trend-arrow ms-lr-trend-arrow--${trend.trend_direction}`} />}
          <span className={`ms-lr-status-badge ms-lr-status-badge--${cfg.color}`}>{cfg.label}</span>
        </div>
      </div>

      <TrendDeltaBadges trend={trend} />
      <TestTrendChart trend={trend} />
      <p className="ms-lr-trend-insight">{buildTrendInsight(trend, pick)}</p>

      {showEffectivenessRow && (
        <div className="ms-lr-effectiveness-row">
          {annotations.map((a) => (
            <EffectivenessCard
              key={`${a.medicine_name}-${a.start_date}`}
              userId={userId}
              testName={trend.test_name}
              normalRange={trend.latest_normal_range}
              annotation={a}
              numericPoints={numericPoints}
              authFetch={authFetch}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PastReportItem({ report, userId, onDeleted, authFetch }) {
  const { pick } = useLang();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const tests = report.tests || [];
  const abnormal = tests.filter((t) => t.status === "Critical Low" || t.status === "Critical High").length;
  const attention = tests.filter((t) => t.status === "Low" || t.status === "High").length;

  const handleDeleteClick = (e) => {
    e.stopPropagation();
    setConfirming(true);
    setConfirmText("");
    setDeleteError("");
  };

  const handleCancelDelete = (e) => {
    e.stopPropagation();
    setConfirming(false);
    setConfirmText("");
    setDeleteError("");
  };

  const handleConfirmDelete = async (e) => {
    e.stopPropagation();
    if (confirmText !== "DELETE" || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const res = await authFetch(API_BASE + `/lab/analyses/${userId}/${report._id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(extractErrorMessage(data.detail, pick("Delete failed.", "डिलीट नहीं हो सका।")));
        setDeleting(false);
        return;
      }
      onDeleted?.(report._id);
    } catch {
      setDeleteError(pick("Unable to reach server.", "बैकएंड से कनेक्ट नहीं हो पा रहा।"));
      setDeleting(false);
    }
  };

  return (
    <div className="ms-lr-past-report">
      <button type="button" className="ms-lr-past-report-head" onClick={() => setOpen((v) => !v)}>
        <div className="ms-lr-past-report-left">
          <LuCalendar size={15} />
          <span className="ms-lr-past-report-date">{formatFullDate(report.date)}</span>
          <span className="ms-lr-past-report-type">{report.report_type}</span>
        </div>
        <div className="ms-lr-past-report-right">
          {abnormal > 0 && (
            <span className="ms-lr-status-badge ms-lr-status-badge--red">
              {abnormal} {pick("critical", "गंभीर")}
            </span>
          )}
          {attention > 0 && (
            <span className="ms-lr-status-badge ms-lr-status-badge--yellow">
              {attention} {pick("to watch", "ध्यान दें")}
            </span>
          )}
          {abnormal === 0 && attention === 0 && (
            <span className="ms-lr-status-badge ms-lr-status-badge--green">
              {pick("All normal", "सब सामान्य")}
            </span>
          )}
          <span
            role="button"
            tabIndex={0}
            className="ms-lr-past-report-delete-btn"
            title={pick("Delete this report", "यह रिपोर्ट डिलीट करें")}
            onClick={handleDeleteClick}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") handleDeleteClick(e);
            }}
          >
            <LuTrash2 size={15} />
          </span>
          {open ? <LuChevronUp size={15} /> : <LuChevronDown size={15} />}
        </div>
      </button>

      {confirming && (
        <div className="ms-lr-delete-confirm" onClick={(e) => e.stopPropagation()}>
          <p className="ms-lr-delete-confirm-text">
            {pick(
              "Permanently delete this report? Its data points will also be removed from your trends. Type DELETE below to confirm.",
              "क्या इस रिपोर्ट को स्थायी रूप से डिलीट करना है? इसके ट्रेंड भी हट जाएंगे। पुष्टि के लिए नीचे DELETE लिखें।"
            )}
          </p>
          <div className="ms-lr-delete-confirm-row">
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              autoFocus
              disabled={deleting}
            />
            <button type="button" className="ms-btn-secondary" onClick={handleCancelDelete} disabled={deleting}>
              {pick("Cancel", "रद्द करें")}
            </button>
            <button
              type="button"
              className="ms-lr-delete-confirm-btn"
              onClick={handleConfirmDelete}
              disabled={confirmText !== "DELETE" || deleting}
            >
              {deleting ? (
                <>
                  <LuLoader className="ms-lr-spin" size={14} /> {pick("Deleting...", "डिलीट जारी...")}
                </>
              ) : (
                <>
                  <LuTrash2 size={14} /> {pick("Delete Permanently", "स्थायी डिलीट")}
                </>
              )}
            </button>
          </div>
          {deleteError && <p className="ms-lr-error">{deleteError}</p>}
        </div>
      )}

      {open && (
        <div className="ms-lr-past-report-body">
          <p className="ms-lr-past-report-summary">{report.overall_summary}</p>
          <div className="ms-lr-past-report-tests">
            {tests.map((t, i) => (
              <div key={i} className="ms-lr-past-report-test-row">
                <span className={`ms-lr-status-dot ms-lr-status-dot--${(STATUS_CONFIG[t.status] || {}).color || "grey"}`} />
                <span className="ms-lr-past-report-test-name">{t.test_name}</span>
                <span className="ms-lr-past-report-test-value">{t.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function HealthHistorySection({ userId, isLoggedIn, refreshKey, authFetch }) {
  const { pick } = useLang();
  const [reports, setReports] = useState([]);
  const [trends, setTrends] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isLoggedIn || !userId) return;

    let cancelled = false;
    setLoading(true);
    setError("");

    Promise.all([
      authFetch(API_BASE + `/lab/analyses/${userId}`).then((r) => r.json()),
      authFetch(API_BASE + `/health/trends-annotated/${userId}`).then((r) => r.json()),
    ])
      .then(([analysesData, trendsData]) => {
        if (cancelled) return;
        setReports(analysesData.analyses || []);
        setTrends(trendsData.trends || []);
      })
      .catch(() => {
        if (!cancelled) setError(pick("Could not load saved history.", "पुराना रिकॉर्ड लोड नहीं हो सका।"));
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, isLoggedIn, refreshKey]);

  const handleReportDeleted = useCallback(
    (deletedId) => {
      setReports((prev) => prev.filter((r) => r._id !== deletedId));
      authFetch(API_BASE + `/health/trends-annotated/${userId}`)
        .then((r) => r.json())
        .then((data) => setTrends(data.trends || []))
        .catch(() => {});
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userId]
  );

  if (!isLoggedIn) return null;

  return (
    <div className="ms-lr-history-section">
      <div className="ms-lr-panel-heading">
        <LuHistory size={18} /> {pick("Your Health History & Trends", "आपका लैब इतिहास और ट्रेंड्स")}
      </div>

      {loading && (
        <div className="ms-lr-notes-loading">
          <div className="ms-spinner" />
          <p>{pick("Loading past reports...", "पुरानी रिपोर्ट्स लोड हो रही हैं...")}</p>
        </div>
      )}

      {error && <p className="ms-lr-error">{error}</p>}

      {!loading && loaded && reports.length === 0 && !error && (
        <div className="ms-lr-notes-empty">
          <LuFolderOpen size={22} />
          <p>
            {pick(
              'No reports saved yet. Analyse a report and click "Save to your records" to build your long-term trends here.',
              'अभी तक कोई रिपोर्ट सेव नहीं है। किसी रिपोर्ट का विश्लेषण करके "अपने रिकॉर्ड में सेव करें" दबाएं ताकि ट्रेंड्स दिख सकें।'
            )}
          </p>
        </div>
      )}

      {!loading && trends.length > 0 && (
        <div className="ms-lr-trends-block">
          <div className="ms-lr-history-subheading">
            <LuInfo size={14} />
            <span>
              {pick(
                "Tests repeated across 2+ saved reports — track improvement and medicine pace",
                "जो टेस्ट 2 या अधिक रिपोर्ट में आए हैं — सुधार और दवा के असर की गति देखें"
              )}
            </span>
          </div>
          <div className="ms-lr-trends-grid">
            {trends.map((t) => (
              <TrendCard key={t.test_name} trend={t} userId={userId} authFetch={authFetch} />
            ))}
          </div>
        </div>
      )}

      {!loading && reports.length > 0 && (
        <div className="ms-lr-past-reports-block">
          <div className="ms-lr-history-subheading">
            <LuFileText size={14} />
            <span>
              {pick(`All saved reports (${reports.length})`, `सभी सेव रिपोर्ट्स (${reports.length})`)}
            </span>
          </div>
          <div className="ms-lr-past-reports-list">
            {reports.map((r) => (
              <PastReportItem
                key={r._id || r.date}
                report={r}
                userId={userId}
                onDeleted={handleReportDeleted}
                authFetch={authFetch}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function LabReport() {
  const { userId, isLoggedIn, authFetch } = useUser();
  const { pick } = useLang();

  const [file, setFile] = useState(null);
  const [fileName, setFileName] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [analysis, setAnalysis] = useState(null);
  const [rawText, setRawText] = useState("");
  const [zoom, setZoom] = useState(100);
  const [showFullBreakdown, setShowFullBreakdown] = useState(false);
  const [question, setQuestion] = useState("");
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const workspaceRef = useRef(null);

  const handleReportSaved = () => setHistoryRefreshKey((k) => k + 1);
  const isPdf = file?.type === "application/pdf";

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const processFile = (f) => {
    if (!f) return;
    setFile(f);
    setFileName(f.name);
    setAnalysis(null);
    setRawText("");
    setError("");
    setZoom(100);
    setShowFullBreakdown(false);
  };

  const handleFileChange = (e) => {
    processFile(e.target.files?.[0]);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    processFile(e.dataTransfer?.files?.[0]);
  };

  const handleRemoveFile = (e) => {
    e.preventDefault();
    setFile(null);
    setFileName("");
    setAnalysis(null);
    setRawText("");
    setError("");
  };

  const handleAnalyse = async () => {
    if (!file) return;
    if (!isLoggedIn) {
      setError(pick("Please log in first.", "कृपया पहले लॉगिन करें।"));
      return;
    }
    setLoading(true);
    setError("");
    setAnalysis(null);
    setRawText("");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("user_id", userId);

      const res = await authFetch(API_BASE + "/lab/analyse", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(extractErrorMessage(data.detail, pick("Could not analyse lab report.", "लैब रिपोर्ट का विश्लेषण नहीं हो सका।")));
      } else {
        setAnalysis(data.analysis || null);
        setRawText(data.report_text || "");
      }
    } catch {
      setError(pick("Unable to reach server. Is backend running?", "बैकएंड से कनेक्ट नहीं हो पा रहा।"));
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadSummary = () => {
    if (!analysis) return;
    const lines = [
      "MediSarthi — Lab Report Summary",
      `Report type: ${analysis.report_type || "Unknown"}`,
      "",
      "Overall Summary",
      analysis.overall_summary || "",
      "",
      "Test Results",
      ...(analysis.tests || []).map(
        (t) => `- ${t.test_name}: ${t.value} (${t.status}${t.normal_range ? `, range ${t.normal_range}` : ""})`
      ),
      "",
      analysis.next_steps ? `Next steps\n${analysis.next_steps}` : "",
      analysis.disclaimer ? `\nDisclaimer\n${analysis.disclaimer}` : "",
    ].join("\n");

    const blob = new Blob([lines], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `MediSarthi-lab-summary-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tests = analysis?.tests || [];
  const abnormalCount = tests.filter((t) => t.status === "Critical Low" || t.status === "Critical High").length;
  const attentionCount = tests.filter((t) => t.status === "Low" || t.status === "High").length;
  const normalCount = tests.filter((t) => t.status === "Normal").length;
  const flaggedTests = tests.filter((t) => t.status !== "Normal").slice(0, 4);
  const restNormalCount = tests.length - flaggedTests.length;

  return (
    <Layout>
      <div className="ms-labreport-page">
        <div className="ms-page-header ms-lr-hero">
          <div className="ms-lr-hero-left">
            <div className="ms-lr-page-badge">
              <LuSparkles size={12} /> {pick("AI Powered Lab Insights", "AI लैब रिपोर्ट विश्लेषण")}
            </div>
            <h1 className="ms-page-title">
              {pick("Understand your report,", "अपनी लैब रिपोर्ट समझें,")}
              <br />
              <span className="ms-lr-accent">{pick("not just the numbers.", "केवल आंकड़े नहीं।")}</span>
            </h1>
            <p className="ms-page-subtitle">
              {pick(
                "Upload a photo or PDF of any blood test, urine report, or health checkup — we read every value, explain it in plain language, and track your long-term trends.",
                "ब्लड, यूरिन या किसी भी हेल्थ चेकअप की फोटो या PDF अपलोड करें — हम हर मान को आसान भाषा में समझाते हैं और समय के साथ बदलाव ट्रैक करते हैं।"
              )}
            </p>
          </div>

          <div className="ms-lr-hero-illustration">
            <LabHeroIllustration />
          </div>

          <div className="ms-lr-hero-right">
            <div className="ms-lr-hero-blob ms-lr-hero-blob--1" />
            <div className="ms-lr-hero-blob ms-lr-hero-blob--2" />

            <div
              className={`ms-lr-upload-panel ${fileName ? "ms-lr-upload-panel--selected" : ""} ${
                isDragging ? "ms-lr-upload-panel--dragging" : ""
              }`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <input
                id="ms-lr-file-input"
                type="file"
                accept="image/*,.pdf"
                onChange={handleFileChange}
                hidden
              />

              {!fileName ? (
                <>
                  <div className="ms-lr-upload-icon-wrap">
                    <span className="ms-lr-upload-halo" aria-hidden="true" />
                    <span className="ms-lr-upload-halo ms-lr-upload-halo--delay" aria-hidden="true" />
                    <div className="ms-lr-upload-icon"><LuUpload size={25} /></div>
                  </div>
                  <div className="ms-lr-upload-title">{pick("Upload your lab report", "लैब रिपोर्ट अपलोड करें")}</div>
                  <div className="ms-lr-upload-sub">
                    {isDragging
                      ? pick("Drop your report file here!", "यहाँ रिपोर्ट फ़ाइल छोड़ें!")
                      : pick("Drag & drop or browse (Max 10MB)", "यहाँ खींचकर छोड़ें या फ़ाइल चुनें (10MB तक)")}
                  </div>
                  <div className="ms-lr-upload-formats" aria-hidden="true">
                    <span className="ms-lr-format-pill">PDF</span>
                    <span className="ms-lr-format-pill">JPG</span>
                    <span className="ms-lr-format-pill">PNG</span>
                  </div>
                  <label htmlFor="ms-lr-file-input" className="ms-btn-primary ms-lr-upload-choose">
                    <LuFolderOpen size={15} /> {pick("Choose File", "फ़ाइल चुनें")}
                  </label>
                </>
              ) : (
                <>
                  <span className="ms-lr-file-chip ms-lr-file-chip--panel">
                    <LuFileText size={14} />
                    <span>{fileName}</span>
                    <button type="button" className="ms-lr-file-remove" onClick={handleRemoveFile}>
                      <LuX size={12} />
                    </button>
                  </span>

                  <button
                    type="button"
                    className="ms-btn-primary ms-lr-upload-choose"
                    disabled={loading || !isLoggedIn}
                    onClick={handleAnalyse}
                  >
                    {loading ? (
                      <>
                        <LuLoader className="ms-lr-spin" size={16} /> {pick("Analysing...", "विश्लेषण जारी...")}
                      </>
                    ) : (
                      <>
                        <LuFlaskConical size={16} /> {pick("Analyse Report", "रिपोर्ट जांचें")} <LuChevronRight size={15} />
                      </>
                    )}
                  </button>
                </>
              )}

              {!isLoggedIn && fileName && (
                <p className="ms-lr-warn">
                  ⚠️ {pick("Please", "कृपया पहले")}{" "}
                  <Link to="/auth">{pick("log in", "लॉगिन करें")}</Link>{" "}
                  {pick("to run report analysis.", "— विश्लेषण के लिए ज़रूरी है।")}
                </p>
              )}
              {error && <p className="ms-lr-error">{error}</p>}

              <div className="ms-lr-upload-secure">
                <LuShieldCheck size={13} /> {pick("Your data is 100% secure & private", "आपका डेटा पूरी तरह निजी और सुरक्षित है")}
              </div>
            </div>
          </div>
        </div>

        <div className="ms-lr-content">
          {fileName && (
            <div className="ms-lr-workspace" ref={workspaceRef}>
              <div className="ms-card ms-lr-viewer-card">
                <div className="ms-lr-panel-heading">
                  <span className="ms-lr-panel-num">1</span> {pick("Your Report", "आपकी रिपोर्ट")}
                </div>

                <div className="ms-lr-viewer-body">
                  <div className="ms-lr-viewer-tabs">
                    <button type="button" className="ms-lr-viewer-tab active" title="Page">
                      <LuFile size={16} /><span>{pick("Page", "पेज")}</span>
                    </button>
                    <button type="button" className="ms-lr-viewer-tab" disabled title={pick("Coming soon", "जल्द आ रहा है")}>
                      <LuHighlighter size={16} /><span>{pick("Highlights", "मुख्य बिंदु")}</span>
                    </button>
                    <button type="button" className="ms-lr-viewer-tab" title={pick("Zoom", "ज़ूम")}>
                      <LuZoomIn size={16} /><span>{pick("Zoom", "ज़ूम")}</span>
                    </button>
                  </div>

                  <div className="ms-lr-viewer-main">
                    <div className="ms-lr-viewer-toolbar">
                      <span className="ms-lr-viewer-filename" title={fileName}>
                        <LuFileText size={14} /> {fileName}
                      </span>
                      <div className="ms-lr-zoom-controls">
                        <button type="button" onClick={() => setZoom((z) => Math.max(50, z - 25))}>
                          <LuMinus size={13} />
                        </button>
                        <span>{zoom}%</span>
                        <button type="button" onClick={() => setZoom((z) => Math.min(200, z + 25))}>
                          <LuPlus size={13} />
                        </button>
                      </div>
                      {previewUrl && (
                        <a
                          href={previewUrl}
                          download={fileName}
                          className="ms-lr-viewer-download"
                          title={pick("Download original file", "मूल फ़ाइल डाउनलोड करें")}
                        >
                          <LuDownload size={15} />
                        </a>
                      )}
                    </div>

                    <div className="ms-lr-viewer-frame">
                      {!previewUrl ? (
                        <div className="ms-lr-viewer-placeholder">
                          <LuFileText size={30} />
                        </div>
                      ) : isPdf ? (
                        <iframe
                          className="ms-lr-viewer-pdf"
                          title="Lab report preview"
                          src={`${previewUrl}#zoom=${zoom}`}
                        />
                      ) : (
                        <div className="ms-lr-viewer-imgwrap">
                          <img
                            src={previewUrl}
                            alt="Uploaded lab report"
                            style={{ transform: `scale(${zoom / 100})` }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="ms-card ms-lr-notes-card">
                <div className="ms-lr-panel-heading">
                  <span className="ms-lr-panel-num">2</span> {pick("AI Notes", "AI नोट्स")}
                  {analysis && (
                    <span className="ms-lr-confidence-badge">
                      {abnormalCount + attentionCount > 0
                        ? pick(`${abnormalCount + attentionCount} to review`, `${abnormalCount + attentionCount} जांच योग्य`)
                        : pick("All clear", "सभी सामान्य")}
                    </span>
                  )}
                </div>

                <div className="ms-lr-notebook">
                  <div className="ms-lr-notebook-rings" aria-hidden="true">
                    {Array.from({ length: 9 }).map((_, i) => <span key={i} />)}
                  </div>

                  <div className="ms-lr-notebook-body">
                    {loading && (
                      <div className="ms-lr-notes-loading">
                        <div className="ms-spinner" />
                        <p>{pick("Reading each test value — typically takes 20–40 seconds...", "AI हर टेस्ट मान पढ़ रहा है — 20–40 सेकंड लग सकते हैं...")}</p>
                      </div>
                    )}

                    {!loading && !analysis && (
                      <div className="ms-lr-notes-empty">
                        <LuBrain size={22} />
                        <p>
                          {pick(
                            'Click "Analyse Report" to see plain-language explanations here.',
                            'रिपोर्ट का आसान सारांश देखने के लिए "रिपोर्ट जांचें" पर क्लिक करें।'
                          )}
                        </p>
                      </div>
                    )}

                    {!loading && analysis && (
                      <>
                        <p className="ms-lr-notes-intro">
                          {pick("Here's what stood out after analysing your report:", "आपकी रिपोर्ट विश्लेषण के मुख्य बिंदु:")}
                        </p>

                        {flaggedTests.map((t, i) => {
                          const statusCfg = STATUS_CONFIG[t.status] || { color: "grey" };
                          return (
                            <div className="ms-lr-note-item" key={i}>
                              <div className={`ms-lr-note-icon ms-lr-note-icon--${statusCfg.color}`}>
                                {pickNoteIcon(t.test_name)}
                              </div>
                              <div>
                                <div className="ms-lr-note-title">
                                  {t.test_name} — {t.status}
                                  {t.value ? ` (${t.value})` : ""}
                                </div>
                                <div className="ms-lr-note-sub">{t.plain_explanation}</div>
                              </div>
                            </div>
                          );
                        })}

                        {restNormalCount > 0 && (
                          <div className="ms-lr-note-item">
                            <div className="ms-lr-note-icon ms-lr-note-icon--green"><LuShieldCheck /></div>
                            <div>
                              <div className="ms-lr-note-title">
                                {flaggedTests.length > 0
                                  ? pick(
                                      `Other ${restNormalCount} parameter${restNormalCount > 1 ? "s are" : " is"} within normal range.`,
                                      `बाकी ${restNormalCount} टेस्ट सामान्य सीमा में हैं।`
                                    )
                                  : pick("All parameters are within normal range.", "सभी टेस्ट मान सामान्य सीमा में हैं।")}
                              </div>
                              <div className="ms-lr-note-sub">
                                {analysis.has_urgent_values
                                  ? pick("A couple of values need prompt attention — see full breakdown below.", "कुछ मानों पर तुरंत ध्यान देना ज़रूरी है — नीचे पूरा विवरण देखें।")
                                  : pick("Overall, your report looks stable.", "कुल मिलाकर आपकी रिपोर्ट स्थिर दिखती है।")}
                              </div>
                            </div>
                          </div>
                        )}

                        <form className="ms-lr-notes-ask" onSubmit={(e) => e.preventDefault()}>
                          <input
                            type="text"
                            placeholder={pick("Ask a follow-up question... (coming soon)", "रिपोर्ट से जुड़ा सवाल पूछें... (जल्द आ रहा है)")}
                            value={question}
                            onChange={(e) => setQuestion(e.target.value)}
                            disabled
                          />
                          <button type="submit" disabled title={pick("Coming soon", "जल्द आ रहा है")}>
                            <LuSend size={15} />
                          </button>
                        </form>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {analysis && (
            <div className="ms-lr-insights-row">
              <div className="ms-lr-insights-stats">
                <div className="ms-lr-insights-label">
                  <span className="ms-lr-panel-num">3</span> {pick("Top Insights", "मुख्य आंकड़े")}
                </div>
                <div className="ms-lr-stat-chips">
                  <div className="ms-lr-stat-chip ms-lr-stat-chip--red">
                    <div className="ms-lr-stat-num">{abnormalCount}</div>
                    <div className="ms-lr-stat-label">{pick("Critical", "गंभीर")}</div>
                  </div>
                  <div className="ms-lr-stat-chip ms-lr-stat-chip--amber">
                    <div className="ms-lr-stat-num">{attentionCount}</div>
                    <div className="ms-lr-stat-label">{pick("Attention", "ध्यान दें")}</div>
                  </div>
                  <div className="ms-lr-stat-chip ms-lr-stat-chip--green">
                    <div className="ms-lr-stat-num">{normalCount}</div>
                    <div className="ms-lr-stat-label">{pick("Normal", "सामान्य")}</div>
                  </div>
                </div>
              </div>

              <button type="button" className="ms-lr-download-card" onClick={handleDownloadSummary}>
                <div className="ms-lr-download-icon"><LuDownload size={17} /></div>
                <div className="ms-lr-download-text">
                  <div className="ms-lr-download-title">{pick("Download Summary", "सारांश डाउनलोड करें")}</div>
                  <div className="ms-lr-download-sub">{pick("Save plain-text report summary", "सरल टेक्स्ट सारांश सेव करें")}</div>
                </div>
                <LuArrowRight size={16} />
              </button>
            </div>
          )}

          {analysis && (
            <div className="ms-lr-full-toggle-row">
              <button
                type="button"
                className="ms-btn-secondary"
                onClick={() => setShowFullBreakdown((v) => !v)}
              >
                {showFullBreakdown
                  ? pick("Hide full breakdown", "पूरा विवरण छुपाएं")
                  : pick("View full report breakdown", "पूरा रिपोर्ट विवरण देखें")}
                {showFullBreakdown ? <LuChevronUp size={15} /> : <LuChevronDown size={15} />}
              </button>
            </div>
          )}

          {showFullBreakdown && analysis && (
            <LabAnalysisResult
              analysis={analysis}
              rawText={rawText}
              userId={userId}
              onSaved={handleReportSaved}
              authFetch={authFetch}
            />
          )}

          <HealthHistorySection
            userId={userId}
            isLoggedIn={isLoggedIn}
            refreshKey={historyRefreshKey}
            authFetch={authFetch}
          />

          <div className="ms-lr-privacy-banner">
            <div className="ms-lr-privacy-icon"><LuLock /></div>
            <div>
              <div className="ms-lr-privacy-title">
                {pick("Your health data stays private to your account", "आपका स्वास्थ्य डेटा केवल आपके अकाउंट में सुरक्षित रहता है")}
              </div>
              <div className="ms-lr-privacy-sub">
                {pick("Protected behind login with account ownership verification.", "लॉगिन और अकाउंट सुरक्षा द्वारा संरक्षित।")}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
