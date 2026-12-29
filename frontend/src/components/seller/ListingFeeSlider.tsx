'use client';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import {
  LISTING_DURATION_OPTIONS,
  calcListingFeeHourly,
  type SellerTier,
  type ListingDurationOption,
} from '@/lib/constants/fees';
import { TrendingUp, Clock, Star, Pencil, Zap } from 'lucide-react';
import { useLocale } from '@/hooks/useLocale';

interface Props {
  price: number;
  /** Seller's actual tier from their account stats */
  tier?: SellerTier;
  selectedDays: number;
  onChange: (days: number) => void;
}

const TIER_BADGE: Record<SellerTier, { color: string }> = {
  normal:  { color: 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300' },
  gold:    { color: 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400' },
  premium: { color: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400' },
  ultra:   { color: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400' },
};

function resolveTier(tier: SellerTier): SellerTier { return tier; }

const MIN_HOURS = 1;
const MAX_HOURS = 8760; // 1 year in hours

export function ListingFeeSlider({ price, tier = 'normal', selectedDays, onChange }: Props) {
  const { t, locale } = useLocale();
  const lf = t.listing_fee;
  const [selectedHours, setSelectedHours] = useState(() => Math.max(4, selectedDays * 24));
  const [manualMode, setManualMode] = useState(false);
  const [manualInput, setManualInput] = useState(String(selectedHours));
  const [settings, setSettings] = useState<any>(null);

  useEffect(() => {
    api.getPublicPaymentSettings().then(setSettings).catch(() => {});
  }, []);

  // Synchronize when parent passes updated selectedDays
  useEffect(() => {
    const h = Math.max(1, selectedDays * 24);
    setSelectedHours(h);
    setManualInput(String(h));
  }, [selectedDays]);

  const effectiveTier = resolveTier(tier);
  const breakdown = useMemo(
    () => calcListingFeeHourly(effectiveTier, price, selectedHours, settings),
    [effectiveTier, price, selectedHours, settings],
  );

  const badge = TIER_BADGE[effectiveTier];

  const applyManualHours = (raw: string) => {
    const n = parseInt(raw, 10);
    if (!isNaN(n)) {
      const clamped = Math.max(MIN_HOURS, Math.min(MAX_HOURS, n));
      setSelectedHours(clamped);
      onChange(Math.max(1, Math.ceil(clamped / 24)));
      setManualInput(String(clamped));
    }
  };

  const selectPreset = (opt: ListingDurationOption) => {
    setSelectedHours(opt.hours);
    onChange(Math.max(1, Math.ceil(opt.hours / 24)));
    setManualInput(String(opt.hours));
    setManualMode(false);
  };

  const durationLabel = (hours: number) => {
    if (hours < 24) return lf.duration_demand_flash_tpl.replace('{hours}', String(hours));
    const days = Math.round(hours / 24);
    if (days === 1) return lf.duration_24_hours_1_day;
    if (days < 7) return lf.duration_hours_days_tpl.replace('{hours}', String(hours)).replace('{days}', String(days));
    if (days === 7) return lf.duration_1_week_168_hours;
    if (days < 30) return lf.duration_days_weeks_tpl.replace('{days}', String(days)).replace('{weeks}', String(Math.round(days / 7)));
    if (days === 30) return lf.duration_1_month_720_hours;
    return lf.duration_days_tpl.replace('{days}', String(days));
  };

  const [baseTime] = useState(() => Date.now());
  const expiryDateStr = useMemo(() => {
    return new Date(baseTime + selectedHours * 3_600_000).toLocaleString(locale);
  }, [baseTime, locale, selectedHours]);

  const durationOptions: Record<number, { label: string; badge?: string }> = {
    4: { label: lf.duration_4h, badge: lf.badge_high_demand },
    24: { label: lf.duration_24h, badge: lf.badge_urgent },
    48: { label: lf.duration_48h },
    72: { label: lf.duration_72h },
    168: { label: lf.duration_week },
    720: { label: lf.duration_month },
  };

  return (
    <div className="flex flex-col gap-3 bg-zinc-50 dark:bg-zinc-800/60 rounded-2xl p-4 border border-zinc-200 dark:border-zinc-700">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Clock size={14} className="text-orange-600" />
          <p className="text-xs font-black uppercase tracking-widest opacity-60">{lf.demand_duration_title}</p>
        </div>
        <span className={`flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${badge.color}`}>
          <Star size={9} /> {effectiveTier === 'ultra' ? (t.ui as any).tier_ultra : t.tier[effectiveTier]}
        </span>
      </div>

      {/* Preset pills */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
        {LISTING_DURATION_OPTIONS.map((opt) => (
          <button
            key={opt.hours}
            type="button"
            onClick={() => selectPreset(opt)}
            className={`py-2 px-1 rounded-xl text-[10px] font-black text-center transition-all ${
              !manualMode && selectedHours === opt.hours
                ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/20'
                : 'bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 hover:border-orange-400'
            }`}
          >
            <div>{durationOptions[opt.hours]?.label}</div>
            {durationOptions[opt.hours]?.badge && (
              <div className="text-[8px] opacity-80 font-normal truncate mt-0.5">{durationOptions[opt.hours].badge}</div>
            )}
          </button>
        ))}
      </div>

      {/* Manual hours toggle */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setManualMode(m => !m)}
          className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border transition-all ${
            manualMode
              ? 'bg-orange-600 text-white border-orange-600'
              : 'border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:border-orange-400 hover:text-orange-600'
          }`}
        >
          <Pencil size={11} /> {lf.custom_hours}
        </button>
        {manualMode && (
          <div className="flex items-center gap-1.5 flex-1">
            <input
              type="number"
              min={MIN_HOURS}
              max={MAX_HOURS}
              value={manualInput}
              onChange={e => setManualInput(e.target.value)}
              onBlur={e => applyManualHours(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && applyManualHours(manualInput)}
              className="w-24 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-orange-600 bg-white dark:bg-zinc-800 transition-all"
              placeholder={lf.hours_example}
            />
            <span className="text-xs text-zinc-400">{lf.hours_example_hint}</span>
          </div>
        )}
      </div>

      {/* Selected duration summary */}
      <div className="flex items-center gap-2 text-xs text-zinc-500">
        <Clock size={11} className="text-orange-600 shrink-0" />
        <span>
          {lf.selected}: <strong className="text-zinc-800 dark:text-zinc-200">{durationLabel(selectedHours)}</strong>
          {' '}— {lf.active_until} {expiryDateStr}
        </span>
      </div>

      {/* Fee breakdown */}
      {price > 0 && (
        <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-700 p-3 space-y-2">
          <div className="flex items-center gap-1.5 mb-1">
            <TrendingUp size={12} className="text-orange-600" />
            <p className="text-[10px] font-black uppercase tracking-widest text-orange-600">{lf.demand_dynamic_fee}</p>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <span className="opacity-50">{lf.startup_rate}</span>
            <span className="font-bold text-right">{breakdown.startupPct}%</span>

            <span className="opacity-50">{lf.duration_hours}</span>
            <span className="font-bold text-right">{selectedHours} {lf.hours}</span>

            <span className="opacity-50">{lf.rate_calculation}</span>
            <span className="font-bold text-right text-sky-600">
              {selectedHours <= 4 ? `⚡ ${lf.flash_discounted}` : selectedHours <= 24 ? `🔥 ${lf.daily_rate}` : lf.hourly_percentile}
            </span>
          </div>

          <div className="border-t border-zinc-100 dark:border-zinc-800 pt-2 mt-1 space-y-1">
            <div className="flex justify-between text-xs">
              <span className="opacity-50">{lf.calculated_fee_rate}</span>
              <span className="font-black text-orange-600">{breakdown.totalFeePercent}%</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="opacity-50">{lf.total_fee_amount}</span>
              <span className="font-bold text-red-500">− ETB {breakdown.totalFeeAmount.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm font-black">
              <span>{lf.you_receive}</span>
              <span className="text-green-600">ETB {breakdown.sellerGets.toLocaleString()}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
