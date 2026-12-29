/**
 * discovery-search.ts — Shared URL builders/parsers for the public discovery feed.
 * Module type declarations live here (no separate .d.ts file).
 */

export interface DiscoveryLocation {
  location_hierarchy_id?: number;
  region?: string;
  zone?: string;
  subcity?: string;
  woreda?: string;
  latitude?: number;
  longitude?: number;
}

export interface DiscoverySearchFilters {
  location_hierarchy_id?: number;
  region?: string;
  zone?: string;
  subcity?: string;
  woreda?: string;
  search?: string;
  category_id?: number;
  category_hierarchy_id?: number;
  listing_type?: 'sale' | 'rent' | 'announce';
}

const TEXT_LOCATION_KEYS = ['region', 'zone', 'subcity', 'woreda'] as const;

type SearchParamsLike = Pick<URLSearchParams, 'get'>;

/** Build a location-scoped discovery URL for the public listing feed. */
export function buildDiscoverySearchURL({
  query,
  location,
  categoryId,
  listingType = 'all',
}: {
  query: string;
  location: DiscoveryLocation;
  categoryId?: number | null;
  listingType?: 'all' | 'sale' | 'rent' | 'announce';
}): string {
  const search = String(query ?? '').trim();
  const category = Number(categoryId);
  const hasCategory = Number.isInteger(category) && category > 0;
  const selectedLocation = location ?? {};
  const hierarchyId = Number(selectedLocation.location_hierarchy_id);
  const hasHierarchyId = Number.isInteger(hierarchyId) && hierarchyId > 0;
  const hasTextLocation = TEXT_LOCATION_KEYS.some(key => String(selectedLocation[key] ?? '').trim() !== '');
  const hasLocation = hasHierarchyId || hasTextLocation;
  // No location = browse all (location gate on /products handles the prompt)
  const params = new URLSearchParams();
  if (search && !hasCategory) params.set('search', search);
  if (hasCategory) params.set('category_hierarchy_id', String(category));
  if (listingType && listingType !== 'all') params.set('type', listingType);

  if (hasHierarchyId) {
    params.set('location_hierarchy_id', String(hierarchyId));
    // These values are carried for a readable filter label and drawer state.
    // Results parsing uses the hierarchy ID alone to avoid accidental AND filters.
    for (const key of TEXT_LOCATION_KEYS) {
      const value = selectedLocation[key];
      if (value !== undefined && value !== '') params.set(key, String(value));
    }
  } else {
    for (const key of TEXT_LOCATION_KEYS) {
      const value = selectedLocation[key];
      if (value !== undefined && value !== '') params.set(key, String(value));
    }
  }
  void hasLocation;
  const queryString = params.toString();
  return queryString ? `/products?${queryString}` : '/products';
}

/** Resolve location filters without AND-ing descriptive fields with a hierarchy ID. */
export function getDiscoveryLocationFilters(searchParams: SearchParamsLike): DiscoveryLocation {
  const hierarchyId = Number(searchParams.get('location_hierarchy_id'));
  if (Number.isInteger(hierarchyId) && hierarchyId > 0) {
    return { location_hierarchy_id: hierarchyId };
  }
  const filters: DiscoveryLocation = {};
  for (const key of TEXT_LOCATION_KEYS) {
    const value = searchParams.get(key);
    if (value) filters[key] = value;
  }
  return filters;
}

/** Public listing feeds require an explicit hierarchy or geographic text filter. */
export function hasDiscoveryLocation(searchParams: SearchParamsLike): boolean {
  return Object.keys(getDiscoveryLocationFilters(searchParams)).length > 0;
}

export function getDiscoverySearchFilters(searchParams: SearchParamsLike): DiscoverySearchFilters {
  const filters: DiscoverySearchFilters = { ...getDiscoveryLocationFilters(searchParams) };
  const query = searchParams.get('search') || searchParams.get('q');
  if (query) filters.search = query;

  const categoryID = Number(searchParams.get('category_hierarchy_id') || searchParams.get('category_id'));
  if (Number.isInteger(categoryID) && categoryID > 0) {
    filters.category_id = categoryID;
    filters.category_hierarchy_id = categoryID;
  }

  const type = searchParams.get('type') || searchParams.get('listing_type');
  if (type === 'sale' || type === 'rent' || type === 'announce') filters.listing_type = type;
  return filters;
}
