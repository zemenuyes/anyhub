'use client';
import { useState, useRef, useEffect, useCallback, FormEvent } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useLocale } from '@/hooks/useLocale';
import { api } from '@/lib/api';
import { Search, X, ChevronRight, ChevronLeft, Tag, MapPin } from 'lucide-react';
import { locPath } from '@/lib/location';
import { buildDiscoverySearchURL } from '@/lib/discovery-search';

/**
 * Minimal search bar contract:
 * - A typed query ("phone") shows plain matches only: category/product names + locations.
 *   Internal hierarchy (Electronics › Communication › Smartphones) is a system grouping
 *   detail and is NEVER displayed or required to act on.
 * - Clicking any dropdown row performs the search immediately (one search = one click).
 *   Only an explicit category browse (empty input, or the small chevron on a broad
 *   category) opens the in-popover drilldown, and every row there also searches in
 *   one click.
 */

interface SearchEntry {
  id: number;
  label: string;
  isLeaf?: boolean;
}

interface DrilldownCrumb {
  id: number;
  name: string;
  slug: string;
}

interface DrilldownChild {
  id: number;
  name: string;
  slug: string;
  is_leaf?: boolean;
}

export function SearchBar() {
  const { t, locale } = useLocale();
  const u = (t as any)?.ui ?? {};
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeQuery = searchParams.get('search') || searchParams.get('q') || '';

  const langKey = (locale === 'am' || locale === 'om' || locale === 'or' || locale === 'ti')
    ? (locale === 'or' ? 'om' : locale)
    : 'en';

  const [q, setQ] = useState(routeQuery);
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const [rootCategories, setRootCategories] = useState<SearchEntry[]>([]);
  const [liveResults, setLiveResults] = useState<SearchEntry[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [locationSuggestions, setLocationSuggestions] = useState<any[]>([]);

  // In-popover drilldown, only used for explicit category browsing
  const [drilldownStack, setDrilldownStack] = useState<DrilldownCrumb[]>([]);
  const [drilldownChildren, setDrilldownChildren] = useState<DrilldownChild[]>([]);
  const [drilldownLoading, setDrilldownLoading] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const locationDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const locAbortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      searchAbortRef.current?.abort();
      locAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    setQ(routeQuery);
    setOpen(false);
    setDrilldownStack([]);
  }, [pathname, routeQuery]);

  const extractLocalizedName = useCallback(
    (item: any): string => {
      if (!item) return '';
      if (item.i18n && item.i18n[langKey]) return item.i18n[langKey];
      if (langKey === 'am' && item.name_am) return item.name_am;
      if (langKey === 'om' && item.name_om) return item.name_om;
      if (langKey === 'ti' && item.name_ti) return item.name_ti;
      return item.name || item.name_en || item.slug || '';
    },
    [langKey]
  );

  // Root categories for the empty-input browse view
  useEffect(() => {
    api.getRootCategories(locale)
      .then(roots => {
        if (!Array.isArray(roots)) return;
        setRootCategories(
          roots.map(root => ({
            id: root.id,
            label: extractLocalizedName(root),
            isLeaf: root.is_leaf ?? false,
          }))
        );
      })
      .catch(() => {});
  }, [locale, extractLocalizedName]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Fetch children whenever the drilldown stack changes
  useEffect(() => {
    if (drilldownStack.length === 0) return;
    const current = drilldownStack[drilldownStack.length - 1];
    let cancelled = false;
    const timer = setTimeout(() => {
      setDrilldownLoading(true);
      api.getCategoryChildren(current.id, locale)
        .catch(() => [])
        .then(children => {
          if (cancelled) return;
          setDrilldownChildren(
            Array.isArray(children)
              ? children.map(c => ({
                  id: c.id,
                  name: extractLocalizedName(c),
                  slug: c.slug,
                  is_leaf: c.is_leaf,
                }))
              : []
          );
          setDrilldownLoading(false);
          setHighlighted(-1);
        });
    }, 0);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [drilldownStack, locale, extractLocalizedName]);

  const getActiveContext = useCallback((): 'sale' | 'rent' | 'announce' | '' => {
    if (pathname === '/rent') return 'rent';
    if (pathname === '/demand') return 'announce';
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const t = (sp.get('type') || sp.get('listing_type') || '').toLowerCase();
      if (t === 'sale' || t === 'rent' || t === 'announce') return t;
    }
    return '';
  }, [pathname]);

  // Derived from the current URL — no mirrored state needed
  const activeContext = getActiveContext();

  const productsUrl = (options: {
    query?: string;
    location?: { location_hierarchy_id?: number; region?: string; zone?: string; subcity?: string; woreda?: string };
    categoryId?: number;
  } = {}) => buildDiscoverySearchURL({
    query: options.query ?? '',
    location: options.location ?? {},
    categoryId: options.categoryId,
    listingType: getActiveContext() || 'all',
  });

  const currentProductsSearchUrl = (query: string, categoryId?: number) => {
    const currentSearch = typeof window !== 'undefined' ? window.location.search : searchParams.toString();
    const params = new URLSearchParams(currentSearch);
    params.delete('search');
    params.delete('q');
    if (query.trim()) params.set('search', query.trim());
    if (categoryId !== undefined) {
      for (const key of ['category_id', 'category_hierarchy_id', 'cat', 'subcategory', 'item']) params.delete(key);
      params.set('category_id', String(categoryId));
      params.set('category_hierarchy_id', String(categoryId));
    }
    const serialized = params.toString();
    return `/products${serialized ? `?${serialized}` : ''}`;
  };

  // One click = the search is executed immediately
  const searchInCategory = (id: number) => {
    setOpen(false);
    setDrilldownStack([]);
    router.push(pathname === '/products' ? currentProductsSearchUrl('', id) : productsUrl({ categoryId: id }));
  };

  const buildLocationUrl = (r: any) => {
    const hid = r.id ?? r.location_hierarchy_id;
    if (pathname === '/products') {
      const params = new URLSearchParams(searchParams.toString());
      params.delete('search');
      params.delete('q');
      for (const key of ['location_hierarchy_id', 'region', 'zone', 'subcity', 'woreda', 'kebele']) params.delete(key);
      if (hid) {
        params.set('location_hierarchy_id', String(hid));
      } else {
        for (const key of ['region', 'zone', 'subcity', 'woreda'] as const) {
          const value = r[key];
          if (value) params.set(key, value);
        }
      }
      const serialized = params.toString();
      return `/products${serialized ? `?${serialized}` : ''}`;
    }
    if (hid) {
      return productsUrl({ location: { location_hierarchy_id: Number(hid) } });
    }
    return productsUrl({
      location: { region: r.region, zone: r.zone, subcity: r.subcity, woreda: r.woreda },
    });
  };

  const startDrilldown = (cat: { id: number; name: string; slug: string }) => {
    setDrilldownChildren([]);
    setDrilldownStack(prev => [...prev, cat]);
    setHighlighted(-1);
  };

  const popDrilldown = () => {
    setDrilldownStack(prev => prev.slice(0, -1));
    setHighlighted(-1);
  };

  const jumpToDrilldownIndex = (idx: number) => {
    setDrilldownStack(prev => prev.slice(0, idx + 1));
    setHighlighted(-1);
  };

  const handleChange = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const val = ev.target.value;
    setQ(val);
    setHighlighted(-1);
    setOpen(true);
    if (drilldownStack.length > 0) setDrilldownStack([]);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    if (locationDebounceRef.current) clearTimeout(locationDebounceRef.current);
    searchAbortRef.current?.abort();
    locAbortRef.current?.abort();

    const clean = val.trim();
    if (clean) {
      setSearchLoading(true);

      const searchCtrl = new AbortController();
      searchAbortRef.current = searchCtrl;
      searchDebounceRef.current = setTimeout(async () => {
        try {
          const results = await api.searchCategories(clean, locale, 10, searchCtrl.signal);
          setLiveResults(
            Array.isArray(results)
              ? results.map(r => ({
                  id: r.id,
                  label: extractLocalizedName(r),
                  isLeaf: r.is_leaf,
                }))
              : []
          );
        } catch (err: any) {
          if (err?.name !== 'AbortError') setLiveResults([]);
        } finally {
          if (!searchCtrl.signal.aborted) setSearchLoading(false);
        }
      }, 200);

      const locCtrl = new AbortController();
      locAbortRef.current = locCtrl;
      locationDebounceRef.current = setTimeout(async () => {
        try {
          // Town-first: search the town directory; fall back to legacy location search.
          const towns = await api.searchTowns(clean, locale, 4, locCtrl.signal);
          if ((towns ?? []).length > 0) {
            setLocationSuggestions(towns.slice(0, 4));
          } else {
            const legacy = await api.searchLocations(clean, locCtrl.signal);
            setLocationSuggestions(legacy.slice(0, 3));
          }
        } catch (err: any) {
          if (err?.name !== 'AbortError') setLocationSuggestions([]);
        }
      }, 300);

      if (pathname === '/products') {
        debounceRef.current = setTimeout(() => {
          router.replace(currentProductsSearchUrl(clean), { scroll: false });
        }, 500);
      }
    } else {
      setLiveResults([]);
      setSearchLoading(false);
      setLocationSuggestions([]);
      if (pathname === '/products') {
        debounceRef.current = setTimeout(() => {
          router.replace(currentProductsSearchUrl(''), { scroll: false });
        }, 300);
      }
    }
  };

  const displayList = q.trim().length >= 1 ? liveResults : rootCategories;
  const isDrilldownActive = drilldownStack.length > 0;
  const currentCrumb = isDrilldownActive ? drilldownStack[drilldownStack.length - 1] : null;

  const handleSubmit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setOpen(false);

    if (highlighted >= 0) {
      if (isDrilldownActive && drilldownChildren[highlighted]) {
        searchInCategory(drilldownChildren[highlighted].id);
        return;
      }
      if (!isDrilldownActive && displayList[highlighted]) {
        searchInCategory(displayList[highlighted].id);
        return;
      }
    }

    if (q.trim()) {
      router.push(pathname === '/products' ? currentProductsSearchUrl(q) : productsUrl({ query: q.trim() }));
    } else {
      router.push(pathname === '/products' ? currentProductsSearchUrl('') : productsUrl());
    }
  };

  const handleKeyDown = (ev: React.KeyboardEvent) => {
    if (!open) return;

    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      const maxLen = isDrilldownActive ? drilldownChildren.length : displayList.length;
      setHighlighted(h => Math.min(h + 1, maxLen - 1));
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      setHighlighted(h => Math.max(h - 1, -1));
    } else if (ev.key === 'Escape') {
      setOpen(false);
    } else if (ev.key === 'Backspace' && q === '' && isDrilldownActive) {
      ev.preventDefault();
      popDrilldown();
    }
  };

  const clear = () => {
    setQ('');
    setOpen(false);
    setDrilldownStack([]);
    setLocationSuggestions([]);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    if (locationDebounceRef.current) clearTimeout(locationDebounceRef.current);
    searchAbortRef.current?.abort();
    locAbortRef.current?.abort();
    if (pathname === '/products') {
      router.replace(currentProductsSearchUrl(''), { scroll: false });
    }
    inputRef.current?.focus();
  };

  const highlight = (label: string, query: string) => {
    if (!query.trim()) return <span>{label}</span>;
    const idx = label.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return <span>{label}</span>;
    return (
      <>
        {label.slice(0, idx)}
        <mark className="bg-orange-200 dark:bg-orange-800 text-inherit rounded px-0.5">
          {label.slice(idx, idx + query.length)}
        </mark>
        {label.slice(idx + query.length)}
      </>
    );
  };

  const renderLocationPath = (r: any): string => {
    // Town directory node: breadcrumbs hold the full path.
    if (r.location_type === 'town' || r.location_type === 'city') {
      const bcs: any[] = Array.isArray(r.breadcrumbs) ? r.breadcrumbs : [];
      const parts: string[] = [];
      const nameEn = r.name_en || r.name || '';
      if (nameEn) parts.push(nameEn);
      for (const bc of bcs) {
        if (bc.location_type === 'zone' || bc.location_type === 'region') {
          const n = bc.name || '';
          if (n && !parts.includes(n)) parts.push(n);
        }
      }
      return parts.join(' › ');
    }
    return locPath(r, locale);
  };
  const rowCls = (active: boolean): string =>
    `w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors ${
      active ? 'bg-[#EAF3FF] dark:bg-[#1769E0]/15' : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
    }`;

  return (
    <div ref={containerRef} className="relative w-full">
      <form onSubmit={handleSubmit} className="relative flex w-full">
        <Search
          className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none"
          size={15}
        />
        <input
          ref={inputRef}
          type="text"
          value={q}
          onChange={handleChange}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={
            activeContext === 'announce'
              ? (t.ui as any).search_announce_placeholder
              : activeContext === 'rent'
              ? (t.ui as any).search_rent_placeholder
              : (t.ui as any).search_marketplace_placeholder
          }
          autoComplete="off"
          aria-label={
            activeContext === 'announce'
              ? (t.ui as any).search_announce_placeholder
              : activeContext === 'rent'
              ? (t.ui as any).search_rent_placeholder
              : (t.ui as any).search_marketplace_placeholder
          }
          className="hq-input min-w-0 pl-9 pr-12 py-2 rounded-full text-base sm:text-sm"
        />
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
          {(q || routeQuery) && (
            <button
              type="button"
              onClick={clear}
              className="touch-target rounded-full text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-colors tap-bounce active:scale-90"
              aria-label={t.ui.clear_search}
              title={t.ui.clear_search}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </form>

      {open && (
        <div className="absolute top-full left-0 right-0 mt-2 rounded-2xl hq-surface-raised shadow-2xl z-[200] max-h-[min(24rem,58dvh)] overflow-y-auto">
          {isDrilldownActive && currentCrumb ? (
            /* Explicit category browsing: plain children list, one click searches */
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5 px-3 py-2 bg-zinc-50 dark:bg-zinc-800/80 border-b border-zinc-200 dark:border-zinc-800 text-xs">
                <button
                  type="button"
                  onMouseDown={popDrilldown}
                  className="flex items-center gap-1 text-[#1769E0] font-bold hover:underline px-1.5 py-0.5 rounded hover:bg-[#EAF3FF] dark:hover:bg-[#1769E0]/20 transition-colors"
                >
                  <ChevronLeft size={14} />
                  <span>{u.back}</span>
                </button>
                <span className="text-zinc-300 dark:text-zinc-700">|</span>
                <div className="flex items-center gap-1 overflow-x-auto text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                  <button
                    type="button"
                    onMouseDown={() => setDrilldownStack([])}
                    className="hover:text-[#1769E0] transition-colors whitespace-nowrap"
                  >
                    {u.stat_categories}
                  </button>
                  {drilldownStack.map((crumb, idx) => (
                    <div key={crumb.id} className="flex items-center gap-1 whitespace-nowrap">
                      <ChevronRight size={10} className="text-zinc-400" />
                      {idx === drilldownStack.length - 1 ? (
                        <span className="font-bold text-[#1769E0]">{crumb.name}</span>
                      ) : (
                        <button
                          type="button"
                          onMouseDown={() => jumpToDrilldownIndex(idx)}
                          className="hover:text-[#1769E0] transition-colors"
                        >
                          {crumb.name}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {drilldownLoading ? (
                <div className="py-8 text-center">
                  <div className="inline-block animate-spin w-5 h-5 border-2 border-[#1769E0] border-t-transparent rounded-full mb-2" />
                  <p className="text-xs text-zinc-400 font-medium">{u.loading}</p>
                </div>
              ) : drilldownChildren.length === 0 ? (
                <div className="px-4 py-6 text-center">
                  <p className="text-xs text-zinc-400">{u.search_no_subcategories}</p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-50 dark:divide-zinc-800/50">
                  {drilldownChildren.map((child, i) => {
                    const isActive = highlighted === i;
                    return (
                      <div
                        key={child.id}
                        className={`flex items-center justify-between transition-colors ${
                          isActive
                            ? 'bg-[#EAF3FF] dark:bg-[#1769E0]/15'
                            : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                        }`}
                      >
                        <button
                          type="button"
                          onMouseDown={() => searchInCategory(child.id)}
                        className="flex-1 flex min-h-11 items-center gap-2.5 px-3 py-2 min-w-0 text-left"
                        >
                          <Tag size={13} className="text-[#1769E0] shrink-0" />
                          <p className="text-sm font-semibold truncate">{child.name}</p>
                        </button>
                        {!child.is_leaf && (
                          <button
                            type="button"
                            title={u.search_explore_inside}
                            onMouseDown={e => {
                              e.stopPropagation();
                              startDrilldown(child);
                            }}
                            className="mr-2 p-1 text-zinc-400 hover:text-[#1769E0] rounded transition-colors"
                          >
                            <ChevronRight size={15} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div>
              {/* Location matches */}
              {(() => {
                const seen = new Set<string>();
                const uniqueLocs = locationSuggestions.filter(r => {
                  const p = locPath(r, locale);
                  if (!p || seen.has(p)) return false;
                  seen.add(p);
                  return true;
                });
                if (uniqueLocs.length === 0) return null;

                const locBadge = u.search_location_badge;

                return (
                  <div className="border-b border-zinc-100 dark:border-zinc-800">
                    {uniqueLocs.map((r, i) => (
                      <button
                        key={i}
                        type="button"
                        onMouseDown={() => {
                          setOpen(false);
                          router.push(buildLocationUrl(r));
                        }}
                        className={rowCls(false)}
                      >
                        <MapPin size={14} className="text-[#1769E0] shrink-0" />
                        <p className="text-sm font-bold truncate">{renderLocationPath(r)}</p>
                        <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full shrink-0 ml-auto bg-[#EAF3FF] dark:bg-[#1769E0]/20 text-[#1769E0]">
                          {locBadge}
                        </span>
                      </button>
                    ))}
                  </div>
                );
              })()}

              {/* Header */}
              <div className="px-3 pt-2.5 pb-1">
                <p className="text-[10px] font-black uppercase tracking-widest opacity-40">
                  {q.trim() ? `${u.search_matches_for} "${q}"` : u.browse_categories}
                </p>
              </div>

              {/* No match */}
              {displayList.length === 0 && q.trim().length >= 1 && (
                <div className="px-4 py-6 text-center">
                  <p className="text-sm font-bold opacity-40">
                    {u.no_match_for} &quot;{q}&quot;
                  </p>
                  <p className="text-xs opacity-30 mt-1">
                    {u.try_different_word}
                  </p>
                </div>
              )}

              {/* Plain result rows: name only, click searches immediately */}
              {displayList.map((entry, i) => {
                const isActive = i === highlighted;
                const typing = q.trim().length >= 1;
                return (
                  <div
                    key={`entry-${entry.id}-${i}`}
                    className={`flex items-center justify-between transition-colors ${
                      isActive
                        ? 'bg-[#EAF3FF] dark:bg-[#1769E0]/15'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                    }`}
                  >
                    <button
                      type="button"
                      onMouseDown={() => {
                        if (!typing && !entry.isLeaf) {
                          // Empty-input browse: a broad category opens its children
                          startDrilldown({
                            id: entry.id,
                            name: entry.label,
                            slug: String(entry.id),
                          });
                        } else {
                          searchInCategory(entry.id);
                        }
                      }}
                      onMouseEnter={() => setHighlighted(i)}
                      className="flex-1 flex min-h-11 items-center gap-3 px-3 py-2 min-w-0 text-left"
                    >
                      <Tag size={14} className="text-[#1769E0] shrink-0" />
                      <p className="text-sm font-bold truncate">
                        {highlight(entry.label, q)}
                      </p>
                    </button>
                    {!entry.isLeaf && (
                      <button
                        type="button"
                        title={u.search_explore_inside}
                        onMouseDown={e => {
                          e.stopPropagation();
                          startDrilldown({
                            id: entry.id,
                            name: entry.label,
                            slug: String(entry.id),
                          });
                        }}
                        className="mr-2 p-1 text-zinc-400 hover:text-[#1769E0] rounded transition-colors"
                      >
                        <ChevronRight size={15} />
                      </button>
                    )}
                  </div>
                );
              })}

              {/* Free-text search option */}
              {q.trim().length >= 1 && (
                <div className="border-t border-zinc-100 dark:border-zinc-800">
                  <button
                    type="button"
                    onMouseDown={() => {
                      setOpen(false);
                      router.push(pathname === '/products' ? currentProductsSearchUrl(q) : productsUrl({ query: q.trim() }));
                    }}
                    className={rowCls(false)}
                  >
                    <Search size={14} className="text-[#1769E0] shrink-0" />
                    <p className="text-sm font-bold">
                      {u.search_products_for_query} &quot;
                      <span className="text-[#1769E0]">{q}</span>&quot;
                    </p>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
