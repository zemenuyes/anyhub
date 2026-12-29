'use client';
import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Locale, Translation, translations, SUPPORTED_LOCALES, LOCALE_LABELS } from '@/lib/i18n';

function resolveDot(obj: Record<string, any>, key: string): string {
  const val = key.split('.').reduce((acc: any, k: string) => acc?.[k], obj);
  return typeof val === 'string' ? val : key;
}

interface LocaleContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: Translation;
  t_: (key: string) => string;
  locales: readonly Locale[];
  localeLabels: Record<string, string>;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: 'en',
  setLocale: () => {},
  t: translations.en,
  t_: (k) => resolveDot(translations.en as Record<string, any>, k),
  locales: ['en', 'am', 'or', 'ti'],
  localeLabels: LOCALE_LABELS,
});

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('en');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('huntiq_locale') || localStorage.getItem('habesha_locale');
      if (saved && ['en', 'am', 'or', 'ti'].includes(saved)) {
        setLocaleState(saved as Locale);
      }
    } catch {}
  }, []);

  const setLocale = (l: Locale) => {
    setLocaleState(l);
    try {
      localStorage.setItem('huntiq_locale', l);
      localStorage.setItem('habesha_locale', l);
    } catch {}
  };
  const t = translations[locale] ?? translations.en;
  const localeDict = t as Record<string, any>;
  const enDict = translations.en as Record<string, any>;

  const t_ = (key: string): string => {
    const v = resolveDot(localeDict, key);
    if (v !== key) return v;
    return resolveDot(enDict, key);
  };

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t, t_, locales: SUPPORTED_LOCALES, localeLabels: LOCALE_LABELS }}>
      {children}
    </LocaleContext.Provider>
  );
}

export const useLocaleContext = () => useContext(LocaleContext);
export const useLocale = useLocaleContext;
