'use client';
import { useState, useEffect, useMemo, useRef, Suspense } from 'react';

export const dynamic = 'force-dynamic';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Category, Product, ProductFilters } from '@/types';
import { ProductCard } from '@/components/public/ProductCard';
import { RentalProductCard } from '@/components/public/RentalProductCard';
import { LocationSelector, type LocationValue } from '@/components/location/LocationSelector';
import { NearMeFindButton } from '@/components/location/NearMeFindButton';
import { Spinner } from '@/components/ui/Spinner';
import { useLocale } from '@/hooks/useLocale';
import { resolveCategoryTitle, findCategoryPath, getCategoryEmoji, orderRootCategories, PUBLIC_CATEGORY_SLUGS } from '@/lib/taxonomy';
import { useAuth } from '@/context/AuthContext';
import {
  ShoppingBag, ChevronDown, SlidersHorizontal, X,
  LayoutGrid, ChevronRight, MapPin, Star,
  ShieldCheck, Sliders, ShieldAlert, Navigation, AlertTriangle, RotateCcw,
  Sparkles, Layers,
} from 'lucide-react';
import { formatLocationParts } from '@/lib/location';
import { getDiscoveryLocationFilters, getDiscoverySearchFilters, hasDiscoveryLocation } from '@/lib/discovery-search';

// ── Tier banner shown to buyers ───────────────────────────────────────────────
function TierBanner() {
  const { isBuyer, buyerTier, entitlements } = useAuth();
  const { t } = useLocale();
  if (!isBuyer || buyerTier === 'premium' || buyerTier === 'ultra' || entitlements?.capabilities?.includes('gallery_full_view')) return null;
  const u = t.ui;
  return (
    <div className={`mx-[2%] sm:mx-[4%] lg:mx-[6%] mt-3 rounded-2xl px-4 py-2.5 flex items-center gap-3 text-xs font-semibold border ${buyerTier === 'gold'
      ? 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800 text-yellow-800 dark:text-yellow-300'
      : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
      }`}>
      <Star size={13} className={buyerTier === 'gold' ? 'text-yellow-500' : 'text-zinc-400'} />
      <span>
        {buyerTier === 'gold'
          ? u.gold_buyer_banner
          : u.normal_buyer_banner}
      </span>
      <Link href="/buyer/dashboard" className="ml-auto shrink-0 font-black text-[#1769E0] dark:text-[#38A5FF] hover:underline">
        {u.upgrade_arrow}
      </Link>
    </div>
  );
}


// ── Main page ─────────────────────────────────────────────────────────────────
function ProductsContent() {
  const { t, locale } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchKey = searchParams.toString();
  const routeHasLocation = hasDiscoveryLocation(searchParams);

  const [categories, setCategories] = useState<Category[]>([]);
  const [loadedCategoryLocale, setLoadedCategoryLocale] = useState('');
  const categoriesLoaded = loadedCategoryLocale === locale;

  // chipCategories: filtered and ordered by PUBLIC_CATEGORY_SLUGS so the
  // chip bar only shows consumer-relevant root categories, in a logical order,
  // with no duplicates and no niche B2B/regulatory roots.
  // The database taxonomy is authoritative: every root the API returns is shown.
  // PUBLIC_CATEGORY_SLUGS only decides the display order of the preferred roots.
  const chipCategories = useMemo<Category[]>(
    () => orderRootCategories(categories, PUBLIC_CATEGORY_SLUGS),
    [categories],
  );
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  // Seed the first request from the URL so location-first entry never briefly
  // requests the unfiltered listing feed.
  const [filters, setFilters] = useState<ProductFilters>(() => getDiscoverySearchFilters(searchParams) as ProductFilters);
  const [appliedSearchKey, setAppliedSearchKey] = useState(searchKey);
  const [visibleCount, setVisibleCount] = useState(24);
  const [activeCatId, setActiveCatId] = useState<number | undefined>();
  const [activeSub, setActiveSub] = useState<string | undefined>();
  const [activeItem, setActiveItem] = useState<string | undefined>();
  const [activeRegion, setActiveRegion] = useState<string>('');
  const [activeZone, setActiveZone] = useState<string>('');
  const [activeSubcity, setActiveSubcity] = useState<string>('');
  const [activeWoreda, setActiveWoreda] = useState<string>('');
  const [activeLocationHierarchyId, setActiveLocationHierarchyId] = useState<number | undefined>();
  const [locationGateValue, setLocationGateValue] = useState<LocationValue>({});
  const [locationGateError, setLocationGateError] = useState('');
  const [activeCondition, setActiveCondition] = useState<'all' | 'new' | 'used'>('all');
  const [listingType, setListingType] = useState<'all' | 'sale' | 'rent' | 'announce'>(() => {
    const type = searchParams.get('type') || searchParams.get('listing_type');
    return type === 'sale' || type === 'rent' || type === 'announce' ? type : 'all';
  });
  const [sortBy, setSortBy] = useState<'trending' | 'newest' | 'nearest' | 'views' | 'price_asc' | 'price_desc'>('trending');
  const [maxDistance, setMaxDistance] = useState<number | undefined>(undefined);

  // Filter State: Price & Proximity
  const [minPriceInput, setMinPriceInput] = useState<string>('');
  const [maxPriceInput, setMaxPriceInput] = useState<string>('');
  const [activeMinPrice, setActiveMinPrice] = useState<number | undefined>(undefined);
  const [activeMaxPrice, setActiveMaxPrice] = useState<number | undefined>(undefined);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const productsRequestId = useRef(0);

  // Slide-over Filter Drawer State & Drafts
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [drawerDirty, setDrawerDirty] = useState(false);
  const [drawerError, setDrawerError] = useState('');
  const filterTriggerRef = useRef<HTMLButtonElement | null>(null);
  const filterCloseRef = useRef<HTMLButtonElement | null>(null);
  const filterDialogRef = useRef<HTMLDivElement | null>(null);
  const [drawerType, setDrawerType] = useState<'all' | 'sale' | 'rent' | 'announce'>('all');
  const [drawerCondition, setDrawerCondition] = useState<'all' | 'new' | 'used'>('all');
  const [drawerMinPrice, setDrawerMinPrice] = useState<string>('');
  const [drawerMaxPrice, setDrawerMaxPrice] = useState<string>('');
  const [drawerRegion, setDrawerRegion] = useState<string>('');
  const [drawerZone, setDrawerZone] = useState<string>('');
  const [drawerSubcity, setDrawerSubcity] = useState<string>('');
  const [drawerWoreda, setDrawerWoreda] = useState<string>('');
  const [drawerLocationHierarchyId, setDrawerLocationHierarchyId] = useState<number | undefined>();
  const categoryResolutionPending = !categoriesLoaded && Boolean(searchParams.get('cat') || searchParams.get('subcategory') || searchParams.get('item'));
  const routeFiltersPending = appliedSearchKey !== searchKey || categoryResolutionPending;

  useEffect(() => {
    if (!filterDrawerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusFrame = window.requestAnimationFrame(() => filterCloseRef.current?.focus());
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFilterDrawerOpen(false);
      if (event.key !== 'Tab' || !filterDialogRef.current) return;
      const focusable = [...filterDialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      filterTriggerRef.current?.focus();
    };
  }, [filterDrawerOpen]);

  useEffect(() => {
    let cancelled = false;
    const sortCats = (list: Category[]) => [...list].sort((a, b) => {
      const orderA = a.display_order ?? a.sort_order ?? 999;
      const orderB = b.display_order ?? b.sort_order ?? 999;
      if (orderA !== orderB) return orderA - orderB;
      return (a.name || '').localeCompare(b.name || '');
    });

    const loadCategories = async () => {
      try {
        const tree = await api.getCategoryTree(locale);
        if (Array.isArray(tree) && tree.length > 0) {
          if (!cancelled) {
            setCategories(sortCats(tree));
            setLoadedCategoryLocale(locale);
          }
          return;
        }
      } catch { /* Fall back to the flat category endpoint. */ }

      try {
        const cats = await api.getCategories();
        if (!cancelled) setCategories(sortCats(cats));
      } catch {
        if (!cancelled) setCategories([]);
      } finally {
        if (!cancelled) setLoadedCategoryLocale(locale);
      }
    };

    void loadCategories();
    return () => { cancelled = true; };
  }, [locale]);

  useEffect(() => {
    const f: ProductFilters = getDiscoverySearchFilters(searchParams) as ProductFilters;
    const search = searchParams.get('search') || searchParams.get('q');
    const catId = searchParams.get('category_id');
    const catHierarchyId = searchParams.get('category_hierarchy_id');
    const catSlugParam = searchParams.get('cat');
    const sub = searchParams.get('subcategory');
    const item = searchParams.get('item');

    const typeParam = searchParams.get('type') || searchParams.get('listing_type');
    const resolvedType: 'all' | 'sale' | 'rent' | 'announce' =
      typeParam === 'sale' || typeParam === 'rent' || typeParam === 'announce' ? typeParam : 'all';
    setListingType(resolvedType);

    if (search) f.search = search;

    const ANNOUNCE_SUBTYPES = new Set([
      'job_vacancy',
      'recruitment',
      'professional_availability',
      'service_announcement',
      'business_opportunity',
      'event',
      'community_notice',
    ]);
    const isAnnounceSubtype = resolvedType === 'announce' && !!sub && ANNOUNCE_SUBTYPES.has(sub);

    // Resolve category path from most specific identifier to least specific
    const targetCategoryKey = item || (isAnnounceSubtype ? undefined : sub) || catHierarchyId || catId || catSlugParam;
    const resolvedPath = targetCategoryKey ? findCategoryPath(categories, targetCategoryKey) : [];
    const activeTargetNode = resolvedPath.length > 0 ? resolvedPath[resolvedPath.length - 1] : undefined;

    if (activeTargetNode) {
      f.category_id = activeTargetNode.id;
      f.category_hierarchy_id = activeTargetNode.id;
      setActiveCatId(activeTargetNode.id);
    } else {
      setActiveCatId(undefined);
    }

    if (sub) { f.subcategory = sub; setActiveSub(sub); } else { setActiveSub(undefined); }
    if (item) { f.item = item; setActiveItem(item); } else { setActiveItem(undefined); }

    const woreda = searchParams.get('woreda');
    const subcity = searchParams.get('subcity');
    const zone = searchParams.get('zone');
    const region = searchParams.get('region');
    const locationFilters = getDiscoveryLocationFilters(searchParams);
    Object.assign(f, locationFilters);
    setActiveLocationHierarchyId(locationFilters.location_hierarchy_id);

    if (woreda) { setActiveWoreda(woreda); } else { setActiveWoreda(''); }
    if (subcity) { setActiveSubcity(subcity); } else { setActiveSubcity(''); }
    if (zone) { setActiveZone(zone); } else { setActiveZone(''); }
    if (region) { setActiveRegion(region); } else { setActiveRegion(''); }

    // Master Filters: Price min/max
    const minP = searchParams.get('min_price');
    const maxP = searchParams.get('max_price');
    if (minP) {
      const p = parseFloat(minP);
      if (!isNaN(p)) {
        f.min_price = p;
        setActiveMinPrice(p);
        setMinPriceInput(minP);
      }
    } else {
      setActiveMinPrice(undefined);
      setMinPriceInput('');
    }
    if (maxP) {
      const p = parseFloat(maxP);
      if (!isNaN(p)) {
        f.max_price = p;
        setActiveMaxPrice(p);
        setMaxPriceInput(maxP);
      }
    } else {
      setActiveMaxPrice(undefined);
      setMaxPriceInput('');
    }

    // Master Filters: Condition
    const condParam = searchParams.get('condition');
    if (condParam === 'new' || condParam === 'used') {
      setActiveCondition(condParam);
    } else {
      setActiveCondition('all');
    }

    // Master Filters: GPS proximity coordinates
    const latParam = searchParams.get('lat');
    const lngParam = searchParams.get('lng');
    if (latParam && lngParam) {
      const lat = parseFloat(latParam);
      const lng = parseFloat(lngParam);
      if (!isNaN(lat) && !isNaN(lng)) {
        f.lat = lat;
        f.lng = lng;
        setUserCoords({ lat, lng });
      }
    } else {
      setUserCoords(null);
    }

    // Sort order: Trending (default), newest, nearest, views, price_asc, price_desc
    const sortParam = (searchParams.get('sort_by') || searchParams.get('sort')) as any;
    if (sortParam && ['trending', 'newest', 'nearest', 'views', 'price_asc', 'price_desc'].includes(sortParam)) {
      setSortBy(sortParam);
      f.sort_by = sortParam;
    } else {
      setSortBy('trending');
      f.sort_by = 'trending';
    }

    const maxDistParam = searchParams.get('max_distance');
    if (maxDistParam) {
      const d = parseFloat(maxDistParam);
      if (!isNaN(d) && d > 0) {
        setMaxDistance(d);
        f.max_distance = d;
      }
    } else {
      setMaxDistance(undefined);
    }

    setFilters(f);
    setAppliedSearchKey(searchKey);
  }, [searchParams, searchKey, categories, locale]);

  useEffect(() => {
    const requestId = ++productsRequestId.current;
    if (!routeHasLocation || routeFiltersPending) return;

    setLoading(true);
    setFetchError(null);
    setVisibleCount(24);
    const apiFilters: ProductFilters = { ...filters };
    if (activeCondition !== 'all' && listingType !== 'announce') apiFilters.condition = activeCondition;
    if (listingType !== 'all') apiFilters.listing_type = listingType;
    if (activeMinPrice !== undefined) apiFilters.min_price = activeMinPrice;
    if (activeMaxPrice !== undefined) apiFilters.max_price = activeMaxPrice;
    if (sortBy) apiFilters.sort_by = sortBy;
    if (maxDistance) apiFilters.max_distance = maxDistance;
    if (userCoords) {
      apiFilters.lat = userCoords.lat;
      apiFilters.lng = userCoords.lng;
      if (!sortBy || sortBy === 'trending') {
        apiFilters.sort_by = 'nearest';
      }
    }
    apiFilters.locale = locale;
    apiFilters.preferred_language = locale;

    api.getProducts(apiFilters)
      .then(data => {
        if (requestId !== productsRequestId.current) return;
        setProducts(data);
        setFetchError(null);
      })
      .catch((err: any) => {
        if (requestId !== productsRequestId.current) return;
        setProducts([]);
        setFetchError(err?.message || (t.ui as any).products_load_error);
      })
      .finally(() => {
        if (requestId === productsRequestId.current) setLoading(false);
      });
  }, [filters, activeCondition, listingType, activeMinPrice, activeMaxPrice, userCoords, sortBy, maxDistance, locale, retryKey, routeHasLocation, routeFiltersPending]);

  // Active category lineage: full path from root down to the currently active node
  const explicitCategoryKey = activeItem || activeSub || activeCatId || searchParams.get('item') || searchParams.get('subcategory') || searchParams.get('category_hierarchy_id') || searchParams.get('category_id') || searchParams.get('cat');
  const activeTargetKey = explicitCategoryKey;
  const activePath = useMemo(() => {
    return findCategoryPath(categories, activeTargetKey);
  }, [categories, activeTargetKey]);

  const activeNode = activePath.length > 0 ? activePath[activePath.length - 1] : undefined;
  const parentNode = activePath.length > 1 ? activePath[activePath.length - 2] : undefined;
  const childOptions = activeNode ? (activeNode.children ?? []) : categories;

  const activeLocParts = formatLocationParts({ region: activeRegion, zone: activeZone, subcity: activeSubcity, woreda: activeWoreda }, locale);
  const activeLocLabel = activeLocParts.join(' › ') || (activeLocationHierarchyId ? `${t.ui.location_label} #${activeLocationHierarchyId}` : '');

  const buildUrl = (
    optsOrCatId?: number | {
      catId?: number;
      catSlug?: string;
      sub?: string;
      item?: string;
      search?: string;
      loc?: { region?: string; zone?: string; subcity?: string; woreda?: string; location_hierarchy_id?: number };
      overrideType?: 'all' | 'sale' | 'rent' | 'announce';
      overrideCond?: 'all' | 'new' | 'used';
      minP?: string;
      maxP?: string;
      coords?: { lat: number; lng: number } | null;
      sort?: string;
      maxDist?: number | null;
    },
    subArg?: string,
    itemArg?: string,
    searchArg?: string,
    locArg?: { region?: string; zone?: string; subcity?: string; woreda?: string; location_hierarchy_id?: number },
    overrideTypeArg?: 'all' | 'sale' | 'rent' | 'announce'
  ) => {
    let opts: {
      catId?: number;
      catSlug?: string;
      sub?: string;
      item?: string;
      search?: string;
      loc?: { region?: string; zone?: string; subcity?: string; woreda?: string; location_hierarchy_id?: number };
      overrideType?: 'all' | 'sale' | 'rent' | 'announce';
      overrideCond?: 'all' | 'new' | 'used';
      minP?: string;
      maxP?: string;
      coords?: { lat: number; lng: number } | null;
      sort?: string;
      maxDist?: number | null;
    } = {};

    if (typeof optsOrCatId === 'number') {
      opts = {
        catId: optsOrCatId,
        sub: subArg,
        item: itemArg,
        search: searchArg,
        loc: locArg,
        overrideType: overrideTypeArg,
      };
    } else if (optsOrCatId && typeof optsOrCatId === 'object') {
      opts = optsOrCatId;
    }
    const p = new URLSearchParams();
    const typeToUse = opts?.overrideType !== undefined ? opts.overrideType : listingType;
    if (typeToUse && typeToUse !== 'all') p.set('type', typeToUse);

    const condToUse = opts?.overrideCond !== undefined ? opts.overrideCond : activeCondition;
    if (condToUse && condToUse !== 'all' && typeToUse !== 'announce') p.set('condition', condToUse);

    const catToUse = ('catId' in opts) ? opts.catId : activeCatId;
    if (catToUse) {
      p.set('category_id', String(catToUse));
      p.set('category_hierarchy_id', String(catToUse));
    }

    const catSlugToUse = ('catSlug' in opts) ? opts.catSlug : (activePath[0]?.slug);
    if (catSlugToUse && catToUse) p.set('cat', catSlugToUse);

    const subToUse = ('sub' in opts) ? opts.sub : activeSub;
    if (subToUse && (catToUse || typeToUse === 'announce')) p.set('subcategory', subToUse);

    const itemToUse = ('item' in opts) ? opts.item : activeItem;
    if (itemToUse && catToUse) p.set('item', itemToUse);

    const searchToUse = ('search' in opts) ? opts.search : filters.search;
    if (searchToUse) p.set('search', searchToUse);

    const minPToUse = opts?.minP !== undefined ? opts.minP : (activeMinPrice !== undefined ? String(activeMinPrice) : '');
    if (minPToUse) p.set('min_price', minPToUse);

    const maxPToUse = opts?.maxP !== undefined ? opts.maxP : (activeMaxPrice !== undefined ? String(activeMaxPrice) : '');
    if (maxPToUse) p.set('max_price', maxPToUse);

    const coordsToUse = opts?.coords !== undefined ? opts.coords : userCoords;
    if (coordsToUse) {
      p.set('lat', coordsToUse.lat.toFixed(6));
      p.set('lng', coordsToUse.lng.toFixed(6));
    }

    const sortToUse = opts?.sort !== undefined ? opts.sort : sortBy;
    if (sortToUse && sortToUse !== 'trending') {
      p.set('sort_by', sortToUse);
    }

    const maxDistToUse = opts?.maxDist !== undefined ? opts.maxDist : maxDistance;
    if (maxDistToUse) {
      p.set('max_distance', String(maxDistToUse));
    }

    const l = opts?.loc ?? {
      region: activeRegion || undefined,
      zone: activeZone || undefined,
      subcity: activeSubcity || undefined,
      woreda: activeWoreda || undefined,
      location_hierarchy_id: activeLocationHierarchyId,
    };
    if (l.location_hierarchy_id) {
      p.set('location_hierarchy_id', String(l.location_hierarchy_id));
      if (l.region) p.set('region', l.region);
      if (l.zone) p.set('zone', l.zone);
      if (l.subcity) p.set('subcity', l.subcity);
      if (l.woreda) p.set('woreda', l.woreda);
    } else if (l.woreda) p.set('woreda', l.woreda);
    else if (l.subcity) p.set('subcity', l.subcity);
    else if (l.zone) p.set('zone', l.zone);
    else if (l.region) p.set('region', l.region);

    return `/products${p.toString() ? '?' + p.toString() : ''}`;
  };

  const buildLocationGateUrl = (location: LocationValue) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const key of ['location_hierarchy_id', 'region', 'zone', 'subcity', 'woreda', 'kebele']) params.delete(key);
    if (location.location_hierarchy_id) params.set('location_hierarchy_id', String(location.location_hierarchy_id));
    for (const key of ['region', 'zone', 'subcity', 'woreda'] as const) {
      const value = location[key];
      if (value) params.set(key, value);
    }
    return `/products${params.toString() ? `?${params.toString()}` : ''}`;
  };

  const navigateToCategory = (target: Category) => {
    const targetPath = findCategoryPath(categories, target.id);
    const root = targetPath[0];
    const sub = targetPath.length > 1 ? targetPath[1] : undefined;
    const item = targetPath.length > 2 ? targetPath[2] : undefined;

    setActiveCatId(target.id);
    setActiveSub(sub?.slug);
    setActiveItem(item?.slug);

    router.push(buildUrl({
      catId: target.id,
      catSlug: root?.slug,
      sub: sub?.slug,
      item: item?.slug,
    }));
  };

  const clearCategorySelection = () => {
    setActiveCatId(undefined);
    setActiveSub(undefined);
    setActiveItem(undefined);
    router.push(buildUrl({
      catId: undefined,
      catSlug: undefined,
      sub: undefined,
      item: undefined,
    }));
  };

  const detectNearMe = () => {
    if (typeof window === 'undefined' || !navigator?.geolocation) {
      alert((t.ui as any).geolocation_unavailable);
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setUserCoords({ lat, lng });
        router.push(buildUrl({ coords: { lat, lng } }));
      },
      (err) => {
        setIsLocating(false);
        console.warn('Geolocation error:', err);
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  };

  const openFilterDrawer = () => {
    if (!drawerDirty) {
      setDrawerType(listingType);
      setDrawerCondition(activeCondition);
      setDrawerMinPrice(activeMinPrice !== undefined ? String(activeMinPrice) : (minPriceInput || ''));
      setDrawerMaxPrice(activeMaxPrice !== undefined ? String(activeMaxPrice) : (maxPriceInput || ''));
      setDrawerRegion(activeRegion);
      setDrawerZone(activeZone);
      setDrawerSubcity(activeSubcity);
      setDrawerWoreda(activeWoreda);
      setDrawerLocationHierarchyId(activeLocationHierarchyId);
    }
    setDrawerError('');
    setFilterDrawerOpen(true);
  };

  const applyDrawerFilters = () => {
    const minPVal = drawerMinPrice.trim() ? parseFloat(drawerMinPrice) : undefined;
    const maxPVal = drawerMaxPrice.trim() ? parseFloat(drawerMaxPrice) : undefined;
    const resolvedMin = (minPVal !== undefined && !isNaN(minPVal)) ? minPVal : undefined;
    const resolvedMax = (maxPVal !== undefined && !isNaN(maxPVal)) ? maxPVal : undefined;
    if ((drawerMinPrice.trim() && (resolvedMin === undefined || resolvedMin < 0)) ||
        (drawerMaxPrice.trim() && (resolvedMax === undefined || resolvedMax < 0)) ||
        (resolvedMin !== undefined && resolvedMax !== undefined && resolvedMin > resolvedMax)) {
      setDrawerError(t.ui.invalid_price_range);
      return;
    }
    const resolvedCondition = drawerType === 'announce' ? 'all' : drawerCondition;
    setDrawerError('');
    setDrawerDirty(false);
    setListingType(drawerType);
    setActiveCondition(resolvedCondition);
    setActiveMinPrice(resolvedMin);
    setActiveMaxPrice(resolvedMax);
    setMinPriceInput(drawerMinPrice);
    setMaxPriceInput(drawerMaxPrice);
    setActiveRegion(drawerRegion);
    setActiveZone(drawerZone);
    setActiveSubcity(drawerSubcity);
    setActiveWoreda(drawerWoreda);
    setActiveLocationHierarchyId(drawerLocationHierarchyId);

    setFilterDrawerOpen(false);
    router.push(buildUrl({
      overrideType: drawerType,
      overrideCond: resolvedCondition,
      minP: drawerMinPrice.trim(),
      maxP: drawerMaxPrice.trim(),
      loc: { region: drawerRegion, zone: drawerZone, subcity: drawerSubcity, woreda: drawerWoreda, location_hierarchy_id: drawerLocationHierarchyId },
    }));
  };

  const resetDrawerFilters = () => {
    setDrawerType('all');
    setDrawerCondition('all');
    setDrawerMinPrice('');
    setDrawerMaxPrice('');
    setDrawerRegion('');
    setDrawerZone('');
    setDrawerSubcity('');
    setDrawerWoreda('');
    setDrawerLocationHierarchyId(undefined);
    setDrawerError('');
    setDrawerDirty(false);
    setUserCoords(null);
    setMaxDistance(undefined);

    setListingType('all');
    setActiveCondition('all');
    setActiveMinPrice(undefined);
    setActiveMaxPrice(undefined);
    setMinPriceInput('');
    setMaxPriceInput('');
    setActiveRegion('');
    setActiveZone('');
    setActiveSubcity('');
    setActiveWoreda('');
    setActiveLocationHierarchyId(undefined);

    setFilterDrawerOpen(false);
    router.push(buildUrl({
      overrideType: 'all',
      overrideCond: 'all',
      minP: '',
      maxP: '',
      coords: null,
      loc: {},
    }));
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (listingType !== 'all') count++;
    if (activeCondition !== 'all') count++;
    if (activeMinPrice !== undefined || activeMaxPrice !== undefined) count++;
    if (activeLocationHierarchyId || activeRegion || activeZone || activeSubcity || activeWoreda) count++;
    if (userCoords || maxDistance) count++;
    return count;
  }, [listingType, activeCondition, activeMinPrice, activeMaxPrice, activeRegion, activeZone, activeSubcity, activeWoreda, activeLocationHierarchyId, userCoords, maxDistance]);

  const getCatDisplayName = (cat?: Category) => {
    if (!cat) return '';
    return resolveCategoryTitle(cat as any, locale) || cat.name || (cat as any).name_en || cat.slug?.replace(/_/g, ' ') || '';
  };

  const getSubDisplayName = (sub?: Category) => {
    if (!sub) return '';
    return resolveCategoryTitle(sub as any, locale) || sub.name || (sub as any).name_en || sub.slug?.replace(/_/g, ' ') || '';
  };

  const getItemDisplayName = (item?: Category | string) => {
    if (!item) return '';
    if (typeof item === 'object') {
      return resolveCategoryTitle(item as any, locale) || item.name || (item as any).name_en || item.slug?.replace(/_/g, ' ') || '';
    }
    return item.replace(/_/g, ' ');
  };

  if (!routeHasLocation) {
    return (
      <main className="min-h-[60vh] max-w-3xl mx-auto px-4 py-10 sm:py-16">
        <section className="rounded-3xl border border-blue-200/70 dark:border-blue-900/60 bg-white dark:bg-zinc-900 shadow-lg p-5 sm:p-8">
          <div className="flex items-center gap-2 text-[#1769E0] dark:text-[#38A5FF]">
            <MapPin size={17} />
            <span className="text-[11px] font-black uppercase tracking-[0.16em]">{t.ui.home_discovery_eyebrow}</span>
          </div>
          <h1 className="mt-2 text-xl sm:text-2xl font-black text-zinc-900 dark:text-white">
            {t.ui.home_discovery_title}
          </h1>
          <p className="mt-1 mb-5 text-sm text-zinc-500 dark:text-zinc-400">
            {t.ui.home_discovery_description}
          </p>
          <form onSubmit={(event) => {
            event.preventDefault();
            setLocationGateError('');
            if (!locationGateValue.location_hierarchy_id && !locationGateValue.region && !locationGateValue.zone && !locationGateValue.subcity && !locationGateValue.woreda) {
              setLocationGateError(t.ui.home_discovery_location_required);
              return;
            }
            router.push(buildLocationGateUrl(locationGateValue));
          }} className="space-y-4">
            <label className="block text-xs font-black text-zinc-600 dark:text-zinc-300">
              {t.ui.home_discovery_location_label}
            </label>
            <LocationSelector onChange={setLocationGateValue} showPrecise={false} showCoords={false} enableGpsAutofill />
            {locationGateError && <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">{locationGateError}</p>}
            <button type="submit" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1769E0] px-5 text-sm font-black text-white shadow-md transition hover:bg-[#1055BD] focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2">
              {t.ui.home_discovery_submit}
            </button>
            <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
              {t.ui.home_discovery_privacy_note}
            </p>
          </form>
        </section>
      </main>
    );
  }

  return (
    <>
      {/* ── Progressive Drill-Down Category & Context Bar (Sticky) ── */}
      <div className="relative z-30 border-b border-[var(--color-border)] bg-[var(--color-nav-bg)] shadow-xs backdrop-blur-xl md:sticky md:top-48">
        <div className="px-[2%] sm:px-[4%] lg:px-[6%] py-2 space-y-2">
          {/* ── Contextual Experience Switcher + Secondary Publish Path ── */}
          <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1.5 shrink-0">
              {[
                { id: 'all' as const, label: (t.ui as any).all_activities, activeCls: 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900' },
                { id: 'sale' as const, label: `🛒 ${(t.ui as any).buyer_seller_pair}`, activeCls: 'bg-orange-600 text-white' },
                { id: 'rent' as const, label: `🏠 ${(t.ui as any).renter_landlord_pair}`, activeCls: 'bg-teal-600 text-white' },
                { id: 'announce' as const, label: `📢 ${(t.ui as any).badge_announce}`, activeCls: 'bg-indigo-600 text-white' },
              ].map(tab => {
                const isActive = listingType === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setListingType(tab.id);
                      if (tab.id === 'announce') {
                        setActiveCondition('all');
                        setActiveCatId(undefined);
                        setActiveItem(undefined);
                        router.push(buildUrl({ overrideType: 'announce', overrideCond: 'all', catId: undefined, catSlug: undefined, item: undefined }));
                      } else {
                        const clearAnnounceSub = listingType === 'announce' ? undefined : activeSub;
                        if (listingType === 'announce') setActiveSub(undefined);
                        router.push(buildUrl({ overrideType: tab.id, sub: clearAnnounceSub }));
                      }
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                      isActive
                        ? `${tab.activeCls} shadow-xs`
                        : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <Link
              href={
                listingType === 'rent'
                  ? '/seller/product/new?type=rent'
                  : listingType === 'announce'
                  ? '/seller/product/new?type=announce'
                  : listingType === 'sale'
                  ? '/seller/product/new?type=sale'
                  : '/seller/product/new'
              }
              className={`px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap border transition-all shrink-0 ${
                listingType === 'rent'
                  ? 'border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 hover:bg-teal-100'
                  : listingType === 'announce'
                  ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100'
                  : 'border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-[#1769E0] dark:text-[#38A5FF] hover:bg-blue-100'
              }`}
            >
              {listingType === 'rent'
                ? (t.ui as any).rent_asset_btn
                : listingType === 'announce'
                ? (t.ui as any).announce_btn
                : listingType === 'sale'
                ? (t.ui as any).sell_product_btn
                : (t.ui as any).add_listing}
            </Link>
          </div>

          {listingType === 'announce' ? (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              {[
                { slug: '', label: (t.ui as any).announce_all },
                { slug: 'job_vacancy', label: `💼 ${(t.ui as any).announce_jobs}` },
                { slug: 'recruitment', label: `🏢 ${(t.ui as any).announce_recruitment}` },
                { slug: 'professional_availability', label: `👷 ${(t.ui as any).announce_pros}` },
                { slug: 'service_announcement', label: `🛠️ ${(t.ui as any).announce_services}` },
                { slug: 'business_opportunity', label: `🤝 ${(t.ui as any).announce_business}` },
                { slug: 'event', label: `📅 ${(t.ui as any).announce_events}` },
                { slug: 'community_notice', label: `📣 ${(t.ui as any).announce_community}` },
              ].map(st => {
                const isSelected = (!activeSub && st.slug === '') || activeSub === st.slug;
                return (
                  <button
                    key={st.slug || 'all-announce'}
                    type="button"
                    onClick={() => {
                      const nextSub = st.slug || undefined;
                      setActiveSub(nextSub);
                      router.push(buildUrl({ overrideType: 'announce', catId: undefined, catSlug: undefined, sub: nextSub, item: undefined }));
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full whitespace-nowrap font-bold text-xs transition-all shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-indigo-50/70 dark:bg-indigo-950/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-800 dark:text-indigo-200 border border-indigo-200/70 dark:border-indigo-800/60'
                    }`}
                  >
                    <span>{st.label}</span>
                  </button>
                );
              })}
            </div>
          ) : activeNode ? (
            <div className="flex flex-col gap-2">
              {/* Row 1: Lineage Breadcrumbs + Back Action + Clear */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 text-xs">
                  {/* Step back button */}
                  <button
                    onClick={() => {
                      if (parentNode) {
                        navigateToCategory(parentNode);
                      } else {
                        clearCategorySelection();
                      }
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-[#1769E0] hover:text-white dark:hover:bg-[#1769E0] text-slate-700 dark:text-slate-300 font-bold transition-all text-xs shrink-0 border border-slate-200/80 dark:border-slate-700/80"
                    title={parentNode ? getCatDisplayName(parentNode) : t.categories.all}
                  >
                    <ChevronRight size={13} className="rotate-180" />
                    <span>{parentNode ? getCatDisplayName(parentNode) : t.categories.all}</span>
                  </button>

                  <span className="text-slate-300 dark:text-slate-700 select-none">|</span>

                  {/* Root link */}
                  <button
                    onClick={clearCategorySelection}
                    className="font-semibold text-slate-500 hover:text-[#1769E0] dark:text-slate-400 dark:hover:text-[#38A5FF] transition-colors shrink-0 flex items-center gap-1"
                  >
                    <LayoutGrid size={12} />
                    <span>{t.categories.all}</span>
                  </button>

                  {/* Active Path Breadcrumb Trail */}
                  {activePath.map((stepNode: Category, idx: number) => {
                    const isLast = idx === activePath.length - 1;
                    return (
                      <div key={stepNode.id} className="flex items-center gap-1.5 shrink-0">
                        <ChevronRight size={11} className="text-slate-400 dark:text-slate-600" />
                        {isLast ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#1769E0] text-white font-black text-xs shadow-xs">
                            {getCategoryEmoji(stepNode.slug, stepNode.icon) && (
                              <span>{getCategoryEmoji(stepNode.slug, stepNode.icon)}</span>
                            )}
                            <span>{getCatDisplayName(stepNode)}</span>
                          </span>
                        ) : (
                          <button
                            onClick={() => navigateToCategory(stepNode)}
                            className="font-bold text-slate-700 hover:text-[#1769E0] dark:text-slate-300 dark:hover:text-[#38A5FF] transition-colors flex items-center gap-1"
                          >
                            {getCategoryEmoji(stepNode.slug, stepNode.icon) && (
                              <span>{getCategoryEmoji(stepNode.slug, stepNode.icon)}</span>
                            )}
                            <span>{getCatDisplayName(stepNode)}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Reset / Clear Button */}
                <button
                  onClick={clearCategorySelection}
                  className="text-xs font-bold text-slate-400 hover:text-red-500 flex items-center gap-1 transition-colors shrink-0 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                  title={(t.ui as any).clear_category_filter}
                >
                  <X size={13} />
                  <span className="hidden sm:inline">{t.ui.clear_filter}</span>
                </button>
              </div>

              {/* Row 2: Choices BELOW the selected category */}
              {childOptions.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-[var(--color-border)]">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 shrink-0 mr-1">
                    {(t.ui as any).in_prefix} {getCatDisplayName(activeNode)}:
                  </span>
                  {childOptions.map((child: Category) => (
                    <button
                      key={child.id}
                      onClick={() => navigateToCategory(child)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full whitespace-nowrap font-bold text-xs bg-slate-100 dark:bg-slate-800 hover:bg-[#1769E0] hover:text-white dark:hover:bg-[#1769E0] dark:hover:text-white transition-all shrink-0 border border-slate-200/60 dark:border-slate-700/60 group"
                    >
                      {getCategoryEmoji(child.slug, child.icon) && (
                        <span className="text-sm">{getCategoryEmoji(child.slug, child.icon)}</span>
                      )}
                      <span>{getCatDisplayName(child)}</span>
                      {child.children && child.children.length > 0 && (
                        <span className="text-[10px] text-slate-400 group-hover:text-white/80">›</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* Root level: All root categories */
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              <button
                onClick={clearCategorySelection}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full whitespace-nowrap font-bold text-xs bg-[#1769E0] text-white shadow-sm shadow-[#1769E0]/25 shrink-0"
              >
                <LayoutGrid size={13} />
                <span>{t.categories.all}</span>
              </button>

              {chipCategories.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => navigateToCategory(cat)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full whitespace-nowrap font-bold text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 hover:text-[#1769E0] transition-all shrink-0 border border-slate-200/50 dark:border-slate-700/50"
                >
                  {getCategoryEmoji(cat.slug, cat.icon) && (
                    <span className="text-sm">{getCategoryEmoji(cat.slug, cat.icon)}</span>
                  )}
                  <span>{getCatDisplayName(cat)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tier banner */}
      <TierBanner />

      {/* ── Page body ── */}
      <div className="max-w-screen-2xl mx-auto px-[2%] sm:px-[4%] lg:px-[6%] py-4">
        {/* Products area — full-width, clean layout */}
        <div className="w-full">
          {/* ── CLEAN FILTER BAR: Results & Active Chips on Left, Sort & Filters on Right ── */}
          <div className="hq-surface mb-4 grid grid-cols-1 gap-3 rounded-2xl px-3 py-3 sm:flex sm:items-center sm:justify-between sm:gap-3 sm:px-4">
            {/* Left: Results count & Active filter tags */}
            <div className="flex min-w-0 w-full flex-wrap items-center gap-2">
              <p className="text-sm font-black text-zinc-800 dark:text-zinc-200 tracking-tight">
                {loading || routeFiltersPending ? '…' : `${products.length} ${t.ui.results_count}`}
              </p>

              {/* Active filter badges with 1-click remove */}
              {listingType !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800 text-xs font-bold">
                  <span>
                    {listingType === 'sale' ? `🛒 ${t.nav.buy}`
                      : listingType === 'rent' ? `🏠 ${t.nav.rental}`
                      : `📢 ${(t.ui as any).listing_mode_announce}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => { setListingType('all'); router.push(buildUrl({ overrideType: 'all' })); }}
                  className="touch-target min-h-9 min-w-9 rounded-lg font-black hover:text-red-500"
                    title={(t.ui as any).remove_transaction_filter}
                  >
                    ×
                  </button>
                </span>
              )}

              {listingType === 'announce' && activeSub && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-bold capitalize">
                  <span>📢 {activeSub.replace(/_/g, ' ')}</span>
                  <button
                    type="button"
                    onClick={() => { setActiveSub(undefined); router.push(buildUrl({ overrideType: 'announce', sub: undefined })); }}
                    className="touch-target min-h-9 min-w-9 rounded-lg font-black hover:text-red-500"
                    title={(t.ui as any).remove_announcement_subtype_filter}
                  >
                    ×
                  </button>
                </span>
              )}

              {activeCondition !== 'all' && listingType !== 'announce' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-bold">
                  <span>{activeCondition === 'new' ? t.ui.condition_new_badge : t.ui.condition_used_badge}</span>
                  <button
                    type="button"
                    onClick={() => { setActiveCondition('all'); router.push(buildUrl({ overrideCond: 'all' })); }}
                    className="touch-target min-h-9 min-w-9 rounded-lg font-black hover:text-red-500"
                    title={(t.ui as any).remove_condition_filter}
                  >
                    ×
                  </button>
                </span>
              )}

              {(activeMinPrice !== undefined || activeMaxPrice !== undefined) && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold">
                  <span>💰 {activeMinPrice ?? 0} - {activeMaxPrice ?? '∞'} ETB</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMinPriceInput('');
                      setMaxPriceInput('');
                      setActiveMinPrice(undefined);
                      setActiveMaxPrice(undefined);
                      router.push(buildUrl({ minP: '', maxP: '' }));
                    }}
                    className="touch-target min-h-9 min-w-9 rounded-lg font-black hover:text-red-500"
                    title={(t.ui as any).remove_price_filter}
                  >
                    ×
                  </button>
                </span>
              )}

              {userCoords && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-bold">
                  <span>📍 {(t.ui as any).near_me}</span>
                  <button
                    type="button"
                    onClick={() => { setUserCoords(null); router.push(buildUrl({ coords: null })); }}
                    className="touch-target min-h-9 min-w-9 rounded-lg font-black hover:text-red-500"
                    title={(t.ui as any).remove_near_me_filter}
                  >
                    ×
                  </button>
                </span>
              )}

              {activeLocLabel && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-bold">
                  <MapPin size={11} />
                  <span className="max-w-[150px] truncate">{activeLocLabel}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveRegion('');
                      setActiveZone('');
                      setActiveSubcity('');
                      setActiveWoreda('');
                      setActiveLocationHierarchyId(undefined);
                      router.push(buildUrl({ loc: {} }));
                    }}
                    className="touch-target min-h-9 min-w-9 rounded-lg font-black hover:text-red-500"
                    title={(t.ui as any).remove_location_filter}
                  >
                    ×
                  </button>
                </span>
              )}

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetDrawerFilters}
                  className="text-xs font-bold text-red-500 hover:underline cursor-pointer ml-1"
                >
                  {t.ui.clear_filter}
                </button>
              )}
            </div>

            {/* Right Side: Near Me Find Button + Sleek Sort Selector + Filters Drawer Button */}
            <div className="grid w-full min-w-0 grid-cols-2 items-center gap-2 sm:flex sm:w-auto sm:shrink-0 sm:flex-nowrap">
              {/* Single "Near Me Find" Button: Automatic GPS + Manual Search */}
              <NearMeFindButton
                activeCoords={userCoords}
                activeLocationLabel={(userCoords || maxDistance) ? (activeLocLabel || activeRegion || activeSubcity) : ''}
                activeMaxDistance={maxDistance}
                className="w-full min-w-0 sm:w-auto"
                onSearch={(coords, label, dist, location) => {
                  setUserCoords(coords);
                  setMaxDistance(dist);
                  if (location && !coords) {
                    setActiveRegion(location.region || '');
                    setActiveZone(location.zone || '');
                    setActiveSubcity(location.subcity || '');
                    setActiveWoreda(location.woreda || '');
                    setActiveLocationHierarchyId(undefined);
                    router.push(buildUrl({
                      coords: null,
                      loc: location,
                      sort: sortBy,
                      maxDist: dist ?? null,
                    }));
                  } else if (label && !coords) {
                    router.push(buildUrl({
                      search: label,
                      coords: null,
                      sort: sortBy,
                      maxDist: dist ?? null,
                    }));
                  } else {
                    router.push(buildUrl({
                      coords: coords || null,
                      sort: coords ? 'nearest' : sortBy,
                      maxDist: dist ?? null,
                    }));
                  }
                }}
              />

              {/* Sort Selector Dropdown */}
              <div className="relative w-full min-w-0 sm:w-auto">
                <select
                  value={sortBy}
                  onChange={(e) => {
                    const newSort = e.target.value as any;
                    setSortBy(newSort);
                    router.push(buildUrl({ sort: newSort }));
                  }}
                  className="min-h-11 w-full appearance-none rounded-xl border border-zinc-200 bg-zinc-50 py-2 pl-3 pr-7 text-xs font-extrabold text-zinc-800 shadow-xs outline-none focus:ring-2 focus:ring-[#1769E0] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 sm:w-auto"
                >
                  <option value="trending">🔥 {(t.ui as any).badge_trending}</option>
                  <option value="newest">🆕 {t.ui.sort_options.newest}</option>
                  <option value="nearest">📍 {(t.ui as any).nearest_to_me}</option>
                  <option value="views">👁️ {(t.ui as any).views_label}</option>
                  <option value="price_asc">💰 {t.ui.sort_options.price_low}</option>
                  <option value="price_desc">💎 {t.ui.sort_options.price_high}</option>
                </select>
                <ChevronDown size={11} className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
              </div>

              {/* Filters Button */}
              <button
                type="button"
                onClick={openFilterDrawer}
                ref={filterTriggerRef}
                className={`col-span-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition-all shadow-xs sm:col-auto sm:w-auto ${activeFilterCount > 0
                  ? 'bg-[#1769E0] text-white hover:bg-[#1055BD] shadow-md shadow-[#1769E0]/25'
                  : 'bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:border-[#1769E0] hover:text-[#1769E0]'
                  }`}
                aria-label={(t.ui as any).open_filters}
              >
                <SlidersHorizontal size={14} className={activeFilterCount > 0 ? 'text-white' : 'text-[#1769E0]'} />
                <span>{t.ui.filters}</span>
                {activeFilterCount > 0 && (
                  <span className="w-5 h-5 rounded-full bg-white text-[#1769E0] text-[10px] font-black flex items-center justify-center">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {loading || routeFiltersPending ? (
            <div className="flex items-center justify-center py-20"><Spinner /></div>
          ) : fetchError ? (
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center max-w-md mx-auto space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center shadow-md">
                <AlertTriangle size={28} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {(t.ui as any).unable_to_load_listings}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{fetchError}</p>
              </div>
              <button
                onClick={() => setRetryKey(k => k + 1)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1769E0] hover:bg-[#1055BD] text-white text-xs font-bold shadow-md transition-all active:scale-95 cursor-pointer"
              >
                <RotateCcw size={14} />
                <span>{(t.ui as any).retry}</span>
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center max-w-md mx-auto space-y-4">
              <div className="w-16 h-16 rounded-3xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
                <ShoppingBag size={32} />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-slate-100">{t.ui.no_products}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {(t.ui as any).no_active_listings_match}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 justify-center pt-1">
                <button
                  onClick={() => {
                    setActiveCatId(undefined);
                    setActiveSub(undefined);
                    setActiveItem(undefined);
                    setActiveMinPrice(undefined);
                    setActiveMaxPrice(undefined);
                    setActiveCondition('all');
                    setListingType('all');
                    router.push('/products');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1769E0] hover:bg-[#1055BD] text-white text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer"
                >
                  <span>{(t.ui as any).clear_filters}</span>
                </button>
              </div>
              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 w-full">
                <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2.5">
                  {(t.ui as any).explore_categories}
                </p>
                <div className="flex flex-wrap gap-1.5 justify-center">
                  {categories.slice(0, 8).map(c => (
                    <Link
                      key={c.id}
                      href={`/products?category_hierarchy_id=${c.id}&cat=${c.slug}`}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-[#1769E0] text-xs font-medium transition-colors"
                    >
                      {c.icon ? `${c.icon} ` : '🏷️ '}
                      {resolveCategoryTitle(c, locale)}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3.5 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {products.slice(0, visibleCount).map(p => (
                  p.listing_type === 'rent'
                    ? <RentalProductCard key={p.id} product={p} />
                    : <ProductCard key={p.id} product={p} />
                ))}
              </div>

              {products.length > visibleCount && (
                <div className="flex justify-center mt-8">
                  <button onClick={() => setVisibleCount(v => v + 24)}
                    className="flex flex-col items-center gap-2 group tap-bounce">
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] opacity-30 group-hover:opacity-80 transition-opacity">
                      {t.ui.get_more}
                    </span>
                    <div className="w-10 h-10 rounded-2xl bg-[#1769E0]/15 text-[#1769E0] dark:text-[#38A5FF] flex items-center justify-center group-hover:bg-[#1769E0] group-hover:text-white transition-all shadow-md">
                      <ChevronDown size={20} />
                    </div>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Accessible responsive filter dialog: a bottom sheet on small screens and a side panel on desktop. */}
      {filterDrawerOpen && (
        <div className="fixed inset-0 z-50 flex sm:justify-end items-end sm:items-stretch">
          {/* Backdrop */}
          <button
            type="button"
            aria-label={(t.ui as any).close_filters}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity animate-fade-in"
            onClick={() => setFilterDrawerOpen(false)}
          />

          {/* Drawer / Bottom-sheet Panel */}
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="products-filter-title"
            ref={filterDialogRef}
            className="relative z-10 flex h-[min(90dvh,48rem)] max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl animate-slide-up sm:h-full sm:max-h-full sm:max-w-md sm:rounded-none sm:border-l sm:border-t-0 sm:animate-slide-in-right"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800 sm:px-5 sm:py-4">
              <div className="flex items-center gap-2">
                <SlidersHorizontal size={18} className="text-[#1769E0]" />
                <h2 id="products-filter-title" className="text-base font-black text-zinc-900 dark:text-white">
                  {t.ui.filters}
                </h2>
                {activeFilterCount > 0 && (
                  <span className="min-w-7 rounded-full bg-[#1769E0]/10 px-2 py-1 text-center text-xs font-black text-[#1769E0]" aria-label={`${activeFilterCount} ${t.ui.filters}`}>
                    {activeFilterCount}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                ref={filterCloseRef}
                className="touch-target rounded-xl text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
                aria-label={(t.ui as any).close_filters}
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable filter content keeps the header and actions in view. */}
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:p-5">
              {drawerError && (
                <p role="alert" className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                  {drawerError}
                </p>
              )}
              {/* Filter 1: Marketplace Mode */}
              <div className="space-y-1">
                <label className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-zinc-500">
                  {(t.ui as any).marketplace_pillar}
                </label>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800 sm:grid-cols-4 sm:rounded-xl">
                  <button
                    type="button"
                    onClick={() => { setDrawerType('all'); setDrawerDirty(true); }}
                    className={`min-h-11 px-1 py-1.5 text-[10px] sm:py-2 sm:text-xs font-black uppercase rounded-md sm:rounded-lg transition-all cursor-pointer ${drawerType === 'all'
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white shadow-xs'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                  >
                    {(t.ui as any).all_activities}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setDrawerType('sale'); setDrawerDirty(true); }}
                    className={`min-h-11 px-1 py-1.5 text-[10px] sm:py-2 sm:text-xs font-black uppercase rounded-md sm:rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer ${drawerType === 'sale'
                      ? 'bg-orange-600 text-white shadow-xs'
                      : 'text-zinc-500 hover:text-orange-600'
                      }`}
                  >
                    🛒 {t.nav.buy}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setDrawerType('rent'); setDrawerDirty(true); }}
                    className={`min-h-11 px-1 py-1.5 text-[10px] sm:py-2 sm:text-xs font-black uppercase rounded-md sm:rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer ${drawerType === 'rent'
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-zinc-500 hover:text-teal-600'
                      }`}
                  >
                    🏠 {t.nav.rental}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setDrawerType('announce'); setDrawerCondition('all'); setDrawerDirty(true); }}
                    className={`min-h-11 px-1 py-1.5 text-[10px] sm:py-2 sm:text-xs font-black uppercase rounded-md sm:rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer ${drawerType === 'announce'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-zinc-500 hover:text-indigo-600'
                      }`}
                  >
                    📢 {(t.ui as any).badge_announce}
                  </button>
                </div>
              </div>

              {/* Filter 2: Condition (physical sale & rental assets only, not announcements) */}
              {drawerType !== 'announce' && (
              <div className="space-y-1">
                <label className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-zinc-500">
                  {t.ui.condition}
                </label>
                <div className="grid grid-cols-3 gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-lg sm:rounded-xl">
                  {(['all', 'new', 'used'] as const).map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => { setDrawerCondition(c); setDrawerDirty(true); }}
                      className={`min-h-11 py-1.5 sm:py-2 text-[10px] sm:text-xs font-black uppercase rounded-md sm:rounded-lg transition-all cursor-pointer ${drawerCondition === c
                        ? c === 'new'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : c === 'used'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-zinc-800 dark:bg-zinc-200 text-white dark:text-zinc-900 shadow-xs'
                        : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                        }`}
                    >
                      {c === 'all' ? t.ui.condition_all : c === 'new' ? t.ui.condition_new_badge : t.ui.condition_used_badge}
                    </button>
                  ))}
                </div>
              </div>
              )}

              {/* Filter 3: Price Range */}
              <div className="space-y-1">
                <label className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-zinc-500">
                  {t.ui.price} (ETB)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    placeholder={t.ui.min_price}
                    aria-label={t.ui.min_price}
                    value={drawerMinPrice}
                    onChange={e => { setDrawerMinPrice(e.target.value); setDrawerDirty(true); setDrawerError(''); }}
                    className="min-h-11 w-1/2 min-w-0 px-2.5 py-1.5 text-base outline-none focus:ring-2 focus:ring-[#1769E0] bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg sm:rounded-xl sm:px-3 sm:py-2 sm:text-sm"
                    min={0}
                  />
                  <span className="text-zinc-400 font-bold">-</span>
                  <input
                    type="number"
                    placeholder={t.ui.max_price}
                    aria-label={t.ui.max_price}
                    value={drawerMaxPrice}
                    onChange={e => { setDrawerMaxPrice(e.target.value); setDrawerDirty(true); setDrawerError(''); }}
                    className="min-h-11 w-1/2 min-w-0 px-2.5 py-1.5 text-base outline-none focus:ring-2 focus:ring-[#1769E0] bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg sm:rounded-xl sm:px-3 sm:py-2 sm:text-sm"
                    min={0}
                  />
                </div>
              </div>

              {/* Filter 4: Proximity / Near Me */}
              <div className="space-y-1">
                <label className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-zinc-500">
                  {(t.ui as any).distance_label}
                </label>
                <div className="flex items-center gap-2">
                  <button
                  type="button"
                  onClick={detectNearMe}
                  disabled={isLocating}
                  className={`min-h-11 min-w-0 flex-1 rounded-lg border px-3 py-2.5 text-sm font-bold transition-all sm:rounded-xl sm:text-xs ${userCoords
                    ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-500 text-teal-600 dark:text-teal-400 ring-1 ring-teal-500/30'
                    : 'bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-teal-500'
                    }`}
                >
                  <Navigation size={13} className={isLocating ? 'animate-spin text-teal-500' : userCoords ? 'text-teal-600 fill-teal-600' : 'text-zinc-400'} />
                  <span>
                    {isLocating
                      ? (t.ui as any).locating
                      : userCoords
                      ? (t.ui as any).nearest_to_me_active
                        : (t.ui as any).find_listings_near_me}
                  </span>
                </button>
                {userCoords && (
                  <button
                    type="button"
                    onClick={() => {
                      setUserCoords(null);
                      setMaxDistance(undefined);
                      router.push(buildUrl({ coords: null, maxDist: null }));
                    }}
                    className="touch-target rounded-xl border border-zinc-200 text-zinc-500 hover:text-red-600 dark:border-zinc-700 dark:text-zinc-300"
                    aria-label={(t.ui as any).remove_near_me_filter}
                  >
                    <X size={16} />
                  </button>
                )}
                </div>
              </div>

              {/* Filter 5: Location Selector */}
              <div className="space-y-1">
                <label className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-zinc-500">
                  {t.ui.location_label}
                </label>
                <div className="p-2 sm:p-3 bg-zinc-50 dark:bg-zinc-800/60 rounded-lg sm:rounded-xl border border-zinc-200 dark:border-zinc-700">
                  <LocationSelector
                    showPrecise={false}
                    defaultValue={{ region: drawerRegion, zone: drawerZone, subcity: drawerSubcity, woreda: drawerWoreda, location_hierarchy_id: drawerLocationHierarchyId }}
                    onChange={(val) => {
                      setDrawerDirty(true);
                      setDrawerRegion(val.region || '');
                      setDrawerZone(val.zone || '');
                      setDrawerSubcity(val.subcity || '');
                      setDrawerWoreda(val.woreda || '');
                      setDrawerLocationHierarchyId(val.location_hierarchy_id);
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Drawer Footer Actions */}
            <div className="flex shrink-0 items-center gap-2 border-t border-zinc-200 bg-zinc-50 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-zinc-800 dark:bg-zinc-900/80 sm:gap-3 sm:p-4">
              <button
                type="button"
                onClick={resetDrawerFilters}
                className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 text-sm font-bold text-zinc-600 transition-colors hover:bg-white dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 sm:rounded-xl sm:text-xs"
              >
                <RotateCcw size={12} />
                <span>{t.ui.clear_filter}</span>
              </button>

              <button
                type="button"
                onClick={applyDrawerFilters}
                className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#1769E0] text-sm font-extrabold text-white shadow-md shadow-[#1769E0]/20 transition-all hover:bg-[#1055BD] sm:rounded-xl sm:text-xs"
              >
                <span>{(t.ui as any).apply_filters}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-64"><Spinner /></div>}>
      <ProductsContent />
    </Suspense>
  );
}
