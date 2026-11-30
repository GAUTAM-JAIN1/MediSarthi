/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { COMMON_TEXT } from "../i18n/translations";

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem("ms_lang");
      return saved === "hi" ? "hi" : "en";
    } catch {
      return "en";
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("ms_lang", lang);
      document.documentElement.lang = lang === "hi" ? "hi" : "en";
    } catch {
      // ignore storage failure in restricted browsing modes
    }
  }, [lang]);

  const setLang = useCallback((next) => {
    setLangState(next === "hi" ? "hi" : "en");
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === "en" ? "hi" : "en"));
  }, []);

  const pick = useCallback(
    (enText, hiText) => (lang === "hi" && hiText ? hiText : enText),
    [lang]
  );

  const common = COMMON_TEXT[lang] || COMMON_TEXT.en;

  return (
    <LanguageContext.Provider
      value={{
        lang,
        isHi: lang === "hi",
        setLang,
        toggleLang,
        pick,
        common,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: "en",
      isHi: false,
      setLang: () => {},
      toggleLang: () => {},
      pick: (enText) => enText,
      common: COMMON_TEXT.en,
    };
  }
  return ctx;
}
