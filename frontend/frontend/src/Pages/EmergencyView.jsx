import { API_BASE } from "../config";
import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { LanguageToggle } from "../components/Layout";
import { useLang } from "../context/LanguageContext";
import "./EmergencyView.css";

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

export default function EmergencyView() {
  const { token } = useParams();
  const { pick } = useLang();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    fetchProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const fetchProfile = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(API_BASE + `/health/qr/${token}`);
      const data = await res.json();
      if (!res.ok) {
        setError(
          extractErrorMessage(
            data.detail,
            pick("This QR code is invalid or expired.", "यह QR कोड अमान्य है या समाप्त हो गया है।")
          )
        );
      } else {
        setProfile(data);
      }
    } catch {
      setError(pick("Unable to reach server.", "बैकएंड से कनेक्ट नहीं हो पा रहा।"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ms-ev-page">
      <div className="ms-ev-card">
        <div
          className="ms-ev-header"
          style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}
        >
          <span className="ms-ev-badge">{pick("EMERGENCY MEDICAL ID", "आपातकालीन मेडिकल पहचान")}</span>
          <LanguageToggle compact />
        </div>

        {loading && (
          <div className="ms-ev-loading">
            <div className="ms-ev-spinner" />
            <p>{pick("Loading emergency profile...", "प्रोफ़ाइल लोड हो रहा है...")}</p>
          </div>
        )}

        {!loading && error && (
          <div className="ms-ev-error">
            <p>{error}</p>
          </div>
        )}

        {!loading && !error && profile && (
          <div className="ms-ev-body">
            <div className="ms-ev-name-row">
              <h1 className="ms-ev-name">{profile.name || "—"}</h1>
              <span className="ms-ev-bloodgroup">{profile.blood_group || "—"}</span>
            </div>

            {profile.critical_conditions && (
              <div className="ms-ev-section ms-ev-critical">
                <span className="ms-ev-label">{pick("Critical Conditions", "गंभीर बीमारियां")}</span>
                <p>{profile.critical_conditions}</p>
              </div>
            )}

            {profile.allergies && (
              <div className="ms-ev-section">
                <span className="ms-ev-label">{pick("Allergies", "एलर्जी")}</span>
                <p>{profile.allergies}</p>
              </div>
            )}

            {profile.medicines && (
              <div className="ms-ev-section">
                <span className="ms-ev-label">{pick("Current Medicines", "वर्तमान दवाएं")}</span>
                <p>{profile.medicines}</p>
              </div>
            )}

            {(profile.emergency_contact_name || profile.emergency_contact_phone) && (
              <div className="ms-ev-section ms-ev-contact">
                <span className="ms-ev-label">{pick("Emergency Contact", "आपातकालीन संपर्क")}</span>
                <p>
                  {profile.emergency_contact_name}
                  {profile.emergency_contact_name && profile.emergency_contact_phone ? " — " : ""}
                  {profile.emergency_contact_phone && (
                    <a href={`tel:${profile.emergency_contact_phone}`}>
                      {profile.emergency_contact_phone}
                    </a>
                  )}
                </p>
              </div>
            )}

            <p className="ms-ev-footer-note">
              {pick(
                "Shared via MediSarthi Emergency QR — accessible without login for urgent care.",
                "यह जानकारी MediSarthi इमरजेंसी QR से साझा की गई है — आपात स्थिति में बिना लॉगिन देखी जा सकती है।"
              )}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
