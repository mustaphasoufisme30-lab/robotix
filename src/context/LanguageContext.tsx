import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  getSavedLanguage,
  isRtlLanguage,
  saveLanguage,
  TRANSLATIONS,
  type AppLang,
  type UiTranslations,
} from '../utils/i18n';

interface LanguageContextValue {
  lang: AppLang;
  isRtl: boolean;
  t: UiTranslations;
  setLang: (next: AppLang) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLang>(() => getSavedLanguage());

  const setLang = (next: AppLang) => {
    setLangState(next);
    saveLanguage(next);
  };

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const rtl = isRtlLanguage(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
  }, [lang]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      isRtl: isRtlLanguage(lang),
      t: TRANSLATIONS[lang],
      setLang,
    }),
    [lang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
