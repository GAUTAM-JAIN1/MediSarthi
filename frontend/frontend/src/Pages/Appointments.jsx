import { API_BASE } from "../config";
import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  LuPhone,
  LuMapPin,
  LuSearch,
  LuLoader,
  LuBot,
  LuCircleCheck,
  LuTriangleAlert,
  LuExternalLink,
  LuPhoneCall,
  LuLocate,
  LuShieldCheck,
  LuCalendarCheck,
  LuChevronDown,
  LuSend,
} from "react-icons/lu";
import Layout from "../components/Layout";
import { useUser } from "../hooks/useUser";
import { useLang } from "../context/LanguageContext";
import "./Appointments.css";

const extractErrorMessage = (detail, fallback) => {
  if (!detail) return fallback;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail.map((d) => (typeof d === "string" ? d : d?.msg || JSON.stringify(d))).join(", ");
  }
  if (typeof detail === "object" && detail.msg) return detail.msg;
  return fallback;
};

const HOSPITALS_PAGE_SIZE = 4;

export default function Appointments() {
  const { userId, isLoggedIn, authFetch } = useUser();
  const { pick } = useLang();

  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [hospitals, setHospitals] = useState([]);
  const [hospitalLoading, setHospitalLoading] = useState(false);
  const [hospitalError, setHospitalError] = useState("");
  const [visibleCount, setVisibleCount] = useState(HOSPITALS_PAGE_SIZE);
  const [locationMsg, setLocationMsg] = useState("");
  const cityInputRef = useRef(null);

  const [callForm, setCallForm] = useState({
    number: "",
    patient_name: "",
    disease: "",
    reason: "",
    doctor_name: "",
    availability: "",
  });
  const [callStatus, setCallStatus] = useState("idle");
  const [callMsg, setCallMsg] = useState("");
  const [callSummary, setCallSummary] = useState(null);
  const [callTranscript, setCallTranscript] = useState([]);
  const [activeStep, setActiveStep] = useState(0);
  const [selectedHospital, setSelectedHospital] = useState(null);
  const [pendingPrompt, setPendingPrompt] = useState(null);
  const [customDecision, setCustomDecision] = useState("");
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [decisionTimerSec, setDecisionTimerSec] = useState(0);
  const targetHospitalName = selectedHospital?.name || callForm.number.trim();
  const pollRef = useRef(null);
  const numberInputRef = useRef(null);
  const dismissedDeadlineRef = useRef(null);

  const CALL_STATUS_MESSAGES = {
    dialing: pick("AI agent is dialing the clinic number...", "AI एजेंट क्लिनिक का नंबर मिला रहा है..."),
    in_call: pick("Call connected — AI is speaking with reception...", "कॉल जुड़ गई — AI रिसेप्शन से बात कर रहा है..."),
    awaiting_user: pick("AI is holding the line for your confirmation...", "AI आपकी पुष्टि के लिए कॉल होल्ड पर रखे है..."),
  };

  const STEPS = [
    { key: "calling", label: pick("Calling Clinic", "क्लिनिक कॉल"), icon: LuPhoneCall },
    { key: "checking", label: pick("Checking Slots", "स्लॉट जांच"), icon: LuCalendarCheck },
    { key: "confirming", label: pick("Confirming", "पुष्टि जारी"), icon: LuShieldCheck },
    { key: "done", label: pick("Booking Done", "बुकिंग पूर्ण"), icon: LuCircleCheck },
  ];

  const searchHospitals = async () => {
    if (!isLoggedIn) {
      setHospitalError(pick("Please log in first.", "कृपया पहले लॉगिन करें।"));
      return;
    }
    if (!city && !state) {
      setHospitalError(pick("Enter a city or state to search.", "खोजने के लिए शहर या राज्य दर्ज करें।"));
      return;
    }
    setHospitalError("");
    setHospitalLoading(true);
    setHospitals([]);
    setSelectedHospital(null);
    setVisibleCount(HOSPITALS_PAGE_SIZE);
    try {
      const res = await authFetch(API_BASE + "/hospitals/nearby", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: userId,
          city: city || undefined,
          state: state || undefined,
          country: "India",
          limit: 10,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setHospitalError(extractErrorMessage(data.detail, pick("Search failed.", "खोज सफल नहीं हुई।")));
      } else {
        const list = Array.isArray(data.hospitals) ? data.hospitals : [];
        setHospitals(list);
        if (list.length === 0) {
          setHospitalError(pick("No hospitals found in this area.", "इस क्षेत्र में कोई अस्पताल नहीं मिला।"));
        }
      }
    } catch {
      setHospitalError(
        pick("Unable to reach server. Check if backend is running.", "बैकएंड से कनेक्ट नहीं हो पा रहा।")
      );
    } finally {
      setHospitalLoading(false);
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setLocationMsg(
        pick("Geolocation unavailable in this browser — enter manually.", "ब्राउज़र में लोकेशन उपलब्ध नहीं — स्वयं दर्ज करें।")
      );
      return;
    }
    setLocationMsg(pick("Requesting location...", "लोकेशन ली जा रही है..."));
    navigator.geolocation.getCurrentPosition(
      () => {
        setLocationMsg(
          pick(
            "Location detected — please confirm your city and state below.",
            "लोकेशन मिल गई — नीचे अपना शहर और राज्य कन्फर्म करें।"
          )
        );
        cityInputRef.current?.focus();
      },
      () =>
        setLocationMsg(
          pick("Location permission denied — enter city/state manually.", "लोकेशन अनुमति नहीं मिली — शहर/राज्य स्वयं लिखें।")
        )
    );
  };

  const prefillFromHospital = (h) => {
    const hasPhone = Boolean(h.phone);
    setSelectedHospital(h);
    setCallForm((f) => ({
      ...f,
      number: hasPhone ? h.phone : "",
    }));
    document.querySelector(".ms-appt-call-card")?.scrollIntoView({ behavior: "smooth" });
    setTimeout(() => {
      numberInputRef.current?.focus();
      if (hasPhone) numberInputRef.current?.select();
    }, 400);
  };

  const handleCallChange = (e) =>
    setCallForm({ ...callForm, [e.target.name]: e.target.value });

  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const pollCallStatus = () => {
    stopPolling();
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(API_BASE + "/call/status");
        if (!res.ok) return;
        const data = await res.json();

        if (Array.isArray(data.transcript)) {
          setCallTranscript(data.transcript);
        }

        if (data.state === "completed") {
          setPendingPrompt(null);
          setCallSummary(data.summary || pick("Call completed, no summary returned.", "कॉल पूरी हुई, पर सारांश उपलब्ध नहीं है।"));
          setCallTranscript(data.transcript || []);
          setCallStatus("success");
          setCallMsg(pick("Call completed!", "कॉल पूरी हो गई!"));
          setActiveStep(3);
          stopPolling();
        } else if (data.state === "failed") {
          setPendingPrompt(null);
          setCallMsg(data.error || pick("Call failed.", "कॉल असफल रही।"));
          setCallStatus("error");
          stopPolling();
        } else if (
          data.state === "awaiting_user" &&
          data.pending_question &&
          (!data.pending_deadline || data.pending_deadline !== dismissedDeadlineRef.current)
        ) {
          setPendingPrompt({
            question: data.pending_question,
            options: Array.isArray(data.pending_options) ? data.pending_options : [],
            deadline: data.pending_deadline || null,
          });
          if (data.pending_deadline) {
            setDecisionTimerSec(Math.max(0, Math.ceil(data.pending_deadline - Date.now() / 1000)));
          }
          setCallMsg(CALL_STATUS_MESSAGES.awaiting_user);
          setActiveStep(2);
        } else {
          setPendingPrompt(null);
          if (CALL_STATUS_MESSAGES[data.state]) {
            setCallMsg(CALL_STATUS_MESSAGES[data.state]);
            setActiveStep(data.state === "dialing" ? 0 : 2);
          }
        }
      } catch {
        // retry on next tick
      }
    }, 1200);
  };

  useEffect(() => stopPolling, []);

  useEffect(() => {
    if (!pendingPrompt) return undefined;
    const id = setInterval(() => {
      setDecisionTimerSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [pendingPrompt]);

  const submitLiveDecision = async (decisionText) => {
    const clean = (decisionText || "").trim();
    if (!clean || submittingDecision) return;
    setSubmittingDecision(true);
    try {
      const res = await authFetch(API_BASE + "/call/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision: clean }),
      });
      if (res.ok) {
        dismissedDeadlineRef.current = pendingPrompt?.deadline || null;
        setPendingPrompt(null);
        setCustomDecision("");
        setCallMsg(pick("Sent your reply to AI agent — resuming conversation...", "आपका उत्तर AI को भेज दिया गया है..."));
      }
    } catch {
      // allow retry if still awaiting
    } finally {
      setSubmittingDecision(false);
    }
  };

  const scheduleCall = async () => {
    if (!isLoggedIn) {
      setCallMsg(pick("Please log in first.", "कृपया पहले लॉगिन करें।"));
      setCallStatus("error");
      return;
    }
    if (!callForm.number.trim()) {
      setCallMsg(pick("Clinic phone number is required.", "क्लिनिक का फोन नंबर ज़रूरी है।"));
      setCallStatus("error");
      return;
    }
    setCallStatus("loading");
    setCallMsg("");
    setCallSummary(null);
    setCallTranscript([]);
    setPendingPrompt(null);
    dismissedDeadlineRef.current = null;
    setCustomDecision("");
    setActiveStep(0);
    try {
      const res = await authFetch(API_BASE + "/call/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          number: callForm.number.trim(),
          disease: callForm.disease || "General Checkup",
          doctor_name: callForm.doctor_name || "Any Doctor",
          availability: callForm.availability || "Any Available Time",
          patient_name: callForm.patient_name,
          reason: callForm.reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCallMsg(extractErrorMessage(data.detail, pick("Could not schedule call.", "कॉल शेड्यूल नहीं हो सकी।")));
        setCallStatus("error");
      } else {
        setCallMsg(data.message || pick("AI agent is placing the call!", "AI एजेंट कॉल कर रहा है!"));
        setCallStatus("loading");
        pollCallStatus();
      }
    } catch {
      setCallMsg(pick("Unable to reach server.", "बैकएंड से कनेक्ट नहीं हो पा रहा।"));
      setCallStatus("error");
    }
  };

  const visibleHospitals = hospitals.slice(0, visibleCount);
  const hasMoreHospitals = hospitals.length > visibleCount;
  const recommendedIndex = hospitals.findIndex((h) => h.phone);

  const isLive = callStatus === "loading";

  return (
    <Layout>
      <div className="ms-appt-hero">
        <div className="ms-appt-hero-left">
          <div className="ms-page-badge">{pick("AI Appointment Calling", "AI अपॉइंटमेंट कॉलिंग")}</div>
          <h1 className="ms-appt-hero-title">
            {pick("Find care,", "नजदीकी अस्पताल खोजें,")}
            <br />
            <span className="ms-accent">{pick("book it cleanly.", "तुरंत अपॉइंटमेंट लें।")}</span>
          </h1>
          <p className="ms-appt-hero-desc">
            {pick(
              "Search hospitals near you, then let our AI agent call the clinic and request an appointment slot on your behalf.",
              "अपने शहर में अस्पताल खोजें, फिर हमारा AI एजेंट क्लिनिक को कॉल करके आपकी सुविधा के अनुसार अपॉइंटमेंट स्लॉट कन्फर्म करेगा।"
            )}
          </p>
        </div>

        <div className="ms-appt-hero-right">
          <div className="ms-appt-illustration">
            <div className={`ms-appt-phone-mock${isLive ? " ms-appt-phone-mock--live" : ""}`}>
              <div className="ms-appt-phone-notch" />
              <div className="ms-appt-bot-avatar">
                <svg viewBox="0 0 64 64" width="46" height="46" fill="none">
                  <rect x="12" y="18" width="40" height="34" rx="14" fill="var(--ms-dark-navy)" />
                  <circle cx="24" cy="35" r="4.5" fill="var(--ms-soft-gold)" />
                  <circle cx="40" cy="35" r="4.5" fill="var(--ms-soft-gold)" />
                  <rect x="26" y="46" width="12" height="3" rx="1.5" fill="var(--ms-soft-gold)" opacity="0.7" />
                  <line x1="32" y1="18" x2="32" y2="10" stroke="var(--ms-luxury-brown)" strokeWidth="2.5" strokeLinecap="round" />
                  <circle cx="32" cy="7" r="3.5" fill="var(--ms-luxury-brown)" />
                </svg>
              </div>
              <div className="ms-appt-waveform" aria-hidden="true">
                {Array.from({ length: 14 }).map((_, i) => (
                  <span key={i} style={{ animationDelay: `${(i % 7) * 0.09}s` }} />
                ))}
              </div>
              <p className="ms-appt-phone-label">{pick("AI Calling Agent", "AI कॉलिंग एजेंट")}</p>
              <p className="ms-appt-phone-sub">
                {targetHospitalName
                  ? `${pick("Target:", "चयनित:")} ${targetHospitalName}`
                  : pick("Select a hospital below", "नीचे अस्पताल चुनें")}
              </p>
              <p className="ms-appt-phone-eta">{pick("Estimated call: 10–20 sec", "अनुमानित समय: 10–20 सेकंड")}</p>
            </div>

            <svg className="ms-appt-arrow" viewBox="0 0 160 60" width="140" height="55" fill="none" aria-hidden="true">
              <path d="M2 10 C 60 10, 100 50, 155 45" stroke="var(--ms-soft-gold)" strokeWidth="2.5" strokeDasharray="6 7" strokeLinecap="round" />
              <path d="M144 38 L157 45 L146 53" stroke="var(--ms-soft-gold)" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>

            <div className="ms-appt-hospital-mock">
              <svg viewBox="0 0 120 120" width="130" height="130">
                <ellipse cx="60" cy="108" rx="42" ry="6" fill="var(--ms-luxury-brown)" opacity="0.12" />
                <rect x="22" y="34" width="76" height="70" rx="6" fill="var(--ms-white-card)" stroke="var(--ms-soft-gold)" strokeWidth="2" />
                <polygon points="14,38 60,10 106,38" fill="var(--ms-btn)" />
                <rect x="50" y="16" width="20" height="20" fill="var(--ms-soft-gold)" />
                <rect x="57" y="10" width="6" height="32" fill="var(--ms-btn)" />
                <rect x="44" y="19" width="32" height="6" fill="var(--ms-btn)" />
                {[0, 1, 2].map((row) =>
                  [0, 1, 2, 3].map((col) => (
                    <rect
                      key={`${row}-${col}`}
                      x={30 + col * 16}
                      y={48 + row * 16}
                      width="9"
                      height="9"
                      rx="1.5"
                      fill="var(--ms-bg-secondary)"
                    />
                  ))
                )}
                <rect x="52" y="90" width="16" height="14" rx="1.5" fill="var(--ms-luxury-brown)" />
              </svg>
              <div className="ms-appt-hospital-pin">
                <LuMapPin size={16} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {!isLoggedIn && (
        <div className="ms-appt-login-notice">
          <LuTriangleAlert size={14} />
          &nbsp;{pick("Please", "इस सुविधा के लिए कृपया")}&nbsp;
          <Link to="/auth">{pick("log in", "लॉगिन करें")}</Link>
          {pick(" to search hospitals and schedule calls.", "।")}
        </div>
      )}

      <div className="ms-appt-grid">
        <section className="ms-card ms-appt-section ms-appt-find-card">
          <div className="ms-appt-section-header">
            <span className="ms-appt-step-num">1</span>
            <div>
              <h2 className="ms-appt-section-title">
                <LuMapPin size={16} /> {pick("Find Nearby Hospitals", "नजदीकी अस्पताल खोजें")}
              </h2>
              <p className="ms-appt-section-desc">
                {pick("Search hospitals by city and state.", "अपने शहर और राज्य के अनुसार अस्पताल खोजें।")}
              </p>
            </div>
          </div>

          <div className="ms-appt-search-bar">
            <LuSearch size={16} className="ms-appt-search-icon" />
            <input
              className="ms-appt-search-input"
              placeholder={pick("City, e.g. Faridabad", "शहर, जैसे Faridabad")}
              value={city}
              ref={cityInputRef}
              onChange={(e) => setCity(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && searchHospitals()}
            />
            <span className="ms-appt-search-divider" />
            <input
              className="ms-appt-search-input"
              placeholder={pick("State, e.g. Haryana", "राज्य, जैसे Haryana")}
              value={state}
              onChange={(e) => setState(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && searchHospitals()}
            />
            <button
              className="ms-appt-locate-btn"
              onClick={useMyLocation}
              type="button"
              title={pick("Use my location", "मेरी लोकेशन उपयोग करें")}
            >
              <LuLocate size={15} />
            </button>
          </div>
          {locationMsg && <p className="ms-appt-location-msg">{locationMsg}</p>}

          <button
            type="button"
            className="ms-btn-primary ms-appt-search-btn"
            onClick={searchHospitals}
            disabled={hospitalLoading || !isLoggedIn}
          >
            {hospitalLoading ? <LuLoader className="ms-spin" /> : <LuSearch size={15} />}
            {hospitalLoading
              ? ` ${pick("Searching...", "खोज रहा है...")}`
              : ` ${pick("Search Nearby", "नजदीकी खोजें")}`}
          </button>

          <div className="ms-appt-map">
            <svg viewBox="0 0 300 160" width="100%" height="140" preserveAspectRatio="none" aria-hidden="true">
              <rect width="300" height="160" fill="var(--ms-bg-primary)" />
              <path d="M0 40 H300 M0 90 H300 M0 130 H300" stroke="var(--ms-soft-gold)" strokeWidth="1" opacity="0.5" />
              <path d="M60 0 V160 M160 0 V160 M230 0 V160" stroke="var(--ms-soft-gold)" strokeWidth="1" opacity="0.5" />
              <circle cx="150" cy="80" r="34" fill="var(--ms-luxury-brown)" opacity="0.1" />
            </svg>
            {visibleHospitals.slice(0, 3).map((_, i) => (
              <span
                key={i}
                className="ms-appt-map-pin"
                style={{ left: `${28 + i * 26}%`, top: `${30 + (i % 2) * 34}%` }}
              >
                <LuMapPin size={16} />
              </span>
            ))}
          </div>

          {hospitalError && <p className="ms-appt-error">{hospitalError}</p>}

          {visibleHospitals.length > 0 && (
            <>
              <div className="ms-hospital-list">
                {visibleHospitals.map((h, i) => (
                  <div key={i} className="ms-hospital-card">
                    <div className="ms-hospital-pin-box"><LuMapPin size={16} /></div>
                    <div className="ms-hospital-info">
                      <p className="ms-hospital-name">
                        {h.name || "Hospital"}
                        {i === recommendedIndex && (
                          <span className="ms-badge ms-badge--gold ms-hospital-badge">
                            {pick("Recommended", "अनुशंसित")}
                          </span>
                        )}
                      </p>
                      <p className="ms-hospital-addr">
                        {h.address || h.city || pick("Address unavailable", "पता उपलब्ध नहीं")}
                      </p>
                      {h.phone ? (
                        <p className="ms-hospital-phone">
                          <LuPhone size={12} /> {h.phone}
                        </p>
                      ) : (
                        <p className="ms-hospital-phone ms-hospital-phone--missing">
                          <LuPhone size={12} /> {pick("Phone not listed on OpenStreetMap", "OpenStreetMap पर नंबर दर्ज नहीं")}
                        </p>
                      )}
                    </div>
                    <div className="ms-hospital-actions">
                      <button
                        type="button"
                        className="ms-btn-secondary ms-hospital-btn"
                        onClick={() => prefillFromHospital(h)}
                      >
                        <LuBot size={13} /> {pick("Select", "चुनें")}
                      </button>
                      {h.maps_url && (
                        <a
                          href={h.maps_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ms-btn-secondary ms-hospital-btn"
                        >
                          <LuExternalLink size={13} /> {pick("Map", "मैप")}
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {hasMoreHospitals && (
                <button
                  type="button"
                  className="ms-appt-more-btn"
                  onClick={() => setVisibleCount((v) => v + HOSPITALS_PAGE_SIZE)}
                >
                  {pick("View more hospitals", "और अस्पताल देखें")} <LuChevronDown size={14} />
                </button>
              )}
            </>
          )}
        </section>

        <section className="ms-card ms-appt-section ms-appt-call-card">
          <div className="ms-appt-section-header">
            <span className="ms-appt-step-num">2</span>
            <div>
              <h2 className="ms-appt-section-title">
                <LuBot size={16} /> {pick("AI Call Agent", "AI कॉल एजेंट")}
              </h2>
              <p className="ms-appt-section-desc">
                {pick(
                  "Our AI agent calls the clinic reception and requests your appointment slot.",
                  "हमारा AI एजेंट क्लिनिक रिसेप्शन से बात करके आपका अपॉइंटमेंट बुक करने का प्रयास करेगा।"
                )}
              </p>
            </div>
            {isLive && (
              <span className="ms-appt-live-badge">
                <span className="ms-appt-live-dot" /> {pick("Live", "लाइव")}
              </span>
            )}
          </div>

          <div className="ms-appt-steps">
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              const stepState =
                callStatus === "error" && i === activeStep
                  ? "error"
                  : i < activeStep || (i === activeStep && callStatus === "success")
                  ? "done"
                  : i === activeStep && isLive
                  ? "active"
                  : "pending";
              return (
                <div key={s.key} className={`ms-appt-step ms-appt-step--${stepState}`}>
                  <div className="ms-appt-step-icon"><Icon size={16} /></div>
                  <span className="ms-appt-step-label">{s.label}</span>
                  {i < STEPS.length - 1 && <span className="ms-appt-step-connector" />}
                </div>
              );
            })}
          </div>

          {isLive && (
            <div className="ms-appt-call-banner">
              <div className="ms-appt-call-banner-icon"><LuPhoneCall size={16} /></div>
              <div>
                <p className="ms-appt-call-banner-title">
                  {pick("Calling", "कॉल जारी:")} {targetHospitalName || pick("clinic", "क्लिनिक")}...
                </p>
                <p className="ms-appt-call-banner-sub">
                  {callMsg || pick("AI agent is on the call.", "AI एजेंट कॉल पर बात कर रहा है।")}
                </p>
              </div>
              <div className="ms-appt-waveform ms-appt-waveform--sm" aria-hidden="true">
                {Array.from({ length: 8 }).map((_, i) => (
                  <span key={i} style={{ animationDelay: `${(i % 5) * 0.1}s` }} />
                ))}
              </div>
            </div>
          )}

          {isLive && pendingPrompt && (
            <div className="ms-appt-decision-card">
              <div className="ms-appt-decision-head">
                <span className="ms-appt-decision-title">
                  <LuTriangleAlert size={14} /> {pick("Your Confirmation Needed", "आपकी पुष्टि आवश्यक है")}
                </span>
                {decisionTimerSec > 0 && (
                  <span className="ms-appt-decision-timer">
                    {decisionTimerSec}s
                  </span>
                )}
              </div>

              <p className="ms-appt-decision-question">{pendingPrompt.question}</p>

              {pendingPrompt.options.length > 0 && (
                <div className="ms-appt-decision-options">
                  {pendingPrompt.options.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="ms-appt-decision-opt-btn"
                      disabled={submittingDecision}
                      onClick={() => submitLiveDecision(opt)}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

              <form
                className="ms-appt-decision-custom"
                onSubmit={(e) => {
                  e.preventDefault();
                  submitLiveDecision(customDecision);
                }}
              >
                <input
                  type="text"
                  className="ms-input"
                  value={customDecision}
                  onChange={(e) => setCustomDecision(e.target.value)}
                  placeholder={pick(
                    "Or type instruction (e.g. Ask for 6 PM instead)...",
                    "या अपनी बात लिखें (जैसे: शाम 6 बजे का समय पूछें)..."
                  )}
                  disabled={submittingDecision}
                />
                <button
                  type="submit"
                  className="ms-btn-primary ms-appt-decision-send"
                  disabled={submittingDecision || !customDecision.trim()}
                >
                  <LuSend size={13} /> {pick("Send", "भेजें")}
                </button>
              </form>
            </div>
          )}

          {isLive && callTranscript.length > 0 && (
            <div className="ms-appt-live-transcript">
              <strong>{pick("Live Call Conversation", "लाइव कॉल बातचीत")}</strong>
              <ul>
                {callTranscript.slice(-8).map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          )}

          {selectedHospital && (
            <div className="ms-appt-selected-clinic">
              <div>
                <strong>{selectedHospital.name}</strong>
                <span className="ms-appt-selected-clinic-sub">
                  {selectedHospital.phone
                    ? pick(
                        `Phone auto-filled: ${selectedHospital.phone}`,
                        `फोन नंबर भर दिया गया है: ${selectedHospital.phone}`
                      )
                    : pick(
                        "No phone listed on OpenStreetMap — enter the clinic number below or check Map.",
                        "OpenStreetMap पर इस अस्पताल का नंबर दर्ज नहीं है — नीचे नंबर लिखें या मैप देखें।"
                      )}
                </span>
              </div>
              {selectedHospital.maps_url && (
                <a
                  href={selectedHospital.maps_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ms-appt-selected-map"
                >
                  <LuExternalLink size={13} /> {pick("Open Map", "मैप खोलें")}
                </a>
              )}
            </div>
          )}

          <div className="ms-appt-form">
            <div className="ms-appt-form-row">
              <div className="ms-field">
                <label className="ms-label">{pick("Clinic Phone Number *", "क्लिनिक फोन नंबर *")}</label>
                <input
                  className="ms-input"
                  name="number"
                  placeholder="+91 98765 43210"
                  value={callForm.number}
                  onChange={handleCallChange}
                  ref={numberInputRef}
                />
              </div>
              <div className="ms-field">
                <label className="ms-label">{pick("Patient Name", "मरीज़ का नाम")}</label>
                <input
                  className="ms-input"
                  name="patient_name"
                  placeholder={pick("Your full name", "आपका पूरा नाम")}
                  value={callForm.patient_name}
                  onChange={handleCallChange}
                />
              </div>
            </div>

            <div className="ms-field">
              <label className="ms-label">{pick("Appointment Reason", "अपॉइंटमेंट का कारण")}</label>
              <textarea
                className="ms-textarea"
                name="reason"
                placeholder={pick(
                  "e.g. Consultation for headache and fever",
                  "जैसे: बुखार और सर दर्द की जांच के लिए परामर्श"
                )}
                value={callForm.reason}
                onChange={handleCallChange}
                rows={2}
              />
            </div>

            <div className="ms-appt-form-row">
              <div className="ms-field">
                <label className="ms-label">{pick("Condition / Specialty", "समस्या / विभाग")}</label>
                <input
                  className="ms-input"
                  name="disease"
                  placeholder={pick("e.g. General Physician, Ortho", "जैसे: जनरल फिजिशियन, ऑर्थो")}
                  value={callForm.disease}
                  onChange={handleCallChange}
                />
              </div>
              <div className="ms-field">
                <label className="ms-label">{pick("Doctor Preference", "डॉक्टर की पसंद")}</label>
                <input
                  className="ms-input"
                  name="doctor_name"
                  placeholder={pick("e.g. Dr. Sharma, Any Doctor", "जैसे: डॉ. शर्मा, कोई भी डॉक्टर")}
                  value={callForm.doctor_name}
                  onChange={handleCallChange}
                />
              </div>
            </div>

            <div className="ms-field">
              <label className="ms-label">{pick("Preferred Time Slot", "पसंदीदा समय")}</label>
              <input
                className="ms-input"
                name="availability"
                placeholder={pick(
                  "e.g. Tomorrow morning 10 AM – 12 PM",
                  "जैसे: कल सुबह 10 से 12 बजे"
                )}
                value={callForm.availability}
                onChange={handleCallChange}
              />
            </div>

            {callMsg && !isLive && (
              <div className={`ms-appt-msg ms-appt-msg--${callStatus}`}>
                {callStatus === "success" && <LuCircleCheck size={15} />}
                {callStatus === "error" && <LuTriangleAlert size={15} />}
                &nbsp;{callMsg}
              </div>
            )}

            {callStatus === "success" && callSummary && (
              <div className="ms-appt-call-summary">
                <h3 className="ms-appt-call-summary-title">
                  <LuCircleCheck size={15} /> {pick("Call Summary", "कॉल सारांश")}
                </h3>
                <p className="ms-appt-call-summary-text">{callSummary}</p>

                {callTranscript.length > 0 && (
                  <details className="ms-appt-transcript">
                    <summary>{pick("View full transcript", "पूरी बातचीत देखें")}</summary>
                    <ul className="ms-appt-transcript-list">
                      {callTranscript.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            )}


            <button
              type="button"
              className="ms-btn-primary ms-appt-call-btn"
              onClick={scheduleCall}
              disabled={callStatus === "loading" || !isLoggedIn}
            >
              {callStatus === "loading" ? (
                <>
                  <LuLoader className="ms-spin" /> {pick("Calling...", "कॉल हो रही है...")}
                </>
              ) : (
                <>
                  <LuBot size={16} /> {pick("Start AI Call & Book Appointment", "AI कॉल शुरू करें व बुक करें")}
                </>
              )}
            </button>
          </div>
        </section>
      </div>
    </Layout>
  );
}
