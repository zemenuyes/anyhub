/**
 * location.ts — Location validation. Single source for all location rules.
 *
 * HUNTIQ's user-facing geographic unit is the city (a canonical
 * location_hierarchy node), with an optional region label. Zone / subcity /
 * woreda are legacy descriptive fields and are never required.
 *
 * Returns i18n keys from errors.* — resolved at render via resolveFieldError().
 */

export interface LocationData {
  /** Canonical city/town node id from the location hierarchy (preferred). */
  location_hierarchy_id?: number | null;
  /** City / town name (used when no hierarchy id is available). */
  city?: string;
  /** Region label (Addis Ababa, Oromia, ...). */
  region?: string;
  /** Legacy descriptive fields — accepted but never required. */
  zone?: string;
  subcity?: string;
  woreda?: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface LocationErrors {
  location?: string;
  latitude?: string;
  longitude?: string;
}

const CITY_NAME_MIN = 2;
const CITY_NAME_MAX = 80;

function hasValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'number') return Number.isFinite(value) && value > 0;
  return String(value).trim() !== '';
}

/** True when the payload carries a usable canonical id or a city/region name. */
export function isValidLocation(data: LocationData): boolean {
  return Object.keys(validateLocation(data)).length === 0;
}

export function validateLocation(data: LocationData): LocationErrors {
  const errors: LocationErrors = {};

  const hierarchyId = data.location_hierarchy_id;
  const hasHierarchyId = typeof hierarchyId === 'number' && Number.isInteger(hierarchyId) && hierarchyId > 0;
  const city = (data.city ?? '').trim();
  const region = (data.region ?? '').trim();

  // A canonical city id OR a city/region name is required; zone/woreda alone is not a location.
  if (!hasHierarchyId && city === '' && region === '') {
    errors.location = 'validation_location_required';
  } else if (city !== '' && (city.length < CITY_NAME_MIN || city.length > CITY_NAME_MAX)) {
    errors.location = 'validation_location_invalid';
  } else if (hierarchyId !== undefined && hierarchyId !== null && !hasHierarchyId) {
    errors.location = 'validation_location_invalid';
  }

  // Coordinates must be supplied as a pair and stay inside valid bounds.
  const lat = data.latitude;
  const lng = data.longitude;
  const hasLat = lat !== undefined && lat !== null;
  const hasLng = lng !== undefined && lng !== null;
  if (hasLat !== hasLng) {
    errors.latitude = 'validation_location_invalid';
    errors.longitude = 'validation_location_invalid';
  } else if (hasLat && hasLng) {
    if (typeof lat !== 'number' || !Number.isFinite(lat) || lat < -90 || lat > 90) {
      errors.latitude = 'validation_location_invalid';
    }
    if (typeof lng !== 'number' || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      errors.longitude = 'validation_location_invalid';
    }
  }

  // Legacy text fields are optional, but if present must be plausible labels.
  for (const key of ['zone', 'subcity', 'woreda'] as const) {
    const value = (data[key] ?? '').trim();
    if (value !== '' && (value.length < 2 || value.length > 80)) {
      errors.location = errors.location ?? 'validation_location_invalid';
    }
  }

  void hasValue;
  return errors;
}
