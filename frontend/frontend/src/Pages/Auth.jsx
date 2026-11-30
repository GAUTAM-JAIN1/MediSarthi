import { API_BASE } from "../config";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import { useLang } from "../context/LanguageContext";
import "./Auth.css";

const EMPTY_FORM = {
  name: "",
  email: "",
  password: "",
  age: "",
  gender: "",
  allergies: "",
  city: "",
  state: "",
};

export default function Auth() {
  const { pick } = useLang();
  const [mode, setMode] = useState("login"); // "login" | "signup"
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError("");
  };

  const extractErrorMessage = (data, fallback) => {
    if (!data) return fallback;
    const detail = data.detail;
    if (!detail) return fallback;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      return detail
        .map((item) => (item && item.msg ? item.msg : JSON.stringify(item)))
        .join(", ");
    }
    if (typeof detail === "object") {
      return detail.msg || JSON.stringify(detail);
    }
    return fallback;
  };

  const handleSubmit = async () => {
    setError("");
    if (!form.email || !form.password) {
      setError(pick("Email and password are both required.", "ईमेल और पासवर्ड दोनों ज़रूरी हैं।"));
      return;
    }
    if (mode === "signup") {
      if (!form.name) {
        setError(pick("Please enter your full name.", "कृपया अपना पूरा नाम भरें।"));
        return;
      }
      if (!form.age || Number(form.age) <= 0) {
        setError(pick("Please enter a valid age.", "कृपया सही उम्र दर्ज करें।"));
        return;
      }
      if (!form.gender) {
        setError(pick("Please select your gender.", "कृपया लिंग चुनें।"));
        return;
      }
      if (!form.city || !form.state) {
        setError(pick("City and state are both required.", "शहर और राज्य दोनों ज़रूरी हैं।"));
        return;
      }
    }

    setLoading(true);
    try {
      const endpoint =
        mode === "login"
          ? API_BASE + "/auth/login"
          : API_BASE + "/auth/signup";

      const payload =
        mode === "login"
          ? { email: form.email, password: form.password }
          : {
              name: form.name,
              email: form.email,
              password: form.password,
              age: Number(form.age),
              gender: form.gender,
              allergies: form.allergies,
              city: form.city,
              state: form.state,
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(
          extractErrorMessage(
            data,
            pick("Something went wrong. Please try again.", "कुछ गड़बड़ हो गई, कृपया दोबारा प्रयास करें।")
          )
        );
      } else {
        localStorage.setItem("ms_user_id", data.user_id);
        localStorage.setItem("ms_user_name", data.name || form.email);
        localStorage.setItem("ms_token", data.access_token);
        navigate("/");
      }
    } catch {
      setError(
        pick(
          "Unable to connect to the server. Please check if the backend is running.",
          "सर्वर से कनेक्ट नहीं हो पा रहा। कृपया जांचें कि बैकएंड चल रहा है।"
        )
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className="ms-auth-wrapper">
        <div className="ms-auth-card">
          <div className="ms-auth-header">
            <div className="ms-auth-logo">✦</div>
            <h1 className="ms-auth-title">MediSarthi</h1>
            <p className="ms-auth-subtitle">
              {mode === "login"
                ? pick("Welcome back to your account", "अपने अकाउंट में वापस आएं")
                : pick("Create your personal health account", "नया स्वास्थ्य अकाउंट बनाएं")}
            </p>
          </div>

          <div className="ms-auth-tabs">
            <button
              type="button"
              className={`ms-auth-tab ${mode === "login" ? "active" : ""}`}
              onClick={() => {
                setMode("login");
                setError("");
              }}
            >
              {pick("Login", "लॉगिन")}
            </button>
            <button
              type="button"
              className={`ms-auth-tab ${mode === "signup" ? "active" : ""}`}
              onClick={() => {
                setMode("signup");
                setError("");
              }}
            >
              {pick("Sign Up", "साइन अप")}
            </button>
          </div>

          <div className="ms-auth-form">
            {mode === "signup" && (
              <div className="ms-auth-field">
                <label className="ms-auth-label">{pick("Full Name", "पूरा नाम")}</label>
                <input
                  className="ms-auth-input"
                  type="text"
                  name="name"
                  placeholder={pick("Your full name", "आपका नाम")}
                  value={form.name}
                  onChange={handleChange}
                />
              </div>
            )}

            <div className="ms-auth-field">
              <label className="ms-auth-label">{pick("Email", "ईमेल")}</label>
              <input
                className="ms-auth-input"
                type="email"
                name="email"
                placeholder="email@example.com"
                value={form.email}
                onChange={handleChange}
              />
            </div>

            <div className="ms-auth-field">
              <label className="ms-auth-label">{pick("Password", "पासवर्ड")}</label>
              <input
                className="ms-auth-input"
                type="password"
                name="password"
                placeholder="••••••••"
                value={form.password}
                onChange={handleChange}
              />
            </div>

            {mode === "signup" && (
              <>
                <div className="ms-auth-row">
                  <div className="ms-auth-field">
                    <label className="ms-auth-label">{pick("Age", "उम्र")}</label>
                    <input
                      className="ms-auth-input"
                      type="number"
                      name="age"
                      min="1"
                      max="120"
                      placeholder="24"
                      value={form.age}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="ms-auth-field">
                    <label className="ms-auth-label">{pick("Gender", "लिंग")}</label>
                    <select
                      className="ms-auth-input ms-auth-select"
                      name="gender"
                      value={form.gender}
                      onChange={handleChange}
                    >
                      <option value="">{pick("Select", "चुनें")}</option>
                      <option value="Male">{pick("Male", "पुरुष")}</option>
                      <option value="Female">{pick("Female", "महिला")}</option>
                      <option value="Other">{pick("Other", "अन्य")}</option>
                    </select>
                  </div>
                </div>

                <div className="ms-auth-row">
                  <div className="ms-auth-field">
                    <label className="ms-auth-label">{pick("City", "शहर")}</label>
                    <input
                      className="ms-auth-input"
                      type="text"
                      name="city"
                      placeholder="Faridabad"
                      value={form.city}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="ms-auth-field">
                    <label className="ms-auth-label">{pick("State", "राज्य")}</label>
                    <input
                      className="ms-auth-input"
                      type="text"
                      name="state"
                      placeholder="Haryana"
                      value={form.state}
                      onChange={handleChange}
                    />
                  </div>
                </div>

                <div className="ms-auth-field">
                  <label className="ms-auth-label">
                    {pick("Allergies (optional)", "एलर्जी (वैकल्पिक)")}
                  </label>
                  <input
                    className="ms-auth-input"
                    type="text"
                    name="allergies"
                    placeholder={pick(
                      "e.g. Penicillin, Dust — leave blank if none",
                      "जैसे Penicillin, धूल — यदि कोई नहीं है तो खाली छोड़ें"
                    )}
                    value={form.allergies}
                    onChange={handleChange}
                  />
                </div>
              </>
            )}

            {error && <p className="ms-auth-error">{error}</p>}

            <button
              type="button"
              className="ms-btn-primary ms-auth-submit"
              onClick={handleSubmit}
              disabled={loading}
            >
              {loading
                ? pick("Please wait...", "प्रतीक्षा करें...")
                : mode === "login"
                ? pick("Login", "लॉगिन करें")
                : pick("Create Account", "अकाउंट बनाएं")}
            </button>
          </div>

          <p className="ms-auth-switch">
            {mode === "login" ? (
              <>
                {pick("New to MediSarthi?", "नए यूज़र हैं?")}{" "}
                <span
                  onClick={() => {
                    setMode("signup");
                    setError("");
                  }}
                >
                  {pick("Sign up", "साइन अप करें")}
                </span>
              </>
            ) : (
              <>
                {pick("Already have an account?", "पहले से अकाउंट है?")}{" "}
                <span
                  onClick={() => {
                    setMode("login");
                    setError("");
                  }}
                >
                  {pick("Log in", "लॉगिन करें")}
                </span>
              </>
            )}
          </p>
        </div>
      </div>
    </Layout>
  );
}
