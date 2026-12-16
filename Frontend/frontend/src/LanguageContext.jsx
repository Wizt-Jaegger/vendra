import { createContext, useState, useContext, useEffect, useCallback } from "react";
import { dictionaries, resolveText } from "./i18n";

const STORAGE_KEY = "language";
const LanguageContext = createContext();

/**
 * Proveedor global de idioma (español por defecto) con persistencia en localStorage y árbol de textos.
 */
export const LanguageProvider = ({ children }) => {
  const [language, setLanguageState] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "en" || saved === "es" ? saved : "es";
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, language);
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((lang) => {
    if (lang === "es" || lang === "en") setLanguageState(lang);
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => (prev === "es" ? "en" : "es"));
  }, []);

  const t = useCallback(
    (path, params) => resolveText(language, path, params),
    [language]
  );

  const dict = dictionaries[language] || dictionaries.es;
  const locale = language === "es" ? "es-MX" : "en-US";

  return (
    <LanguageContext.Provider
      value={{ language, setLanguage, toggleLanguage, dict, t, locale }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

/**
 * Hook de acceso al idioma activo, diccionario y función de traducción `t`.
 */
export const useLanguage = () => useContext(LanguageContext);
