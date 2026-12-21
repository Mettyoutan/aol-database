'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Box,
  ChevronUp,
  Clock,
  Crosshair,
  Info,
  MapPin,
  Pencil,
  RotateCcw,
  Scale,
  Search,
  X,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import RouteDetailsDrawer from '@/components/dashboard/RouteDetailsDrawer';
import {
  ALLIANCE_PARTNERS,
  COLD_CHAIN_COMMODITIES,
  DESTINATION_OPTIONS,
  EQUIPMENT_SPECS,
  INCOTERMS,
  ISLAND_GROUP_ORDER,
  ORIGIN_HUBS,
  POPULAR_DESTINATIONS,
  QUICK_GPS_PRESETS,
  SHIPMENT_RECORDS,
  checkBackendHealth,
  computeTariffEstimate,
  findNearestOriginHub,
  formatIdr,
  formatLeadTime,
  getCarrierById,
  getHubById,
  getModePalette,
  getOriginHubByCode,
  getWarehousesForShipment,
  haversineKm,
  parseLeadTimeDays,
  type DestinationOption,
  type ShipmentRecord,
} from '@/lib/cargoData';

const NusantaraVectorMap = dynamic(
  () => import('@/components/map/NusantaraVectorMap'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#dce8ee] text-sm font-medium text-slate-600">
        Memuat peta vektor interaktif Indonesia...
      </div>
    ),
  },
);

const WEIGHT_PRESETS = [50, 150, 500, 1000] as const;
const SLIDER_MIN_KG = 10;
const SLIDER_MAX_KG = 5000;
const WEIGHT_MAX_KG = 30000;

function matchDestinationCanonical(raw: string): DestinationOption | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  return DESTINATION_OPTIONS.find((opt) => opt.city.toLowerCase() === trimmed) ?? null;
}

function RouteDashboardInner() {
  const searchParams = useSearchParams();

  // Hydrate initial state from URL query params (origin, dest, weight, sort, record)
  const initialHydration = useMemo(() => {
    const rawOrigin = (searchParams.get('origin') ?? '').trim().toUpperCase();
    const validOrigin = ORIGIN_HUBS.some((h) => h.originUnlocode === rawOrigin) ? rawOrigin : '';

    const rawDest = (searchParams.get('dest') ?? '').trim();
    const matchedDest = matchDestinationCanonical(rawDest);
    const validDest = matchedDest ? matchedDest.city : '';

    const rawWeight = Number(searchParams.get('weight') ?? '');
    const validWeight =
      Number.isFinite(rawWeight) && rawWeight >= 1
        ? Math.min(WEIGHT_MAX_KG, Math.round(rawWeight))
        : 150;

    const rawSort = (searchParams.get('sort') ?? '').trim().toLowerCase();
    const validSort: 'cheapest' | 'fastest' = rawSort === 'fastest' ? 'fastest' : 'cheapest';

    const rawRecord = (searchParams.get('record') ?? '').trim();

    return {
      origin: validOrigin,
      dest: validDest,
      weight: validWeight,
      sort: validSort,
      record: rawRecord,
      hasRoute: Boolean(validOrigin && validDest),
    };
  }, [searchParams]);

  // Progressive search state
  const [originCode, setOriginCode] = useState<string>(initialHydration.origin);
  const [destinationInput, setDestinationInput] = useState<string>(initialHydration.dest);
  const [selectedDestinationCity, setSelectedDestinationCity] = useState<string>(
    initialHydration.dest,
  );
  const [destError, setDestError] = useState<string | null>(null);
  const [destDropdownOpen, setDestDropdownOpen] = useState(false);
  const [activeDestIdx, setActiveDestIdx] = useState(-1);

  // Two-state search panel: collapses automatically when route is active
  const [searchExpanded, setSearchExpanded] = useState<boolean>(!initialHydration.hasRoute);

  // Mobile 2-stage bottom sheet (< 640px): starts collapsed so map is immediately visible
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

  // Progressive route controls
  const [weightKg, setWeightKg] = useState<number>(initialHydration.weight);
  const [weightDraft, setWeightDraft] = useState<string>(String(initialHydration.weight));
  const [weightNotice, setWeightNotice] = useState<string | null>(() =>
    initialHydration.weight > SLIDER_MAX_KG
      ? `Berat ${initialHydration.weight.toLocaleString('id-ID')} kg melampaui batas slider 5.000 kg dan tetap dihitung akurat hingga 30.000 kg.`
      : null,
  );
  const [sortBy, setSortBy] = useState<'cheapest' | 'fastest'>(initialHydration.sort);
  const [selectedRecordId, setSelectedRecordId] = useState<string>(initialHydration.record);
  const [detailsDrawerOpen, setDetailsDrawerOpen] = useState(false);
  const [dataSource, setDataSource] = useState<'api' | 'snapshot'>('snapshot');

  const destContainerRef = useRef<HTMLDivElement | null>(null);
  const destInputRef = useRef<HTMLInputElement | null>(null);
  const detailTriggerRef = useRef<HTMLButtonElement | null>(null);
  const carrierRowRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const prevCorridorRef = useRef<string>(`${initialHydration.origin}|${initialHydration.dest}`);
  const hasMountedRef = useRef(false);

  // Probe optional live Express API once on mount for drawer provenance footer
  useEffect(() => {
    let cancelled = false;
    checkBackendHealth().then((src) => {
      if (!cancelled) setDataSource(src);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const commitWeight = useCallback((rawValue: number, fromNumericInput = false) => {
    if (!Number.isFinite(rawValue) || rawValue < 1) {
      setWeightKg(1);
      setWeightDraft('1');
      setWeightNotice('Berat minimum adalah 1 kg. Nilai disesuaikan otomatis ke 1 kg.');
      return;
    }

    const rounded = Math.round(rawValue);
    if (rounded > WEIGHT_MAX_KG) {
      setWeightKg(WEIGHT_MAX_KG);
      setWeightDraft(String(WEIGHT_MAX_KG));
      setWeightNotice(
        'Batas maksimum input adalah 30.000 kg. Nilai disesuaikan ke 30.000 kg (slider hanya menampilkan hingga 5.000 kg).',
      );
      return;
    }

    setWeightKg(rounded);
    setWeightDraft(String(rounded));
    if (rounded > SLIDER_MAX_KG) {
      setWeightNotice(
        `Berat ${rounded.toLocaleString('id-ID')} kg melampaui batas slider 5.000 kg dan tetap dihitung akurat hingga 30.000 kg.`,
      );
    } else if (fromNumericInput) {
      setWeightNotice(null);
    } else {
      setWeightNotice(null);
    }
  }, []);

  const routeActive = Boolean(originCode && selectedDestinationCity);

  // Reset stale selectedRecordId and auto-collapse search when corridor changes after mount
  useEffect(() => {
    const corridorKey = `${originCode}|${selectedDestinationCity}`;
    if (prevCorridorRef.current !== corridorKey) {
      prevCorridorRef.current = corridorKey;
      setSelectedRecordId('');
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

  // Grouped suggestions by island preserving flat keyboard index order
  const groupedDestinations = useMemo(() => {
    const byIsland = new Map<string, Array<{ opt: DestinationOption; flatIndex: number }>>();
    const ordered: Array<{ island: string; items: Array<{ opt: DestinationOption; flatIndex: number }> }> = [];

    // Sort suggestions by island order first so keyboard ArrowDown walks sequentially top-to-bottom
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

  // Matched shipment records for current origin & destination
  const matchedRecords = useMemo(() => {
    if (!originCode || !selectedDestinationCity) return [];
    const targetLower = selectedDestinationCity.trim().toLowerCase();

    const exact = SHIPMENT_RECORDS.filter(
      (r) =>
        r.originUnlocode === originCode &&
        r.destinationCityRaw.toLowerCase() === targetLower,
    );

    const list = exact.slice();
    list.sort((a, b) => {
      if (sortBy === 'fastest') {
        const d = parseLeadTimeDays(a.leadTimeRaw).avgDays - parseLeadTimeDays(b.leadTimeRaw).avgDays;
        if (d !== 0) return d;
      }
      return (
        computeTariffEstimate(a, weightKg).totalEstimateIdr -
        computeTariffEstimate(b, weightKg).totalEstimateIdr
      );
    });
    return list;
  }, [originCode, selectedDestinationCity, sortBy, weightKg]);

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

  const activeRecord: ShipmentRecord | null = useMemo(() => {
    if (matchedRecords.length === 0) return null;
    return matchedRecords.find((r) => r.recordId === selectedRecordId) ?? matchedRecords[0];
  }, [matchedRecords, selectedRecordId]);

  // Bidirectional URL state synchronization (F4) via window.history.replaceState
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    if (typeof window === 'undefined') return;

    const params = new URLSearchParams();
    if (originCode) params.set('origin', originCode);
    if (selectedDestinationCity) params.set('dest', selectedDestinationCity);
    if (originCode || selectedDestinationCity || weightKg !== 150) {
      params.set('weight', String(weightKg));
    }
    if (sortBy !== 'cheapest' || (originCode && selectedDestinationCity)) {
      params.set('sort', sortBy);
    }
    if (activeRecord) {
      params.set('record', activeRecord.recordId);
    }

    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [originCode, selectedDestinationCity, weightKg, sortBy, activeRecord]);

  const activeOriginHub = originCode ? (getOriginHubByCode(originCode) ?? null) : null;
  const activeDestHub = useMemo(() => {
    if (activeRecord) return getHubById(activeRecord.destinationHubId) ?? null;
    if (!selectedDestinationCity) return null;
    const match = DESTINATION_OPTIONS.find(
      (d) => d.city.toLowerCase() === selectedDestinationCity.toLowerCase(),
    );
    return match ? (getHubById(match.hubId) ?? null) : null;
  }, [activeRecord, selectedDestinationCity]);

  const distanceKm = useMemo(() => {
    if (!activeOriginHub || !activeDestHub) return null;
    return Math.round(
      haversineKm(activeOriginHub.lat, activeOriginHub.lng, activeDestHub.lat, activeDestHub.lng),
    );
  }, [activeOriginHub, activeDestHub]);

  const activeEstimate = activeRecord ? computeTariffEstimate(activeRecord, weightKg) : null;
  const activeCarrier = activeRecord ? (getCarrierById(activeRecord.carrierId) ?? null) : null;
  const activeWarehouses = activeRecord ? getWarehousesForShipment(activeRecord) : null;
  const activeAlliances = activeCarrier
    ? ALLIANCE_PARTNERS.filter((a) => activeCarrier.alliancePartnerIds.includes(a.partnerId))
    : [];
  const compatibleEquipment = activeRecord
    ? EQUIPMENT_SPECS.filter((e) => e.compatibleModes.includes(activeRecord.transportMode))
    : [];
  const compatibleIncoterms = activeRecord
    ? INCOTERMS.filter((i) => i.compatibleModes.includes(activeRecord.transportMode))
    : [];
  const compatibleColdChain = activeRecord
    ? COLD_CHAIN_COMMODITIES.filter((c) => c.compatibleModes.includes(activeRecord.transportMode))
    : [];

  const handleCloseDrawer = useCallback(() => {
    setDetailsDrawerOpen(false);
    requestAnimationFrame(() => {
      detailTriggerRef.current?.focus();
    });
  }, []);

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

  // Global keyboard shortcuts: "/" focuses destination search (F16); Escape dismisses popovers/sheet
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
          applyGpsCoordinates(pos.coords.latitude, pos.coords.longitude, 'Lokasi GPS Perangkat');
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

  // Enforce onBlur exact case-insensitive commit or inline validation error (F3)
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
      setDestinationInput(exactMatch.city);
      setSelectedDestinationCity(exactMatch.city);
      setDestError(null);
      if (originCode) {
        setSearchExpanded(false);
      }
    } else {
      setSelectedDestinationCity('');
      setDestError(
        `Kota "${trimmed}" tidak ditemukan dalam jaringan tujuan. Pilih kota yang tersedia dari daftar saran.`,
      );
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
          setDestError(
            `Kota "${destinationInput.trim()}" tidak ditemukan dalam jaringan tujuan. Pilih kota yang tersedia dari daftar saran.`,
          );
        }
      }
    }
  };

  const handleCarrierKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (matchedRecords.length === 0) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      const next = (idx + 1) % matchedRecords.length;
      setSelectedRecordId(matchedRecords[next].recordId);
      carrierRowRefs.current[next]?.focus();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = (idx - 1 + matchedRecords.length) % matchedRecords.length;
      setSelectedRecordId(matchedRecords[prev].recordId);
      carrierRowRefs.current[prev]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setSelectedRecordId(matchedRecords[0].recordId);
      carrierRowRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = matchedRecords.length - 1;
      setSelectedRecordId(matchedRecords[last].recordId);
      carrierRowRefs.current[last]?.focus();
    }
  };

  const handleClearRoute = () => {
    setOriginCode('');
    setDestinationInput('');
    setSelectedDestinationCity('');
    setDestError(null);
    setUserLocation(null);
    setSelectedRecordId('');
    setDetailsDrawerOpen(false);
    setSearchExpanded(true);
  };

  const visualizerHref = activeRecord
    ? `/cargo-visualizer?record=${encodeURIComponent(activeRecord.recordId)}&weight=${weightKg}`
    : '/cargo-visualizer';

  const activeDestCode = activeDestHub ? activeDestHub.id.replace('HUB-', '') : 'DST';

  const sliderFillPct = Math.max(
    0,
    Math.min(
      100,
      ((Math.min(SLIDER_MAX_KG, Math.max(SLIDER_MIN_KG, weightKg)) - SLIDER_MIN_KG) /
        (SLIDER_MAX_KG - SLIDER_MIN_KG)) *
        100,
    ),
  );

  const showCollapsedRouteBar = routeActive && !searchExpanded;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#f8fafc] text-[#182534]">
      {/* Accessible Skip Links (F2) */}
      <a
        href="#route-planner-panel"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-2 focus:z-[60] focus:rounded-lg focus:bg-[#183153] focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Lewati ke Perencana Rute
      </a>

      <Navbar visualizerHref={visualizerHref} />

      {/* Screen-reader live region for route and tariff updates */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {routeActive && activeRecord && activeEstimate
          ? `Rute ${activeOriginHub?.originCity} ke ${activeRecord.destinationCityRaw}, ${matchedRecords.length} opsi ekspedisi, estimasi ${formatIdr(activeEstimate.totalEstimateIdr)} untuk ${activeEstimate.chargeableWeightKg} kilogram, estimasi waktu ${formatLeadTime(activeRecord.leadTimeRaw)}.`
          : 'Peta interaktif Nusantara Cargo siap digunakan.'}
      </div>

      {/* Main Interactive Workspace: Route Planner precedes Map in DOM order (F2) */}
      <main className="relative flex-1 overflow-hidden">
        {/* UNIFIED ROUTE FINDER PANEL: Left Floating Card (sm+) / Stage-2 Bottom Sheet (< 640px) */}
        <section
          id="route-planner-panel"
          aria-label="Perencana Rute Kargo"
          className={`${
            mobileSheetOpen
              ? 'flex absolute bottom-0 left-0 right-0 z-30 max-h-[78vh] rounded-t-2xl border-t shadow-[0_-12px_32px_rgba(15,23,42,0.18)]'
              : 'hidden sm:flex'
          } flex-col overflow-hidden border-slate-200/90 bg-white/95 backdrop-blur-md sm:absolute sm:bottom-auto sm:left-4 sm:right-auto sm:top-4 sm:z-30 sm:max-h-[calc(100%-2rem)] sm:w-[420px] sm:rounded-2xl sm:border sm:shadow-[0_12px_32px_rgba(15,23,42,0.12)]`}
        >
          {/* Mobile Sheet Header: 1 single 44px drag handle + 1 single 44x44px close button (F9) */}
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-3 sm:hidden">
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              aria-label="Tarik turun untuk menutup lembar rute"
              className="flex h-11 flex-1 items-center justify-center"
            >
              <span className="h-1.5 w-11 rounded-full bg-slate-300" />
            </button>
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              aria-label="Tutup panel rute"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-[#182534]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* TOP AREA: Collapsed Active Route Bar OR Full Search Form (F5, F7) */}
          {showCollapsedRouteBar && activeOriginHub ? (
            <div
              data-testid="collapsed-route-bar"
              className="shrink-0 border-b border-slate-200/90 bg-white px-4 py-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-[#183153]">
                    <span>{activeOriginHub.originCity}</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-[#b34220]">
                      {activeOriginHub.originUnlocode}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">
                      →
                    </span>
                    <span className="truncate">{selectedDestinationCity}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-600">
                    <span className="truncate">{activeOriginHub.hubName}</span>
                    {distanceKm !== null && (
                      <span
                        title="Jarak garis lurus antar hub (Haversine)"
                        className="shrink-0 font-mono font-semibold text-[#183153] tabular-nums"
                      >
                        · ~{distanceKm.toLocaleString('id-ID')} km
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSearchExpanded(true);
                      requestAnimationFrame(() => destInputRef.current?.focus());
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#183153] transition hover:border-[#183153] hover:bg-white sm:min-h-[34px] sm:px-2.5"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={handleClearRoute}
                    aria-label="Reset rute"
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-[#182534] sm:h-[34px] sm:w-[34px]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="shrink-0 border-b border-slate-200/90 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <h1 className="text-base font-bold tracking-tight text-[#183153]">
                  Cek Rute &amp; Tarif Kargo
                </h1>
                <div className="flex items-center gap-1.5">
                  {routeActive && (
                    <button
                      type="button"
                      onClick={() => setSearchExpanded(false)}
                      className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-[#183153] transition hover:bg-slate-100 sm:min-h-[30px]"
                    >
                      Ringkas
                    </button>
                  )}
                  {(originCode || selectedDestinationCity || destinationInput) && (
                    <button
                      type="button"
                      onClick={handleClearRoute}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-[#182534] sm:min-h-[30px]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Reset
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3 space-y-3">
                {/* Single 4-Hub Segmented Control + 1-Line Port Subtitle (F5) */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span id="origin-hub-label" className="text-xs font-semibold text-slate-600">
                      Hub Asal Pengiriman
                    </span>
                    <button
                      type="button"
                      onClick={handleUseMyLocation}
                      disabled={gpsLoading}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 text-xs font-semibold text-[#183153] transition hover:bg-slate-200/80 disabled:opacity-60 sm:min-h-[30px]"
                    >
                      <Crosshair className="h-3.5 w-3.5 text-[#b34220]" aria-hidden="true" />
                      {gpsLoading ? 'Mendeteksi...' : 'Gunakan Lokasi Saya'}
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
                          className={`min-h-[44px] rounded-lg px-2 py-1.5 text-center text-xs transition sm:min-h-[34px] ${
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

                  {/* 1-Line Origin Hub & UN/LOCODE Subtitle */}
                  <p className="mt-1.5 truncate text-xs text-slate-600">
                    {activeOriginHub ? (
                      <>
                        <span className="font-mono font-semibold text-[#b34220]">
                          {activeOriginHub.originUnlocode}
                        </span>
                        <span className="mx-1.5 text-slate-400">—</span>
                        <span>{activeOriginHub.hubName}</span>
                      </>
                    ) : (
                      <span>Pilih salah satu dari 4 hub asal domestik</span>
                    )}
                  </p>

                  {userLocation && activeOriginHub && (
                    <p className="mt-1.5 rounded-lg bg-[#ecf7fa] px-2.5 py-1.5 text-xs text-[#0e7490]">
                      <strong>{userLocation.label}</strong> → Hub terdekat:{' '}
                      <strong>{activeOriginHub.originCity}</strong> ({userLocation.nearestDistanceKm}{' '}
                      km)
                    </p>
                  )}

                  {gpsPickerOpen && (
                    <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#183153]">
                        <span>Izin GPS tidak aktif — pilih titik uji lokasi:</span>
                        <button
                          type="button"
                          onClick={() => setGpsPickerOpen(false)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-[#182534]"
                          aria-label="Tutup pilihan titik uji lokasi"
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
                            className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs font-medium text-[#182534] transition hover:border-[#183153] hover:text-[#183153] sm:min-h-[34px]"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Destination Combobox with Island Grouping & Blur Validation (F3, F16) */}
                <div
                  ref={destContainerRef}
                  onBlur={handleDestinationBlur}
                  className="relative"
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="destination-city-input"
                      className="text-xs font-semibold text-slate-600"
                    >
                      Kota Tujuan
                    </label>
                    <span className="hidden text-xs text-slate-500 sm:inline">
                      Tekan <kbd className="rounded border border-slate-200 bg-slate-50 px-1 font-mono text-xs text-slate-600">/</kbd> untuk cari
                    </span>
                  </div>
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
                      placeholder="Cari kota tujuan (Makassar, Medan...)"
                      autoComplete="off"
                      className={`min-h-[44px] w-full rounded-xl border bg-slate-50 py-2 pl-9 pr-10 text-sm font-medium text-[#182534] placeholder:text-slate-500 transition focus:bg-white sm:min-h-[40px] ${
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
                        className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-[#182534]"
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
                      aria-label="Daftar kota tujuan dikelompokkan menurut pulau"
                      className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1.5 shadow-[0_12px_28px_rgba(15,23,42,0.14)]"
                    >
                      {groupedDestinations.flat.length === 0 ? (
                        <div className="px-3 py-3 text-xs text-slate-600">
                          Kota &ldquo;{destinationInput}&rdquo; tidak ditemukan dalam daftar tujuan.
                        </div>
                      ) : (
                        groupedDestinations.groups.map((group) => (
                          <div key={group.island} role="presentation">
                            <div
                              role="presentation"
                              className="sticky top-0 bg-slate-50/95 px-3 py-1 text-xs font-semibold text-slate-600 backdrop-blur-xs"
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
                                onMouseDown={(e) => {
                                  // Prevent blur firing before click commits selection
                                  e.preventDefault();
                                }}
                                onClick={() => handlePickDestination(opt.city)}
                                className={`flex min-h-[44px] w-full items-center justify-between px-3 py-2 text-left text-xs transition sm:min-h-[38px] ${
                                  flatIndex === activeDestIdx
                                    ? 'bg-slate-100'
                                    : 'hover:bg-slate-50'
                                }`}
                              >
                                <div className="min-w-0 pr-2">
                                  <span className="font-semibold text-[#182534]">{opt.city}</span>
                                  <div className="truncate text-xs text-slate-500">
                                    {opt.hubName}
                                  </div>
                                </div>
                                <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-[#183153] tabular-nums">
                                  {opt.routeCount} rute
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

              {/* Inline prompt if destination picked before origin */}
              {selectedDestinationCity && !originCode && (
                <p className="mt-3 rounded-lg border border-[#ebd3a3] bg-[#fdf6e7] px-3 py-2 text-xs font-medium text-[#7c4d07]">
                  Pilih salah satu hub asal di atas (atau klik <strong>Gunakan Lokasi Saya</strong>)
                  untuk menampilkan rute ke <strong>{selectedDestinationCity}</strong>.
                </p>
              )}

              {/* Resting State Guidance: 4 Single-Row Popular Destinations (F13, F19) */}
              {!routeActive && (
                <div className="mt-3 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                    <span>Tujuan populer:</span>
                    <span>Atau klik hub di peta</span>
                  </div>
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
                          className={`min-h-[44px] truncate rounded-lg border px-2 py-1.5 text-center text-xs font-semibold transition sm:min-h-[34px] ${
                            selected
                              ? 'border-[#c44d29] bg-[#fef6f3] text-[#b34220]'
                              : 'border-slate-200 bg-slate-50 text-[#183153] hover:border-[#183153] hover:bg-white'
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

          {/* MIDDLE SCROLLABLE BODY: Active Route Results, Weight Control & Carrier Comparison */}
          {routeActive && (
            <div className="relative flex min-h-0 flex-1 flex-col">
              <div className="flex-1 overflow-y-auto bg-slate-50/70">
                {matchedRecords.length === 0 ? (
                  <div className="p-4">
                    <div className="rounded-xl border border-[#ebd3a3] bg-[#fdf6e7] p-3.5 text-xs text-[#5c3d0c]">
                      <p className="font-semibold text-[#182534]">
                        Belum ada rute langsung dari {activeOriginHub?.originCity} ke{' '}
                        {selectedDestinationCity}.
                      </p>
                      <p className="mt-1 text-slate-700">
                        Dataset 21 tabel saat ini melayani kota tujuan tersebut dari hub asal
                        berikut:
                      </p>
                      {alternativeOriginsForDest.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {alternativeOriginsForDest.map((alt) => (
                            <button
                              key={alt.originUnlocode}
                              type="button"
                              onClick={() => setOriginCode(alt.originUnlocode)}
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-[#183153] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#c44d29] sm:min-h-[34px]"
                            >
                              Pindah ke {alt.originCity} ({alt.originUnlocode})
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  activeRecord &&
                  activeEstimate && (
                    <div className="divide-y divide-slate-100 pb-4">
                      {/* KPI Summary Strip: Estimasi Biaya (+ inline Min. kg badge) & Estimasi Waktu (F11, F19) */}
                      <div className="bg-white px-4 py-3.5">
                        <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 px-3.5 py-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-medium text-slate-600">
                                Estimasi Biaya
                              </span>
                              {activeEstimate.minWeightApplied && (
                                <span
                                  data-testid="kpi-min-weight-badge"
                                  className="rounded bg-[#fdf6e7] px-1.5 py-0.5 font-mono text-xs font-semibold text-[#855206] tabular-nums"
                                >
                                  Min. {activeRecord.minWeightKg} kg
                                </span>
                              )}
                            </div>
                            <span className="mt-1 block font-mono text-lg font-bold text-[#183153] tabular-nums">
                              {formatIdr(activeEstimate.totalEstimateIdr)}
                            </span>
                            <span className="mt-0.5 block font-mono text-xs text-slate-600 tabular-nums">
                              {activeEstimate.chargeableWeightKg.toLocaleString('id-ID')} kg terhitung
                            </span>
                          </div>
                          <div className="min-w-0 border-l border-slate-200 pl-3">
                            <span className="block text-xs font-medium text-slate-600">
                              Estimasi Waktu
                            </span>
                            <span className="mt-1 flex items-center gap-1.5 font-mono text-sm font-bold text-[#182534] tabular-nums">
                              <Clock className="h-3.5 w-3.5 shrink-0 text-[#b34220]" aria-hidden="true" />
                              {formatLeadTime(activeRecord.leadTimeRaw)}
                            </span>
                            <span className="mt-0.5 block truncate text-xs text-slate-600">
                              {activeCarrier?.carrierBrand}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Custom Filled-Track Weight Control + 4 Presets + Out-of-Range Notice (F12) */}
                      <div className="bg-white px-4 py-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="cargo-weight-range"
                            className="flex items-center gap-1.5 text-xs font-semibold text-[#183153]"
                          >
                            <Scale className="h-3.5 w-3.5 text-[#b34220]" aria-hidden="true" />
                            Berat Barang (kg)
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              id="cargo-weight-number"
                              name="cargoWeightKg"
                              type="number"
                              min={1}
                              max={WEIGHT_MAX_KG}
                              value={weightDraft}
                              onChange={(e) => {
                                const raw = e.target.value;
                                setWeightDraft(raw);
                                if (raw.trim() === '') return;
                                const parsed = Number(raw);
                                if (!Number.isFinite(parsed) || parsed < 1) {
                                  setWeightNotice(
                                    'Masukkan berat antara 1 kg hingga 30.000 kg.',
                                  );
                                  return;
                                }
                                const rounded = Math.round(parsed);
                                if (rounded > WEIGHT_MAX_KG) {
                                  setWeightKg(WEIGHT_MAX_KG);
                                  setWeightNotice(
                                    'Batas maksimum input adalah 30.000 kg. Estimasi dihitung pada 30.000 kg.',
                                  );
                                } else {
                                  setWeightKg(rounded);
                                  if (rounded > SLIDER_MAX_KG) {
                                    setWeightNotice(
                                      `Berat ${rounded.toLocaleString('id-ID')} kg melampaui batas slider 5.000 kg dan tetap dihitung akurat hingga 30.000 kg.`,
                                    );
                                  } else {
                                    setWeightNotice(null);
                                  }
                                }
                              }}
                              onBlur={() => {
                                const parsed = Number(weightDraft);
                                commitWeight(parsed, true);
                              }}
                              aria-label="Input berat barang dalam kilogram"
                              className="min-h-[36px] w-24 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-right font-mono text-xs font-bold text-[#183153] tabular-nums transition focus:border-[#183153] focus:bg-white"
                            />
                            <span className="font-mono text-xs text-slate-600">kg</span>
                          </div>
                        </div>

                        {/* Filled-Track Range Slider + Scale Ticks */}
                        <div className="mt-3">
                          <input
                            id="cargo-weight-range"
                            type="range"
                            min={SLIDER_MIN_KG}
                            max={SLIDER_MAX_KG}
                            step={10}
                            value={Math.min(SLIDER_MAX_KG, Math.max(SLIDER_MIN_KG, weightKg))}
                            onChange={(e) => commitWeight(Number(e.target.value))}
                            style={{
                              background: `linear-gradient(to right, #c44d29 0%, #c44d29 ${sliderFillPct}%, #e2e8f0 ${sliderFillPct}%, #e2e8f0 100%)`,
                            }}
                            className="nc-weight-slider w-full"
                          />
                          <div className="mt-1 flex justify-between font-mono text-xs text-slate-500 tabular-nums">
                            <span>10 kg</span>
                            <span>1 rb</span>
                            <span>2,5 rb</span>
                            <span>5 rb</span>
                          </div>
                        </div>

                        {/* 4 Concise Weight Preset Chips (F12) */}
                        <div
                          className="mt-2.5 grid grid-cols-4 gap-1.5"
                          role="group"
                          aria-label="Pilih cepat berat barang"
                        >
                          {WEIGHT_PRESETS.map((preset) => (
                            <button
                              key={preset}
                              data-testid="weight-preset-chip"
                              type="button"
                              aria-pressed={weightKg === preset}
                              onClick={() => commitWeight(preset)}
                              className={`min-h-[44px] rounded-lg border px-2 py-1 font-mono text-xs font-semibold tabular-nums transition sm:min-h-[32px] ${
                                weightKg === preset
                                  ? 'border-[#183153] bg-[#183153] text-white'
                                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#183153] hover:bg-white'
                              }`}
                            >
                              {preset >= 1000 ? `${preset / 1000} ton` : `${preset} kg`}
                            </button>
                          ))}
                        </div>

                        {weightNotice && (
                          <p
                            data-testid="weight-range-notice"
                            role="status"
                            className="mt-2 rounded-lg border border-[#ebd3a3] bg-[#fdf6e7] px-2.5 py-1.5 text-xs font-medium text-[#7c4d07]"
                          >
                            {weightNotice}
                          </p>
                        )}

                        <p className="mt-2.5 font-mono text-xs text-slate-600 tabular-nums">
                          Rumus: {formatIdr(activeRecord.tariffIdrParsed)}/kg ×{' '}
                          {activeEstimate.chargeableWeightKg.toLocaleString('id-ID')} kg
                        </p>
                      </div>

                      {/* Accessible Carrier Comparison Table (F10, F18) */}
                      <div className="px-4 py-3.5">
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <h2 className="text-xs font-bold text-[#183153]">
                            Pilihan Ekspedisi &amp; Moda ({matchedRecords.length})
                          </h2>
                          <div
                            role="group"
                            aria-label="Urutkan ekspedisi"
                            className="inline-flex rounded-lg bg-slate-200/75 p-0.5 text-xs"
                          >
                            <button
                              type="button"
                              aria-pressed={sortBy === 'cheapest'}
                              onClick={() => setSortBy('cheapest')}
                              className={`min-h-[36px] rounded-md px-2.5 py-1 font-semibold transition sm:min-h-[28px] ${
                                sortBy === 'cheapest'
                                  ? 'bg-white text-[#183153] shadow-xs'
                                  : 'text-slate-600 hover:text-[#183153]'
                              }`}
                            >
                              Termurah
                            </button>
                            <button
                              type="button"
                              aria-pressed={sortBy === 'fastest'}
                              onClick={() => setSortBy('fastest')}
                              className={`min-h-[36px] rounded-md px-2.5 py-1 font-semibold transition sm:min-h-[28px] ${
                                sortBy === 'fastest'
                                  ? 'bg-white text-[#183153] shadow-xs'
                                  : 'text-slate-600 hover:text-[#183153]'
                              }`}
                            >
                              Tercepat
                            </button>
                          </div>
                        </div>

                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                          {/* Desktop Fixed-Column Header Strip */}
                          <div
                            aria-hidden="true"
                            className="hidden grid-cols-[minmax(0,1fr)_82px_68px_90px] items-center gap-1.5 border-b border-slate-100 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 sm:grid"
                          >
                            <span>Carrier</span>
                            <span>Moda</span>
                            <span>Waktu</span>
                            <span className="text-right">Total</span>
                          </div>

                          <div
                            role="radiogroup"
                            aria-label="Pilihan ekspedisi dan moda"
                            className="divide-y divide-slate-100"
                          >
                            {matchedRecords.map((rec, idx) => {
                              const est = computeTariffEstimate(rec, weightKg);
                              const carrier = getCarrierById(rec.carrierId);
                              const modeStyle = getModePalette(rec.transportMode);
                              const isSelected = activeRecord.recordId === rec.recordId;
                              const leadTimeLabel = formatLeadTime(rec.leadTimeRaw);
                              const topBadge =
                                idx === 0
                                  ? sortBy === 'fastest'
                                    ? 'Tercepat'
                                    : 'Termurah'
                                  : null;

                              return (
                                <button
                                  key={rec.recordId}
                                  ref={(el) => {
                                    carrierRowRefs.current[idx] = el;
                                  }}
                                  type="button"
                                  role="radio"
                                  aria-checked={isSelected}
                                  tabIndex={isSelected ? 0 : -1}
                                  aria-label={`${carrier?.carrierBrand ?? rec.carrierId}, moda ${rec.transportMode}, estimasi ${leadTimeLabel}, tarif ${formatIdr(rec.tariffIdrParsed)} per kilogram, total ${formatIdr(est.totalEstimateIdr)}`}
                                  onClick={() => setSelectedRecordId(rec.recordId)}
                                  onKeyDown={(e) => handleCarrierKeyDown(e, idx)}
                                  className={`w-full border-l-[3px] px-3 py-2.5 text-left transition ${
                                    isSelected
                                      ? 'border-l-[#c44d29] bg-[#fef6f3]'
                                      : 'border-l-transparent bg-white hover:bg-slate-50'
                                  }`}
                                >
                                  {/* Mobile (< 640px): Clean 2-Row Stacked Ledger */}
                                  <div className="flex flex-col gap-1.5 sm:hidden">
                                    <div className="flex items-baseline justify-between gap-2">
                                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                        <span className="text-sm font-bold text-[#182534]">
                                          {carrier?.carrierBrand}
                                        </span>
                                        {topBadge && (
                                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-[#183153]">
                                            {topBadge}
                                          </span>
                                        )}
                                      </div>
                                      <span className="shrink-0 font-mono text-sm font-bold text-[#183153] tabular-nums">
                                        {formatIdr(est.totalEstimateIdr)}
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex items-center gap-2">
                                        <span
                                          className="inline-block rounded px-2 py-0.5 text-xs font-semibold"
                                          style={{
                                            backgroundColor: modeStyle.bgTint,
                                            color: modeStyle.color,
                                          }}
                                        >
                                          {modeStyle.labelShort}
                                        </span>
                                        <span className="font-mono text-xs font-medium text-[#182534] tabular-nums">
                                          {leadTimeLabel}
                                        </span>
                                      </div>
                                      <span className="font-mono text-xs text-slate-600 tabular-nums">
                                        {formatIdr(rec.tariffIdrParsed)}/kg
                                      </span>
                                    </div>
                                  </div>

                                  {/* Desktop / Tablet (sm+): Crisp Fixed-Column Schedule */}
                                  <div className="hidden grid-cols-[minmax(0,1fr)_82px_68px_90px] items-center gap-1.5 sm:grid">
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-1">
                                        <span className="text-xs font-bold leading-snug text-[#182534]">
                                          {carrier?.carrierBrand}
                                        </span>
                                        {topBadge && (
                                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-[#183153]">
                                            {topBadge}
                                          </span>
                                        )}
                                      </div>
                                      <div className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums">
                                        {formatIdr(rec.tariffIdrParsed)}/kg
                                      </div>
                                    </div>
                                    <span
                                      className="inline-block truncate rounded px-1.5 py-0.5 text-center text-xs font-semibold"
                                      style={{
                                        backgroundColor: modeStyle.bgTint,
                                        color: modeStyle.color,
                                      }}
                                    >
                                      {modeStyle.labelShort}
                                    </span>
                                    <span className="font-mono text-xs font-medium text-[#182534] tabular-nums">
                                      {leadTimeLabel}
                                    </span>
                                    <span className="text-right font-mono text-xs font-bold text-[#183153] tabular-nums">
                                      {formatIdr(est.totalEstimateIdr)}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                )}
              </div>

              {/* Sticky Bottom Action Footer with Scroll-Fade Mask (F1) */}
              {activeRecord && (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none -mt-5 h-5 shrink-0 bg-gradient-to-t from-white via-white/80 to-transparent"
                  />
                  <div className="shrink-0 space-y-2 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-sm">
                    <Link
                      href={visualizerHref}
                      className="flex min-h-[44px] w-full items-center justify-between rounded-xl bg-[#c44d29] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#a93f1f]"
                    >
                      <span className="flex items-center gap-2">
                        <Box className="h-4 w-4 shrink-0" aria-hidden="true" />
                        Simulasi Muatan di 3D Cargo Visualizer
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </Link>

                    <button
                      ref={detailTriggerRef}
                      type="button"
                      onClick={() => {
                        setDetailsDrawerOpen((o) => !o);
                        setMobileSheetOpen(false);
                      }}
                      aria-expanded={detailsDrawerOpen}
                      className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#183153] transition hover:border-[#183153] hover:bg-white sm:min-h-[36px]"
                    >
                      <Info className="h-3.5 w-3.5 text-[#0e7490]" aria-hidden="true" />
                      {detailsDrawerOpen
                        ? 'Tutup Detail 21 Tabel'
                        : 'Detail 21 Tabel · Hub, Gudang & Standar'}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* Full-bleed MapLibre GL JS Pos Nusantara Vector Map (after Route Planner in DOM order; isolated z-0) */}
        <NusantaraVectorMap
          selectedOriginCode={originCode}
          selectedDestinationCity={selectedDestinationCity}
          selectedRecord={activeRecord}
          userLocation={userLocation}
          drawerOpen={detailsDrawerOpen}
          mobileSheetExpanded={mobileSheetOpen}
          onPickOriginHub={(code) => {
            setOriginCode(code);
            setUserLocation(null);
          }}
          onPickDestinationCity={(city) => {
            handlePickDestination(city);
          }}
        />

        {/* MOBILE (< 640px): COMPACT TOP ROUTE HEADER (no duplicate ^ Tarif button) + THUMB-ZONE PEEK BAR (F9) */}
        <div className="sm:hidden">
          <div className="absolute left-3 right-3 top-3 z-30 flex items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-2.5 py-1.5 shadow-[0_6px_20px_rgba(15,23,42,0.12)] backdrop-blur-md">
            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 px-1 text-left"
              aria-expanded={mobileSheetOpen}
              aria-label="Ubah rute pengiriman"
            >
              <Search className="h-4 w-4 shrink-0 text-[#b34220]" aria-hidden="true" />
              {routeActive && activeOriginHub ? (
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-[#b34220]">
                      {activeOriginHub.originUnlocode}
                    </span>
                    <span className="text-xs text-slate-400">→</span>
                    <span className="font-mono text-xs font-bold text-[#183153]">
                      {activeDestCode}
                    </span>
                    {distanceKm !== null && (
                      <span className="font-mono text-xs text-slate-600 tabular-nums">
                        · ~{distanceKm.toLocaleString('id-ID')} km
                      </span>
                    )}
                  </div>
                  <div className="truncate text-xs font-semibold text-[#182534]">
                    {activeOriginHub.originCity} → {selectedDestinationCity}
                  </div>
                </div>
              ) : (
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-[#183153]">
                    Cek Rute &amp; Tarif Kargo
                  </div>
                  <div className="truncate text-xs text-slate-600">
                    Ketuk untuk pilih asal &amp; tujuan
                  </div>
                </div>
              )}
            </button>

            {(originCode || selectedDestinationCity) && (
              <button
                type="button"
                onClick={handleClearRoute}
                aria-label="Reset rute aktif"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Stage 1 (Collapsed): Single Thumb-Zone Bottom Peek Card */}
          {!mobileSheetOpen && (
            <section
              aria-label="Ringkasan rute seluler"
              className="absolute bottom-3 left-3 right-3 z-30 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-[0_10px_28px_rgba(15,23,42,0.14)] backdrop-blur-md"
            >
              {routeActive && activeRecord && activeEstimate ? (
                <div className="flex items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                      <span className="truncate font-semibold text-[#182534]">
                        {activeCarrier?.carrierBrand}
                      </span>
                      <span>·</span>
                      <span className="shrink-0 font-mono tabular-nums">
                        {formatLeadTime(activeRecord.leadTimeRaw)}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-base font-bold text-[#183153] tabular-nums">
                      {formatIdr(activeEstimate.totalEstimateIdr)}
                      <span className="ml-1.5 text-xs font-medium text-slate-600">
                        ({activeEstimate.chargeableWeightKg} kg)
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileSheetOpen(true)}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#c44d29] px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    <span>Lihat Tarif ({matchedRecords.length})</span>
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#183153]">
                      Pilih tujuan cepat atau ketuk hub
                    </span>
                    <button
                      type="button"
                      onClick={() => setMobileSheetOpen(true)}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-[#183153] px-3 text-xs font-semibold text-white"
                    >
                      Buka Form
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
                        className="min-h-[44px] truncate rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-[#183153]"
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

        {/* RIGHT SLIDE-OVER DRAWER: 21-TABLE INFRASTRUCTURE & REFERENCE STANDARDS */}
        {activeRecord && activeOriginHub && (
          <RouteDetailsDrawer
            open={detailsDrawerOpen}
            onClose={handleCloseDrawer}
            record={activeRecord}
            originHub={activeOriginHub}
            carrier={activeCarrier}
            alliances={activeAlliances}
            warehouses={activeWarehouses}
            compatibleEquipment={compatibleEquipment}
            compatibleIncoterms={compatibleIncoterms}
            compatibleColdChain={compatibleColdChain}
            weightKg={weightKg}
            distanceKm={distanceKm}
            dataSource={dataSource}
          />
        )}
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
