'use client';
import Link from 'next/link';
import { useLocale } from '@/hooks/useLocale';
import {
  Shield,
  ShieldCheck,
  Store,
  ShoppingBag,
  HelpCircle,
  FileText,
} from 'lucide-react';
import { HuntiqLogo } from '@/components/ui/HuntiqLogo';

export function Footer() {
  const { t } = useLocale();

  return (
    <footer className="hq-site-footer mt-10 sm:mt-14 border-t border-[var(--color-border)] backdrop-blur-md transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-6 sm:pt-10 pb-20 md:pb-10">
        {/* Brand identity on top on mobile, column 1 on desktop */}
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-5 border-b border-[var(--color-border)]">
          <div className="max-w-sm space-y-1.5">
            <HuntiqLogo
              size="md"
              showText
              subtitle={t.nav.universal_marketplace}
              href="/"
            />
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {t.footer.tagline}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF3FF] dark:bg-[#1769E0]/15 text-[#1769E0] dark:text-[#38A5FF] text-[11px] font-bold">
              <ShieldCheck size={13} />
              <span>{t.footer.verified_platform}</span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold border border-emerald-200/60 dark:border-emerald-800/60">
              <Shield size={12} className="text-[#16A36A]" />
              <span>{t.footer.protected_transactions}</span>
            </div>
          </div>
        </div>

        {/* 3-Column Navigation Grid on Mobile, 4 Columns on Tablet/Desktop */}
        <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-4 gap-2 sm:gap-6 py-5">
          {/* Col 1: Buying */}
          <div className="space-y-2 sm:space-y-3">
            <h4 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1">
              <ShoppingBag size={12} className="text-[#1769E0] shrink-0" />
              <span className="truncate">{t.footer.buying}</span>
            </h4>
            <nav className="flex flex-col gap-1 sm:gap-1.5">
              {[
                { href: '/products?type=sale', label: t.footer.all_products_sale },
                { href: '/products?condition=new', label: t.footer.brand_new_items },
                { href: '/products?condition=used', label: t.footer.pre_owned_items },
                { href: '/products?cat=property', label: t.footer.land_property },
                { href: '/help#buyer-protection', label: t.footer.buyer_protection },
              ].map(({ href, label }) => (
                <Link
                  key={href + label}
                  href={href}
                  className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-400 hover:text-[#1769E0] dark:hover:text-[#38A5FF] transition-colors py-0.5 truncate block"
                >
                  <span>{label}</span>
                </Link>
              ))}
            </nav>
          </div>

          {/* Col 2: Selling & Renting */}
          <div className="space-y-2 sm:space-y-3">
            <h4 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1">
              <Store size={12} className="text-[#1769E0] shrink-0" />
              <span className="truncate">{t.footer.selling_renting}</span>
            </h4>
            <nav className="flex flex-col gap-1 sm:gap-1.5">
              {[
                { href: '/seller/product/new?type=sale', label: t.footer.start_selling },
                { href: '/seller/product/new?type=rent', label: t.footer.list_rental_property },
                { href: '/help#seller-guidelines', label: t.footer.seller_guidelines },
                { href: '/seller/login', label: t.footer.seller_dashboard },
                { href: '/#tier-system', label: t.footer.gold_premium_tiers },
              ].map(({ href, label }) => (
                <Link
                  key={href + label}
                  href={href}
                  className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-400 hover:text-[#1769E0] dark:hover:text-[#38A5FF] transition-colors py-0.5 truncate block"
                >
                  <span>{label}</span>
                </Link>
              ))}
            </nav>
          </div>

          {/* Col 3: Support & Help (Shows top 5 essential links on mobile, customer support on desktop) */}
          <div className="space-y-2 sm:space-y-3">
            <h4 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1">
              <HelpCircle size={12} className="text-[#1769E0] shrink-0" />
              <span className="truncate">{t.footer.customer_support}</span>
            </h4>
            {/* Mobile View: Combined Support & Legal shortcuts */}
            <nav className="flex md:hidden flex-col gap-1">
              {[
                { href: '/help', label: t.footer.help },
                { href: '/contact', label: t.footer.contact },
                { href: '/help#faq', label: t.footer.faq_title },
              ].map(({ href, label }) => (
                <Link
                  key={href + label}
                  href={href}
                  className="text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-[#1769E0] dark:hover:text-[#38A5FF] transition-colors py-0.5 truncate block"
                >
                  <span>{label}</span>
                </Link>
              ))}
            </nav>
            {/* Desktop View: Full Customer Support links */}
            <nav className="hidden md:flex flex-col gap-1.5">
              {[
                { href: '/help', label: t.footer.help },
                { href: '/contact', label: t.footer.contact },
                { href: '/help#faq', label: t.footer.faq_title },
              ].map(({ href, label }) => (
                <Link
                  key={href + label}
                  href={href}
                  className="text-sm font-bold text-slate-600 dark:text-slate-400 hover:text-[#1769E0] dark:hover:text-[#38A5FF] transition-colors py-0.5 block"
                >
                  <span>{label}</span>
                </Link>
              ))}
            </nav>
          </div>

          {/* Col 4: dedicated policies column on tablet and desktop */}
          <div className="hidden md:block space-y-3">
            <h4 className="text-sm font-black uppercase tracking-widest text-slate-900 dark:text-white flex items-center gap-1.5">
              <FileText size={13} className="text-[#1769E0]" />
              <span>{t.footer.policies_language}</span>
            </h4>
            <nav className="flex flex-col gap-1.5">
              {[
                { href: '/terms', label: t.footer.terms },
                { href: '/privacy', label: t.footer.privacy },
                { href: '/help#safety', label: t.footer.safety_guidelines },
              ].map(({ href, label }) => (
                <Link
                  key={href + label}
                  href={href}
                  className="text-sm font-bold text-slate-600 dark:text-slate-400 hover:text-[#1769E0] dark:hover:text-[#38A5FF] transition-colors py-0.5 block"
                >
                  <span>{label}</span>
                </Link>
              ))}
            </nav>
          </div>
        </div>

        {/* Full width policy links on mobile so long labels remain readable. */}
        <section className="border-t border-[var(--color-border)] py-4 md:hidden" aria-label={t.footer.policies_language}>
          <h4 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
            <FileText size={13} className="shrink-0 text-[#1769E0]" />
            <span>{t.footer.policies_language}</span>
          </h4>
          <nav className="mt-2 flex flex-col gap-1.5">
            {[
              { href: '/terms', label: t.footer.terms },
              { href: '/privacy', label: t.footer.privacy },
              { href: '/help#safety', label: t.footer.safety_guidelines },
            ].map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className="py-0.5 text-xs font-bold text-slate-600 transition-colors hover:text-[#1769E0] dark:text-slate-400 dark:hover:text-[#38A5FF]"
              >
                {label}
              </Link>
            ))}
          </nav>
        </section>

        {/* Bottom Copyright Strip */}
        <div className="flex flex-col sm:flex-row items-center justify-between pt-4 border-t border-[var(--color-border)] gap-2">
          <p className="text-xs sm:text-sm font-medium text-slate-500 text-center sm:text-left">
            {t.footer.copyright}
          </p>
          <div className="flex items-center gap-3 text-xs sm:text-sm font-bold text-slate-500">
            <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <Shield size={12} className="text-[#16A36A]" />
              {t.footer.protected_transactions}
            </span>
            <span className="flex items-center gap-1 text-slate-600 dark:text-slate-400">
              <ShieldCheck size={12} className="text-[#1769E0]" />
              <span>{t.nav.universal_marketplace}</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
