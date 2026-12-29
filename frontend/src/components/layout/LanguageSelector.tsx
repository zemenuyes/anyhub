'use client';
import { useState, useRef, useEffect, useId } from 'react';
import { useLocaleContext } from '@/context/LocaleContext';
import { Globe, ChevronDown, Check } from 'lucide-react';

interface LanguageSelectorProps {
  variant?: 'compact' | 'full' | 'pill';
  className?: string;
  dropDirection?: 'down' | 'up';
}

export function LanguageSelector({
  variant = 'compact',
  className = '',
  dropDirection = 'down',
}: LanguageSelectorProps) {
  const { locale, setLocale, locales, t } = useLocaleContext() as any;
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // i18n-driven labels — single source of truth: src/lib/language/*.json
  const shortLabel = (l: string) => t.languages.short_labels[l];
  const fullLabel  = (l: string) => t.languages.full_labels[l];
  const changeLanguageLabel = t.nav.change_language;

  return (
    <div ref={containerRef} className={`relative inline-block text-left ${className}`}>
      {variant === 'pill' ? (
        <button
          type="button"
          ref={triggerRef}
          onClick={() => setIsOpen(v => !v)}
          className="flex min-h-11 items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3 dark:border-zinc-800 dark:bg-zinc-800/80 text-xs font-bold text-zinc-700 shadow-sm transition-all hover:border-[#1769E0] dark:text-zinc-200 dark:hover:border-[#1769E0]"
          aria-label={changeLanguageLabel}
          aria-expanded={isOpen}
          aria-controls={panelId}
        >
          <Globe size={13} className="text-[#4ed20b]" />
          <span>{shortLabel(locale)}</span>
          <ChevronDown size={11} className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      ) : variant === 'full' ? (
        <button
          type="button"
          ref={triggerRef}
          onClick={() => setIsOpen(v => !v)}
          className="flex min-h-11 w-full items-center justify-between rounded-xl border border-zinc-200 bg-white px-3 text-xs font-bold text-zinc-700 transition-all hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-800/50 dark:text-zinc-200 dark:hover:bg-zinc-800"
          aria-label={changeLanguageLabel}
          aria-expanded={isOpen}
          aria-controls={panelId}
        >
          <div className="flex items-center gap-2">
            <Globe size={14} className="text-[#9504a9]" />
            <span>{fullLabel(locale)}</span>
          </div>
          <ChevronDown size={12} className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      ) : (
        <button
          type="button"
          ref={triggerRef}
          onClick={() => setIsOpen(v => !v)}
          className="flex min-h-11 items-center gap-1.5 rounded-xl border border-transparent px-2.5 text-xs font-bold text-zinc-600 transition-all hover:border-zinc-200 hover:bg-zinc-100 hover:text-[#1769E0] dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-[#38A5FF]"
          aria-label={changeLanguageLabel}
          aria-expanded={isOpen}
          aria-controls={panelId}
        >
          <Globe size={13} className="text-[#820695]" />
          <span className="font-extrabold uppercase tracking-wider text-[11px]">{shortLabel(locale)}</span>
          <ChevronDown size={10} className={`transition-transform duration-200 text-zinc-400 ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      )}

      {isOpen && (
        <div
          id={panelId}
          className={`absolute right-0 max-h-[min(18rem,80dvh)] w-44 max-w-[90vw] overflow-y-auto ${
            dropDirection === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          } rounded-2xl border border-zinc-200 bg-white py-1.5 shadow-2xl z-50 dark:border-zinc-800 dark:bg-zinc-900 animate-in fade-in-50 zoom-in-95 duration-150`}
        >
          <div className="px-3 py-1.5 border-b border-zinc-100 dark:border-zinc-800/80">
            <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
              {changeLanguageLabel}
            </p>
          </div>
          <div className="py-1">
            {locales.map((l: string) => {
              const active = locale === l;
              return (
                <button
                  key={l}
                  type="button"
                  onClick={() => {
                    setLocale(l as any);
                    setIsOpen(false);
                  }}
                  className={`flex min-h-11 w-full items-center justify-between px-3.5 py-2 text-left text-sm font-bold transition-colors ${
                    active
                      ? 'bg-[#1769E0]/10 text-[#1769E0] dark:text-[#38A5FF]'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] uppercase font-black text-zinc-400">
                      {shortLabel(l)}
                    </span>
                    <span>{fullLabel(l)}</span>
                  </div>
                  {active && <Check size={13} className="text-[#1769E0] dark:text-[#38A5FF]" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
