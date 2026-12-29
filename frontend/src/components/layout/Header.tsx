'use client';

import Link from 'next/link';
import { Suspense, useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useLocale } from '@/hooks/useLocale';
import { useTheme } from '@/context/ThemeContext';
import { SearchBar } from '@/components/public/SearchBar';
import { CreateListingButton } from '@/components/public/CreateListingButton';
import { UserAccountMenu } from '@/components/layout/UserAccountMenu';
import {
  Globe,
  Moon,
  Sun,
  ShoppingBag,
  ChevronDown,
  HelpCircle,
  ChevronRight,
  Shield,
  Zap,
  ImageIcon,
  MapPin,
  X,
} from 'lucide-react';
import { HuntiqLogo } from '@/components/ui/HuntiqLogo';

// ── Help panel modal ─────────────────────────────────────────────────────────
function HelpPanel({ onClose }: { onClose: () => void }) {
  const { t } = useLocale();
  const h = t.seller_help;
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const steps = [
    { icon: ShoppingBag, title: h.step_1_title, desc: h.step_1_desc },
    { icon: ImageIcon,   title: h.step_2_title, desc: h.step_2_desc },
    { icon: MapPin,      title: h.step_3_title, desc: h.step_3_desc },
    { icon: Zap,         title: h.step_4_title, desc: h.step_4_desc },
  ];

  const faqs = [
    { q: h.faq1q, a: h.faq1a },
    { q: h.faq2q, a: h.faq2a },
    { q: h.faq3q, a: h.faq3a },
    { q: h.faq4q, a: h.faq4a },
    { q: h.faq5q, a: h.faq5a },
  ].filter(f => f.q);

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full sm:max-w-md bg-white dark:bg-[#0E1B33] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[88vh] flex flex-col">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#1769E0]/10 flex items-center justify-center">
              <HelpCircle size={16} className="text-[#1769E0]" />
            </div>
            <div>
              <p className="font-black text-sm text-slate-900 dark:text-white">{h.title}</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">{h.subtitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-5 py-4 space-y-5 admin-scrollbar">

          {/* How it works */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-3">
              {h.how_it_works}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {steps.map(({ icon: Icon, title, desc }, i) => (
                <div key={i} className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-3 space-y-1.5 border border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-[#EAF3FF] dark:bg-[#1769E0]/20 flex items-center justify-center">
                      <Icon size={12} className="text-[#a20acc]" />
                    </div>
                    <span className="text-[10px] font-black text-[#1769E0]">0{i + 1}</span>
                  </div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-tight">{title}</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Image rules */}
          <div className="bg-[#EAF3FF] dark:bg-[#1769E0]/15 border border-[#1769E0]/30 rounded-2xl p-3.5 space-y-3">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <ImageIcon size={13} className="text-[#1769E0]" />
                <p className="text-[10px] font-black uppercase tracking-widest text-[#1055BD] dark:text-[#38A5FF]">
                  {h.image_rules}
                </p>
              </div>
              <ul className="space-y-1">
                {[
                  h.image_rule_1,
                  h.image_rule_2,
                  h.image_rule_3,
                ].map((r, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-slate-800 dark:text-slate-200">
                    <Shield size={11} className="text-[#1769E0] mt-0.5 shrink-0" />
                    {r}
                  </li>
                ))}
              </ul>
            </div>

            {/* Pro Tips */}
            {h.tip1 && (
              <div className="pt-2 border-t border-[#1769E0]/20">
                <p className="text-[10px] font-black uppercase tracking-widest text-[#1055BD] dark:text-[#38A5FF] mb-1.5">
                  {h.tips}
                </p>
                <ul className="space-y-1">
                  {[h.tip1, h.tip2, h.tip3, h.tip4].filter(Boolean).map((tip, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                      <span className="text-[#1769E0] text-[10px] font-bold mt-0.5">•</span>
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* FAQ */}
          {faqs.length > 0 && (
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-3">
                {h.faq}
              </p>
              <div className="space-y-1.5">
                {faqs.map((faq, i) => (
                  <div key={i} className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    <button
                      onClick={() => setOpenFaq(openFaq === i ? null : i)}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 pr-2">{faq.q}</span>
                      <ChevronRight size={13} className={`text-slate-400 shrink-0 transition-transform ${openFaq === i ? 'rotate-90' : ''}`} />
                    </button>
                    {openFaq === i && (
                      <div className="px-3.5 pb-3 pt-2 text-xs text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800">
                        {faq.a}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <Link
            href="/help"
            onClick={onClose}
            className="flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#1769E0]/25 bg-[#1769E0]/5 px-3 text-xs font-bold text-[#1055BD] transition-colors hover:bg-[#1769E0]/10 dark:text-[#70B7FF]"
          >
            {t.footer.help}
            <ChevronRight size={14} />
          </Link>
        </div>
      </div>
    </div>
  );
}

// ── Compact locale labels and full names are grouped under languages in i18n JSON.
//    Never hard-coded: single source of truth is src/lib/language/*.json ─────────

// ── Header ───────────────────────────────────────────────────────────────────
export function Header() {
  const { t, locale, setLocale, locales } = useLocale();
  const { resolvedTheme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const [langOpen, setLangOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  // i18n-driven compact codes (EN / አማ / ORO / ትግ) — from languages.short_labels
  const shortLabel = (l: string) =>
    ((t.languages.short_labels as Record<string, string>)[l]);
  const fullLanguageLabel = (l: string) =>
    ((t.languages.full_labels as Record<string, string>)[l]);
  const changeLanguageLabel = t.nav.change_language;
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  // Close lang dropdown on outside click
  useEffect(() => {
    if (!langOpen) return;
    const id = setTimeout(() => {
      const close = () => setLangOpen(false);
      document.addEventListener('click', close, { once: true });
    }, 0);
    return () => clearTimeout(id);
  }, [langOpen]);

  useEffect(() => {
    if (!langOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLangOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [langOpen]);

  const isDark = mounted && resolvedTheme === 'dark';
  const primaryNavItems = [
    { href: '/', label: t.nav.home },
    { href: '/products', label: (t.nav as any).buy_rent },
    { href: '/seller/product/new', label: t.ui.add_listing.replace(/^\+\s*/, '') },
    { href: '/demand', label: t.nav.jobs_posts_short },
  ];
  const supportNavItems = [
    { href: '/help', label: (t.nav as any).help_short },
    { href: '/contact', label: t.footer.contact },
  ];

  return (
    <>
      {helpOpen && <HelpPanel onClose={() => setHelpOpen(false)} />}

      <header className="hq-site-header sticky top-0 z-50 w-full border-b border-[var(--color-border)] shadow-sm backdrop-blur-xl transition-colors">
        {/* Brand and account controls share one row at every viewport size. */}
        <div className="hq-site-header-sub border-b border-[var(--color-border)]">
          <div className="mx-auto grid min-h-16 max-w-[1520px] grid-cols-[1fr_auto_1fr] items-center gap-x-0 px-3 py-1 sm:min-h-[80px] sm:flex sm:justify-between sm:gap-x-3 sm:px-6 lg:px-8">
            <HuntiqLogo
              size="header"
              showText
              hideTextOnMobile
              subtitle={t.nav.marketplace}
              href="/"
              priority
            />

            <div className="justify-self-center sm:ml-auto">
              <UserAccountMenu compact />
            </div>

            <div className="flex shrink-0 items-center justify-self-end gap-0 sm:ml-2 sm:gap-2">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setLangOpen(v => !v)}
                  className="flex min-h-11 items-center gap-1 rounded-lg border border-slate-300/80 bg-white/90 px-1 text-[10px] font-black uppercase text-slate-800 shadow-2xs transition-colors hover:bg-white hover:text-[#1769E0] dark:border-slate-700/80 dark:bg-slate-800/90 dark:text-slate-100 dark:hover:bg-slate-700 dark:hover:text-[#38A5FF] sm:px-2"
                  aria-label={changeLanguageLabel}
                  aria-expanded={langOpen}
                  aria-controls="public-language-options"
                >
                  <Globe size={20} className="shrink-0 text-[#1769E0] dark:text-[#38A5FF]" />
                  <span>{shortLabel(locale)}</span>
                  <ChevronDown size={15} className={`hidden shrink-0 transition-transform sm:block ${langOpen ? 'rotate-180' : ''}`} />
                </button>
                {langOpen && (
                  <div id="public-language-options" className="absolute right-0 z-50 mt-1 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0E1B33]">
                    <div className="border-b border-zinc-100 px-3 py-2 dark:border-zinc-800/80">
                      <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500 dark:text-zinc-400">{changeLanguageLabel}</p>
                    </div>
                    {locales.map((l: string) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => { setLocale(l); setLangOpen(false); }}
                        className={`flex min-h-11 w-full items-center justify-between px-3 py-2 text-left text-sm font-bold transition-colors hover:bg-[#1769E0] hover:text-white ${
                          locale === l ? 'text-[#1769E0] dark:text-[#38A5FF]' : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <span>{fullLanguageLabel(l)}</span>
                        {locale === l && <span className="h-1.5 w-1.5 rounded-full bg-[#1769E0] dark:bg-[#38A5FF]" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                className="flex min-h-8 min-w-8 items-center justify-center rounded-lg border border-slate-300/80 bg-white/90 text-slate-700 shadow-2xs transition-colors hover:bg-white hover:text-[#1769E0] dark:border-slate-700/80 dark:bg-slate-800/90 dark:text-slate-100 dark:hover:bg-slate-700 dark:hover:text-[#38A5FF] sm:min-h-9 sm:min-w-9"
                aria-label={t.ui.dark_mode}
              >
                {mounted ? (isDark ? <Sun size={23} className="text-amber-400" /> : <Moon size={23} className="text-slate-600 dark:text-slate-200" />) : <span className="block h-[23px] w-[23px]" />}
              </button>
            </div>
          </div>
        </div>

        {/* Nav links — always visible as a second row on every screen size */}
        <nav aria-label={t.ui.main_navigation} className="border-b border-[var(--color-border)]">
          <div className="mx-auto flex max-w-[1520px] items-center justify-between gap-3 overflow-x-auto px-3 py-2 sm:px-6 lg:px-8" style={{ scrollbarWidth: 'none' }}>
            <div className="flex shrink-0 items-center gap-1 whitespace-nowrap sm:gap-3">
              {primaryNavItems.map(({ href, label }) => {
                if (href === '/seller/product/new') {
                  return (
                    <CreateListingButton
                      key={href}
                      label={label}
                      className="inline-flex min-h-8 items-center justify-center gap-1 rounded-lg bg-[#1769E0] px-3 py-1.5 text-xs font-black text-white shadow-sm transition-colors hover:bg-[#1055BD] sm:text-sm"
                    />
                  );
                }
                const active = pathname === href || (href === '/products' && (pathname === '/buy' || pathname === '/rent'));
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    className={`relative rounded-md px-2 py-2 text-xs font-extrabold transition-colors sm:px-3 sm:text-sm ${
                      active
                        ? 'text-[#1055BD] after:absolute after:bottom-0 after:left-2 after:right-2 after:h-0.5 after:rounded-full after:bg-[#1769E0] dark:text-[#70B7FF] dark:after:bg-[#70B7FF]'
                        : 'text-slate-500 hover:text-[#1769E0] dark:text-slate-400 dark:hover:text-[#70B7FF]'
                    }`}
                  >
                    {label}
                  </Link>
                );
              })}
            </div>

            <div className="flex shrink-0 items-center gap-1 whitespace-nowrap sm:gap-3">
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="rounded-md px-2 py-2 text-xs font-extrabold text-slate-500 transition-colors hover:text-[#1769E0] dark:text-slate-400 dark:hover:text-[#70B7FF] sm:px-3 sm:text-sm"
              >
                {supportNavItems[0].label}
              </button>
              <Link
                href={supportNavItems[1].href}
                aria-current={pathname === supportNavItems[1].href ? 'page' : undefined}
                className={`relative rounded-md px-2 py-2 text-xs font-extrabold transition-colors sm:px-3 sm:text-sm ${
                  pathname === supportNavItems[1].href
                    ? 'text-[#1055BD] after:absolute after:bottom-0 after:left-2 after:right-2 after:h-0.5 after:rounded-full after:bg-[#1769E0] dark:text-[#70B7FF] dark:after:bg-[#70B7FF]'
                    : 'text-slate-500 hover:text-[#1769E0] dark:text-slate-400 dark:hover:text-[#70B7FF]'
                }`}
              >
                {supportNavItems[1].label}
              </Link>
            </div>
          </div>
        </nav>

        {pathname !== '/' && (
          <div className="mx-auto max-w-4xl px-3 py-2 sm:px-6 sm:py-2.5">
            <Suspense fallback={<div aria-hidden="true" className="hq-input min-h-11 w-full rounded-full" />}>
              <SearchBar />
            </Suspense>
          </div>
        )}
      </header>
    </>
  );
}
