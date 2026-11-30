import { API_BASE } from "../config";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import Layout from "../components/Layout";
import HealthVault from "../components/HealthVault";
import { useUser } from "../hooks/useUser";
import { useLang } from "../context/LanguageContext";
import {
  LuX,
  LuHeartPulse,
  LuPill,
  LuFileText,
  LuTriangleAlert,
  LuHistory,
  LuTrash2,
  LuLoader,
  LuQrCode,
  LuShieldCheck,
  LuSparkles,
} from "react-icons/lu";
import "./HealthInfo.css";

const MotionDiv = motion.div;

function QrScannerFrame(props) {
  const { qrToken, qrUrl, emptyLabel, variant = "doctor", readyLabel } = props;
  return (
    <div className="ms-health-qr-box">
      <div className="ms-qr-frame">
        <span className="ms-qr-corner ms-qr-corner--tl" aria-hidden="true" />
        <span className="ms-qr-corner ms-qr-corner--tr" aria-hidden="true" />
        <span className="ms-qr-corner ms-qr-corner--bl" aria-hidden="true" />
        <span className="ms-qr-corner ms-qr-corner--br" aria-hidden="true" />

        {qrToken ? (
          <MotionDiv
            className="ms-health-qr-render"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 320, damping: 24 }}
          >
            <QRCodeSVG value={qrUrl} size={154} />
            <span className="ms-qr-live-pill">
              <LuShieldCheck size={11} /> {readyLabel}
            </span>
          </MotionDiv>
        ) : (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 120 120"
              style={{ position: "absolute", width: "132px", height: "132px", opacity: 0.14 }}
            >
              <rect x="8" y="8" width="28" height="28" rx="4" fill="none" stroke="#6F472D" strokeWidth="5" />
              <rect x="16" y="16" width="12" height="12" rx="2" fill="#6F472D" />
              <rect x="84" y="8" width="28" height="28" rx="4" fill="none" stroke="#6F472D" strokeWidth="5" />
              <rect x="92" y="16" width="12" height="12" rx="2" fill="#6F472D" />
              <rect x="8" y="84" width="28" height="28" rx="4" fill="none" stroke="#6F472D" strokeWidth="5" />
              <rect x="16" y="92" width="12" height="12" rx="2" fill="#6F472D" />
              <rect x="48" y="14" width="10" height="10" rx="2" fill="#9C6B45" />
              <rect x="64" y="14" width="10" height="10" rx="2" fill="#9C6B45" />
              <rect x="48" y="96" width="12" height="12" rx="2" fill="#9C6B45" />
              <rect x="84" y="48" width="12" height="12" rx="2" fill="#9C6B45" />
              <rect x="92" y="84" width="16" height="16" rx="3" fill="#9C6B45" />
            </svg>
            <span className="ms-qr-scan-beam" aria-hidden="true" />
            <div className="ms-qr-placeholder-center">
              <div className={`ms-qr-emblem ${variant === "emergency" ? "ms-qr-emblem--emergency" : ""}`}>
                <props.emblem size={24} />
              </div>
              <span className="ms-qr-placeholder-label">{emptyLabel}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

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

const LAB_ANALYSES_URL = (userId) => API_BASE + `/lab/analyses/${userId}`;

const DELETE_ENDPOINTS = {
  vital: (uid, id) => API_BASE + `/health/vitals/${uid}/${id}`,
  prescription: (uid, id) => API_BASE + `/health/prescriptions/${uid}/${id}`,
  report: (uid, id) => API_BASE + `/lab/analyses/${uid}/${id}`,
};

export default function HealthInfo() {
  const { userId, isLoggedIn, authFetch } = useUser();
  const { pick } = useLang();

  const PANEL_META = {
    vitals: { title: pick("Vitals", "वाइटल्स"), icon: LuHeartPulse },
    medications: { title: pick("Medications", "दवाएं / पर्चे"), icon: LuPill },
    reports: { title: pick("Reports", "लैब रिपोर्ट्स"), icon: LuFileText },
    allergies: { title: pick("Allergies", "एलर्जी"), icon: LuTriangleAlert },
    medicalHistory: { title: pick("Medical History", "मेडिकल इतिहास"), icon: LuHistory },
  };

  const [records, setRecords] = useState([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [recordsError, setRecordsError] = useState("");

  const [vitalForm, setVitalForm] = useState({
    bp_systolic: "",
    bp_diastolic: "",
    blood_sugar: "",
    weight: "",
    notes: "",
  });
  const [savingVital, setSavingVital] = useState(false);
  const [vitalMsg, setVitalMsg] = useState({ text: "", type: "" });

  const [emergencyForm, setEmergencyForm] = useState({
    name: "",
    blood_group: "",
    allergies: "",
    critical_conditions: "",
    emergency_contact_name: "",
    emergency_contact_phone: "",
    medicines: "",
  });
  const [loadingEmergency, setLoadingEmergency] = useState(false);
  const [savingEmergency, setSavingEmergency] = useState(false);
  const [emergencyMsg, setEmergencyMsg] = useState({ text: "", type: "" });
  const [qrToken, setQrToken] = useState("");
  const [generatingQr, setGeneratingQr] = useState(false);
  const [qrMsg, setQrMsg] = useState({ text: "", type: "" });

  const [doctorQrToken, setDoctorQrToken] = useState("");
  const [doctorQrExpiresAt, setDoctorQrExpiresAt] = useState(null);
  const [generatingDoctorQr, setGeneratingDoctorQr] = useState(false);
  const [doctorQrMsg, setDoctorQrMsg] = useState({ text: "", type: "" });

  const [labReports, setLabReports] = useState([]);
  const [activePanel, setActivePanel] = useState(null);

  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (!isLoggedIn || !userId) return;
    fetchRecords();
    fetchEmergencyProfile();
    fetchLabReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, isLoggedIn]);

  const fetchRecords = async () => {
    setLoadingRecords(true);
    setRecordsError("");
    try {
      const res = await authFetch(API_BASE + `/health/timeline/${userId}`);
      const data = await res.json();
      if (!res.ok) {
        setRecordsError(
          extractErrorMessage(data.detail, pick("Could not load records.", "रिकॉर्ड लोड नहीं हो सके।"))
        );
      } else {
        setRecords(data.timeline || []);
      }
    } catch {
      setRecordsError(pick("Unable to reach server.", "बैकएंड से कनेक्ट नहीं हो पा रहा।"));
    } finally {
      setLoadingRecords(false);
    }
  };

  const fetchLabReports = async () => {
    try {
      const res = await authFetch(LAB_ANALYSES_URL(userId));
      if (res.ok) {
        const data = await res.json();
        setLabReports(data.analyses || []);
      }
    } catch {
      // silent fallback
    }
  };

  const saveVital = async () => {
    if (!isLoggedIn) {
      setVitalMsg({ text: pick("Please log in first.", "कृपया पहले लॉगिन करें।"), type: "error" });
      return;
    }
    const hasValue =
      vitalForm.bp_systolic || vitalForm.blood_sugar || vitalForm.weight;
    if (!hasValue) {
      setVitalMsg({
        text: pick("Enter at least one reading.", "कम से कम एक मान दर्ज करें।"),
        type: "error",
      });
      return;
    }
    setSavingVital(true);
    setVitalMsg({ text: "", type: "" });

    try {
      const payload = {
        user_id: userId,
        vital_type: "general",
        value: parseFloat(vitalForm.weight || vitalForm.blood_sugar || vitalForm.bp_systolic),
        unit: vitalForm.weight ? "kg" : vitalForm.blood_sugar ? "mg/dL" : "mmHg",
        notes: vitalForm.notes || "",
        bp_systolic: vitalForm.bp_systolic ? parseFloat(vitalForm.bp_systolic) : null,
        bp_diastolic: vitalForm.bp_diastolic ? parseFloat(vitalForm.bp_diastolic) : null,
        blood_sugar: vitalForm.blood_sugar ? parseFloat(vitalForm.blood_sugar) : null,
        weight: vitalForm.weight ? parseFloat(vitalForm.weight) : null,
      };

      const res = await authFetch(API_BASE + "/health/vital", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setVitalMsg({
          text: extractErrorMessage(data.detail, pick("Save failed.", "सेव नहीं हो सका।")),
          type: "error",
        });
      } else {
        setVitalMsg({
          text: pick("Vital reading saved!", "वाइटल रिकॉर्ड सेव हो गया!"),
          type: "success",
        });
        setVitalForm({ bp_systolic: "", bp_diastolic: "", blood_sugar: "", weight: "", notes: "" });
        fetchRecords();
      }
    } catch {
      setVitalMsg({
        text: pick("Unable to reach server.", "बैकएंड से कनेक्ट नहीं हो पा रहा।"),
        type: "error",
      });
    } finally {
      setSavingVital(false);
    }
  };

  const confirmDelete = async (section, id) => {
    setDeleting(true);
    setDeleteError("");
    try {
      const url = DELETE_ENDPOINTS[section](userId, id);
      const res = await authFetch(url, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(extractErrorMessage(data.detail, pick("Delete failed.", "डिलीट नहीं हो सका।")));
        setDeleting(false);
        return;
      }
      if (section === "vital" || section === "prescription") {
        setRecords((prev) => prev.filter((r) => r._id !== id));
      } else if (section === "report") {
        setLabReports((prev) => prev.filter((r) => r._id !== id));
      }
      setDeleteConfirm(null);
    } catch {
      setDeleteError(pick("Unable to reach server.", "बैकएंड से कनेक्ट नहीं हो पा रहा।"));
    } finally {
      setDeleting(false);
    }
  };

  const cancelDelete = () => {
    setDeleteConfirm(null);
    setDeleteError("");
  };

  const DeleteConfirmRow = ({ section, id }) => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.5rem",
        marginTop: "0.5rem",
        padding: "0.5rem 0.75rem",
        background: "rgba(192,57,43,0.06)",
        borderRadius: "8px",
      }}
    >
      <span style={{ fontSize: "0.85rem" }}>
        {pick("Delete this record?", "क्या यह रिकॉर्ड डिलीट करना है?")}
      </span>
      <button
        type="button"
        className="ms-btn-secondary"
        style={{ padding: "0.3rem 0.7rem", fontSize: "0.8rem" }}
        onClick={() => confirmDelete(section, id)}
        disabled={deleting}
      >
        {deleting ? <LuLoader className="ms-lr-spin" size={13} /> : pick("Yes, delete", "हां, डिलीट करें")}
      </button>
      <button
        type="button"
        className="ms-btn-secondary"
        style={{ padding: "0.3rem 0.7rem", fontSize: "0.8rem" }}
        onClick={cancelDelete}
        disabled={deleting}
      >
        {pick("Cancel", "रद्द करें")}
      </button>
    </div>
  );

  const fetchEmergencyProfile = async () => {
    setLoadingEmergency(true);
    try {
      const res = await authFetch(API_BASE + `/health/emergency-profile/${userId}`);
      const data = await res.json();
      if (res.ok && data) {
        setEmergencyForm({
          name: data.name || "",
          blood_group: data.blood_group || "",
          allergies: data.allergies || "",
          critical_conditions: data.critical_conditions || "",
          emergency_contact_name: data.emergency_contact_name || "",
          emergency_contact_phone: data.emergency_contact_phone || "",
          medicines: data.medicines || "",
        });
        if (data.qr_token) {
          setQrToken(data.qr_token);
        }
      }
    } catch {
      // first-time user may not have a profile yet
    } finally {
      setLoadingEmergency(false);
    }
  };

  const saveEmergencyProfile = async () => {
    if (!isLoggedIn) {
      setEmergencyMsg({ text: pick("Please log in first.", "कृपया पहले लॉगिन करें।"), type: "error" });
      return;
    }
    if (!emergencyForm.name || !emergencyForm.blood_group) {
      setEmergencyMsg({
        text: pick("Name and blood group are required.", "नाम और ब्लड ग्रुप ज़रूरी हैं।"),
        type: "error",
      });
      return;
    }
    setSavingEmergency(true);
    setEmergencyMsg({ text: "", type: "" });

    try {
      const payload = {
        user_id: userId,
        name: emergencyForm.name,
        blood_group: emergencyForm.blood_group,
        allergies: emergencyForm.allergies,
        critical_conditions: emergencyForm.critical_conditions,
        emergency_contact_name: emergencyForm.emergency_contact_name,
        emergency_contact_phone: emergencyForm.emergency_contact_phone,
        medicines: emergencyForm.medicines,
      };

      const res = await authFetch(API_BASE + "/health/emergency-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setEmergencyMsg({
          text: extractErrorMessage(data.detail, pick("Save failed.", "सेव नहीं हो सका।")),
          type: "error",
        });
      } else {
        setEmergencyMsg({
          text: pick("Emergency profile saved!", "इमरजेंसी प्रोफ़ाइल सेव हो गया!"),
          type: "success",
        });
      }
    } catch {
      setEmergencyMsg({
        text: pick("Unable to reach server.", "बैकएंड से कनेक्ट नहीं हो पा रहा।"),
        type: "error",
      });
    } finally {
      setSavingEmergency(false);
    }
  };

  const generateQr = async () => {
    if (!isLoggedIn) return;
    setGeneratingQr(true);
    setQrMsg({ text: "", type: "" });
    try {
      const res = await authFetch(API_BASE + `/health/generate-qr/${userId}`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setQrMsg({
          text: extractErrorMessage(data.detail, pick("QR generation failed.", "QR नहीं बन सका।")),
          type: "error",
        });
      } else {
        setQrToken(data.token || data.qr_token || "");
        setQrMsg({
          text: pick("QR ready! Save, print, or share this screenshot.", "QR तैयार है! आप इसे सेव या प्रिंट कर सकते हैं।"),
          type: "success",
        });
      }
    } catch {
      setQrMsg({
        text: pick("Unable to reach server.", "बैकएंड से कनेक्ट नहीं हो पा रहा।"),
        type: "error",
      });
    } finally {
      setGeneratingQr(false);
    }
  };

  const generateDoctorQr = async () => {
    if (!isLoggedIn) return;
    setGeneratingDoctorQr(true);
    setDoctorQrMsg({ text: "", type: "" });
    try {
      const res = await authFetch(API_BASE + `/health/doctor-qr/${userId}`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setDoctorQrMsg({
          text: extractErrorMessage(data.detail, pick("QR generation failed.", "QR नहीं बन सका।")),
          type: "error",
        });
      } else {
        const hrs = data.expires_in_hours || 24;
        setDoctorQrToken(data.token || "");
        setDoctorQrExpiresAt(new Date(Date.now() + hrs * 60 * 60 * 1000));
        setDoctorQrMsg({
          text: pick(
            `Doctor Visit QR ready! Valid for the next ${hrs} hours.`,
            `डॉक्टर विज़िट QR तैयार है! अगले ${hrs} घंटों तक मान्य है।`
          ),
          type: "success",
        });
      }
    } catch {
      setDoctorQrMsg({
        text: pick("Unable to reach server.", "बैकएंड से कनेक्ट नहीं हो पा रहा।"),
        type: "error",
      });
    } finally {
      setGeneratingDoctorQr(false);
    }
  };

  const emergencyUrl = qrToken ? `${window.location.origin}/emergency/${qrToken}` : "";
  const doctorVisitUrl = doctorQrToken ? `${window.location.origin}/doctor-visit/${doctorQrToken}` : "";

  const formatDate = (dateStr) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  };

  const formatDateTime = (date) => {
    if (!date) return "";
    return date.toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const typeLabel = (type) => {
    if (type === "vital") return { label: pick("Vitals", "वाइटल्स"), color: "green" };
    if (type === "prescription") return { label: pick("Prescription", "पर्चा"), color: "gold" };
    if (type === "symptom") return { label: pick("Symptom", "लक्षण"), color: "gold" };
    return { label: type, color: "gold" };
  };

  const vitalRecords = records
    .filter((r) => r.type === "vital")
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  const prescriptionRecords = records
    .filter((r) => r.type === "prescription")
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  const latestVitals = vitalRecords[0]?.data || {};

  const allergyList = emergencyForm.allergies
    ? emergencyForm.allergies.split(",").map((s) => s.trim()).filter(Boolean)
    : [];
  const conditionList = emergencyForm.critical_conditions
    ? emergencyForm.critical_conditions.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  const counts = {
    vitals: vitalRecords.length,
    medications: prescriptionRecords.length,
    reports: labReports.length,
    allergies: allergyList.length,
    medicalHistory: records.length,
  };

  const closePanel = () => {
    setActivePanel(null);
    setDeleteConfirm(null);
    setDeleteError("");
  };
  const PanelIcon = activePanel ? PANEL_META[activePanel].icon : null;

  return (
    <Layout>
      <div className="ms-health-page">
        <div className="ms-page-header">
          <h1 className="ms-page-title">{pick("Health Records & QR Vault", "हेल्थ रिकॉर्ड और QR वॉल्ट")}</h1>
          <p className="ms-page-subtitle">
            {pick(
              "Open your personal health vault — vitals, prescriptions, lab reports, allergies, and QR sharing in one place.",
              "अपना हेल्थ वॉल्ट खोलें — वाइटल्स, दवाएं, लैब रिपोर्ट्स, एलर्जी और QR शेयरिंग एक ही जगह।"
            )}
          </p>
        </div>

        {!isLoggedIn ? (
          <div className="ms-health-login-notice">
            {pick("Please", "अपने हेल्थ रिकॉर्ड देखने के लिए कृपया")}{" "}
            <Link to="/auth">{pick("log in", "लॉगिन करें")}</Link>{" "}
            {pick("to view and manage your health vault.", "।")}
          </div>
        ) : (
          <>
            <div className="ms-health-hero">
              <HealthVault counts={counts} activeKey={activePanel} onOpen={setActivePanel} />

              {/* Emergency Medical ID + QR */}
              <div className="ms-card ms-health-emergency-card">
                <div className="ms-health-card-head">
                  <span className="ms-health-card-badge-icon ms-health-card-badge-icon--emergency">
                    <LuHeartPulse size={18} />
                  </span>
                  <h2 className="ms-health-section-title">
                    {pick("Emergency Medical ID", "आपातकालीन मेडिकल आईडी")}
                  </h2>
                </div>
                <p className="ms-page-subtitle" style={{ marginBottom: "0.4rem" }}>
                  {pick(
                    "Scanning this QR displays your critical details without requiring login.",
                    "यह QR स्कैन करने पर आपकी ज़रूरी मेडिकल जानकारी बिना लॉगिन दिखाई देगी।"
                  )}
                </p>

                {loadingEmergency ? (
                  <div className="ms-health-loading">
                    <div className="ms-spinner" />
                    <p>{pick("Loading profile...", "प्रोफ़ाइल लोड हो रहा है...")}</p>
                  </div>
                ) : (
                  <>
                    <QrScannerFrame
                      qrToken={qrToken}
                      qrUrl={emergencyUrl}
                      variant="emergency"
                      emblem={LuHeartPulse}
                      emptyLabel={pick("Ready to generate emergency QR", "इमरजेंसी QR बनाने के लिए तैयार")}
                      readyLabel={pick("Active • Instant Scan", "सक्रिय • तुरंत स्कैन")}
                    />

                    <div className="ms-health-quick-info">
                      <div>
                        <span className="ms-label">{pick("Blood Group", "ब्लड ग्रुप")}</span>
                        <p className="ms-health-quick-value">{emergencyForm.blood_group || "-"}</p>
                      </div>
                      <div>
                        <span className="ms-label">{pick("Emergency Contact", "आपातकालीन संपर्क")}</span>
                        <p className="ms-health-quick-value">
                          {emergencyForm.emergency_contact_name || "-"}
                          {emergencyForm.emergency_contact_phone && (
                            <span className="ms-health-quick-phone">
                              📞 {emergencyForm.emergency_contact_phone}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    {qrMsg.text && (
                      <p className={`ms-health-msg ms-health-msg--${qrMsg.type}`}>{qrMsg.text}</p>
                    )}

                    <button
                      type="button"
                      className="ms-btn-primary"
                      onClick={generateQr}
                      disabled={generatingQr}
                      style={{ width: "100%", borderRadius: "999px" }}
                    >
                      <LuSparkles size={14} />{" "}
                      {generatingQr
                        ? pick("Generating...", "बन रहा है...")
                        : qrToken
                        ? pick("Re-generate Emergency QR", "QR दोबारा बनाएं")
                        : pick("Generate Emergency QR", "इमरजेंसी QR बनाएं")}
                    </button>

                    <details className="ms-health-edit-details">
                      <summary>{pick("Edit emergency profile", "इमरजेंसी प्रोफ़ाइल संपादित करें")}</summary>
                      <div className="ms-health-form" style={{ marginTop: "0.9rem" }}>
                        <div className="ms-health-form-row">
                          <div className="ms-field">
                            <label className="ms-label">{pick("Full Name", "नाम")}</label>
                            <input
                              className="ms-input"
                              placeholder={pick("Your full name", "आपका नाम")}
                              value={emergencyForm.name}
                              onChange={(e) => setEmergencyForm({ ...emergencyForm, name: e.target.value })}
                            />
                          </div>
                          <div className="ms-field">
                            <label className="ms-label">{pick("Blood Group", "ब्लड ग्रुप")}</label>
                            <input
                              className="ms-input"
                              placeholder="O+"
                              value={emergencyForm.blood_group}
                              onChange={(e) => setEmergencyForm({ ...emergencyForm, blood_group: e.target.value })}
                            />
                          </div>
                        </div>

                        <div className="ms-field">
                          <label className="ms-label">
                            {pick("Allergies (comma separated)", "एलर्जी (कॉमा से अलग लिखें)")}
                          </label>
                          <input
                            className="ms-input"
                            placeholder="Penicillin, Peanuts"
                            value={emergencyForm.allergies}
                            onChange={(e) => setEmergencyForm({ ...emergencyForm, allergies: e.target.value })}
                          />
                        </div>

                        <div className="ms-field">
                          <label className="ms-label">
                            {pick("Critical Conditions (if any)", "गंभीर बीमारियां (यदि हों)")}
                          </label>
                          <input
                            className="ms-input"
                            placeholder="Diabetes, Asthma"
                            value={emergencyForm.critical_conditions}
                            onChange={(e) => setEmergencyForm({ ...emergencyForm, critical_conditions: e.target.value })}
                          />
                        </div>

                        <div className="ms-field">
                          <label className="ms-label">{pick("Current Medicines", "वर्तमान दवाएं")}</label>
                          <input
                            className="ms-input"
                            placeholder="Metformin 500mg"
                            value={emergencyForm.medicines}
                            onChange={(e) => setEmergencyForm({ ...emergencyForm, medicines: e.target.value })}
                          />
                        </div>

                        <div className="ms-health-form-row">
                          <div className="ms-field">
                            <label className="ms-label">{pick("Contact Name", "संपर्क व्यक्ति का नाम")}</label>
                            <input
                              className="ms-input"
                              placeholder={pick("Family member / Spouse", "परिवार के सदस्य का नाम")}
                              value={emergencyForm.emergency_contact_name}
                              onChange={(e) =>
                                setEmergencyForm({ ...emergencyForm, emergency_contact_name: e.target.value })
                              }
                            />
                          </div>
                          <div className="ms-field">
                            <label className="ms-label">{pick("Contact Phone", "संपर्क फोन नंबर")}</label>
                            <input
                              className="ms-input"
                              placeholder="9876543210"
                              value={emergencyForm.emergency_contact_phone}
                              onChange={(e) =>
                                setEmergencyForm({ ...emergencyForm, emergency_contact_phone: e.target.value })
                              }
                            />
                          </div>
                        </div>

                        {emergencyMsg.text && (
                          <p className={`ms-health-msg ms-health-msg--${emergencyMsg.type}`}>{emergencyMsg.text}</p>
                        )}

                        <button
                          type="button"
                          className="ms-btn-primary"
                          onClick={saveEmergencyProfile}
                          disabled={savingEmergency}
                        >
                          {savingEmergency
                            ? pick("Saving...", "सेव हो रहा है...")
                            : pick("Save Emergency Profile", "इमरजेंसी प्रोफ़ाइल सेव करें")}
                        </button>
                      </div>
                    </details>
                  </>
                )}
              </div>

              {/* Doctor Visit QR */}
              <div className="ms-card ms-health-emergency-card">
                <div className="ms-health-card-head">
                  <span className="ms-health-card-badge-icon">
                    <LuQrCode size={18} />
                  </span>
                  <h2 className="ms-health-section-title">{pick("Doctor Visit QR", "डॉक्टर विज़िट QR")}</h2>
                </div>
                <p className="ms-page-subtitle" style={{ marginBottom: "0.4rem" }}>
                  {pick(
                    "Generate a temporary 24-hour QR sharing your clinical summary, saved lab reports, trends, and prescriptions without requiring login.",
                    "अगली डॉक्टर विज़िट के लिए 24 घंटे का अस्थायी QR बनाएं — लैब रिपोर्ट, ट्रेंड और पर्चे बिना लॉगिन के साझा होंगे।"
                  )}
                </p>

                <QrScannerFrame
                  qrToken={doctorQrToken}
                  qrUrl={doctorVisitUrl}
                  variant="doctor"
                  emblem={LuQrCode}
                  emptyLabel={pick("Ready for 24-hour clinic share", "24 घंटे के क्लिनिक शेयर के लिए तैयार")}
                  readyLabel={pick("24h Clinical Pass", "24 घंटे का क्लिनिक पास")}
                />

                {doctorQrExpiresAt && (
                  <p className="ms-health-quick-value" style={{ textAlign: "center", marginBottom: "0.4rem" }}>
                    {pick("Valid until", "मान्य समय:")} {formatDateTime(doctorQrExpiresAt)}
                  </p>
                )}

                {doctorQrMsg.text && (
                  <p className={`ms-health-msg ms-health-msg--${doctorQrMsg.type}`}>{doctorQrMsg.text}</p>
                )}

                <button
                  type="button"
                  className="ms-btn-primary"
                  onClick={generateDoctorQr}
                  disabled={generatingDoctorQr}
                  style={{ width: "100%", borderRadius: "999px" }}
                >
                  <LuSparkles size={14} />{" "}
                  {generatingDoctorQr
                    ? pick("Generating...", "बन रहा है...")
                    : doctorQrToken
                    ? pick("Generate Fresh QR", "नया QR बनाएं")
                    : pick("Generate Doctor Visit QR", "डॉक्टर विज़िट QR बनाएं")}
                </button>
              </div>
            </div>

            {/* ── Vault drawer panel ── */}
            <AnimatePresence>
              {activePanel && (
                <>
                  <MotionDiv
                    className="ms-drawer-backdrop"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={closePanel}
                  />
                  <MotionDiv
                    className="ms-drawer-panel"
                    initial={{ x: "100%" }}
                    animate={{ x: 0 }}
                    exit={{ x: "100%" }}
                    transition={{ type: "spring", stiffness: 320, damping: 34 }}
                  >
                    <div className="ms-drawer-header">
                      <h2>
                        {PanelIcon && <PanelIcon size={20} />}
                        {PANEL_META[activePanel].title}
                      </h2>
                      <button type="button" className="ms-drawer-close" onClick={closePanel} aria-label="Close">
                        <LuX size={20} />
                      </button>
                    </div>

                    <div className="ms-drawer-body">
                      {deleteError && <p className="ms-health-error">{deleteError}</p>}

                      {/* ── VITALS ── */}
                      {activePanel === "vitals" && (
                        <>
                          <div className="ms-vitals-row">
                            <div className="ms-vital-chip">
                              <span className="ms-vital-label">{pick("Blood Pressure", "ब्लड प्रेशर")}</span>
                              <span className="ms-vital-value">
                                {latestVitals.bp_systolic && latestVitals.bp_diastolic
                                  ? `${latestVitals.bp_systolic}/${latestVitals.bp_diastolic}`
                                  : "-"}
                              </span>
                              <span className="ms-vital-unit">mmHg</span>
                            </div>
                            <div className="ms-vital-chip">
                              <span className="ms-vital-label">{pick("Blood Sugar", "ब्लड शुगर")}</span>
                              <span className="ms-vital-value">{latestVitals.blood_sugar || "-"}</span>
                              <span className="ms-vital-unit">mg/dL</span>
                            </div>
                            <div className="ms-vital-chip">
                              <span className="ms-vital-label">{pick("Weight", "वज़न")}</span>
                              <span className="ms-vital-value">{latestVitals.weight || "-"}</span>
                              <span className="ms-vital-unit">kg</span>
                            </div>
                          </div>

                          <div className="ms-card">
                            <h3 className="ms-health-section-title">{pick("Add Vital", "नया वाइटल जोड़ें")}</h3>
                            <div className="ms-health-form">
                              <div className="ms-health-form-row">
                                <div className="ms-field">
                                  <label className="ms-label">{pick("BP Systolic", "बीपी सिस्टोलिक")}</label>
                                  <input
                                    className="ms-input"
                                    placeholder="120"
                                    value={vitalForm.bp_systolic}
                                    onChange={(e) => setVitalForm({ ...vitalForm, bp_systolic: e.target.value })}
                                  />
                                </div>
                                <div className="ms-field">
                                  <label className="ms-label">{pick("BP Diastolic", "बीपी डायस्टोलिक")}</label>
                                  <input
                                    className="ms-input"
                                    placeholder="80"
                                    value={vitalForm.bp_diastolic}
                                    onChange={(e) => setVitalForm({ ...vitalForm, bp_diastolic: e.target.value })}
                                  />
                                </div>
                              </div>
                              <div className="ms-health-form-row">
                                <div className="ms-field">
                                  <label className="ms-label">{pick("Blood Sugar (mg/dL)", "ब्लड शुगर (mg/dL)")}</label>
                                  <input
                                    className="ms-input"
                                    placeholder="90"
                                    value={vitalForm.blood_sugar}
                                    onChange={(e) => setVitalForm({ ...vitalForm, blood_sugar: e.target.value })}
                                  />
                                </div>
                                <div className="ms-field">
                                  <label className="ms-label">{pick("Weight (kg)", "वज़न (kg)")}</label>
                                  <input
                                    className="ms-input"
                                    placeholder="65"
                                    value={vitalForm.weight}
                                    onChange={(e) => setVitalForm({ ...vitalForm, weight: e.target.value })}
                                  />
                                </div>
                              </div>
                              <div className="ms-field">
                                <label className="ms-label">{pick("Notes (optional)", "नोट्स (वैकल्पिक)")}</label>
                                <textarea
                                  className="ms-textarea"
                                  placeholder={pick("Any additional context...", "कोई अतिरिक्त जानकारी लिखें...")}
                                  rows={2}
                                  value={vitalForm.notes}
                                  onChange={(e) => setVitalForm({ ...vitalForm, notes: e.target.value })}
                                />
                              </div>

                              {vitalMsg.text && (
                                <p className={`ms-health-msg ms-health-msg--${vitalMsg.type}`}>{vitalMsg.text}</p>
                              )}

                              <button
                                type="button"
                                className="ms-btn-primary"
                                onClick={saveVital}
                                disabled={savingVital}
                              >
                                {savingVital
                                  ? pick("Saving...", "सेव हो रहा है...")
                                  : pick("Save Vital", "वाइटल सेव करें")}
                              </button>
                            </div>
                          </div>

                          {loadingRecords && (
                            <div className="ms-health-loading">
                              <div className="ms-spinner" />
                              <p>{pick("Loading records...", "रिकॉर्ड लोड हो रहे हैं...")}</p>
                            </div>
                          )}
                          {recordsError && !loadingRecords && <p className="ms-health-error">{recordsError}</p>}

                          {!loadingRecords && vitalRecords.length === 0 ? (
                            <div className="ms-empty-state">
                              <div className="ms-empty-state-icon">📂</div>
                              <p>{pick("No vital records saved yet.", "अभी कोई वाइटल रिकॉर्ड सेव नहीं है।")}</p>
                            </div>
                          ) : (
                            vitalRecords.map((r, i) => (
                              <div key={r._id || i} className="ms-drawer-list-item">
                                <div className="ms-timeline-top">
                                  <span className="ms-badge ms-badge--green">{pick("Vitals", "वाइटल्स")}</span>
                                  <span className="ms-timeline-date">{formatDate(r.date)}</span>
                                  <span
                                    role="button"
                                    tabIndex={0}
                                    title={pick("Delete", "डिलीट")}
                                    style={{ marginLeft: "auto", cursor: "pointer", opacity: 0.7 }}
                                    onClick={() => setDeleteConfirm({ section: "vital", id: r._id })}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" || e.key === " ") setDeleteConfirm({ section: "vital", id: r._id });
                                    }}
                                  >
                                    <LuTrash2 size={15} />
                                  </span>
                                </div>
                                <div className="ms-timeline-vitals">
                                  {r.data?.bp_systolic && <span>BP: {r.data.bp_systolic}/{r.data.bp_diastolic} mmHg</span>}
                                  {r.data?.blood_sugar && <span>Sugar: {r.data.blood_sugar} mg/dL</span>}
                                  {r.data?.weight && <span>Weight: {r.data.weight} kg</span>}
                                </div>
                                {r.data?.notes && <p className="ms-timeline-notes">📝 {r.data.notes}</p>}
                                {deleteConfirm?.section === "vital" && deleteConfirm.id === r._id && (
                                  <DeleteConfirmRow section="vital" id={r._id} />
                                )}
                              </div>
                            ))
                          )}
                        </>
                      )}

                      {/* ── MEDICATIONS ── */}
                      {activePanel === "medications" && (
                        <>
                          {prescriptionRecords.length === 0 ? (
                            <div className="ms-empty-state">
                              <div className="ms-empty-state-icon">💊</div>
                              <p>{pick("No saved prescription records yet.", "अभी कोई सेव पर्चा रिकॉर्ड नहीं है।")}</p>
                              <p style={{ fontSize: "0.85rem", marginTop: "0.5rem" }}>
                                {pick("Upload a prescription from the ", "शुरू करने के लिए ")}{" "}
                                <Link to="/find-medicine">{pick("Find & Safety", "दवा और सुरक्षा")}</Link>{" "}
                                {pick("page to save it here.", "पेज से पर्चा स्कैन करें।")}
                              </p>
                            </div>
                          ) : (
                            prescriptionRecords.map((r, i) => (
                              <div key={r._id || i} className="ms-drawer-list-item">
                                <div className="ms-timeline-top">
                                  <span className="ms-badge ms-badge--gold">{pick("Prescription", "पर्चा")}</span>
                                  <span className="ms-timeline-date">{formatDate(r.date)}</span>
                                  <span
                                    role="button"
                                    tabIndex={0}
                                    title={pick("Delete", "डिलीट")}
                                    style={{ marginLeft: "auto", cursor: "pointer", opacity: 0.7 }}
                                    onClick={() => setDeleteConfirm({ section: "prescription", id: r._id })}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" || e.key === " ") setDeleteConfirm({ section: "prescription", id: r._id });
                                    }}
                                  >
                                    <LuTrash2 size={15} />
                                  </span>
                                </div>
                                {r.data?.summary && <p className="ms-timeline-summary">{r.data.summary}</p>}
                                {r.data?.notes && <p className="ms-timeline-notes">📝 {r.data.notes}</p>}
                                {deleteConfirm?.section === "prescription" && deleteConfirm.id === r._id && (
                                  <DeleteConfirmRow section="prescription" id={r._id} />
                                )}
                              </div>
                            ))
                          )}
                        </>
                      )}

                      {/* ── REPORTS ── */}
                      {activePanel === "reports" && (
                        <>
                          {labReports.length === 0 ? (
                            <div className="ms-empty-state">
                              <div className="ms-empty-state-icon">📄</div>
                              <p>{pick("No saved lab report analyses yet.", "अभी कोई लैब रिपोर्ट विश्लेषण सेव नहीं है।")}</p>
                              <p style={{ fontSize: "0.85rem", marginTop: "0.5rem" }}>
                                {pick("Analyze a report on the ", "रिपोर्ट जोड़ने के लिए ")}{" "}
                                <Link to="/lab-report">{pick("Lab Report", "लैब रिपोर्ट")}</Link>{" "}
                                {pick("page and save it.", "पेज खोलें।")}
                              </p>
                            </div>
                          ) : (
                            labReports.map((r, i) => (
                              <div key={r._id || i} className="ms-drawer-list-item">
                                <div className="ms-timeline-top">
                                  <span className="ms-badge ms-badge--gold">{r.report_type || "Report"}</span>
                                  <span className="ms-timeline-date">{formatDate(r.date)}</span>
                                  <span
                                    role="button"
                                    tabIndex={0}
                                    title={pick("Delete", "डिलीट")}
                                    style={{ marginLeft: "auto", cursor: "pointer", opacity: 0.7 }}
                                    onClick={() => setDeleteConfirm({ section: "report", id: r._id })}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" || e.key === " ") setDeleteConfirm({ section: "report", id: r._id });
                                    }}
                                  >
                                    <LuTrash2 size={15} />
                                  </span>
                                </div>
                                {r.overall_summary && <p className="ms-timeline-summary">{r.overall_summary}</p>}
                                {deleteConfirm?.section === "report" && deleteConfirm.id === r._id && (
                                  <DeleteConfirmRow section="report" id={r._id} />
                                )}
                              </div>
                            ))
                          )}
                        </>
                      )}

                      {/* ── ALLERGIES ── */}
                      {activePanel === "allergies" && (
                        <>
                          {allergyList.length === 0 ? (
                            <div className="ms-empty-state">
                              <div className="ms-empty-state-icon">⚠️</div>
                              <p>{pick("No allergies recorded yet.", "कोई एलर्जी दर्ज नहीं है।")}</p>
                              <p style={{ fontSize: "0.85rem", marginTop: "0.5rem" }}>
                                {pick(
                                  'Add allergies via "Edit emergency profile" on this page.',
                                  'आप "इमरजेंसी प्रोफ़ाइल संपादित करें" से एलर्जी जोड़ सकते हैं।'
                                )}
                              </p>
                            </div>
                          ) : (
                            <div className="ms-chip-row">
                              {allergyList.map((a, i) => (
                                <span key={i} className="ms-chip">{a}</span>
                              ))}
                            </div>
                          )}
                        </>
                      )}

                      {/* ── MEDICAL HISTORY (combined timeline) ── */}
                      {activePanel === "medicalHistory" && (
                        <>
                          {conditionList.length > 0 && (
                            <div>
                              <h3 className="ms-health-section-title" style={{ fontSize: "1rem" }}>
                                {pick("Critical Conditions", "गंभीर बीमारियां")}
                              </h3>
                              <div className="ms-chip-row">
                                {conditionList.map((c, i) => (
                                  <span key={i} className="ms-chip">{c}</span>
                                ))}
                              </div>
                            </div>
                          )}

                          {loadingRecords && (
                            <div className="ms-health-loading">
                              <div className="ms-spinner" />
                              <p>{pick("Loading records...", "रिकॉर्ड लोड हो रहे हैं...")}</p>
                            </div>
                          )}
                          {recordsError && !loadingRecords && <p className="ms-health-error">{recordsError}</p>}

                          {!loadingRecords && records.length === 0 && !recordsError && (
                            <div className="ms-empty-state">
                              <div className="ms-empty-state-icon">📂</div>
                              <p>{pick("No records found yet.", "अभी कोई रिकॉर्ड नहीं मिला।")}</p>
                            </div>
                          )}

                          {records.length > 0 && (
                            <div className="ms-timeline-list">
                              {[...records]
                                .sort((a, b) => new Date(b.date) - new Date(a.date))
                                .map((r, i) => {
                                  const { label, color } = typeLabel(r.type);
                                  return (
                                    <div key={r._id || i} className="ms-timeline-item">
                                      <div className="ms-timeline-dot" />
                                      <div className="ms-timeline-content">
                                        <div className="ms-timeline-top">
                                          <span className={`ms-badge ms-badge--${color}`}>{label}</span>
                                          <span className="ms-timeline-date">{formatDate(r.date)}</span>
                                        </div>
                                        {r.type === "vital" && r.data && (
                                          <div className="ms-timeline-vitals">
                                            {r.data.bp_systolic && <span>BP: {r.data.bp_systolic}/{r.data.bp_diastolic} mmHg</span>}
                                            {r.data.blood_sugar && <span>Sugar: {r.data.blood_sugar} mg/dL</span>}
                                            {r.data.weight && <span>Weight: {r.data.weight} kg</span>}
                                          </div>
                                        )}
                                        {r.type !== "vital" && r.data?.summary && (
                                          <p className="ms-timeline-summary">{r.data.summary}</p>
                                        )}
                                        {r.data?.notes && <p className="ms-timeline-notes">📝 {r.data.notes}</p>}
                                      </div>
                                    </div>
                                  );
                                })}
                            </div>
                          )}
                          <p style={{ fontSize: "0.78rem", opacity: 0.65, marginTop: "0.75rem" }}>
                            {pick(
                              "This is a combined timeline. Delete individual records from the Vitals or Medications drawers.",
                              "यह एक संयुक्त टाइमलाइन है। किसी रिकॉर्ड को डिलीट करने के लिए वाइटल्स या दवाएं सेक्शन खोलें।"
                            )}
                          </p>
                        </>
                      )}
                    </div>
                  </MotionDiv>
                </>
              )}
            </AnimatePresence>
          </>
        )}
      </div>
    </Layout>
  );
}
