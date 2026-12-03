import { createContext, useContext, useEffect, useState } from 'react';
import { translations } from '../constants/translations';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [mode, setMode] = useState('auto'); // 'auto' | 'en' | 'bn'
  const [lang, setLang] = useState('en'); // 'en' | 'bn'
  const [isTransitioning, setIsTransitioning] = useState(false);

  useEffect(() => {
    if (mode !== 'auto') {
      setLang(mode);
      return;
    }

    let timeoutId;
    const intervalId = setInterval(() => {
      setIsTransitioning(true);
      setLang((prev) => (prev === 'en' ? 'bn' : 'en'));
      timeoutId = setTimeout(() => {
        setIsTransitioning(false);
      }, 180);
    }, 5000);

    return () => {
      clearInterval(intervalId);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [mode]);

  const handleSetMode = (nextMode) => {
    setMode(nextMode);
    if (nextMode === 'en' || nextMode === 'bn') {
      setLang(nextMode);
    }
  };

  const t = (key) => {
    const activeTable = translations[lang] || translations.en;
    return activeTable[key] ?? translations.en[key] ?? key;
  };

  return (
    <LanguageContext.Provider
      value={{
        mode,
        lang,
        setMode: handleSetMode,
        isTransitioning,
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
