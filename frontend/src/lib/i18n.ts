import en from './language/en.json';
import am from './language/am.json';
import or_ from './language/or.json';
import ti from './language/ti.json';
// ── To add a new language ────────────────────────────────────────────────────
// 1. Create frontend/src/lib/language/zh.json  (copy en.json and translate every value)
// 2. Add:  import zh from './language/zh.json';
// 3. Add:  zh,  to the LANGUAGE_REGISTRY below
// 4. Add the locale key to SUPPORTED_LOCALES
// That's it — the entire system (UI, location search, categories) picks it up.
// ─────────────────────────────────────────────────────────────────────────────

export type Translation = typeof en;

// Every supported locale must provide the complete English key structure.
const LANGUAGE_REGISTRY: Record<string, Translation> = {
  am,
  or: or_,
  ti,
};

// Supported locale keys — drives language switcher UI
export const SUPPORTED_LOCALES = ['en', 'am', 'or', 'ti'] as const;
export type Locale = typeof SUPPORTED_LOCALES[number] | string; // string = future locales

// Human-readable locale labels for the language switcher
export const LOCALE_LABELS: Record<string, string> = {
  ...en.languages.full_labels,
};

// Build translations from complete locale files. Missing locale keys now fail
// the TypeScript shape check instead of silently showing English.
export const translations: Record<string, Translation> = {
  en,
  ...LANGUAGE_REGISTRY,
};

// Safe dot-path getter with English fallback
export function tKey(locale: string, path: string): string {
  const parts = path.split('.');
  const walk = (obj: any) => parts.reduce((acc, k) => acc?.[k], obj);
  const val = walk(translations[locale] ?? en);
  if (typeof val === 'string') return val;
  const enVal = walk(en);
  return typeof enVal === 'string' ? enVal : path;
}

/** Interpolate `{key}` placeholders in localized UI strings */
export function fmtTpl(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) =>
    vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : `{${k}}`
  );
}
