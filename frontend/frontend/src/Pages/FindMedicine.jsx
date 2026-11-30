import { API_BASE } from "../config";
import React, { useState, useRef, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  LuMic,
  LuUpload,
  LuFileText,
  LuX,
  LuLoader,
  LuTriangleAlert,
  LuCheck,
  LuShieldCheck,
  LuSparkles,
  LuLock,
  LuSend,
  LuLanguages,
  LuChevronRight,
  LuFolderOpen,
  LuClock,
  LuThermometer,
  LuBrain,
  LuSnowflake,
  LuMicVocal,
  LuWaves,
  LuEye,
  LuActivity,
  LuFrown,
  LuWind,
  LuHand,
  LuBatteryLow,
  LuDroplets,
  LuPlus,
  LuUserRound,
  LuPill,
  LuCircleCheck,
} from "react-icons/lu";
import Layout from "../components/Layout.jsx";
import { useUser } from "../hooks/useUser";
import { useLang } from "../context/LanguageContext.jsx";
import "../components/Layout.css";
import "./FindMedicine.css";
import "./MedicineCheck.css";

const MotionDiv = motion.div;

const extractErrorMessage = (detail, fallback) => {
  if (!detail) return fallback;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d) => (typeof d === "string" ? d : d?.msg || JSON.stringify(d)))
      .join(", ");
  }
  if (typeof detail === "object" && detail.msg) return detail.msg;
  return fallback;
};

const INNER_SYMPTOMS = [
  { key: "fever", value: "Fever", en: "Fever", hi: "बुखार", icon: LuThermometer },
  { key: "headache", value: "Headache", en: "Headache", hi: "सर दर्द", icon: LuBrain },
  { key: "cold", value: "Cold", en: "Cold", hi: "जुकाम", icon: LuSnowflake },
  { key: "cough", value: "Cough", en: "Cough", hi: "खांसी", icon: LuWind },
  { key: "stomach", value: "Stomach Pain", en: "Stomach Pain", hi: "पेट दर्द", icon: LuActivity },
  { key: "nausea", value: "Nausea", en: "Nausea", hi: "जी मिचलाना", icon: LuFrown },
  { key: "weakness", value: "Weakness", en: "Weakness", hi: "कमज़ोरी", icon: LuBatteryLow },
  { key: "bodypain", value: "Body Pain", en: "Body Pain", hi: "बदन दर्द", icon: LuUserRound },
];

const OUTER_SYMPTOMS = [
  { key: "eyestrain", value: "Eye Strain", en: "Eye Strain", hi: "आंखों में तनाव", icon: LuEye },
  { key: "dizziness", value: "Dizziness", en: "Dizziness", hi: "चक्कर", icon: LuWaves },
  { key: "sorethroat", value: "Sore Throat", en: "Sore Throat", hi: "गला खराब", icon: LuMicVocal },
  { key: "allergy", value: "Allergy", en: "Allergy", hi: "एलर्जी", icon: LuSparkles },
  { key: "skinissue", value: "Skin Issue", en: "Skin Issue", hi: "त्वचा समस्या", icon: LuHand },
  { key: "breathless", value: "Breathless", en: "Breathless", hi: "सांस फूलना", icon: LuWind },
  { key: "diarrhea", value: "Diarrhea", en: "Diarrhea", hi: "दस्त", icon: LuDroplets },
];

function ringPositions(items, radius, startAngle = -90) {
  const step = 360 / items.length;
  return items.map((item, i) => {
    const angle = ((startAngle + i * step) * Math.PI) / 180;
    return { ...item, x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  });
}

const POPULAR_SEARCHES = [
  { en: "Fever and headache", hi: "बुखार और सर दर्द", text: "I have a fever and headache since yesterday." },
  { en: "Cold and cough", hi: "जुकाम और खांसी", text: "I have a cold and cough." },
  { en: "Stomach pain", hi: "पेट दर्द", text: "I have stomach pain." },
  { en: "Body pain", hi: "बदन दर्द", text: "I have body pain and weakness." },
  { en: "Weakness", hi: "कमज़ोरी", text: "I am feeling very tired and weak." },
];

const MORE_POPULAR_SEARCHES = [
  { en: "Vomiting", hi: "उल्टी / जी मिचलाना", text: "I am feeling nauseous and vomiting." },
  { en: "Allergy", hi: "एलर्जी", text: "I think I am having an allergic reaction." },
  { en: "Sore throat", hi: "गले में खराश", text: "I have a sore throat and mild cough." },
];

const SEVERITY_CONFIG = {
  None: { color: "green", label: "No Interaction" },
  Minor: { color: "yellow", label: "Minor" },
  Moderate: { color: "orange", label: "Moderate" },
  Major: { color: "red", label: "Major" },
  Contraindicated: { color: "red", label: "⛔ Contraindicated" },
};

function PrescriptionAnalysisCard({ analysis, rawMedicines, source, userId, authFetch, pick }) {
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
        overall_summary: analysis.overall_summary,
        medicines: analysis.medicines || [],
        has_allergy_conflict: !!analysis.has_allergy_conflict,
        safety_note: analysis.safety_note || "",
        source,
        raw_medicines: rawMedicines || [],
      };
      const res = await authFetch(API_BASE + "/health/prescription-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveError(extractErrorMessage(data.detail, pick("Save failed.", "सेव नहीं हो सका।")));
      } else {
        setSaved(true);
      }
    } catch {
      setSaveError(pick("Unable to reach server.", "बैकएंड से कनेक्ट नहीं हो पा रहा।"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ms-fm-analysis">
      {analysis.has_allergy_conflict && (
        <div className="ms-fm-allergy-banner">
          <LuTriangleAlert />
          <span>
            {pick(
              'One or more medicines match your saved allergy — check the "Allergy Warning" inside each medicine card and confirm with your doctor or pharmacist before taking.',
              'एक या अधिक दवाएं आपकी सेव की गई एलर्जी से मेल खाती हैं — लेने से पहले नीचे "Allergy Warning" पढ़ें और डॉक्टर/फार्मासिस्ट से सलाह लें।'
            )}
          </span>
        </div>
      )}

      <div className="ms-fm-analysis-summary">
        <div className="ms-fm-analysis-title">{pick("Plain-Language Summary", "आसान भाषा में सारांश")}</div>
        <p>{analysis.overall_summary}</p>
      </div>

      <div className="ms-fm-medicines-list">
        {(analysis.medicines || []).map((med, i) => (
          <div
            key={i}
            className={`ms-fm-medicine-item ${med.allergy_warning ? "ms-fm-medicine-item--warn" : ""}`}
          >
            <div className="ms-fm-medicine-name">
              {med.allergy_warning ? <LuTriangleAlert className="ms-fm-warn-icon" /> : null}
              {med.name}
            </div>
            <div className="ms-fm-medicine-row">
              <span className="ms-fm-medicine-label">{pick("Purpose:", "किस लिए है:")}</span>
              <span>{med.purpose}</span>
            </div>
            <div className="ms-fm-medicine-row">
              <span className="ms-fm-medicine-label">{pick("How to take:", "कैसे लें:")}</span>
              <span>{med.how_to_take}</span>
            </div>
            <div className="ms-fm-medicine-row">
              <span className="ms-fm-medicine-label">{pick("Common side effects:", "सामान्य दुष्प्रभाव:")}</span>
              <span>{med.common_side_effects}</span>
            </div>
            {med.precautions && (
              <div className="ms-fm-medicine-row">
                <span className="ms-fm-medicine-label">{pick("Precautions:", "सावधानियां:")}</span>
                <span>{med.precautions}</span>
              </div>
            )}
            {med.allergy_warning && (
              <div className="ms-fm-medicine-allergy-warning">
                <LuTriangleAlert /> {med.allergy_warning}
              </div>
            )}
          </div>
        ))}
      </div>

      {analysis.safety_note && (
        <div className="ms-fm-safety-note">
          <LuShieldCheck /> {analysis.safety_note}
        </div>
      )}

      <div className="ms-fm-save-row">
        {saveError && <p className="ms-fm-error">{saveError}</p>}
        {saved ? (
          <span className="ms-fm-saved-chip">
            <LuCheck /> {pick("Saved to records", "रिकॉर्ड में सेव हो गया")}
          </span>
        ) : (
          <button type="button" className="ms-btn-secondary" onClick={handleSave} disabled={saving}>
            {saving ? (
              <>
                <LuLoader className="ms-fm-spin" /> {pick("Saving...", "सेव हो रहा है...")}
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

function TriageResultCard({ triage, pick }) {
  if (!triage || !triage.urgency_level) return null;

  const colorClass =
    triage.urgency_color === "red"
      ? "ms-fm-triage--red"
      : triage.urgency_color === "yellow"
      ? "ms-fm-triage--yellow"
      : "ms-fm-triage--green";

  return (
    <div className="ms-fm-triage">
      <span className={`ms-fm-triage-badge ${colorClass}`}>{triage.urgency_level}</span>

      {triage.headline && <div className="ms-fm-triage-headline">{triage.headline}</div>}
      {triage.explanation && <p className="ms-fm-triage-explanation">{triage.explanation}</p>}

      {Array.isArray(triage.flags) && triage.flags.length > 0 && (
        <div className="ms-fm-triage-section">
          <div className="ms-fm-triage-section-title">{pick("Key symptoms noted", "मुख्य लक्षण")}</div>
          <ul className="ms-fm-triage-list">
            {triage.flags.map((f, i) => (
              <li key={i}>
                <strong>{f.symptom}:</strong> {f.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {Array.isArray(triage.home_care_tips) && triage.home_care_tips.length > 0 && (
        <div className="ms-fm-triage-section">
          <div className="ms-fm-triage-section-title">{pick("Home care tips", "घर पर देखभाल")}</div>
          <ul className="ms-fm-triage-list">
            {triage.home_care_tips.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      {Array.isArray(triage.warning_signs) && triage.warning_signs.length > 0 && (
        <div className="ms-fm-triage-section ms-fm-triage-section--warn">
          <div className="ms-fm-triage-section-title">
            <LuTriangleAlert /> {pick("Seek care immediately if you notice", "ये लक्षण दिखें तो तुरंत डॉक्टर के पास जाएं")}
          </div>
          <ul className="ms-fm-triage-list">
            {triage.warning_signs.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {triage.disclaimer && (
        <div className="ms-fm-safety-note">
          <LuShieldCheck /> {triage.disclaimer}
        </div>
      )}
    </div>
  );
}

function InteractionResult({ result, pick }) {
  if (!result) return null;

  const interactions = (result.interactions || []).filter(
    (i) => i.severity && i.severity !== "None"
  );

  return (
    <div className="ms-mc-result" style={{ marginTop: "1.1rem" }}>
      {result.has_major_interaction && (
        <div className="ms-mc-major-banner">
          <LuTriangleAlert size={18} />
          <div>
            <strong>{pick("Major interaction found", "गंभीर रिएक्शन मिला")}</strong> —{" "}
            {pick(
              "confirm with your doctor or pharmacist before taking these medicines together.",
              "कोई भी दवा एक साथ लेने से पहले डॉक्टर या फार्मासिस्ट से सलाह लें।"
            )}
          </div>
        </div>
      )}

      {!result.has_major_interaction && interactions.length === 0 && (
        <div className="ms-mc-safe-banner">
          <LuCircleCheck size={18} />
          <span>
            {pick(
              "No significant interaction found across these medicines.",
              "इन दवाओं में कोई बड़ा रिएक्शन नहीं मिला।"
            )}
          </span>
        </div>
      )}

      {interactions.length > 0 && (
        <div className="ms-mc-interactions-list">
          <div className="ms-mc-result-label">
            {pick(`Interactions Found (${interactions.length})`, `मिले रिएक्शन (${interactions.length})`)}
          </div>
          {interactions.map((item, i) => {
            const cfg = SEVERITY_CONFIG[item.severity] || { color: "grey", label: item.severity };
            return (
              <div
                key={i}
                className={`ms-mc-interaction-card ms-mc-interaction-card--${cfg.color}`}
              >
                <div className="ms-mc-interaction-header">
                  <span className="ms-mc-interaction-pair">
                    {item.medicine_a}
                    {item.medicine_b && item.medicine_b !== "ALLERGY ALERT"
                      ? ` + ${item.medicine_b}`
                      : item.medicine_b === "ALLERGY ALERT"
                      ? " (Allergy Alert)"
                      : ""}
                  </span>
                  <span className={`ms-mc-severity-badge ms-mc-severity-badge--${cfg.color}`}>
                    {cfg.label}
                  </span>
                </div>
                <p className="ms-mc-interaction-desc">{item.description}</p>
                {item.recommendation && (
                  <div className="ms-mc-interaction-rec">
                    <strong>{pick("What to do:", "क्या करें:")}</strong> {item.recommendation}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {result.overall_safety_summary && (
        <div className="ms-mc-summary-box">
          <div className="ms-mc-result-label">{pick("Overall Safety Picture", "सुरक्षा सारांश")}</div>
          <p>{result.overall_safety_summary}</p>
        </div>
      )}

      {result.recommendation && (
        <div className="ms-mc-recommendation">
          <strong>{pick("Recommendation:", "सलाह:")}</strong> {result.recommendation}
        </div>
      )}

      {result.disclaimer && (
        <div className="ms-mc-disclaimer">
          <LuShieldCheck size={14} /> {result.disclaimer}
        </div>
      )}
    </div>
  );
}

export default function FindMedicine() {
  const { userId, isLoggedIn, authFetch } = useUser();
  const { pick } = useLang();
  const [searchParams, setSearchParams] = useSearchParams();

  const resolveModeFromParam = (tabParam) => {
    if (tabParam === "interactions") return "interactions";
    if (tabParam === "voice") return "voice";
    if (tabParam === "scan" || tabParam === "prescription") return "scan";
    return "describe";
  };

  const [activeMode, setActiveMode] = useState(() => resolveModeFromParam(searchParams.get("tab")));
  const [query, setQuery] = useState(() => searchParams.get("q") || "");

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam) {
      setActiveMode(resolveModeFromParam(tabParam));
    }
    const qParam = searchParams.get("q");
    if (qParam) {
      setQuery(qParam);
    }
  }, [searchParams]);

  const handleModeSelect = (id) => {
    setActiveMode(id);
    setSearchParams({ tab: id });
    setTimeout(() => drawerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
  };

  // Triage state
  const [triageResult, setTriageResult] = useState(null);
  const [textLoading, setTextLoading] = useState(false);
  const [textError, setTextError] = useState("");
  const [hindiMode, setHindiMode] = useState(false);
  const [selectedSymptoms, setSelectedSymptoms] = useState([]);
  const [showMorePopular, setShowMorePopular] = useState(false);

  // Voice / Document Rx state
  const [textResult, setTextResult] = useState(null);
  const [textAnalysis, setTextAnalysis] = useState(null);
  const [textRawMedicines, setTextRawMedicines] = useState([]);

  const [file, setFile] = useState(null);
  const [fileName, setFileName] = useState(null);
  const [fileResult, setFileResult] = useState(null);
  const [fileAnalysis, setFileAnalysis] = useState(null);
  const [fileRawMedicines, setFileRawMedicines] = useState([]);
  const [fileLoading, setFileLoading] = useState(false);
  const [fileError, setFileError] = useState("");

  const [recording, setRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  // Merged Interactions state
  const [intMedicines, setIntMedicines] = useState(["", ""]);
  const [intLoading, setIntLoading] = useState(false);
  const [intError, setIntError] = useState("");
  const [intResult, setIntResult] = useState(null);

  const drawerRef = useRef(null);
  const textareaRef = useRef(null);

  const innerBubbles = useMemo(() => ringPositions(INNER_SYMPTOMS, 150, -90), []);
  const outerBubbles = useMemo(
    () => ringPositions(OUTER_SYMPTOMS, 245, -90 + 360 / OUTER_SYMPTOMS.length / 2),
    []
  );

  const toggleSymptom = (value) => {
    setSelectedSymptoms((prev) =>
      prev.includes(value) ? prev.filter((s) => s !== value) : [...prev, value]
    );
  };

  const openDescribeAndFocus = () => {
    setActiveMode("describe");
    setSearchParams({ tab: "describe" });
    setTimeout(() => {
      drawerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      textareaRef.current?.focus();
    }, 150);
  };

  const combinedQuery = useMemo(() => {
    const parts = [];
    if (selectedSymptoms.length) parts.push(`Symptoms: ${selectedSymptoms.join(", ")}.`);
    if (query.trim()) parts.push(query.trim());
    return parts.join(" ");
  }, [selectedSymptoms, query]);

  const handleTextSubmit = async () => {
    if (!combinedQuery.trim()) return;
    if (!isLoggedIn) {
      setTextError(pick("Please log in first.", "कृपया पहले लॉगिन करें।"));
      return;
    }
    setTextLoading(true);
    setTextError("");
    setTriageResult(null);
    try {
      const res = await authFetch(API_BASE + "/triage/symptoms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, symptoms: combinedQuery }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTextError(extractErrorMessage(data.detail, pick("Something went wrong.", "कुछ गड़बड़ हो गई।")));
      } else {
        setTriageResult(data.triage || null);
      }
    } catch {
      setTextError(pick("Unable to reach server. Is backend running?", "बैकएंड से कनेक्ट नहीं हो पा रहा।"));
    } finally {
      setTextLoading(false);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];
      mediaRecorder.ondataavailable = (e) => chunksRef.current.push(e.data);
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setAudioBlob(blob);
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorder.start();
      setRecording(true);
    } catch {
      setTextError(pick("Microphone access denied.", "माइक्रोफ़ोन की अनुमति नहीं मिली।"));
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const submitVoice = async () => {
    if (!audioBlob) return;
    if (!isLoggedIn) {
      setTextError(pick("Please log in first.", "कृपया पहले लॉगिन करें।"));
      return;
    }
    setTextLoading(true);
    setTextError("");
    setTextResult(null);
    setTextAnalysis(null);
    setTextRawMedicines([]);
    try {
      const formData = new FormData();
      formData.append("audio_file", audioBlob, "recording.webm");
      formData.append("user_id", userId);

      const res = await authFetch(API_BASE + "/consultation/speech", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setTextError(extractErrorMessage(data.detail, pick("Something went wrong.", "कुछ गड़बड़ हो गई।")));
      } else {
        setTextResult(data.consultation_result || JSON.stringify(data));
        setTextAnalysis(data.analysis || null);
        setTextRawMedicines(data.prescription?.medicines || []);
        setAudioBlob(null);
      }
    } catch {
      setTextError(pick("Unable to reach server.", "बैकएंड से कनेक्ट नहीं हो पा रहा।"));
    } finally {
      setTextLoading(false);
    }
  };

  const handleFileChange = (e) => {
    const f = e.target.files?.[0];
    if (f) {
      setFile(f);
      setFileName(f.name);
      setFileResult(null);
      setFileAnalysis(null);
      setFileRawMedicines([]);
      setFileError("");
    }
  };

  const handleFileSubmit = async () => {
    if (!file) return;
    if (!isLoggedIn) {
      setFileError(pick("Please log in first.", "कृपया पहले लॉगिन करें।"));
      return;
    }
    setFileLoading(true);
    setFileError("");
    setFileResult(null);
    setFileAnalysis(null);
    setFileRawMedicines([]);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("user_id", userId);

      const res = await authFetch(API_BASE + "/consultation/document", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setFileError(extractErrorMessage(data.detail, pick("Could not analyze file.", "फ़ाइल विश्लेषण नहीं हो सकी।")));
      } else {
        setFileResult(data.extraction_result || JSON.stringify(data));
        setFileAnalysis(data.analysis || null);
        setFileRawMedicines(data.prescription?.medicines || []);
      }
    } catch {
      setFileError(pick("Unable to reach server.", "बैकएंड से कनेक्ट नहीं हो पा रहा।"));
    } finally {
      setFileLoading(false);
    }
  };

  // Interactions handlers
  const addIntMedicine = () => {
    if (intMedicines.length < 8) setIntMedicines([...intMedicines, ""]);
  };
  const removeIntMedicine = (idx) => {
    if (intMedicines.length <= 2) return;
    setIntMedicines(intMedicines.filter((_, i) => i !== idx));
  };
  const updateIntMedicine = (idx, val) => {
    const next = [...intMedicines];
    next[idx] = val;
    setIntMedicines(next);
  };
  const handleInteractionCheck = async () => {
    const filled = intMedicines.map((m) => m.trim()).filter(Boolean);
    if (filled.length < 1) {
      setIntError(pick("Enter at least one medicine name.", "कम से कम एक दवा का नाम डालें।"));
      return;
    }
    if (!isLoggedIn) {
      setIntError(pick("Please log in first.", "कृपया पहले लॉगिन करें।"));
      return;
    }
    setIntLoading(true);
    setIntError("");
    setIntResult(null);
    try {
      const res = await authFetch(API_BASE + "/medicine/interactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, medicines: filled }),
      });
      const data = await res.json();
      if (!res.ok) {
        setIntError(extractErrorMessage(data.detail, pick("Interaction check failed.", "रिएक्शन जांच नहीं हो सकी।")));
      } else {
        setIntResult(data.interactions || null);
      }
    } catch {
      setIntError(pick("Unable to reach server.", "बैकएंड से कनेक्ट नहीं हो पा रहा।"));
    } finally {
      setIntLoading(false);
    }
  };

  const modes = [
    {
      id: "describe",
      title: pick("Symptom Triage", "लक्षण व गंभीरता"),
      sub: pick("Health map & describe", "मानचित्र से चुनें या लिखें"),
      icon: LuActivity,
    },
    {
      id: "interactions",
      title: pick("Medicine Interactions", "दवा रिएक्शन जांच"),
      sub: pick("Mix & allergy safety", "दवाएं व एलर्जी जांचें"),
      icon: LuPill,
    },
    {
      id: "voice",
      title: pick("Voice search", "आवाज़ से बताएं"),
      sub: pick("Speak your symptoms", "हिंदी या अंग्रेजी ऑडियो"),
      icon: LuMic,
    },
    {
      id: "scan",
      title: pick("Scan prescription", "पर्चा स्कैन करें"),
      sub: pick("Upload & analyze", "पर्चा अपलोड करें"),
      icon: LuUpload,
    },
  ];

  const isBusy = textLoading || fileLoading || intLoading;
  const hasResult = Boolean(
    textResult || fileResult || textAnalysis || fileAnalysis || triageResult || intResult
  );
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!isBusy) {
      setElapsed(0);
      return;
    }
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [isBusy]);

  const analysisState = isBusy ? "loading" : hasResult ? "done" : "idle";

  return (
    <Layout>
      <div className="ms-findmedicine-page">
        <div className={`ms-fm-shell ${analysisState === "idle" ? "ms-fm-shell--wide" : ""}`}>
          <aside className="ms-fm-left ms-fm-anim" style={{ animationDelay: "0s" }}>
            <div className="ms-fm-eyebrow">
              <LuSparkles /> {pick("Find Medicine & Safety", "दवा और सुरक्षा")}
            </div>

            <h1 className="ms-fm-headline">
              {pick("Check symptoms,", "लक्षण जांचें,")}
              <br />
              {pick("verify", "सही")}{" "}
              <span className="ms-fm-accent">{pick("medicine safety", "दवा और सुरक्षा")}</span>.
            </h1>

            <p className="ms-fm-desc">
              {pick(
                "Tap symptoms on the orbital map, check medicine interactions, or scan a prescription in one place.",
                "ऑर्बिटल मैप से लक्षण चुनें, दवाओं के रिएक्शन जांचें या पर्चा अपलोड करें।"
              )}
            </p>

            <div className="ms-fm-mode-cards">
              {modes.map((m) => {
                const Icon = m.icon;
                const isActive = activeMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`ms-fm-mode-card ${isActive ? "active" : ""}`}
                    onClick={() => handleModeSelect(m.id)}
                  >
                    {isActive && (
                      <MotionDiv
                        layoutId="fmModeActiveBg"
                        className="ms-fm-mode-active-bg"
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      />
                    )}
                    <span className="ms-fm-mode-icon"><Icon /></span>
                    <span className="ms-fm-mode-text">
                      <span className="ms-fm-mode-title">{m.title}</span>
                      <span className="ms-fm-mode-sub">{m.sub}</span>
                    </span>
                    <LuChevronRight className="ms-fm-mode-arrow" size={16} />
                  </button>
                );
              })}
            </div>

            <Link to="/health-info" className="ms-fm-history-card">
              <span className="ms-fm-history-icon"><LuClock /></span>
              <span className="ms-fm-history-text">
                <span className="ms-fm-history-title">{pick("Medical History", "मेडिकल इतिहास")}</span>
                <span className="ms-fm-history-sub">{pick("View saved records", "सेव किए गए रिकॉर्ड देखें")}</span>
              </span>
              <LuChevronRight size={15} style={{ marginLeft: "auto", color: "var(--ms-text-secondary)" }} />
            </Link>

            {activeMode === "describe" && (
              <div>
                <div className="ms-fm-popular-head">
                  <LuSparkles /> {pick("Quick Symptoms", "सामान्य लक्षण")}
                </div>
                <div className="ms-fm-popular-chips">
                  {POPULAR_SEARCHES.map((s) => (
                    <button
                      key={s.en}
                      type="button"
                      className="ms-fm-pop-chip"
                      onClick={() => {
                        setQuery(s.text);
                        openDescribeAndFocus();
                      }}
                    >
                      {pick(s.en, s.hi)}
                    </button>
                  ))}
                  {showMorePopular &&
                    MORE_POPULAR_SEARCHES.map((s) => (
                      <button
                        key={s.en}
                        type="button"
                        className="ms-fm-pop-chip"
                        onClick={() => {
                          setQuery(s.text);
                          openDescribeAndFocus();
                        }}
                      >
                        {pick(s.en, s.hi)}
                      </button>
                    ))}
                  <button
                    type="button"
                    className={`ms-fm-pop-viewall ${showMorePopular ? "open" : ""}`}
                    onClick={() => setShowMorePopular((v) => !v)}
                  >
                    {showMorePopular ? pick("Show less", "कम देखें") : pick("View all", "सभी देखें")}{" "}
                    <LuChevronRight size={13} />
                  </button>
                </div>
              </div>
            )}
          </aside>

          <main className="ms-fm-center ms-fm-anim" style={{ animationDelay: "0.08s" }}>
            <AnimatePresence mode="wait">
              {activeMode === "describe" && (
                <MotionDiv
                  key="orbital-map-stage"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}
                >
                  <div className="ms-fm-map-stage">
                    <svg className="ms-fm-map-rings" viewBox="-310 -310 620 620" aria-hidden="true">
                      <circle cx="0" cy="0" r="150" fill="none" stroke="rgba(156,107,69,0.16)" strokeDasharray="2 6" />
                      <circle cx="0" cy="0" r="245" fill="none" stroke="rgba(156,107,69,0.11)" strokeDasharray="2 6" />
                    </svg>

                    {innerBubbles.map((s) => {
                      const Icon = s.icon;
                      const isSelected = selectedSymptoms.includes(s.value);
                      return (
                        <button
                          key={s.key}
                          type="button"
                          title={pick(s.en, s.hi)}
                          className={`ms-fm-bubble ms-fm-bubble--inner ${isSelected ? "selected" : ""}`}
                          style={{ "--x": `${s.x}px`, "--y": `${s.y}px`, animationDelay: `${(s.x + 300) / 100}s` }}
                          onClick={() => toggleSymptom(s.value)}
                        >
                          <Icon />
                          <span className="ms-fm-bubble-label">{pick(s.en, s.hi)}</span>
                          {isSelected && (
                            <span className="ms-fm-bubble-check"><LuCheck /></span>
                          )}
                        </button>
                      );
                    })}

                    {outerBubbles.map((s) => {
                      const Icon = s.icon;
                      const isSelected = selectedSymptoms.includes(s.value);
                      return (
                        <button
                          key={s.key}
                          type="button"
                          title={pick(s.en, s.hi)}
                          className={`ms-fm-bubble ms-fm-bubble--outer ${isSelected ? "selected" : ""}`}
                          style={{ "--x": `${s.x}px`, "--y": `${s.y}px`, animationDelay: `${(s.y + 300) / 100}s` }}
                          onClick={() => toggleSymptom(s.value)}
                        >
                          <Icon />
                          <span className="ms-fm-bubble-label">{pick(s.en, s.hi)}</span>
                          {isSelected && (
                            <span className="ms-fm-bubble-check"><LuCheck /></span>
                          )}
                        </button>
                      );
                    })}

                    <div className="ms-fm-map-center">
                      <div className="ms-fm-map-center-glow" />
                      <LuSparkles className="ms-fm-center-icon" />
                      <div className="ms-fm-map-center-title">{pick("AI HEALTH MAP", "AI स्वास्थ्य मानचित्र")}</div>
                      <div className="ms-fm-map-center-sub">
                        {pick("Tap symptoms to select", "लक्षण चुनने के लिए टैप करें")}
                      </div>
                    </div>
                  </div>

                  <div className="ms-fm-selected-row">
                    <span className="ms-fm-selected-label">
                      {pick("Selected Symptoms", "चुने गए लक्षण")} ({selectedSymptoms.length})
                    </span>
                    {selectedSymptoms.map((val) => {
                      const match = [...INNER_SYMPTOMS, ...OUTER_SYMPTOMS].find((s) => s.value === val);
                      const Icon = match?.icon || LuCheck;
                      return (
                        <span key={val} className="ms-fm-sel-chip">
                          <Icon />
                          {match ? pick(match.en, match.hi) : val}
                          <button type="button" onClick={() => toggleSymptom(val)} aria-label={`Remove ${val}`}>
                            <LuX size={12} />
                          </button>
                        </span>
                      );
                    })}
                    <button type="button" className="ms-fm-selected-add" onClick={openDescribeAndFocus} aria-label="Add more">
                      <LuPlus size={14} />
                    </button>
                  </div>
                </MotionDiv>
              )}
            </AnimatePresence>

            <div className="ms-fm-drawer" ref={drawerRef}>
              <AnimatePresence mode="wait">
                {activeMode === "describe" && (
                  <MotionDiv
                    key="drawer-describe"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22 }}
                  >
                    <div className="ms-fm-drawer-head">
                      <LuFileText /> {pick("Describe symptoms for triage", "लक्षण विस्तार से बताएं")}
                    </div>
                    <div className="ms-fm-textarea-wrap">
                      <textarea
                        ref={textareaRef}
                        className="ms-textarea ms-fm-textarea"
                        placeholder={
                          hindiMode || pick("en", "hi") === "hi"
                            ? "जैसे: मुझे कल से हल्का बुखार (101°F) और गले में खराश है, सांस की तकलीफ नहीं है..."
                            : "e.g. I have had fever (101°F) and sore throat since yesterday, no breathing trouble..."
                        }
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        rows={4}
                      />
                      <button
                        type="button"
                        className="ms-fm-textarea-send"
                        disabled={!combinedQuery.trim() || textLoading}
                        onClick={handleTextSubmit}
                        aria-label="Ask MediSarthi"
                      >
                        <LuSend />
                      </button>
                    </div>

                    {!isLoggedIn && (
                      <p className="ms-fm-warn">
                        ⚠️ {pick("Please", "कृपया पहले")} <Link to="/auth">{pick("log in", "लॉगिन करें")}</Link>{" "}
                        {pick("to run symptom triage.", "— लक्षण जांच के लिए ज़रूरी है।")}
                      </p>
                    )}
                    {textError && <p className="ms-fm-error">{textError}</p>}

                    <div className="ms-fm-drawer-footer">
                      <button
                        type="button"
                        className="ms-btn-secondary ms-fm-pill-btn ms-fm-lang-btn"
                        onClick={() => setHindiMode((v) => !v)}
                      >
                        <LuLanguages />{" "}
                        {hindiMode ? pick("English example", "English में देखें") : pick("Hindi hint", "हिंदी उदाहरण")}
                      </button>
                      <button
                        type="button"
                        className="ms-btn-primary ms-fm-pill-btn"
                        disabled={!combinedQuery.trim() || textLoading}
                        onClick={handleTextSubmit}
                      >
                        {textLoading ? (
                          <>
                            <LuLoader className="ms-fm-spin" /> {pick("Analyzing...", "जांच जारी...")}
                          </>
                        ) : (
                          <>
                            <LuSparkles /> {pick("Assess Urgency", "लक्षण जांचें")}
                          </>
                        )}
                      </button>
                    </div>

                    <TriageResultCard triage={triageResult} pick={pick} />
                  </MotionDiv>
                )}

                {activeMode === "interactions" && (
                  <MotionDiv
                    key="drawer-interactions"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22 }}
                    className="ms-mc-section"
                    style={{ padding: 0, border: "none", boxShadow: "none" }}
                  >
                    <div className="ms-mc-section-head">
                      <div className="ms-mc-icon ms-mc-icon--brown"><LuPill size={20} /></div>
                      <div>
                        <div className="ms-mc-section-title">
                          {pick("Medicine Interaction Checker", "दवा रिएक्शन और एलर्जी जांच")}
                        </div>
                        <div className="ms-mc-section-sub">
                          {pick(
                            "Enter the medicines or supplements you take together to check safety conflicts and saved allergies.",
                            "जो दवाएं या सप्लीमेंट आप एक साथ ले रहे हैं उन्हें दर्ज करें — हम संभावित रिएक्शन व एलर्जी जांचेंगे।"
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="ms-mc-medicines-inputs">
                      {intMedicines.map((med, i) => (
                        <div key={i} className="ms-mc-med-row">
                          <input
                            className="ms-input ms-mc-med-input"
                            placeholder={pick(
                              `Medicine ${i + 1}, e.g. Metformin 500mg`,
                              `दवा ${i + 1} का नाम, जैसे Metformin 500mg`
                            )}
                            value={med}
                            onChange={(e) => updateIntMedicine(i, e.target.value)}
                          />
                          {intMedicines.length > 2 && (
                            <button
                              type="button"
                              className="ms-mc-remove-btn"
                              onClick={() => removeIntMedicine(i)}
                              aria-label="Remove"
                            >
                              <LuX size={14} />
                            </button>
                          )}
                        </div>
                      ))}

                      {intMedicines.length < 8 && (
                        <button type="button" className="ms-mc-add-btn" onClick={addIntMedicine}>
                          <LuPlus size={15} /> {pick("Add another medicine", "एक और दवा जोड़ें")}
                        </button>
                      )}
                    </div>

                    {!isLoggedIn && (
                      <p className="ms-mc-warn">
                        ⚠️ {pick("Please", "कृपया पहले")} <Link to="/auth">{pick("log in", "लॉगिन करें")}</Link>{" "}
                        {pick("to check interactions.", "— रिएक्शन जांच के लिए ज़रूरी है।")}
                      </p>
                    )}
                    {intError && <p className="ms-mc-error">{intError}</p>}

                    <div className="ms-fm-drawer-footer" style={{ justifyContent: "flex-end" }}>
                      <button
                        type="button"
                        className="ms-btn-primary ms-fm-pill-btn"
                        onClick={handleInteractionCheck}
                        disabled={intLoading || !isLoggedIn}
                      >
                        {intLoading ? (
                          <>
                            <LuLoader className="ms-fm-spin" /> {pick("Checking...", "जांच जारी...")}
                          </>
                        ) : (
                          <>
                            <LuShieldCheck size={16} /> {pick("Check Interactions", "रिएक्शन जांचें")}
                          </>
                        )}
                      </button>
                    </div>

                    {intResult && <InteractionResult result={intResult} pick={pick} />}
                  </MotionDiv>
                )}

                {activeMode === "voice" && (
                  <MotionDiv
                    key="drawer-voice"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22 }}
                  >
                    <div className="ms-fm-drawer-head">
                      <LuMic /> {pick("Voice Consultation", "आवाज़ से परामर्श रिकॉर्ड करें")}
                    </div>
                    <div className="ms-fm-voice-stage">
                      {!recording && !audioBlob && (
                        <button type="button" className="ms-fm-mic-btn" onClick={startRecording}>
                          <LuMic />
                        </button>
                      )}
                      {recording && (
                        <button type="button" className="ms-fm-mic-btn recording" onClick={stopRecording}>
                          <LuMic />
                        </button>
                      )}
                      {audioBlob && !recording && (
                        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", justifyContent: "center" }}>
                          <button
                            type="button"
                            className="ms-btn-primary ms-fm-pill-btn"
                            onClick={submitVoice}
                            disabled={textLoading}
                          >
                            {textLoading ? (
                              <>
                                <LuLoader className="ms-fm-spin" /> {pick("Analyzing...", "विश्लेषण जारी...")}
                              </>
                            ) : (
                              <>
                                <LuSend /> {pick("Submit Recording", "रिकॉर्डिंग भेजें")}
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            className="ms-btn-secondary ms-fm-pill-btn"
                            onClick={() => setAudioBlob(null)}
                            disabled={textLoading}
                          >
                            {pick("Re-record", "दोबारा रिकॉर्ड करें")}
                          </button>
                        </div>
                      )}
                      <p className="ms-fm-voice-hint">
                        {recording
                          ? pick("Recording... tap mic to stop", "रिकॉर्डिंग चालू है... रोकने के लिए माइक दबाएं")
                          : audioBlob
                          ? pick("Recording ready — submit or record again", "ऑडियो तैयार है — सबमिट करें")
                          : pick("Tap mic and speak naturally in Hindi or English", "माइक दबाएं और हिंदी या अंग्रेजी में बोलें")}
                      </p>
                    </div>

                    {!isLoggedIn && (
                      <p className="ms-fm-warn">
                        ⚠️ {pick("Please", "कृपया पहले")} <Link to="/auth">{pick("log in", "लॉगिन करें")}</Link>{" "}
                        {pick("to submit voice consultation.", "— ऑडियो विश्लेषण के लिए ज़रूरी है।")}
                      </p>
                    )}
                    {textError && <p className="ms-fm-error">{textError}</p>}

                    {textResult && !textAnalysis && (
                      <div className="ms-fm-result">
                        <div className="ms-fm-result-title">{pick("AI Response", "AI उत्तर")}</div>
                        <p className="ms-fm-result-text">{textResult}</p>
                      </div>
                    )}
                    <PrescriptionAnalysisCard
                      analysis={textAnalysis}
                      rawMedicines={textRawMedicines}
                      source="voice"
                      userId={userId}
                      authFetch={authFetch}
                      pick={pick}
                    />
                  </MotionDiv>
                )}

                {activeMode === "scan" && (
                  <MotionDiv
                    key="drawer-scan"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22 }}
                  >
                    <div className="ms-fm-drawer-head">
                      <LuUpload /> {pick("Scan a prescription", "दवा का पर्चा स्कैन करें")}
                    </div>
                    <label className="ms-fm-dropzone">
                      <input type="file" accept="image/*,.pdf" onChange={handleFileChange} hidden />
                      {fileName ? (
                        <div className="ms-fm-file-chip">
                          <LuFileText />
                          <span>{fileName}</span>
                          <button
                            type="button"
                            className="ms-fm-file-remove"
                            onClick={(e) => {
                              e.preventDefault();
                              setFile(null);
                              setFileName(null);
                              setFileResult(null);
                              setFileAnalysis(null);
                              setFileRawMedicines([]);
                            }}
                          >
                            <LuX />
                          </button>
                        </div>
                      ) : (
                        <>
                          <LuUpload className="ms-fm-dropzone-icon" />
                          <div className="ms-fm-dropzone-title">
                            {pick("Drag & drop your prescription here", "पर्चा यहां चुनें या ड्रॉप करें")}
                          </div>
                          <div className="ms-fm-dropzone-sub">
                            {pick("JPG, PNG or PDF — max 10MB", "JPG, PNG या PDF — अधिकतम 10MB")}
                          </div>
                          <span className="ms-fm-choose-btn">
                            <LuFolderOpen /> {pick("Choose File", "फ़ाइल चुनें")}
                          </span>
                        </>
                      )}
                    </label>

                    {!isLoggedIn && (
                      <p className="ms-fm-warn">
                        ⚠️ {pick("Please", "कृपया पहले")} <Link to="/auth">{pick("log in", "लॉगिन करें")}</Link>{" "}
                        {pick("to scan prescriptions.", "— पर्चा स्कैन के लिए ज़रूरी है।")}
                      </p>
                    )}
                    {fileError && <p className="ms-fm-error">{fileError}</p>}

                    <div className="ms-fm-drawer-footer">
                      <button
                        type="button"
                        className="ms-btn-primary ms-fm-pill-btn"
                        disabled={!fileName || fileLoading}
                        onClick={handleFileSubmit}
                      >
                        {fileLoading ? (
                          <>
                            <LuLoader className="ms-fm-spin" /> {pick("Analyzing...", "विश्लेषण जारी...")}
                          </>
                        ) : (
                          <>
                            <LuFileText /> {pick("Analyze prescription", "पर्चा विश्लेषण करें")}
                          </>
                        )}
                      </button>
                    </div>

                    {fileResult && !fileAnalysis && (
                      <div className="ms-fm-result">
                        <div className="ms-fm-result-title">{pick("Prescription Analysis", "पर्चा विश्लेषण")}</div>
                        <p className="ms-fm-result-text">{fileResult}</p>
                      </div>
                    )}
                    <PrescriptionAnalysisCard
                      analysis={fileAnalysis}
                      rawMedicines={fileRawMedicines}
                      source="document"
                      userId={userId}
                      authFetch={authFetch}
                      pick={pick}
                    />
                  </MotionDiv>
                )}
              </AnimatePresence>
            </div>
          </main>

          {analysisState !== "idle" && (
            <MotionDiv
              className="ms-fm-right"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3 }}
            >
              <div className="ms-fm-analysis-card">
                <div className="ms-fm-analysis-head">
                  <span className="ms-fm-analysis-head-icon"><LuSparkles /></span>
                  <span>
                    <span className="ms-fm-analysis-head-title">{pick("AI Analysis", "AI विश्लेषण")}</span>
                    <span className="ms-fm-analysis-head-sub">
                      {analysisState === "loading"
                        ? pick("Working on your query", "आपकी जांच जारी है")
                        : pick("Latest result ready", "ताज़ा परिणाम तैयार")}
                    </span>
                  </span>
                </div>

                {analysisState === "loading" && (
                  <div className="ms-fm-analysis-loading">
                    <div className="ms-spinner" />
                    <p className="ms-fm-analysis-loading-text">
                      {pick("Analyzing your clinical query...", "AI आपकी जानकारी की जांच कर रहा है...")}
                    </p>
                    <p className="ms-fm-analysis-loading-time">{elapsed}s</p>
                  </div>
                )}

                {analysisState === "done" && (
                  <div className="ms-fm-analysis-done">
                    <LuCheck /> {pick("Analysis complete — review details on the left.", "विश्लेषण तैयार — परिणाम बाईं ओर देखें।")}
                  </div>
                )}
              </div>

              <div className="ms-fm-privacy-bar">
                <LuLock /> {pick("Private to your logged-in account", "केवल आपके लॉगिन अकाउंट तक सीमित")}
              </div>
            </MotionDiv>
          )}
        </div>
      </div>
    </Layout>
  );
}
