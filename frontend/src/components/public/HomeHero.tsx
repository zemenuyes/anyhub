'use client';

/**
 * HomeHero — the full home page body
 * ────────────────────────────────────
 * Layout (top → bottom):
 *   1. HomeBannerHero  — rotating banner, location search, and merged promo copy
 *   2. Referral promo  — invite & earn
 */

import Link from 'next/link';
import {
  ArrowRight, Gift, Users, Wallet, CheckCircle2,
} from 'lucide-react';
import { useLocale } from '@/hooks/useLocale';
import { usePaymentSettings } from '@/hooks/usePaymentSettings';
import { fmtTpl } from '@/lib/i18n';
import { HomeBannerHero } from '@/components/public/HomeBannerHero';

export function HomeHero() {
  const { t } = useLocale();
  const { settings } = usePaymentSettings();
  const ui = t.ui as any;

  return (
    <div className="relative w-full overflow-hidden">

      {/* 1 ── Banner + docked discovery bar */}
      <HomeBannerHero />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pb-12">

        {/* Referral promo */}
        <div className="relative rounded-3xl overflow-hidden border border-[var(--color-border-strong)] dark:border-[#1769E0]/30 shadow-lg surface-dots-hero mt-2">
          <div className="absolute inset-0 bg-gradient-to-br from-[#fef6d8]/75 via-[#eef5ff]/75 to-[#f7ecfd]/75 dark:from-[#161028]/75 dark:via-[#0b1f3b]/75 dark:to-[#082428]/75" />
          <div className="relative z-10 px-6 py-8 lg:px-10 lg:py-10 flex flex-col lg:flex-row items-center gap-8">
            <div className="flex-1 text-center lg:text-left space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest bg-[#EAF3FF] dark:bg-[#1769E0]/20 text-[#1769E0] dark:text-[#38A5FF] border border-[#1769E0]/30">
                <Gift size={12} /> {ui.referral_promo_badge}
              </div>
              <h2 className="text-2xl lg:text-3xl font-black text-zinc-900 dark:text-white leading-tight">
                {ui.referral_promo_title}{' '}
                <span className="text-[#1769E0]">{fmtTpl(ui.referral_earn_forever_tpl, { rate: settings.referral_commission_rate })}</span>
              </h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-lg mx-auto lg:mx-0">
                {fmtTpl(ui.referral_desc_tpl ?? ui.referral_promo_desc, { rate: settings.referral_commission_rate })}
              </p>
              <div className="flex flex-wrap justify-center lg:justify-start gap-2.5 pt-1">
                <Link href="/auth?tab=register" className="inline-flex items-center gap-2 bg-[#1769E0] hover:bg-[#1055BD] text-white font-black text-xs sm:text-sm px-5 py-2.5 rounded-xl transition-all shadow-md">
                  <Users size={15} /> {ui.create_single_account}
                </Link>
                <Link href="/buyer/referral" className="inline-flex items-center gap-2 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-bold text-xs sm:text-sm px-5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700">
                  {ui.referral_cta_dashboard} <ArrowRight size={13} />
                </Link>
              </div>
            </div>
            <div className="shrink-0 grid grid-cols-2 gap-2.5 w-full max-w-xs">
              {([
                { icon: <Wallet size={18} />,       value: `${settings.referral_commission_rate}%`,        label: ui.stat_commission,      color: 'text-orange-600' },
                { icon: <Users  size={18} />,        value: '∞',                                            label: ui.stat_invites,          color: 'text-blue-600'   },
                { icon: <Gift   size={18} />,        value: `ETB ${settings.min_referral_withdrawal}+`,     label: ui.stat_min_payout,      color: 'text-green-600'  },
                { icon: <CheckCircle2 size={18} />,  value: '1×',                                           label: ui.stat_unified_account,  color: 'text-purple-600' },
              ] as const).map(({ icon, value, label, color }) => (
                <div key={String(label)} className="flex flex-col items-center gap-1 p-3.5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/80 text-center">
                  <span className={color}>{icon}</span>
                  <span className={`text-lg font-black leading-none ${color}`}>{value}</span>
                  <span className="text-[10px] font-bold text-zinc-400">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
