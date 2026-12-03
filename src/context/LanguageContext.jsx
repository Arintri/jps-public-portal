import { createContext, useContext, useState } from 'react';
import { translations } from '../constants/translations';

const LANG_STORAGE_KEY = 'jps_preferred_lang';

const LanguageContext = createContext(null);

function readStoredLang() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'bn' ? 'bn' : 'en';
  } catch {
    return 'en';
  }
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(readStoredLang);

  const setLang = (nextLang) => {
    const normalized = nextLang === 'bn' ? 'bn' : 'en';
    setLangState(normalized);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage restrictions
    }
  };

  const t = (key) => {
    const activeTable = translations[lang] || translations.en;
    return activeTable[key] ?? translations.en[key] ?? key;
  };

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
