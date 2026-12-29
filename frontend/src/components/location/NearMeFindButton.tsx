'use client';

import { useState, useEffect, useRef } from 'react';
import { useLocale } from '@/hooks/useLocale';
import { api } from '@/lib/api';
import { Navigation, MapPin, X, ChevronDown, Search, Compass, AlertCircle, Check } from 'lucide-react';

interface Props {
  activeCoords: { lat: number; lng: number } | null;
  activeLocationLabel?: string;
  activeMaxDistance?: number;
  onSearch: (
    coords: { lat: number; lng: number } | null,
    label?: string,
    maxDistance?: number,
    location?: { region?: string; zone?: string; subcity?: string; woreda?: string }
  ) => void;
  className?: string;
}

export function NearMeFindButton({
  activeCoords,
  activeLocationLabel = '',
  activeMaxDistance = 25,
  onSearch,
  className = '',
}: Props) {
  const { t, locale } = useLocale();
  const ui = t.ui;
  const [isLocating, setIsLocating] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [manualQuery, setManualQuery] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [selectedRadius, setSelectedRadius] = useState<number>(activeMaxDistance || 25);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedRadius(activeMaxDistance || 25);
  }, [activeMaxDistance]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced search for manual location input from PostgreSQL database
  useEffect(() => {
    if (!manualQuery.trim()) {
      setSuggestions([]);
      return;
    }

    // Check if input is direct raw XY coordinates: "9.03, 38.74" or "9.03 38.74"
    const coordMatch = manualQuery.trim().match(/^(-?\d+(\.\d+)?)[,\s]+(-?\d+(\.\d+)?)$/);
    if (coordMatch) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(() => {
      api.searchLocations(manualQuery.trim())
        .then((res) => {
          setSuggestions(Array.isArray(res) ? res.slice(0, 5) : []);
        })
        .catch(() => setSuggestions([]));
    }, 250);

    return () => clearTimeout(timer);
  }, [manualQuery]);

  // Automatic GPS Location Detection
  const handleAutomaticLocate = () => {
    setStatusMessage(null);

    if (typeof window === 'undefined') return;

    // Check mobile insecure context
    const isInsecureContext =
      window.isSecureContext === false &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1';

    if (isInsecureContext || !navigator.geolocation) {
      setDropdownOpen(true);
      setStatusMessage(isInsecureContext ? ui.gps_needs_https : ui.gps_no_support);
      return;
    }

    setIsLocating(true);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;

        try {
          const res = await api.reverseGeocode(lat, lng, locale || 'en');
          const data = res?.data || res;
          const label = data?.name || `${lat.toFixed(2)}, ${lng.toFixed(2)}`;
          onSearch({ lat, lng }, label, selectedRadius);
        } catch {
          // If reverse geocode unavailable, still apply actual GPS coordinates directly
          onSearch({ lat, lng }, `${lat.toFixed(2)}, ${lng.toFixed(2)}`, selectedRadius);
        } finally {
          setIsLocating(false);
          setDropdownOpen(false);
        }
      },
      (err) => {
        setIsLocating(false);
        setDropdownOpen(true);
        let msg = ui.gps_failed;
        if (err.code === err.PERMISSION_DENIED) {
          msg = ui.gps_permission_denied;
        }
        setStatusMessage(msg);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  };

  // Manual submission: handles both raw coordinates and text locations
  const handleManualSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const query = manualQuery.trim();
    if (!query) return;

    // Check if input is direct coordinates: e.g. "9.03, 38.74"
    const coordMatch = query.match(/^(-?\d+(\.\d+)?)[,\s]+(-?\d+(\.\d+)?)$/);
    if (coordMatch) {
      const lat = parseFloat(coordMatch[1]);
      const lng = parseFloat(coordMatch[3]);
      if (!isNaN(lat) && !isNaN(lng)) {
        onSearch({ lat, lng }, `${lat.toFixed(2)}, ${lng.toFixed(2)}`, selectedRadius);
        setDropdownOpen(false);
        setManualQuery('');
        return;
      }
    }

    // If query matches a suggestion or place name
    if (suggestions.length > 0) {
      handleSelectSuggestion(suggestions[0]);
    } else {
      setStatusMessage(ui.no_locations_found);
    }
  };

  const handleSelectSuggestion = (s: any) => {
    const lat = s.latitude ? Number(s.latitude) : null;
    const lng = s.longitude ? Number(s.longitude) : null;
    const label = s.subcity || s.woreda || s.zone || s.region || s.name || manualQuery;
    const location = {
      region: s.region || undefined,
      zone: s.zone || undefined,
      subcity: s.subcity || undefined,
      woreda: s.woreda || undefined,
    };

    if (lat && lng) {
      onSearch({ lat, lng }, label, selectedRadius, location);
    } else {
      onSearch(null, label, selectedRadius, location);
    }
    setDropdownOpen(false);
    setManualQuery('');
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSearch(null, '', undefined);
    setDropdownOpen(false);
  };

  const isActive = Boolean(activeCoords || activeLocationLabel);

  return (
    <div className={`relative inline-flex min-w-0 max-w-full ${className}`} ref={dropdownRef}>
      {/* ── SINGLE "NEAR ME FIND" BUTTON ── */}
      <div className="inline-flex min-w-0 max-w-full items-center rounded-xl shadow-xs transition-all">
        <button
          type="button"
          onClick={() => {
            if (isActive) {
              setDropdownOpen((v) => !v);
            } else {
              handleAutomaticLocate();
            }
          }}
          disabled={isLocating}
          className={`flex min-h-11 min-w-0 max-w-full items-center gap-2 rounded-l-xl px-3 py-2 text-xs font-black transition-all cursor-pointer border ${!isActive ? 'rounded-r-xl' : ''} ${isActive
            ? 'bg-teal-600 hover:bg-teal-700 text-white border-teal-600 shadow-md shadow-teal-600/20'
            : 'bg-white dark:bg-zinc-800 hover:bg-teal-50 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border-zinc-200 dark:border-zinc-700 hover:border-teal-500'
            }`}
          aria-label={ui.find_listings_near_me}
          title={ui.find_listings_near_me}
        >
          <Navigation
            size={14}
            className={`${isLocating ? 'animate-spin text-teal-400' : isActive ? 'fill-white text-white' : 'text-teal-600'
              }`}
          />
          <span className="min-w-0 truncate">
            {isLocating
              ? ui.locating
              : isActive
                ? `${ui.near_me}: ${activeLocationLabel || ui.nearest_to_me_active} (${selectedRadius}km)`
                : ui.near_me}
          </span>
        </button>
        <button
          type="button"
          onClick={isActive ? handleClear : () => setDropdownOpen(value => !value)}
          aria-label={isActive ? ui.remove_near_me_filter : ui.search_locations}
          title={isActive ? ui.remove_near_me_filter : ui.search_locations}
          className={`touch-target shrink-0 rounded-r-xl border text-teal-700 transition-colors ${isActive ? 'border-teal-600 bg-teal-700 text-white hover:bg-teal-800' : 'border-l-0 border-zinc-200 bg-white text-zinc-500 hover:text-teal-600 dark:border-zinc-700 dark:bg-zinc-800'}`}
        >
          {isActive ? <X size={15} /> : <ChevronDown size={15} />}
        </button>
      </div>

      {/* ── SLEEK MANUAL & CUSTOM LOCATION DROPDOWN (ONLY SHOWN WHEN REQUESTED) ── */}
      {dropdownOpen && (
        <div className="absolute left-0 top-full z-50 mt-2 w-[min(20rem,calc(100vw_-_1.5rem))] rounded-2xl border border-zinc-200 bg-white p-3 text-xs shadow-2xl animate-fade-in dark:border-zinc-800 dark:bg-zinc-900 sm:w-96">
          {/* Header */}
          <div className="flex items-center justify-between pb-2 border-b border-[var(--color-border)]">
            <div className="flex items-center gap-1.5 font-black text-zinc-900 dark:text-white">
              <MapPin size={14} className="text-teal-600" />
              <span>{ui.find_listings_near_me}</span>
            </div>
            <button
              type="button"
              onClick={() => setDropdownOpen(false)}
              className="touch-target rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              aria-label={ui.close}
            >
              <X size={14} />
            </button>
          </div>

          {/* Status Alert if GPS was blocked or unavailable */}
          {statusMessage && (
            <div className="my-2 p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 flex items-start gap-1.5 text-[11px]">
              <AlertCircle size={13} className="shrink-0 mt-0.5" />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* 1-Tap Auto GPS Button inside dropdown */}
          <div className="py-2">
            <button
              type="button"
              onClick={handleAutomaticLocate}
              disabled={isLocating}
              className="w-full py-2 px-3 rounded-xl bg-teal-50 dark:bg-teal-950/30 hover:bg-teal-100 dark:hover:bg-teal-900/40 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Navigation size={13} className={isLocating ? 'animate-spin' : ''} />
              <span>
                {isLocating
                  ? ui.gps_detecting
                  : ui.gps_use_location}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 my-1 text-[10px] text-zinc-400 font-black uppercase tracking-wider">
            <div className="flex-1 h-px bg-zinc-200 dark:bg-zinc-800" />
            <span>{locale === 'am' ? 'ወይም በእጅ ጻፍ' : 'OR TYPE MANUALLY'}</span>
            <div className="flex-1 h-px bg-zinc-200 dark:bg-zinc-800" />
          </div>

          {/* Manual Input Form: Address, Place Name, or Coordinates */}
          <form onSubmit={handleManualSubmit} className="space-y-2 pt-1">
            <div className="relative">
              <input
                type="text"
                value={manualQuery}
                onChange={(e) => setManualQuery(e.target.value)}
                placeholder={
                    ui.search_locations
                }
                className="min-h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2 pl-8 pr-3 text-base outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-700 dark:bg-zinc-800 sm:text-sm"
              />
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            </div>

            {/* Suggestions dropdown from database */}
            {suggestions.length > 0 && (
              <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-800">
                {suggestions.map((s, idx) => {
                  const title = s.subcity || s.woreda || s.zone || s.region || s.name;
                  const subtitle = [s.subcity, s.zone, s.region].filter(Boolean).join(' › ');
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectSuggestion(s)}
                      className="w-full text-left px-2.5 py-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/80 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-zinc-800 dark:text-zinc-200">{title}</p>
                        {subtitle && <p className="text-[10px] text-zinc-400">{subtitle}</p>}
                      </div>
                      <MapPin size={11} className="text-zinc-400" />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Distance Radius Picker */}
            <div className="pt-1">
              <p className="text-[10px] font-black uppercase tracking-wider text-zinc-400 mb-1 flex items-center gap-1">
                <Compass size={11} />
                <span>{ui.distance_label}</span>
              </p>
              <div className="grid grid-cols-5 gap-1">
                {[5, 10, 25, 50, 100].map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => setSelectedRadius(km)}
                    className={`min-h-11 rounded-lg font-extrabold text-[11px] transition-all ${selectedRadius === km
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                      }`}
                  >
                    {km} km
                  </button>
                ))}
              </div>
            </div>

            {/* Submit Action */}
            <div className="pt-2 flex items-center justify-between gap-2">
              {isActive && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="min-h-11 rounded-xl border border-zinc-200 px-3 py-1.5 font-bold text-zinc-500 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  {ui.clear_filter}
                </button>
              )}
              <button
                type="submit"
                className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-teal-600 px-3 py-2 text-xs font-black text-white shadow-md shadow-teal-600/20 transition-colors hover:bg-teal-700"
              >
                <span>{ui.find_listings_near_me}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
