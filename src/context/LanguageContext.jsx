import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { LANGUAGES } from '../i18n.js';

const LangContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('medilink-lang') || 'en';
    }
    return 'en';
  });

  useEffect(() => {
    localStorage.setItem('medilink-lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const changeLanguage = useCallback((newLang) => {
    if (LANGUAGES[newLang]) {
      setLang(newLang);
    }
  }, []);

  return (
    <LangContext.Provider value={{ lang, setLang: changeLanguage, languages: LANGUAGES }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}