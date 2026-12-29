'use client';

/**
 * HomeBannerHero
 * ──────────────
 * Rotating marketplace banner with a desktop text overlay and a full mobile photo row.
 * The mobile location search and headline sit below the photo to keep it unobscured.
 *
 * Tapping the search trigger opens a full-screen modal (covers everything).
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { MapPin, X, Loader2, Search, ChevronRight, ShoppingBag, Home, Briefcase } from 'lucide-react';
import { api } from '@/lib/api';
import { useLocale } from '@/hooks/useLocale';
import { buildDiscoverySearchURL } from '@/lib/discovery-search';
import type { LocationValue } from '@/components/location/LocationSelector';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Banner {
  id: number; banner_type: string; media_type: 'image' | 'video';
  media_url: string; title: string; subtitle: string;
  link_url: string; promotion_text: string; is_active: boolean; sort_order: number;
}

// 10 scenarios — one image each, cycles automatically
const FALLBACK_BANNERS: Banner[] = [
  { id:0, banner_type:'seller', media_type:'image', media_url:'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=1600&q=85', title:'Sell your electronics',  subtitle:'Phones, laptops, tablets — list in 2 minutes',      link_url:'', promotion_text:'0% fee first week',    is_active:true, sort_order:1 },
  { id:0, banner_type:'seller', media_type:'image', media_url:'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=1600&q=85', title:'List your vehicle',       subtitle:'Cars, motorbikes, trucks — reach buyers fast',     link_url:'', promotion_text:'Top placement included', is_active:true, sort_order:2 },
  { id:0, banner_type:'seller', media_type:'image', media_url:'https://images.unsplash.com/photo-1560184897-ae75f418493e?w=1600&q=85', title:'Rent out your property',   subtitle:'Apartments, villas, commercial spaces',            link_url:'', promotion_text:'Free first month',       is_active:true, sort_order:3 },
  { id:0, banner_type:'seller', media_type:'image', media_url:'https://images.unsplash.com/photo-1521737711867-e3b97375f902?w=1600&q=85', title:'Post a job vacancy',      subtitle:'Reach thousands of skilled candidates',            link_url:'', promotion_text:'Post free today',         is_active:true, sort_order:4 },
  { id:0, banner_type:'seller', media_type:'image', media_url:'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=1600&q=85', title:'Sell your furniture',      subtitle:'Sofas, beds, tables — fast pickup',                link_url:'', promotion_text:'Gold sellers get top',    is_active:true, sort_order:5 },
  { id:0, banner_type:'buyer',  media_type:'image', media_url:'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=1600&q=85', title:'Find phones & gadgets',  subtitle:'Browse verified listings in your city',            link_url:'', promotion_text:'',                       is_active:true, sort_order:6 },
  { id:0, banner_type:'buyer',  media_type:'image', media_url:'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1600&q=85', title:'Find your next home',     subtitle:'Rent in Bole, Kirkos, CMC & more',                link_url:'', promotion_text:'',                       is_active:true, sort_order:7 },
  { id:0, banner_type:'buyer',  media_type:'image', media_url:'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=1600&q=85', title:'Find work near you',      subtitle:'Full-time, part-time, freelance jobs',             link_url:'', promotion_text:'',                       is_active:true, sort_order:8 },
  { id:0, banner_type:'buyer',  media_type:'image', media_url:'https://images.unsplash.com/photo-1573246123716-6b1782bfc499?w=1600&q=85', title:'Buy fresh & local',       subtitle:'Directly from farmers in your region',             link_url:'', promotion_text:'',                       is_active:true, sort_order:9 },
  { id:0, banner_type:'buyer',  media_type:'image', media_url:'https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=1600&q=85', title:'Invest in property',       subtitle:'Find land & houses across Ethiopia',               link_url:'', promotion_text:'',                       is_active:true, sort_order:10 },
];

const ACCENT     = '#1769E0';
const SLIDE_MS   = 5000;
const FADE_MS    = 800;

// The intent picker is the BUYER search flow ("What are you looking for?"), so each
// listing type is labelled from the buyer's point of view.
const INTENTS = [
  { value: 'all',      icon: Search,      labelKey: 'intent_browse_all' },
  { value: 'sale',     icon: ShoppingBag, labelKey: 'intent_buy'        },
  { value: 'rent',     icon: Home,        labelKey: 'intent_rent'       },
  { value: 'announce', icon: Briefcase,   labelKey: 'intent_service'    },
] as const;

// ── Full-screen search modal ───────────────────────────────────────────────────

interface SearchModalProps { onClose: () => void }

function SearchModal({ onClose }: SearchModalProps) {
  const { t, locale } = useLocale();
  const ui = t.ui as any;
  const router = useRouter();

  const [step,     setStep]     = useState<1 | 2>(1);
  const [query,    setQuery]    = useState('');
  const [location, setLocation] = useState<LocationValue>({});
  const [locLabel, setLocLabel] = useState('');
  const [results,  setResults]  = useState<any[]>([]);
  const [loading,  setLoading]  = useState(false);
  const [gpsLoad,  setGpsLoad]  = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setTimeout(() => inputRef.current?.focus(), 80); }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [onClose]);

  useEffect(() => {
    const q = query.trim();
    if (!q || step === 2) { setResults([]); return; }
    setLoading(true);
    const t = setTimeout(() => {
      api.searchLocationHierarchy(q, locale)
        .then(r => setResults(r ?? []))
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 220);
    return () => clearTimeout(t);
  }, [query, locale, step]);

  const extractLevels = (node: any): LocationValue => {
    const lv: LocationValue = {};
    for (const bc of node.breadcrumbs ?? []) {
      if (bc.location_type === 'region' || bc.location_type === 'city') lv.region = bc.name;
      if (bc.location_type === 'zone')    lv.zone    = bc.name;
      if (bc.location_type === 'subcity') lv.subcity = bc.name;
      if (bc.location_type === 'woreda')  lv.woreda  = bc.name;
    }
    if (node.location_type === 'region' || node.location_type === 'city') lv.region = node.name_en ?? node.name;
    if (node.id) lv.location_hierarchy_id = node.id;
    return lv;
  };

  const applyNode = (node: any) => {
    const lv = extractLevels(node);
    setLocation(lv);
    const display = [lv.subcity, lv.region].filter(Boolean).join(', ');
    setLocLabel(display); setQuery(display); setResults([]); setStep(2);
  };

  const handleGps = () => {
    if (!navigator.geolocation) return;
    setGpsLoad(true);
    navigator.geolocation.getCurrentPosition(
      async pos => {
        try {
          const res = await api.reverseGeocode(pos.coords.latitude, pos.coords.longitude, locale);
          const m = (res as any)?.data?.matched_location ?? (res as any)?.matched_location ?? {};
          if (m.region || m.city) {
            const lv: LocationValue = { region: m.region || m.city, subcity: m.subcity || '', woreda: m.woreda || '', location_hierarchy_id: m.location_id };
            setLocation(lv);
            setLocLabel([m.subcity, m.region || m.city].filter(Boolean).join(', '));
            setStep(2);
          }
        } catch {}
        setGpsLoad(false);
      },
      () => setGpsLoad(false),
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const handleIntent = (v: string) => {
    router.push(buildDiscoverySearchURL({ query: '', location, categoryId: undefined, listingType: v as any }));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[500] flex flex-col"
      style={{ background: 'rgba(5,10,20,0.97)', backdropFilter: 'blur(16px)' }}>

      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-5 pb-4 border-b border-white/8 shrink-0">
        <button type="button" onClick={onClose}
          className="w-9 h-9 flex items-center justify-center rounded-xl text-white/50 hover:text-white hover:bg-white/8 transition-colors shrink-0">
          <X size={20} />
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-[9px] font-black uppercase tracking-widest text-blue-400 mb-0.5">
            {step === 1 ? (ui.hero_eyebrow) : (ui.intent_heading)}
          </p>
          <p className="text-sm font-black text-white truncate">
            {step === 1 ? (ui.loc_search_placeholder) : (locLabel || query)}
          </p>
        </div>
        {step === 2 && (
          <button type="button" onClick={() => { setStep(1); setLocation({}); setQuery(''); setLocLabel(''); }}
            className="text-xs text-white/40 hover:text-white px-2 py-1 rounded-lg hover:bg-white/8 shrink-0">
            {ui.clear_location}
          </button>
        )}
      </div>

      {/* Step 1 — location search */}
      {step === 1 && (
        <div className="flex flex-col flex-1 overflow-hidden px-4 pt-4">
          <div className="flex items-center gap-2 mb-4 shrink-0">
            <button type="button" onClick={handleGps} disabled={gpsLoad}
              className="w-11 h-11 flex items-center justify-center rounded-xl shrink-0 transition-all"
              style={{ background: ACCENT }}>
              {gpsLoad ? <Loader2 size={18} className="animate-spin text-white" /> : <MapPin size={18} className="text-white" />}
            </button>
            <div className="flex-1 relative">
              <input ref={inputRef} type="text" autoComplete="off" inputMode="search" enterKeyHint="search"
                value={query} onChange={e => { setQuery(e.target.value); setLocation({}); }}
                placeholder={ui.loc_search_placeholder}
                className="w-full h-11 rounded-xl bg-white/8 text-white text-sm font-medium placeholder-white/30 outline-none px-4 pr-10 border border-white/12 focus:border-blue-500/60 focus:bg-white/12 transition-all" />
              {loading && <Loader2 size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 animate-spin pointer-events-none" />}
              {query && !loading && (
                <button type="button" onMouseDown={e => e.preventDefault()}
                  onClick={() => { setQuery(''); setResults([]); inputRef.current?.focus(); }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white p-0.5 rounded-full">
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain -mx-4 px-4">
            {results.length > 0 ? (
              <div className="space-y-1">
                {results.slice(0, 10).map((node, i) => {
                  const name = locale === 'am' ? (node.name_am || node.name_en) : locale === 'or' ? (node.name_om || node.name_en) : locale === 'ti' ? (node.name_ti || node.name_en) : node.name_en;
                  const path = (node.breadcrumbs ?? []).filter((b: any) => b.location_type !== 'country').map((b: any) => b.name).join(' › ');
                  return (
                    <button key={node.id ?? i} type="button" onClick={() => applyNode(node)}
                      className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl hover:bg-white/8 active:bg-white/12 transition-colors text-left min-h-[52px]">
                      <MapPin size={16} className="text-blue-400 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-white truncate">{name}</p>
                        {path && <p className="text-xs text-white/40 truncate mt-0.5">{path}</p>}
                      </div>
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md bg-white/8 text-white/40 shrink-0">{node.location_type}</span>
                      <ChevronRight size={14} className="text-white/30 shrink-0" />
                    </button>
                  );
                })}
              </div>
            ) : query.length >= 2 && !loading ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3 text-white/30">
                <Search size={28} />
                <p className="text-sm">{ui.loc_no_results}</p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 gap-3 text-white/20">
                <MapPin size={32} />
                <p className="text-sm text-center max-w-xs leading-relaxed">
                  {ui.loc_search_hint}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 2 — intent */}
      {step === 2 && (
        <div className="flex flex-col flex-1 overflow-hidden px-4 pt-6">
          <div className="flex items-center gap-2 mb-6 px-4 py-3 rounded-xl bg-emerald-500/15 border border-emerald-500/25 shrink-0">
            <MapPin size={16} className="text-emerald-400 shrink-0" />
            <span className="text-sm font-bold text-emerald-300 flex-1 truncate">{locLabel || query}</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {INTENTS.map(({ value, icon: Icon, labelKey }) => (
              <button key={value} type="button" onClick={() => handleIntent(value)}
                className="flex flex-col items-center justify-center gap-2 py-5 rounded-2xl font-bold text-white active:scale-[0.97] transition-all"
                style={{
                  background: value === 'all' ? 'rgba(255,255,255,0.1)' : value === 'sale' ? 'rgba(234,88,12,0.75)' : value === 'rent' ? 'rgba(23,105,224,0.75)' : 'rgba(16,163,106,0.75)',
                  border: '1.5px solid rgba(255,255,255,0.15)',
                }}>
                <Icon size={26} className="shrink-0" />
                <span className="text-sm font-black">{(t.ui as any)[labelKey] ?? value}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main HomeBannerHero ────────────────────────────────────────────────────────

export function HomeBannerHero() {
  const { t } = useLocale();
  const ui = t.ui as any;

  const [banners,     setBanners]     = useState<Banner[]>(FALLBACK_BANNERS);
  const [active,      setActive]      = useState(0);
  const [fading,      setFading]      = useState(false);
  const [searchOpen,  setSearchOpen]  = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let alive = true;
    // Load from DB — merge seller + buyer banners sorted by sort_order
    Promise.all([api.getBanners('seller' as any), api.getBanners('buyer' as any)])
      .then(([s, b]) => {
        if (!alive) return;
        const all = [...(Array.isArray(s) ? s : []), ...(Array.isArray(b) ? b : [])];
        if (all.length > 0) setBanners(all.sort((a, b) => a.sort_order - b.sort_order));
      }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const total = banners.length;

  const goTo = useCallback((next: number) => {
    if (fading) return;
    setFading(true);
    setTimeout(() => { setActive(next); setFading(false); }, FADE_MS);
  }, [fading]);

  useEffect(() => {
    if (total <= 1) return;
    timerRef.current = setTimeout(() => goTo((active + 1) % total), SLIDE_MS);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [active, total, goTo]);

  const slide = banners[active] ?? FALLBACK_BANNERS[0];
  const idx   = (active % 10) + 1;
  const scenarioType = slide.banner_type === 'seller' ? 'seller' : 'buyer';
  const fallbackScenarioIndex = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10][active % 10];
  const scenarioIndex = slide.id === 0 ? fallbackScenarioIndex : idx;
  const scenLabel = ui[`scenario_${scenarioType}_${scenarioIndex}`] ?? slide.title;
  const heroMessages = [
    ui.hero_message_1,
    ui.hero_message_2,
    ui.hero_message_3,
    ui.hint_1,
    ui.hint_2,
    ui.hint_3,
  ];
  const heroMessage = heroMessages[active % heroMessages.length];

  return (
    <>
      {searchOpen && <SearchModal onClose={() => setSearchOpen(false)} />}

      {/* ── Responsive banner wrapper ── */}
      <div
        className="relative z-20 grid h-auto w-full grid-cols-1 overflow-visible bg-zinc-950 lg:h-[48svh] lg:min-h-[320px] lg:max-h-[560px] lg:grid-cols-[40%_60%] lg:grid-rows-1"
        aria-label={ui.hero_banner_region}
      >
        {/* Show the whole photo above the copy on mobile; full right 60% on desktop. */}
        <div className="relative col-start-1 row-start-1 flex h-[clamp(220px,40svh,360px)] w-full items-center justify-center overflow-hidden bg-zinc-950 lg:col-start-2 lg:row-start-1 lg:h-full"
          style={{ opacity: fading ? 0 : 1, transition: `opacity ${FADE_MS}ms ease-in-out` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={slide.media_url} alt={slide.title}
            className="block h-full w-full object-cover" loading="eager"
            onError={e => { (e.currentTarget as HTMLElement).style.display = 'none'; }} />
          {total > 1 && (
            <div className="absolute bottom-1 right-4 z-10 flex items-center gap-1.5">
              {banners.map((_, i) => (
                <button key={i} type="button" onClick={() => goTo(i)} aria-label={`Slide ${i + 1}`}
                  className="rounded-full transition-all"
                  style={{ width: i === active ? '14px' : '5px', height: '5px', background: i === active ? ACCENT : 'rgba(255,255,255,0.4)' }} />
              ))}
            </div>
          )}
        </div>

        {/* ── Content column — col 1 on desktop, full-width below image on mobile ── */}
        <div className="relative col-start-1 row-start-2 flex w-full flex-col bg-zinc-950 lg:col-start-1 lg:row-start-1 lg:h-full lg:bg-gradient-to-br lg:from-slate-950 lg:via-[#0E1B33] lg:to-[#102A4C]">

          {/* Headline + location search */}
          <div className="relative z-10 flex flex-1 flex-col justify-center px-3 pb-4 sm:px-5 lg:px-7 lg:pb-6">
            <div className="rounded-2xl border border-white/20 bg-slate-950/75 p-4 text-center shadow-2xl backdrop-blur-md sm:p-5 lg:border-0 lg:bg-transparent lg:p-0 lg:text-left lg:shadow-none lg:backdrop-blur-0">
              {/* Eyebrow */}
              <div className="mb-2 hidden items-center gap-2 lg:flex">
                <MapPin size={16} className="shrink-0 text-blue-300" />
                <span className="text-[11px] font-black uppercase tracking-[0.08em] text-blue-200 sm:text-xs">
                  {ui.hero_eyebrow}
                </span>
              </div>

              {/* Headline */}
              <h1
                aria-label={ui.hero_slogan_line1}
                tabIndex={0}
                className="mb-3 max-w-full overflow-x-auto whitespace-nowrap text-left font-black leading-[1.08] tracking-tight text-white drop-shadow-xl text-lg sm:text-xl lg:text-4xl xl:text-5xl"
                style={{ textShadow: '0 2px 16px rgba(0,0,0,0.7)', scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}>
                <span className="inline">{ui.hero_slogan_line1}</span>
              </h1>

              {/* Rotating marketplace message changes with the banner. */}
              <p className="mb-2 hidden max-w-2xl text-sm font-bold leading-relaxed text-white lg:block lg:text-base"
                style={{ opacity: fading ? 0 : 1, transition: `opacity ${FADE_MS}ms ease-in-out`, textShadow: '0 1px 8px rgba(0,0,0,0.8)' }}>
                {heroMessage}
              </p>

              {/* Category scenario stays in sync with the changing image. */}
              <p className="mb-3 hidden w-fit max-w-full truncate rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-bold leading-tight text-white/95 lg:block lg:text-xs"
                style={{ opacity: fading ? 0 : 1, transition: `opacity ${FADE_MS}ms ease-in-out`, textShadow: '0 1px 8px rgba(0,0,0,0.8)' }}>
                {scenLabel}
              </p>

              {/* Search trigger button */}
              <button type="button" onClick={() => setSearchOpen(true)}
                className="mx-auto flex h-12 w-full max-w-sm items-center gap-3 rounded-xl border border-white/70 bg-white px-4 text-left text-sm font-bold text-zinc-800 shadow-lg transition-colors hover:bg-blue-50 lg:mx-0 lg:max-w-full lg:text-base">
                <Search size={19} className="shrink-0 text-[#1769E0]" />
                <span className="min-w-0 flex-1 truncate text-left text-zinc-700">
                  {ui.hero_location_search}
                </span>
                <MapPin size={18} className="shrink-0 text-[#1769E0]" />
              </button>
            </div>
          </div>
        </div>

      </div>
    </>
  );
}
