'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  ChevronUp,
  Clock,
  Crosshair,
  MapPin,
  Pencil,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import {
  DESTINATION_OPTIONS,
  ISLAND_GROUP_ORDER,
  ORIGIN_HUBS,
  POPULAR_DESTINATIONS,
  QUICK_GPS_PRESETS,
  SHIPMENT_RECORDS,
  findNearestOriginHub,
  formatIdr,
  formatLeadTime,
  getHubById,
  getModePalette,
  getOriginHubByCode,
  haversineKm,
  parseLeadTimeDays,
  type DestinationOption,
  type ShipmentRecord,
  type TransportMode,
} from '@/lib/cargoData';

const NusantaraVectorMap = dynamic(
  () => import('@/components/map/NusantaraVectorMap'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#dce8ee] text-sm font-medium text-slate-600">
        Memuat peta...
      </div>
    ),
  },
);

function matchDestinationCanonical(raw: string): DestinationOption | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  return DESTINATION_OPTIONS.find((opt) => opt.city.toLowerCase() === trimmed) ?? null;
}

function formatInvalidDestinationError(city: string): string {
  return `Kota "${city}" belum tersedia. Pilih tujuan dari daftar saran.`;
}

function RouteDashboardInner() {
  const searchParams = useSearchParams();

  // Hydrate initial route from URL query params (?origin=...&dest=...)
  const initialHydration = useMemo(() => {
    const rawOrigin = (searchParams.get('origin') ?? '').trim().toUpperCase();
    const validOrigin = ORIGIN_HUBS.some((h) => h.originUnlocode === rawOrigin) ? rawOrigin : '';

    const rawDest = (searchParams.get('dest') ?? '').trim();
    const matchedDest = matchDestinationCanonical(rawDest);
    const validDest = matchedDest ? matchedDest.city : '';

    return {
      origin: validOrigin,
      dest: validDest,
      hasRoute: Boolean(validOrigin && validDest),
    };
  }, [searchParams]);

  const [originCode, setOriginCode] = useState<string>(initialHydration.origin);
  const [destinationInput, setDestinationInput] = useState<string>(initialHydration.dest);
  const [selectedDestinationCity, setSelectedDestinationCity] = useState<string>(
    initialHydration.dest,
  );
  const [destError, setDestError] = useState<string | null>(null);
  const [destDropdownOpen, setDestDropdownOpen] = useState(false);
  const [activeDestIdx, setActiveDestIdx] = useState(-1);

  // Two-state search panel: collapses cleanly once both origin and destination are picked
  const [searchExpanded, setSearchExpanded] = useState<boolean>(!initialHydration.hasRoute);

  // Mobile bottom sheet (< 640px)
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  // User GPS / Nearest Hub state
  const [userLocation, setUserLocation] = useState<{
    lat: number;
    lng: number;
    label: string;
    nearestDistanceKm: number;
  } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsPickerOpen, setGpsPickerOpen] = useState(false);

  const destContainerRef = useRef<HTMLDivElement | null>(null);
  const destInputRef = useRef<HTMLInputElement | null>(null);
  const prevCorridorRef = useRef<string>(`${initialHydration.origin}|${initialHydration.dest}`);
  const hasMountedRef = useRef(false);

  const routeActive = Boolean(originCode && selectedDestinationCity);

  // Auto-collapse form into clean Route Summary once corridor is selected
  useEffect(() => {
    const corridorKey = `${originCode}|${selectedDestinationCity}`;
    if (prevCorridorRef.current !== corridorKey) {
      prevCorridorRef.current = corridorKey;
      if (originCode && selectedDestinationCity) {
        setSearchExpanded(false);
      } else {
        setSearchExpanded(true);
      }
    }
  }, [originCode, selectedDestinationCity]);

  const filteredDestinationSuggestions = useMemo(() => {
    const q = destinationInput.trim().toLowerCase();
    if (!q) return DESTINATION_OPTIONS;
    return DESTINATION_OPTIONS.filter(
      (opt) =>
        opt.city.toLowerCase().includes(q) ||
        opt.island.toLowerCase().includes(q) ||
        opt.hubName.toLowerCase().includes(q),
    );
  }, [destinationInput]);

  // Grouped destination suggestions by island preserving sequential keyboard index order
  const groupedDestinations = useMemo(() => {
    const byIsland = new Map<string, Array<{ opt: DestinationOption; flatIndex: number }>>();
    const ordered: Array<{
      island: string;
      items: Array<{ opt: DestinationOption; flatIndex: number }>;
    }> = [];

    const islandRank = (island: string) => {
      const idx = ISLAND_GROUP_ORDER.indexOf(island as (typeof ISLAND_GROUP_ORDER)[number]);
      return idx === -1 ? 999 : idx;
    };

    const sortedFlat = filteredDestinationSuggestions
      .slice()
      .sort((a, b) => {
        const diff = islandRank(a.island) - islandRank(b.island);
        return diff !== 0 ? diff : a.city.localeCompare(b.city);
      });

    sortedFlat.forEach((opt, flatIndex) => {
      const list = byIsland.get(opt.island) ?? [];
      list.push({ opt, flatIndex });
      byIsland.set(opt.island, list);
    });

    for (const [island, items] of byIsland.entries()) {
      ordered.push({ island, items });
    }

    return { flat: sortedFlat, groups: ordered };
  }, [filteredDestinationSuggestions]);

  // Matched shipment records sorted by lowest per-kg tariff
  const matchedRecords = useMemo(() => {
    if (!originCode || !selectedDestinationCity) return [];
    const targetLower = selectedDestinationCity.trim().toLowerCase();
    return SHIPMENT_RECORDS.filter(
      (r) =>
        r.originUnlocode === originCode &&
        r.destinationCityRaw.toLowerCase() === targetLower,
    ).sort((a, b) => a.tariffIdrParsed - b.tariffIdrParsed);
  }, [originCode, selectedDestinationCity]);

  const alternativeOriginsForDest = useMemo(() => {
    if (!selectedDestinationCity || matchedRecords.length > 0) return [];
    const targetLower = selectedDestinationCity.trim().toLowerCase();
    const codes = Array.from(
      new Set(
        SHIPMENT_RECORDS.filter(
          (r) => r.destinationCityRaw.toLowerCase() === targetLower,
        ).map((r) => r.originUnlocode),
      ),
    );
    return codes
      .map((code) => getOriginHubByCode(code))
      .filter((h): h is NonNullable<typeof h> => Boolean(h));
  }, [selectedDestinationCity, matchedRecords.length]);

  const primaryRecord: ShipmentRecord | null = matchedRecords[0] ?? null;

  // Corridor summary metrics for Stage 1 (cheapest per-kg rate, fastest ETA, unique modes)
  const corridorSummary = useMemo(() => {
    if (matchedRecords.length === 0) return null;
    const lowestTariff = Math.min(...matchedRecords.map((r) => r.tariffIdrParsed));
    const fastestRecord = matchedRecords
      .slice()
      .sort(
        (a, b) =>
          parseLeadTimeDays(a.leadTimeRaw).avgDays - parseLeadTimeDays(b.leadTimeRaw).avgDays,
      )[0];
    const uniqueModes = Array.from(new Set(matchedRecords.map((r) => r.transportMode))) as TransportMode[];
    return {
      lowestTariff,
      fastestLeadTime: formatLeadTime(fastestRecord.leadTimeRaw),
      uniqueModes,
      serviceCount: matchedRecords.length,
    };
  }, [matchedRecords]);

  // Bidirectional URL state synchronization (?origin=...&dest=...)
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    if (typeof window === 'undefined') return;

    const params = new URLSearchParams();
    if (originCode) params.set('origin', originCode);
    if (selectedDestinationCity) params.set('dest', selectedDestinationCity);

    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [originCode, selectedDestinationCity]);

  const activeOriginHub = originCode ? (getOriginHubByCode(originCode) ?? null) : null;
  const activeDestHub = useMemo(() => {
    if (primaryRecord) return getHubById(primaryRecord.destinationHubId) ?? null;
    if (!selectedDestinationCity) return null;
    const match = DESTINATION_OPTIONS.find(
      (d) => d.city.toLowerCase() === selectedDestinationCity.toLowerCase(),
    );
    return match ? (getHubById(match.hubId) ?? null) : null;
  }, [primaryRecord, selectedDestinationCity]);

  const distanceKm = useMemo(() => {
    if (!activeOriginHub || !activeDestHub) return null;
    return Math.round(
      haversineKm(activeOriginHub.lat, activeOriginHub.lng, activeDestHub.lat, activeDestHub.lng),
    );
  }, [activeOriginHub, activeDestHub]);

  const expandAndFocusDestination = useCallback(() => {
    setSearchExpanded(true);
    setMobileSheetOpen(true);
    requestAnimationFrame(() => {
      destInputRef.current?.focus();
      destInputRef.current?.select();
    });
  }, []);

  // Close destination dropdown when clicking outside
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (destContainerRef.current && !destContainerRef.current.contains(e.target as Node)) {
        setDestDropdownOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, []);

  // Silent "/" power shortcut to focus destination + Escape dismissal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName ?? '';
        const isEditable =
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          Boolean(target?.isContentEditable);
        if (!isEditable) {
          e.preventDefault();
          expandAndFocusDestination();
        }
        return;
      }

      if (e.key !== 'Escape') return;
      if (destDropdownOpen) setDestDropdownOpen(false);
      else if (gpsPickerOpen) setGpsPickerOpen(false);
      else if (mobileSheetOpen) setMobileSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [destDropdownOpen, gpsPickerOpen, mobileSheetOpen, expandAndFocusDestination]);

  const applyGpsCoordinates = (lat: number, lng: number, label: string) => {
    const { originHub, distanceKm: dist } = findNearestOriginHub(lat, lng);
    setUserLocation({ lat, lng, label, nearestDistanceKm: dist });
    setOriginCode(originHub.originUnlocode);
    setGpsPickerOpen(false);
  };

  const handleUseMyLocation = () => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      setGpsLoading(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsLoading(false);
          applyGpsCoordinates(pos.coords.latitude, pos.coords.longitude, 'Lokasi GPS');
        },
        () => {
          setGpsLoading(false);
          setGpsPickerOpen(true);
        },
        { timeout: 4500 },
      );
    } else {
      setGpsPickerOpen(true);
    }
  };

  const handlePickDestination = (city: string) => {
    setDestinationInput(city);
    setSelectedDestinationCity(city);
    setDestError(null);
    setDestDropdownOpen(false);
    setActiveDestIdx(-1);
    if (originCode) {
      setSearchExpanded(false);
    }
  };

  const handleDestinationBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    const nextFocused = e.relatedTarget as Node | null;
    if (nextFocused && destContainerRef.current?.contains(nextFocused)) {
      return;
    }
    setDestDropdownOpen(false);
    setActiveDestIdx(-1);

    const trimmed = destinationInput.trim();
    if (!trimmed) {
      setDestError(null);
      setSelectedDestinationCity('');
      return;
    }

    const exactMatch = matchDestinationCanonical(trimmed);
    if (exactMatch) {
      const changedDestination =
        exactMatch.city.toLowerCase() !== selectedDestinationCity.toLowerCase();
      setDestinationInput(exactMatch.city);
      setSelectedDestinationCity(exactMatch.city);
      setDestError(null);
      if (originCode && changedDestination) {
        setSearchExpanded(false);
      }
    } else {
      setSelectedDestinationCity('');
      setDestError(formatInvalidDestinationError(trimmed));
    }
  };

  const handleDestinationKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const flatList = groupedDestinations.flat;

    if (!destDropdownOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setDestDropdownOpen(true);
      setActiveDestIdx(0);
      e.preventDefault();
      return;
    }

    if (e.key === 'ArrowDown' && destDropdownOpen) {
      e.preventDefault();
      setActiveDestIdx((idx) => (flatList.length === 0 ? -1 : (idx + 1) % flatList.length));
    } else if (e.key === 'ArrowUp' && destDropdownOpen) {
      e.preventDefault();
      setActiveDestIdx((idx) =>
        flatList.length === 0 ? -1 : (idx - 1 + flatList.length) % flatList.length,
      );
    } else if (e.key === 'Enter') {
      if (destDropdownOpen && activeDestIdx >= 0 && flatList[activeDestIdx]) {
        e.preventDefault();
        handlePickDestination(flatList[activeDestIdx].city);
      } else {
        const exactMatch = matchDestinationCanonical(destinationInput);
        if (exactMatch) {
          e.preventDefault();
          handlePickDestination(exactMatch.city);
        } else if (destinationInput.trim()) {
          e.preventDefault();
          setSelectedDestinationCity('');
          setDestError(formatInvalidDestinationError(destinationInput.trim()));
        }
      }
    }
  };

  const handleClearRoute = () => {
    setOriginCode('');
    setDestinationInput('');
    setSelectedDestinationCity('');
    setDestError(null);
    setUserLocation(null);
    setSearchExpanded(true);
  };

  const nextStageHref =
    originCode && selectedDestinationCity
      ? `/cargo-visualizer?origin=${encodeURIComponent(originCode)}&dest=${encodeURIComponent(selectedDestinationCity)}`
      : '/cargo-visualizer';

  const showCollapsedRouteCard = routeActive && !searchExpanded;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#f8fafc] text-[#182534]">
      <a
        href="#route-planner-panel"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-2 focus:z-[60] focus:rounded-lg focus:bg-[#183153] focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Lewati ke Pemilihan Rute
      </a>

      <Navbar />

      {/* Screen-reader live region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {routeActive && corridorSummary
          ? `Rute ${activeOriginHub?.originCity} ke ${selectedDestinationCity}, ${corridorSummary.serviceCount} layanan tersedia mulai ${formatIdr(corridorSummary.lowestTariff)} per kilogram, estimasi ${corridorSummary.fastestLeadTime}.`
          : 'Peta interaktif Nusantara Cargo siap digunakan.'}
      </div>

      <main className="relative flex-1 overflow-hidden">
        {/* FLOATING ROUTE PANEL (sm+) / BOTTOM SHEET (< 640px) */}
        <section
          id="route-planner-panel"
          aria-label="Pilih rute pengiriman"
          className={`${
            mobileSheetOpen
              ? 'flex absolute bottom-0 left-0 right-0 z-30 max-h-[82vh] rounded-t-2xl border-t shadow-[0_-12px_32px_rgba(15,23,42,0.16)]'
              : 'hidden sm:flex'
          } flex-col border-slate-200/90 bg-white/96 backdrop-blur-md sm:absolute sm:bottom-auto sm:left-4 sm:right-auto sm:top-4 sm:z-30 sm:w-[388px] sm:rounded-2xl sm:border sm:shadow-[0_12px_32px_rgba(15,23,42,0.1)]`}
        >
          {/* Mobile Sheet Handle */}
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-3 sm:hidden">
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              aria-label="Tutup panel rute"
              className="flex h-11 flex-1 items-center justify-center"
            >
              <span className="h-1.5 w-11 rounded-full bg-slate-300" />
            </button>
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              aria-label="Tutup panel"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#182534]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {showCollapsedRouteCard && activeOriginHub ? (
            /* ACTIVE ROUTE SUMMARY CARD: Calm, spacious, zero clutter */
            <div data-testid="active-route-summary" className="p-4">
              {/* Route Title + Edit/Reset */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[15px] font-bold tracking-tight text-[#183153]">
                    <span>{activeOriginHub.originCity}</span>
                    <span className="text-slate-400" aria-hidden="true">
                      →
                    </span>
                    <span className="truncate">{selectedDestinationCity}</span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {activeOriginHub.hubName}
                    {distanceKm !== null && (
                      <span className="font-mono text-slate-600 tabular-nums">
                        {' '}
                        · ~{distanceKm.toLocaleString('id-ID')} km
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSearchExpanded(true);
                      requestAnimationFrame(() => destInputRef.current?.focus());
                    }}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-[#183153] transition hover:border-slate-300 hover:bg-white"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={handleClearRoute}
                    aria-label="Reset rute"
                    title="Reset rute"
                    className="flex h-[34px] w-[34px] items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-[#182534]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {corridorSummary ? (
                <>
                  {/* Quiet 2-column Route Overview */}
                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 px-3.5 py-3">
                    <div>
                      <span className="block text-xs text-slate-500">Tarif mulai</span>
                      <span className="mt-1 block font-mono text-base font-bold text-[#183153] tabular-nums">
                        {formatIdr(corridorSummary.lowestTariff)}
                        <span className="text-xs font-medium text-slate-500">/kg</span>
                      </span>
                    </div>
                    <div className="border-l border-slate-200/80 pl-3">
                      <span className="block text-xs text-slate-500">Estimasi tiba</span>
                      <span className="mt-1 flex items-center gap-1.5 font-mono text-sm font-bold text-[#182534] tabular-nums">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-[#b34220]" aria-hidden="true" />
                        {corridorSummary.fastestLeadTime}
                      </span>
                    </div>
                  </div>

                  {/* Available Modes & Service Count */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {corridorSummary.uniqueModes.map((mode) => {
                        const palette = getModePalette(mode);
                        return (
                          <span
                            key={mode}
                            className="rounded-md px-2 py-0.5 text-xs font-semibold"
                            style={{
                              backgroundColor: palette.bgTint,
                              color: palette.color,
                            }}
                          >
                            {palette.labelShort}
                          </span>
                        );
                      })}
                    </div>
                    <span className="text-xs text-slate-500">
                      {corridorSummary.serviceCount} layanan tersedia
                    </span>
                  </div>

                  {/* Single Primary CTA to Stage 2 */}
                  <Link
                    href={nextStageHref}
                    className="mt-4 flex min-h-[44px] w-full items-center justify-between rounded-xl bg-[#c44d29] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#a93f1f]"
                  >
                    <span>Atur Muatan &amp; Cek Harga</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Link>
                </>
              ) : (
                /* No direct route from selected origin */
                <div className="mt-4 rounded-xl border border-[#ebd3a3] bg-[#fdf6e7] p-3.5 text-xs text-[#6e4607]">
                  <p className="font-semibold text-[#182534]">
                    Rute langsung dari {activeOriginHub.originCity} ke {selectedDestinationCity}{' '}
                    belum tersedia.
                  </p>
                  {alternativeOriginsForDest.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {alternativeOriginsForDest.map((alt) => (
                        <button
                          key={alt.originUnlocode}
                          type="button"
                          onClick={() => setOriginCode(alt.originUnlocode)}
                          className="inline-flex min-h-[34px] items-center rounded-lg bg-[#183153] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#c44d29]"
                        >
                          Coba dari {alt.originCity}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* SEARCH FORM STATE */
            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <h1 className="text-[15px] font-bold tracking-tight text-[#183153]">
                  Pilih Rute
                </h1>
                <div className="flex items-center gap-1">
                  {routeActive && (
                    <button
                      type="button"
                      onClick={() => setSearchExpanded(false)}
                      className="inline-flex min-h-[30px] items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-[#183153] transition hover:bg-slate-100"
                    >
                      Selesai
                    </button>
                  )}
                  {(originCode || selectedDestinationCity || destinationInput) && (
                    <button
                      type="button"
                      onClick={handleClearRoute}
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-[#182534]"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3.5 space-y-3.5">
                {/* Origin Hub Selector */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span id="origin-hub-label" className="text-xs font-semibold text-slate-600">
                      Asal
                    </span>
                    <button
                      type="button"
                      onClick={handleUseMyLocation}
                      disabled={gpsLoading}
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#183153] transition hover:bg-slate-100 disabled:opacity-60"
                    >
                      <Crosshair className="h-3.5 w-3.5 text-[#b34220]" aria-hidden="true" />
                      {gpsLoading ? 'Mendeteksi...' : 'Lokasi saya'}
                    </button>
                  </div>

                  <div
                    role="group"
                    aria-labelledby="origin-hub-label"
                    className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1"
                  >
                    {ORIGIN_HUBS.map((oh) => {
                      const active = originCode === oh.originUnlocode;
                      return (
                        <button
                          key={oh.originUnlocode}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setOriginCode(oh.originUnlocode);
                            setUserLocation(null);
                          }}
                          className={`min-h-[36px] rounded-lg px-2 py-1.5 text-center text-xs transition ${
                            active
                              ? 'bg-white font-semibold text-[#183153] shadow-xs'
                              : 'font-medium text-slate-600 hover:text-[#183153]'
                          }`}
                        >
                          {oh.originCity}
                        </button>
                      );
                    })}
                  </div>

                  {activeOriginHub && (
                    <p className="mt-1.5 truncate text-xs text-slate-500">
                      {activeOriginHub.hubName}
                    </p>
                  )}

                  {userLocation && activeOriginHub && (
                    <p className="mt-1.5 rounded-lg bg-[#ecf7fa] px-2.5 py-1.5 text-xs text-[#0e7490]">
                      Hub terdekat dari <strong>{userLocation.label}</strong>:{' '}
                      <strong>{activeOriginHub.originCity}</strong> (
                      <span className="font-mono tabular-nums">
                        {userLocation.nearestDistanceKm} km
                      </span>
                      )
                    </p>
                  )}

                  {gpsPickerOpen && (
                    <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#183153]">
                        <span>Pilih lokasi terdekat:</span>
                        <button
                          type="button"
                          onClick={() => setGpsPickerOpen(false)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70"
                          aria-label="Tutup pilihan lokasi"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-1.5">
                        {QUICK_GPS_PRESETS.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => applyGpsCoordinates(preset.lat, preset.lng, preset.label)}
                            className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs font-medium text-[#182534] transition hover:border-[#183153] hover:text-[#183153]"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Destination Combobox */}
                <div ref={destContainerRef} onBlur={handleDestinationBlur} className="relative">
                  <label
                    htmlFor="destination-city-input"
                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                  >
                    Tujuan
                  </label>
                  <div className="relative">
                    <MapPin
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#b34220]"
                      aria-hidden="true"
                    />
                    <input
                      ref={destInputRef}
                      id="destination-city-input"
                      type="text"
                      role="combobox"
                      aria-expanded={destDropdownOpen}
                      aria-controls="destination-suggestions-listbox"
                      aria-autocomplete="list"
                      aria-invalid={Boolean(destError)}
                      aria-describedby={destError ? 'destination-error-msg' : undefined}
                      aria-activedescendant={
                        destDropdownOpen && activeDestIdx >= 0
                          ? `dest-option-${activeDestIdx}`
                          : undefined
                      }
                      value={destinationInput}
                      onFocus={() => setDestDropdownOpen(true)}
                      onKeyDown={handleDestinationKeyDown}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDestinationInput(val);
                        setDestError(null);
                        setDestDropdownOpen(true);
                        setActiveDestIdx(0);
                        if (val.trim() === '') {
                          setSelectedDestinationCity('');
                        }
                      }}
                      placeholder="Cari kota tujuan"
                      autoComplete="off"
                      className={`min-h-[42px] w-full rounded-xl border bg-slate-50 py-2 pl-9 pr-10 text-sm font-medium text-[#182534] placeholder:text-slate-400 transition focus:bg-white ${
                        destError
                          ? 'border-[#b32d14] bg-[#fdf1ed]/40'
                          : 'border-slate-200 focus:border-[#183153]'
                      }`}
                    />
                    {destinationInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setDestinationInput('');
                          setSelectedDestinationCity('');
                          setDestError(null);
                          setDestDropdownOpen(true);
                          destInputRef.current?.focus();
                        }}
                        className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-[#182534]"
                        aria-label="Hapus kota tujuan"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {destError && (
                    <p
                      id="destination-error-msg"
                      role="alert"
                      className="mt-1.5 rounded-lg border border-[#e6b3a5] bg-[#fdf1ed] px-2.5 py-1.5 text-xs font-medium text-[#b32d14]"
                    >
                      {destError}
                    </p>
                  )}

                  {destDropdownOpen && (
                    <div
                      id="destination-suggestions-listbox"
                      role="listbox"
                      aria-label="Daftar kota tujuan"
                      className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1.5 shadow-[0_12px_28px_rgba(15,23,42,0.14)]"
                    >
                      {groupedDestinations.flat.length === 0 ? (
                        <div className="px-3 py-3 text-xs text-slate-500">
                          Kota &ldquo;{destinationInput}&rdquo; tidak ditemukan.
                        </div>
                      ) : (
                        groupedDestinations.groups.map((group) => (
                          <div key={group.island} role="presentation">
                            <div
                              role="presentation"
                              className="sticky top-0 bg-slate-50/95 px-3 py-1 text-[11px] font-semibold text-slate-500 backdrop-blur-xs"
                            >
                              {group.island}
                            </div>
                            {group.items.map(({ opt, flatIndex }) => (
                              <button
                                id={`dest-option-${flatIndex}`}
                                key={opt.city}
                                type="button"
                                role="option"
                                aria-selected={flatIndex === activeDestIdx}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => handlePickDestination(opt.city)}
                                className={`flex min-h-[38px] w-full items-center justify-between px-3 py-2 text-left text-xs transition ${
                                  flatIndex === activeDestIdx ? 'bg-slate-100' : 'hover:bg-slate-50'
                                }`}
                              >
                                <div className="min-w-0 pr-2">
                                  <span className="font-semibold text-[#182534]">{opt.city}</span>
                                  <div className="truncate text-[11px] text-slate-500">
                                    {opt.hubName}
                                  </div>
                                </div>
                                <span className="shrink-0 text-[11px] font-medium text-slate-500 tabular-nums">
                                  {opt.routeCount} layanan
                                </span>
                              </button>
                            ))}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Prompt if destination chosen before origin */}
              {selectedDestinationCity && !originCode && (
                <p className="mt-3 rounded-lg bg-[#fdf6e7] px-3 py-2 text-xs font-medium text-[#7c4d07]">
                  Pilih asal pengiriman di atas untuk melihat rute ke{' '}
                  <strong>{selectedDestinationCity}</strong>.
                </p>
              )}

              {/* Popular Destinations (Resting State) */}
              {!routeActive && (
                <div className="mt-3.5 border-t border-slate-100 pt-3">
                  <span className="block text-xs font-medium text-slate-500">Tujuan populer</span>
                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    {POPULAR_DESTINATIONS.map((city) => {
                      const selected =
                        selectedDestinationCity.toLowerCase() === city.toLowerCase();
                      return (
                        <button
                          key={city}
                          data-testid="popular-dest-chip"
                          type="button"
                          aria-pressed={selected}
                          onClick={() => handlePickDestination(city)}
                          className={`min-h-[34px] truncate rounded-lg border px-2 py-1.5 text-center text-xs font-semibold transition ${
                            selected
                              ? 'border-[#c44d29] bg-[#fef6f3] text-[#b34220]'
                              : 'border-slate-200 bg-slate-50 text-[#183153] hover:border-slate-300 hover:bg-white'
                          }`}
                        >
                          {city}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Full-bleed MapLibre GL JS Pos Nusantara Vector Map */}
        <NusantaraVectorMap
          selectedOriginCode={originCode}
          selectedDestinationCity={selectedDestinationCity}
          selectedRecord={primaryRecord}
          userLocation={userLocation}
          mobileSheetExpanded={mobileSheetOpen}
          onPickOriginHub={(code) => {
            setOriginCode(code);
            setUserLocation(null);
          }}
          onPickDestinationCity={(city) => {
            handlePickDestination(city);
          }}
        />

        {/* MOBILE (< 640px): COMPACT TOP BAR + BOTTOM PEEK CARD */}
        <div className="sm:hidden">
          <div className="absolute left-3 right-3 top-3 z-30 flex items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-2.5 py-1.5 shadow-[0_6px_20px_rgba(15,23,42,0.12)] backdrop-blur-md">
            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 px-1 text-left"
              aria-expanded={mobileSheetOpen}
              aria-label="Pilih rute pengiriman"
            >
              <Search className="h-4 w-4 shrink-0 text-[#b34220]" aria-hidden="true" />
              {routeActive && activeOriginHub ? (
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-[#183153]">
                    {activeOriginHub.originCity} → {selectedDestinationCity}
                  </div>
                  {distanceKm !== null && (
                    <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                      ~{distanceKm.toLocaleString('id-ID')} km
                    </div>
                  )}
                </div>
              ) : (
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-[#183153]">Pilih Rute</div>
                  <div className="truncate text-xs text-slate-500">Asal &amp; kota tujuan</div>
                </div>
              )}
            </button>

            {(originCode || selectedDestinationCity) && (
              <button
                type="button"
                onClick={handleClearRoute}
                aria-label="Reset rute"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {!mobileSheetOpen && (
            <section
              aria-label="Ringkasan rute seluler"
              className="absolute bottom-3 left-3 right-3 z-30 rounded-2xl border border-slate-200 bg-white/95 p-3.5 shadow-[0_10px_28px_rgba(15,23,42,0.14)] backdrop-blur-md"
            >
              {routeActive && corridorSummary ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500">
                      Mulai{' '}
                      <span className="font-mono font-bold text-[#183153] tabular-nums">
                        {formatIdr(corridorSummary.lowestTariff)}/kg
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600">
                      {corridorSummary.fastestLeadTime} · {corridorSummary.serviceCount} layanan
                    </div>
                  </div>
                  <Link
                    href={nextStageHref}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#c44d29] px-4 py-2 text-xs font-semibold text-white"
                  >
                    <span>Atur Muatan</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#183153]">Tujuan populer</span>
                    <button
                      type="button"
                      onClick={() => setMobileSheetOpen(true)}
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-[#183153] px-3 text-xs font-semibold text-white"
                    >
                      Pilih Rute
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    {POPULAR_DESTINATIONS.map((city) => (
                      <button
                        key={city}
                        type="button"
                        onClick={() => {
                          if (!originCode) setOriginCode('IDJKT');
                          handlePickDestination(city);
                        }}
                        className="min-h-[38px] truncate rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-[#183153]"
                      >
                        {city}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

export default function RouteDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-screen items-center justify-center bg-[#f8fafc] text-sm font-medium text-[#183153]">
          Memuat Nusantara Cargo...
        </div>
      }
    >
      <RouteDashboardInner />
    </Suspense>
  );
}
