import { API_BASE } from "../config";
import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { LanguageToggle } from "../components/Layout";
import { useLang } from "../context/LanguageContext";
import "./DoctorVisitView.css";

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

export default function DoctorVisitView() {
  const { token } = useParams();
  const { pick } = useLang();

  const [snapshot, setSnapshot] = useState(null);
  const [generatedAt, setGeneratedAt] = useState(null);
  const [expiresAt, setExpiresAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    fetchSnapshot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const fetchSnapshot = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(API_BASE + `/health/doctor-qr/${token}`);
      const data = await res.json();
      if (!res.ok) {
        setError(
          extractErrorMessage(
            data.detail,
            pick("This QR code is invalid or expired.", "यह QR कोड अमान्य है या समाप्त हो गया है।")
          )
        );
      } else {
        setSnapshot(data.snapshot || {});
        setGeneratedAt(data.generated_at);
        setExpiresAt(data.expires_at);
      }
    } catch {
      setError(pick("Unable to reach server.", "बैकएंड से कनेक्ट नहीं हो पा रहा।"));
    } finally {
      setLoading(false);
    }
  };

  const formatDateTime = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    return d.toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const clinicalSummary = snapshot?.clinical_summary || {};
  const labReports = snapshot?.lab_reports || [];
  const trends = snapshot?.trends || [];
  const prescriptions = snapshot?.prescriptions || [];

  return (
    <div className="ms-dv-page">
      <div className="ms-dv-card">
        <div
          className="ms-dv-header"
          style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem" }}
        >
          <span className="ms-dv-badge">{pick("DOCTOR VISIT SUMMARY", "डॉक्टर विज़िट सारांश")}</span>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            {expiresAt && (
              <span className="ms-dv-expiry">
                {pick("Valid until", "मान्य")} {formatDateTime(expiresAt)}
              </span>
            )}
            <LanguageToggle compact />
          </div>
        </div>

        {loading && (
          <div className="ms-dv-loading">
            <div className="ms-dv-spinner" />
            <p>{pick("Loading clinical summary...", "सारांश लोड हो रहा है...")}</p>
          </div>
        )}

        {!loading && error && (
          <div className="ms-dv-error">
            <p>{error}</p>
          </div>
        )}

        {!loading && !error && snapshot && (
          <div className="ms-dv-body">
            <section className="ms-dv-section ms-dv-summary-section">
              <span className="ms-dv-label">{pick("Clinical Summary", "क्लिनिकल सारांश")}</span>
              <p className="ms-dv-summary-text">
                {clinicalSummary.clinical_summary || pick("No summary available.", "कोई सारांश उपलब्ध नहीं है।")}
              </p>

              {clinicalSummary.key_flags && clinicalSummary.key_flags.length > 0 && (
                <div className="ms-dv-flags">
                  {clinicalSummary.key_flags.map((f, i) => (
                    <span key={i} className="ms-dv-flag-chip">{f}</span>
                  ))}
                </div>
              )}

              {clinicalSummary.active_medicines_note && (
                <p className="ms-dv-meds-note">{clinicalSummary.active_medicines_note}</p>
              )}
            </section>

            <section className="ms-dv-section">
              <span className="ms-dv-label">
                {pick(`Saved Lab Reports (${labReports.length})`, `सेव लैब रिपोर्ट्स (${labReports.length})`)}
              </span>
              {labReports.length === 0 ? (
                <p className="ms-dv-empty-line">{pick("No saved lab reports.", "कोई सेव लैब रिपोर्ट नहीं है।")}</p>
              ) : (
                <div className="ms-dv-list">
                  {labReports.map((r, i) => (
                    <div key={r._id || i} className="ms-dv-list-item">
                      <div className="ms-dv-list-item-top">
                        <span className="ms-dv-report-type">{r.report_type || "Unknown"}</span>
                        <span className="ms-dv-date">{(r.date || "").slice(0, 10)}</span>
                      </div>
                      <div className="ms-dv-test-row">
                        {(r.tests || []).map((t, ti) => (
                          <span
                            key={ti}
                            className={`ms-dv-test-chip ${
                              t.status && t.status !== "Normal" ? "ms-dv-test-chip--flag" : ""
                            }`}
                          >
                            {t.test_name}: {t.value}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="ms-dv-section">
              <span className="ms-dv-label">
                {pick(`Trends (${trends.length})`, `टेस्ट ट्रेंड्स (${trends.length})`)}
              </span>
              {trends.length === 0 ? (
                <p className="ms-dv-empty-line">
                  {pick("No test has 2+ saved data points yet.", "अभी किसी टेस्ट के 2+ रिकॉर्ड नहीं हैं।")}
                </p>
              ) : (
                <div className="ms-dv-list">
                  {trends.map((tr, i) => (
                    <div key={i} className="ms-dv-list-item">
                      <div className="ms-dv-list-item-top">
                        <span className="ms-dv-report-type">{tr.test_name}</span>
                        <span className={`ms-dv-trend-dir ms-dv-trend-dir--${tr.trend_direction || "stable"}`}>
                          {tr.trend_direction === "up" ? "↑" : tr.trend_direction === "down" ? "↓" : "→"}
                        </span>
                      </div>
                      <p className="ms-dv-trend-points">
                        {(tr.points || [])
                          .map((p) => `${(p.date || "").slice(0, 10)}: ${p.value}`)
                          .join("  →  ")}
                      </p>
                      {(tr.annotations || []).length > 0 && (
                        <p className="ms-dv-trend-annotation">
                          {tr.annotations
                            .map((a) => `${a.medicine_name} since ${(a.start_date || "").slice(0, 10)}`)
                            .join(", ")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="ms-dv-section">
              <span className="ms-dv-label">
                {pick(`Saved Prescriptions (${prescriptions.length})`, `सेव पर्चे (${prescriptions.length})`)}
              </span>
              {prescriptions.length === 0 ? (
                <p className="ms-dv-empty-line">
                  {pick("No saved prescriptions.", "कोई सेव पर्चा नहीं है।")}
                </p>
              ) : (
                <div className="ms-dv-list">
                  {prescriptions.map((rx, i) => (
                    <div key={rx._id || i} className="ms-dv-list-item">
                      <div className="ms-dv-list-item-top">
                        <span className="ms-dv-report-type">
                          {(rx.medicines || []).join(", ") || "—"}
                        </span>
                        <span className="ms-dv-date">{(rx.date || "").slice(0, 10)}</span>
                      </div>
                      {rx.doctor_notes && <p className="ms-dv-rx-notes">{rx.doctor_notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <p className="ms-dv-disclaimer">
              {clinicalSummary.disclaimer ||
                pick(
                  "This summary is generated from the patient's own saved app data and does not replace clinical judgment.",
                  "यह सारांश मरीज़ के सेव किए गए डेटा से बना है — यह डॉक्टर के निर्णय का विकल्प नहीं है।"
                )}
            </p>

            {generatedAt && (
              <p className="ms-dv-generated-note">
                {pick("Generated", "तैयार समय")} {formatDateTime(generatedAt)}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
