import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppLanguage, PostFormat } from '../types/marketing';
import {
  BG_STYLE_LABELS_BN,
  FEELING_LABELS_BN,
  FORMAT_LABELS,
  getStoredLanguage,
  LANGUAGE_STORAGE_KEY,
  OPTIMAL_WINDOW_LABELS_BN,
  STATUS_LABELS,
  TranslationDict,
  translations,
} from './translations';

interface LanguageContextValue {
  lang: AppLanguage;
  isBn: boolean;
  setLang: (next: AppLanguage) => void;
  toggleLang: () => void;
  t: TranslationDict;
  formatLabel: (fmt: PostFormat) => { label: string; shortDesc: string };
  feelingLabel: (raw: string) => string;
  bgStyleLabel: (id: string, fallback: string) => string;
  statusLabel: (status: 'All' | 'Scheduled' | 'Published' | 'Failed' | 'Draft') => string;
  optimalWindowLabel: (time: string, fallbackLabel: string, fallbackLift: string) => { label: string; lift: string };
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => getStoredLanguage());

  useEffect(() => {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // Ignore storage write errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next === 'en' ? 'en' : 'bn');
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'bn' ? 'en' : 'bn'));
  }, []);

  const formatLabel = useCallback(
    (fmt: PostFormat) => FORMAT_LABELS[lang][fmt] || FORMAT_LABELS.bn[fmt],
    [lang]
  );

  const feelingLabel = useCallback(
    (raw: string) => (lang === 'bn' ? FEELING_LABELS_BN[raw] || raw : raw),
    [lang]
  );

  const bgStyleLabel = useCallback(
    (id: string, fallback: string) => (lang === 'bn' ? BG_STYLE_LABELS_BN[id] || fallback : fallback),
    [lang]
  );

  const statusLabel = useCallback(
    (status: 'All' | 'Scheduled' | 'Published' | 'Failed' | 'Draft') =>
      STATUS_LABELS[lang][status] || status,
    [lang]
  );

  const optimalWindowLabel = useCallback(
    (time: string, fallbackLabel: string, fallbackLift: string) => {
      if (lang === 'bn' && OPTIMAL_WINDOW_LABELS_BN[time]) {
        return OPTIMAL_WINDOW_LABELS_BN[time];
      }
      return { label: fallbackLabel, lift: fallbackLift };
    },
    [lang]
  );

  const value: LanguageContextValue = {
    lang,
    isBn: lang === 'bn',
    setLang,
    toggleLang,
    t: translations[lang],
    formatLabel,
    feelingLabel,
    bgStyleLabel,
    statusLabel,
    optimalWindowLabel,
  };

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
