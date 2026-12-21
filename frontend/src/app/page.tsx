'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Anchor,
  ArrowRight,
  Bookmark,
  Box,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Crosshair,
  GitCompare,
  History,
  Info,
  Map as MapIcon,
  MapPin,
  Navigation,
  Package,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Ship,
  Snowflake,
  Warehouse as WarehouseIcon,
  X,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import CompareModal from '@/components/CompareModal';
import SavedHistoryDrawer from '@/components/SavedHistoryDrawer';
import { useAuth } from '@/lib/authContext';
import {
  ALLIANCE_PARTNERS,
  CARRIERS,
  COLD_CHAIN_COMMODITIES,
  COUNTRY_LPI,
  DESTINATION_OPTIONS,
  EQUIPMENT_SPECS,
  INCOTERMS,
  ORIGIN_HUBS,
  POPULAR_DESTINATIONS,
  QUICK_GPS_PRESETS,
  SHIPMENT_RECORDS,
  TRANSPORT_MODES,
  findNearestOriginHub,
  formatIdr,
  getCarrierById,
  getHubById,
  getModePalette,
  getOriginHubByCode,
  getWarehousesForShipment,
  haversineKm,
  type ShipmentRecord,
} from '@/lib/cargoData';
import {
  DATA_UNAVAILABLE,
  MIN_SHIPPING_WEIGHT_KG,
  MIN_WEIGHT_ERROR_MSG,
  computeFullTariffEstimate,
  evaluateColdChainWarning,
  formatUpdatedAt,
  parseDimensions,
  parseLeadTimeStrict,
  recommendEquipmentForRecord,
} from '@/lib/specHelpers';
import {
  createSavedSearch,
  deleteSavedSearch,
  fetchCalculationHistory,
  fetchSavedSearches,
  recordCalculationHistory,
  type CalculationHistoryItem,
  type SavedSearchItem,
} from '@/lib/userStorage';

const NusantaraVectorMap = dynamic(
  () => import('@/components/map/NusantaraVectorMap'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#dce8ee] text-sm font-medium text-[#4e5d6c]">
        Memuat peta vektor interaktif Indonesia...
      </div>
    ),
  },
);

const WEIGHT_PRESETS = [50, 100, 250, 500, 1000];

function RouteDashboardInner() {
  const { user, backendMode } = useAuth();
  const searchParams = useSearchParams();
  const initialOrigin = (searchParams.get('origin') ?? '').toUpperCase();
  const initialDest = searchParams.get('dest') ?? '';
  const initialWeight = Number(searchParams.get('weight') ?? '');

  // Progressive search state: starts clean over the full Indonesia map unless deep-linked
  const [originCode, setOriginCode] = useState<string>(() =>
    initialOrigin === 'ALL' || ORIGIN_HUBS.some((h) => h.originUnlocode === initialOrigin)
      ? initialOrigin
      : '',
  );
  const [destinationInput, setDestinationInput] = useState<string>(initialDest);
  const [selectedDestinationCity, setSelectedDestinationCity] = useState<string>(initialDest);
  const [destDropdownOpen, setDestDropdownOpen] = useState(false);
  const [activeDestIdx, setActiveDestIdx] = useState(-1);
  const [modeFilter, setModeFilter] = useState<string>('');
  const [carrierFilter, setCarrierFilter] = useState<string>('');

  // Mobile 2-stage bottom sheet state (< 640px): starts collapsed so map is immediately visible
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

  // Progressive route controls (shown once Origin & Destination are filled)
  const [weightKg, setWeightKg] = useState<number>(() =>
    Number.isFinite(initialWeight) && initialWeight >= MIN_SHIPPING_WEIGHT_KG ? initialWeight : 150,
  );
  const [weightDraft, setWeightDraft] = useState<string>(() =>
    String(
      Number.isFinite(initialWeight) && initialWeight >= MIN_SHIPPING_WEIGHT_KG
        ? initialWeight
        : 150,
    ),
  );
  const [lengthDraft, setLengthDraft] = useState<string>('');
  const [widthDraft, setWidthDraft] = useState<string>('');
  const [heightDraft, setHeightDraft] = useState<string>('');
  const [cargoType, setCargoType] = useState<'regular' | 'coldchain'>('regular');
  const [commodityId, setCommodityId] = useState<string>(COLD_CHAIN_COMMODITIES[0]?.commodityId ?? 'CM01');

  const [sortBy, setSortBy] = useState<'cheapest' | 'fastest'>('cheapest');
  const [selectedRecordId, setSelectedRecordId] = useState<string>('');
  const [detailsDrawerOpen, setDetailsDrawerOpen] = useState(false);

  // Compare Side-by-Side (2-4 routes)
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  // Saved Searches & Calculation History
  const [savedSearches, setSavedSearches] = useState<SavedSearchItem[]>([]);
  const [historyItems, setHistoryItems] = useState<CalculationHistoryItem[]>([]);
  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const [savePromptOpen, setSavePromptOpen] = useState(false);
  const [saveLabelDraft, setSaveLabelDraft] = useState('');
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const lastHistorySigRef = useRef<string>('');

  const destContainerRef = useRef<HTMLDivElement | null>(null);
  const originSelectRef = useRef<HTMLSelectElement | null>(null);

  const commitWeight = (next: number) => {
    const clamped = Math.max(1, Math.min(30000, Math.round(next)));
    setWeightKg(clamped);
    setWeightDraft(String(clamped));
  };

  const parsedWeightNum = Number(weightDraft);
  const isWeightValid =
    weightDraft.trim() !== '' &&
    Number.isFinite(parsedWeightNum) &&
    parsedWeightNum >= MIN_SHIPPING_WEIGHT_KG;
  const effectiveWeightKg = isWeightValid ? Math.min(30000, Math.round(parsedWeightNum)) : weightKg;

  const parsedDims = useMemo(
    () => parseDimensions(lengthDraft, widthDraft, heightDraft),
    [lengthDraft, widthDraft, heightDraft],
  );

  const activeCommodity = useMemo(
    () =>
      cargoType === 'coldchain'
        ? COLD_CHAIN_COMMODITIES.find((c) => c.commodityId === commodityId) ?? COLD_CHAIN_COMMODITIES[0]
        : null,
    [cargoType, commodityId],
  );

  // Load saved searches & history when user changes
  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([
      fetchSavedSearches(user.username, backendMode),
      fetchCalculationHistory(user.username, backendMode),
    ]).then(([saved, hist]) => {
      if (!active) return;
      setSavedSearches(saved);
      setHistoryItems(hist);
    });
    return () => {
      active = false;
    };
  }, [user, backendMode]);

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

  // Escape key dismissal for open popovers / drawers / mobile sheet
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (destDropdownOpen) setDestDropdownOpen(false);
      else if (gpsPickerOpen) setGpsPickerOpen(false);
      else if (detailsDrawerOpen) setDetailsDrawerOpen(false);
      else if (mobileSheetOpen) setMobileSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [destDropdownOpen, gpsPickerOpen, detailsDrawerOpen, mobileSheetOpen]);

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

  // Matched shipment records for current origin, destination, and optional filters
  const matchedRecords = useMemo(() => {
    if (!originCode || !selectedDestinationCity || !isWeightValid || !parsedDims.valid) return [];
    const targetLower = selectedDestinationCity.trim().toLowerCase();

    const exact = SHIPMENT_RECORDS.filter((r) => {
      if (originCode !== 'ALL' && r.originUnlocode !== originCode) return false;
      if (r.destinationCityRaw.toLowerCase() !== targetLower) return false;
      if (modeFilter && r.transportMode !== modeFilter) return false;
      if (carrierFilter && r.carrierId !== carrierFilter) return false;
      return true;
    });

    const list = exact.slice();
    list.sort((a, b) => {
      if (sortBy === 'fastest') {
        const ltA = parseLeadTimeStrict(a.leadTimeRaw)?.minDays ?? 9999;
        const ltB = parseLeadTimeStrict(b.leadTimeRaw)?.minDays ?? 9999;
        if (ltA !== ltB) return ltA - ltB;
      }
      return (
        computeFullTariffEstimate(a, effectiveWeightKg, parsedDims.dimensions).totalEstimateIdr -
        computeFullTariffEstimate(b, effectiveWeightKg, parsedDims.dimensions).totalEstimateIdr
      );
    });
    return list;
  }, [
    originCode,
    selectedDestinationCity,
    isWeightValid,
    parsedDims.valid,
    parsedDims.dimensions,
    modeFilter,
    carrierFilter,
    sortBy,
    effectiveWeightKg,
  ]);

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

  const routeActive = Boolean(originCode && selectedDestinationCity);

  const activeOriginHub =
    originCode && originCode !== 'ALL'
      ? getOriginHubByCode(originCode) ?? null
      : activeRecord
        ? getOriginHubByCode(activeRecord.originUnlocode) ?? null
        : null;
  const activeDestHub = useMemo(() => {
    if (activeRecord) return getHubById(activeRecord.destinationHubId) ?? null;
    if (!selectedDestinationCity) return null;
    const match = DESTINATION_OPTIONS.find(
      (d) => d.city.toLowerCase() === selectedDestinationCity.toLowerCase(),
    );
    return match ? getHubById(match.hubId) ?? null : null;
  }, [activeRecord, selectedDestinationCity]);

  const distanceKm = useMemo(() => {
    if (!activeOriginHub || !activeDestHub) return null;
    return Math.round(
      haversineKm(activeOriginHub.lat, activeOriginHub.lng, activeDestHub.lat, activeDestHub.lng),
    );
  }, [activeOriginHub, activeDestHub]);

  const activeEstimate =
    activeRecord && isWeightValid && parsedDims.valid
      ? computeFullTariffEstimate(activeRecord, effectiveWeightKg, parsedDims.dimensions)
      : null;
  const activeEquipmentRec =
    activeRecord && activeEstimate
      ? recommendEquipmentForRecord(
          activeRecord.transportMode,
          effectiveWeightKg,
          activeEstimate.volumeM3,
        )
      : null;
  const activeLeadTime = activeRecord ? parseLeadTimeStrict(activeRecord.leadTimeRaw) : null;
  const activeUpdatedAt = activeRecord
    ? formatUpdatedAt((activeRecord as { scrapedAt?: string }).scrapedAt)
    : null;
  const activeCarrier = activeRecord ? getCarrierById(activeRecord.carrierId) ?? null : null;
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

  // Record calculation history automatically (debounced & deduplicated)
  useEffect(() => {
    if (!user || !routeActive || !isWeightValid || !parsedDims.valid || !activeRecord || !activeEstimate) {
      return;
    }
    const sig = `${originCode}|${selectedDestinationCity}|${effectiveWeightKg}|${lengthDraft}|${widthDraft}|${heightDraft}|${cargoType}|${commodityId}|${activeRecord.recordId}`;
    if (lastHistorySigRef.current === sig) return;

    const timer = setTimeout(() => {
      lastHistorySigRef.current = sig;
      recordCalculationHistory(user.username, backendMode, {
        originUnlocode: originCode === 'ALL' ? null : originCode,
        destinationQuery: selectedDestinationCity,
        weightKg: effectiveWeightKg,
        lengthCm: parsedDims.dimensions?.lengthCm ?? null,
        widthCm: parsedDims.dimensions?.widthCm ?? null,
        heightCm: parsedDims.dimensions?.heightCm ?? null,
        cargoType,
        commodityId: cargoType === 'coldchain' ? commodityId : null,
        selectedRecordId: activeRecord.recordId,
        estimatedTariffIdr: activeEstimate.totalEstimateIdr,
        billableWeightKg: activeEstimate.billableWeightKg,
        resultCount: matchedRecords.length,
      }).then((saved) => {
        setHistoryItems((prev) => [saved, ...prev].slice(0, 20));
      });
    }, 850);

    return () => clearTimeout(timer);
  }, [
    user,
    backendMode,
    routeActive,
    isWeightValid,
    parsedDims.valid,
    parsedDims.dimensions,
    originCode,
    selectedDestinationCity,
    effectiveWeightKg,
    lengthDraft,
    widthDraft,
    heightDraft,
    cargoType,
    commodityId,
    activeRecord,
    activeEstimate,
    matchedRecords.length,
  ]);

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
    setDestDropdownOpen(false);
    setActiveDestIdx(-1);
    if (!originCode) {
      originSelectRef.current?.focus();
    }
  };

  const handleDestinationKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!destDropdownOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setDestDropdownOpen(true);
      setActiveDestIdx(0);
      e.preventDefault();
      return;
    }
    if (!destDropdownOpen) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveDestIdx((idx) =>
        filteredDestinationSuggestions.length === 0
          ? -1
          : (idx + 1) % filteredDestinationSuggestions.length,
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveDestIdx((idx) =>
        filteredDestinationSuggestions.length === 0
          ? -1
          : (idx - 1 + filteredDestinationSuggestions.length) %
            filteredDestinationSuggestions.length,
      );
    } else if (e.key === 'Enter' && activeDestIdx >= 0) {
      e.preventDefault();
      const picked = filteredDestinationSuggestions[activeDestIdx];
      if (picked) handlePickDestination(picked.city);
    }
  };

  const handleClearRoute = () => {
    setOriginCode('');
    setDestinationInput('');
    setSelectedDestinationCity('');
    setModeFilter('');
    setCarrierFilter('');
    setUserLocation(null);
    setSelectedRecordId('');
    setDetailsDrawerOpen(false);
    setCompareIds([]);
    setCompareOpen(false);
  };

  const toggleCompareRecord = (recordId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(recordId)) {
        return prev.filter((id) => id !== recordId);
      }
      if (prev.length >= 4) return prev;
      return [...prev, recordId];
    });
  };

  const compareRecords = useMemo(
    () =>
      compareIds
        .map((id) => SHIPMENT_RECORDS.find((r) => r.recordId === id))
        .filter((r): r is ShipmentRecord => Boolean(r)),
    [compareIds],
  );

  const handleSaveSearch = async () => {
    if (!user || !selectedDestinationCity || !isWeightValid || !parsedDims.valid) return;
    const saved = await createSavedSearch(user.username, backendMode, {
      label: saveLabelDraft.trim() || null,
      originUnlocode: originCode === 'ALL' ? null : originCode || null,
      destinationQuery: selectedDestinationCity,
      weightKg: effectiveWeightKg,
      lengthCm: parsedDims.dimensions?.lengthCm ?? null,
      widthCm: parsedDims.dimensions?.widthCm ?? null,
      heightCm: parsedDims.dimensions?.heightCm ?? null,
      cargoType,
      commodityId: cargoType === 'coldchain' ? commodityId : null,
      transportMode: modeFilter || null,
      carrierId: carrierFilter || null,
    });
    setSavedSearches((prev) => [saved, ...prev]);
    setSaveLabelDraft('');
    setSavePromptOpen(false);
    setSaveFeedback('Pencarian disimpan.');
    setTimeout(() => setSaveFeedback(null), 2500);
  };

  const handleDeleteSaved = async (searchId: number) => {
    if (!user) return;
    await deleteSavedSearch(user.username, backendMode, searchId);
    setSavedSearches((prev) => prev.filter((s) => s.search_id !== searchId));
  };

  const applySavedOrHistory = (item: {
    origin_unlocode: string | null;
    destination_query: string;
    weight_kg: number;
    length_cm: number | null;
    width_cm: number | null;
    height_cm: number | null;
    cargo_type: 'regular' | 'coldchain';
    commodity_id: string | null;
    transport_mode?: string | null;
    carrier_id?: string | null;
    selected_record_id?: string | null;
  }) => {
    setOriginCode(item.origin_unlocode || 'ALL');
    setDestinationInput(item.destination_query);
    setSelectedDestinationCity(item.destination_query);
    commitWeight(item.weight_kg);
    setLengthDraft(item.length_cm ? String(item.length_cm) : '');
    setWidthDraft(item.width_cm ? String(item.width_cm) : '');
    setHeightDraft(item.height_cm ? String(item.height_cm) : '');
    setCargoType(item.cargo_type);
    if (item.commodity_id) setCommodityId(item.commodity_id);
    setModeFilter(item.transport_mode ?? '');
    setCarrierFilter(item.carrier_id ?? '');
    if (item.selected_record_id) setSelectedRecordId(item.selected_record_id);
    setSavedDrawerOpen(false);
  };

  const buildVisualizerHref = (rec: ShipmentRecord | null, specId?: string) => {
    if (!rec) return '/cargo-visualizer';
    const params = new URLSearchParams({
      origin: rec.originUnlocode,
      dest: rec.destinationCityRaw,
      record: rec.recordId,
      weight: String(effectiveWeightKg),
    });
    if (specId) params.set('spec', specId);
    if (parsedDims.dimensions) {
      params.set('length', String(parsedDims.dimensions.lengthCm));
      params.set('width', String(parsedDims.dimensions.widthCm));
      params.set('height', String(parsedDims.dimensions.heightCm));
    }
    return `/cargo-visualizer?${params.toString()}`;
  };

  const visualizerHref = buildVisualizerHref(activeRecord, activeEquipmentRec?.spec.specId);

  const activeDestCode = activeDestHub ? activeDestHub.id.replace('HUB-', '') : 'DST';

  const plannerBody = (
    <>
      {/* Step 1: Origin & Destination Search Header */}
      <div className="border-b border-[#ebe6da] bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[16px] font-bold tracking-tight text-[#183153]">
            Cek Rute &amp; Tarif Kargo
          </h1>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSavedDrawerOpen(true)}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#dcd5c7] bg-[#f8f6f1] px-2 py-1 text-[11px] font-semibold text-[#183153] transition hover:border-[#183153] hover:bg-white"
              title="Pencarian Tersimpan & Riwayat"
            >
              <History className="h-3.5 w-3.5 text-[#0e7490]" />
              <span>Riwayat</span>
              {(savedSearches.length > 0 || historyItems.length > 0) && (
                <span className="rounded bg-[#183153] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                  {savedSearches.length + historyItems.length}
                </span>
              )}
            </button>
            {(originCode || selectedDestinationCity) && (
              <button
                type="button"
                onClick={handleClearRoute}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#505e6c] transition hover:bg-[#f1ede4] hover:text-[#182534]"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#dcd5c7] bg-[#f8f6f1] px-2.5 py-1 text-xs font-semibold text-[#183153] sm:hidden"
            >
              <MapIcon className="h-3.5 w-3.5 text-[#0e7490]" />
              Lihat Peta
            </button>
          </div>
        </div>

        <div className="mt-3 space-y-2.5">
          {/* Origin Selector + 4 Quick Origin Hub Chips + Use My Location */}
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label
                htmlFor="origin-hub-select"
                className="text-xs font-semibold text-[#4e5d6c]"
              >
                Lokasi Asal (Origin Hub)
              </label>
              <button
                type="button"
                onClick={handleUseMyLocation}
                disabled={gpsLoading}
                className="inline-flex min-h-[28px] items-center gap-1 rounded-md bg-[#f1ede4] px-2.5 py-1 text-[11px] font-semibold text-[#183153] transition hover:bg-[#e5dfd2] disabled:opacity-60"
              >
                <Crosshair className="h-3.5 w-3.5 text-[#b34220]" />
                {gpsLoading ? 'Mendeteksi...' : 'Gunakan Lokasi Saya'}
              </button>
            </div>

            <div className="relative">
              <Navigation className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#183153]" />
              <select
                ref={originSelectRef}
                id="origin-hub-select"
                value={originCode}
                onChange={(e) => {
                  setOriginCode(e.target.value);
                  setUserLocation(null);
                }}
                className="w-full appearance-none rounded-lg border border-[#d6cfc2] bg-[#faf9f6] py-2 pl-9 pr-8 text-sm font-medium text-[#182534] transition focus:border-[#183153] focus:bg-white focus:outline-none"
              >
                <option value="">Pilih kota / hub asal pengiriman...</option>
                <option value="ALL">Semua Hub Asal (Bandingkan Lintas Hub)</option>
                {ORIGIN_HUBS.map((oh) => (
                  <option key={oh.originUnlocode} value={oh.originUnlocode}>
                    {oh.originCity} ({oh.originUnlocode}) — {oh.hubName}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 text-[#505e6c]" />
            </div>

            {/* 4 Quick Origin Hub Chips + Semua Hub */}
            <div
              className="mt-1.5 grid grid-cols-5 gap-1"
              role="group"
              aria-label="Pilih cepat hub asal"
            >
              <button
                type="button"
                aria-pressed={originCode === 'ALL'}
                onClick={() => {
                  setOriginCode('ALL');
                  setUserLocation(null);
                }}
                className={`min-h-[32px] rounded-md border px-1.5 py-1 text-center text-[11px] font-semibold transition ${
                  originCode === 'ALL'
                    ? 'border-[#183153] bg-[#183153] text-white'
                    : 'border-[#e0d9cb] bg-[#f8f6f1] text-[#183153] hover:border-[#c44d29] hover:bg-white'
                }`}
              >
                Semua
              </button>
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
                    className={`min-h-[32px] rounded-md border px-2 py-1 text-center text-[11px] font-semibold transition ${
                      active
                        ? 'border-[#183153] bg-[#183153] text-white'
                        : 'border-[#e0d9cb] bg-[#f8f6f1] text-[#183153] hover:border-[#c44d29] hover:bg-white'
                    }`}
                  >
                    {oh.originCity}
                  </button>
                );
              })}
            </div>

            {userLocation && activeOriginHub && (
              <p className="mt-1.5 rounded-md bg-[#ecf7fa] px-2.5 py-1.5 text-[11px] text-[#0e7490]">
                <strong>{userLocation.label}</strong> → Hub terdekat:{' '}
                <strong>{activeOriginHub.originCity}</strong> ({userLocation.nearestDistanceKm} km)
              </p>
            )}

            {gpsPickerOpen && (
              <div className="mt-1.5 rounded-lg border border-[#dcd5c7] bg-[#f8f6f1] p-2.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#183153]">
                  <span>Izin GPS tidak aktif — pilih titik uji lokasi:</span>
                  <button
                    type="button"
                    onClick={() => setGpsPickerOpen(false)}
                    className="flex h-7 w-7 items-center justify-center rounded text-[#505e6c] hover:bg-[#ebe6da] hover:text-[#182534]"
                    aria-label="Tutup pilihan titik uji lokasi"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_GPS_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyGpsCoordinates(preset.lat, preset.lng, preset.label)}
                      className="min-h-[30px] rounded-md border border-[#d6cfc2] bg-white px-2.5 py-1 text-[11px] font-medium text-[#182534] transition hover:border-[#c44d29] hover:text-[#b34220]"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Destination Combobox with Keyboard Arrow, Enter & ARIA activedescendant */}
          <div ref={destContainerRef} className="relative">
            <label
              htmlFor="destination-city-input"
              className="mb-1 block text-xs font-semibold text-[#4e5d6c]"
            >
              Kota Tujuan
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#b34220]" />
              <input
                id="destination-city-input"
                type="text"
                role="combobox"
                aria-expanded={destDropdownOpen}
                aria-controls="destination-suggestions-listbox"
                aria-autocomplete="list"
                aria-activedescendant={
                  destDropdownOpen && activeDestIdx >= 0
                    ? `dest-option-${activeDestIdx}`
                    : undefined
                }
                value={destinationInput}
                onFocus={() => setDestDropdownOpen(true)}
                onKeyDown={handleDestinationKeyDown}
                onChange={(e) => {
                  setDestinationInput(e.target.value);
                  setDestDropdownOpen(true);
                  setActiveDestIdx(0);
                  if (e.target.value.trim() === '') {
                    setSelectedDestinationCity('');
                  }
                }}
                placeholder="Cari kota tujuan (Makassar, Medan...)"
                autoComplete="off"
                className="w-full rounded-lg border border-[#d6cfc2] bg-[#faf9f6] py-2 pl-9 pr-9 text-sm font-medium text-[#182534] placeholder:text-[#505e6c] transition focus:border-[#c44d29] focus:bg-white focus:outline-none"
              />
              {destinationInput && (
                <button
                  type="button"
                  onClick={() => {
                    setDestinationInput('');
                    setSelectedDestinationCity('');
                    setDestDropdownOpen(true);
                  }}
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded text-[#505e6c] hover:bg-[#f1ede4] hover:text-[#182534]"
                  aria-label="Hapus kota tujuan"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {destDropdownOpen && (
              <div
                id="destination-suggestions-listbox"
                role="listbox"
                className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 max-h-56 overflow-y-auto rounded-lg border border-[#dcd5c7] bg-white py-1 shadow-[0_10px_28px_rgba(24,49,83,0.16)]"
              >
                {filteredDestinationSuggestions.length === 0 ? (
                  <div className="px-3 py-3 text-xs text-[#505e6c]">
                    Kota &ldquo;{destinationInput}&rdquo; tidak ditemukan dalam daftar tujuan.
                  </div>
                ) : (
                  filteredDestinationSuggestions.map((opt, idx) => (
                    <button
                      id={`dest-option-${idx}`}
                      key={opt.city}
                      type="button"
                      role="option"
                      aria-selected={idx === activeDestIdx}
                      onClick={() => handlePickDestination(opt.city)}
                      className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition ${
                        idx === activeDestIdx ? 'bg-[#f1ede4]' : 'hover:bg-[#f8f6f1]'
                      }`}
                    >
                      <div>
                        <span className="font-semibold text-[#182534]">{opt.city}</span>
                        <span className="ml-1.5 text-[#505e6c]">· {opt.island}</span>
                        <div className="text-[11px] text-[#505e6c]">{opt.hubName}</div>
                      </div>
                      <span className="rounded bg-[#f1ede4] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#183153]">
                        {opt.routeCount} rute
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
          {/* Optional Mode & Carrier Filters */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="mode-filter" className="mb-1 block text-[11px] font-semibold text-[#4e5d6c]">
                Filter Moda
              </label>
              <select
                id="mode-filter"
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value)}
                className="w-full rounded-lg border border-[#d6cfc2] bg-[#faf9f6] px-2.5 py-1.5 text-xs font-medium text-[#182534] focus:border-[#183153] focus:bg-white focus:outline-none"
              >
                <option value="">Semua Moda (6)</option>
                {TRANSPORT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="carrier-filter" className="mb-1 block text-[11px] font-semibold text-[#4e5d6c]">
                Filter Carrier
              </label>
              <select
                id="carrier-filter"
                value={carrierFilter}
                onChange={(e) => setCarrierFilter(e.target.value)}
                className="w-full rounded-lg border border-[#d6cfc2] bg-[#faf9f6] px-2.5 py-1.5 text-xs font-medium text-[#182534] focus:border-[#183153] focus:bg-white focus:outline-none"
              >
                <option value="">Semua Carrier (5)</option>
                {CARRIERS.map((c) => (
                  <option key={c.carrierId} value={c.carrierId}>
                    {c.carrierBrand}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Inline prompt if destination picked before origin */}
        {selectedDestinationCity && !originCode && (
          <p className="mt-2.5 rounded-md border border-[#ebd3a3] bg-[#fdf6e7] px-2.5 py-1.5 text-xs font-medium text-[#7c4d07]">
            Pilih salah satu hub asal di atas (atau klik <strong>Gunakan Lokasi Saya</strong>)
            untuk menampilkan rute ke <strong>{selectedDestinationCity}</strong>.
          </p>
        )}

        {/* Resting State Guidance: Popular Destinations */}
        {!routeActive && (
          <div className="mt-3 border-t border-[#f0ebe0] pt-2.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-[#505e6c]">
              <span>Tujuan populer:</span>
              <span>Atau klik hub di peta</span>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {POPULAR_DESTINATIONS.map((city) => {
                const selected =
                  selectedDestinationCity.toLowerCase() === city.toLowerCase();
                return (
                  <button
                    key={city}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handlePickDestination(city)}
                    className={`min-h-[32px] rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                      selected
                        ? 'border-[#c44d29] bg-[#fef6f3] text-[#b34220]'
                        : 'border-[#e3dccf] bg-[#f8f6f1] text-[#183153] hover:border-[#c44d29] hover:bg-white hover:text-[#b34220]'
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

      {/* Step 2: PROGRESSIVE ROUTE RESULTS, WEIGHT RANGE & RESPONSIVE CARRIER LEDGER */}
      {routeActive && (
        <div className="flex-1 overflow-y-auto bg-[#faf9f6]">
          {/* Cargo Weight, Dimensions & Cargo Type Controls (always accessible when routeActive) */}
          <div className="border-b border-[#e8e2d5] bg-white px-4 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="cargo-weight-range"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#183153]"
              >
                <Scale className="h-3.5 w-3.5 text-[#b34220]" />
                Berat Aktual (min. 50 kg)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="cargo-weight-number"
                  name="cargoWeightKg"
                  type="number"
                  min={1}
                  max={30000}
                  value={weightDraft}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setWeightDraft(raw);
                    const parsed = Number(raw);
                    if (Number.isFinite(parsed) && parsed >= MIN_SHIPPING_WEIGHT_KG) {
                      setWeightKg(Math.min(30000, Math.round(parsed)));
                    }
                  }}
                  aria-label="Input berat barang dalam kilogram"
                  className={`w-20 rounded-md border px-2 py-1 text-right font-mono text-xs font-bold tabular-nums focus:outline-none ${
                    isWeightValid
                      ? 'border-[#d6cfc2] bg-[#faf9f6] text-[#183153] focus:border-[#c44d29] focus:bg-white'
                      : 'border-[#ef4444] bg-[#fef2f2] text-[#b91c1c]'
                  }`}
                />
                <span className="font-mono text-xs text-[#505e6c]">kg</span>
              </div>
            </div>

            {!isWeightValid && (
              <div
                role="alert"
                className="mt-2 flex items-center gap-1.5 rounded-lg border border-[#fca5a5] bg-[#fef2f2] px-2.5 py-2 text-xs font-semibold text-[#b91c1c]"
              >
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{MIN_WEIGHT_ERROR_MSG}</span>
              </div>
            )}

            <input
              id="cargo-weight-range"
              type="range"
              min={50}
              max={5000}
              step={10}
              value={Math.min(5000, Math.max(50, effectiveWeightKg))}
              onChange={(e) => commitWeight(Number(e.target.value))}
              className="mt-2.5 h-2 w-full cursor-pointer accent-[#c44d29]"
            />

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {WEIGHT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={effectiveWeightKg === preset && isWeightValid}
                  onClick={() => commitWeight(preset)}
                  className={`min-h-[28px] rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums transition ${
                    effectiveWeightKg === preset && isWeightValid
                      ? 'border-[#183153] bg-[#183153] text-white'
                      : 'border-[#e0d9cb] bg-[#f8f6f1] text-[#4e5d6c] hover:border-[#183153]'
                  }`}
                >
                  {preset >= 1000 ? `${preset / 1000} ton` : `${preset} kg`}
                </button>
              ))}
            </div>

            {/* Optional Dimensions (p x l x t cm) */}
            <div className="mt-3 border-t border-[#f0ebe0] pt-2.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#4e5d6c]">
                <span>Dimensi Kemasan (opsional, cm)</span>
                {parsedDims.dimensions && (
                  <span className="font-mono text-[#0e7490]">
                    {((parsedDims.dimensions.lengthCm * parsedDims.dimensions.widthCm * parsedDims.dimensions.heightCm) / 1_000_000).toFixed(2)} m³
                  </span>
                )}
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                <input
                  type="number"
                  min={1}
                  placeholder="P (cm)"
                  value={lengthDraft}
                  onChange={(e) => setLengthDraft(e.target.value)}
                  aria-label="Panjang kemasan dalam cm"
                  className="rounded-md border border-[#d6cfc2] bg-[#faf9f6] px-2 py-1 text-xs tabular-nums text-[#182534] placeholder:text-[#6b7885] focus:border-[#183153] focus:bg-white focus:outline-none"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="L (cm)"
                  value={widthDraft}
                  onChange={(e) => setWidthDraft(e.target.value)}
                  aria-label="Lebar kemasan dalam cm"
                  className="rounded-md border border-[#d6cfc2] bg-[#faf9f6] px-2 py-1 text-xs tabular-nums text-[#182534] placeholder:text-[#6b7885] focus:border-[#183153] focus:bg-white focus:outline-none"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="T (cm)"
                  value={heightDraft}
                  onChange={(e) => setHeightDraft(e.target.value)}
                  aria-label="Tinggi kemasan dalam cm"
                  className="rounded-md border border-[#d6cfc2] bg-[#faf9f6] px-2 py-1 text-xs tabular-nums text-[#182534] placeholder:text-[#6b7885] focus:border-[#183153] focus:bg-white focus:outline-none"
                />
              </div>
              {parsedDims.partialError && (
                <p className="mt-1 text-[11px] font-medium text-[#b91c1c]">{parsedDims.partialError}</p>
              )}
            </div>

            {/* Cargo Type: Regular vs Cold-Chain */}
            <div className="mt-3 border-t border-[#f0ebe0] pt-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#4e5d6c]">Jenis Muatan</span>
                <div className="inline-flex rounded-md border border-[#dcd5c7] bg-[#f8f6f1] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setCargoType('regular')}
                    className={`rounded px-2.5 py-0.5 font-semibold transition ${
                      cargoType === 'regular' ? 'bg-[#183153] text-white' : 'text-[#4e5d6c]'
                    }`}
                  >
                    Reguler
                  </button>
                  <button
                    type="button"
                    onClick={() => setCargoType('coldchain')}
                    className={`inline-flex items-center gap-1 rounded px-2.5 py-0.5 font-semibold transition ${
                      cargoType === 'coldchain' ? 'bg-[#0e7490] text-white' : 'text-[#4e5d6c]'
                    }`}
                  >
                    <Snowflake className="h-3 w-3" />
                    Cold-Chain
                  </button>
                </div>
              </div>

              {cargoType === 'coldchain' && activeCommodity && (
                <div className="mt-2 space-y-1.5 rounded-lg border border-[#b4dce7] bg-[#ecf7fa] p-2.5 text-[11px] text-[#0e7490]">
                  <select
                    value={commodityId}
                    onChange={(e) => setCommodityId(e.target.value)}
                    aria-label="Pilih komoditas rantai dingin"
                    className="w-full rounded-md border border-[#9fd0de] bg-white px-2 py-1 text-xs font-semibold text-[#183153] focus:outline-none"
                  >
                    {COLD_CHAIN_COMMODITIES.map((c) => (
                      <option key={c.commodityId} value={c.commodityId}>
                        {c.commodityName} ({c.tempRange})
                      </option>
                    ))}
                  </select>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[10px] text-[#183153]">
                    <span>Suhu: {activeCommodity.tempRange}</span>
                    <span>RH: {activeCommodity.humidity}</span>
                    <span>Simpan: {activeCommodity.shelfLife}</span>
                  </div>
                  <p className="text-[10px] text-[#4e5d6c]">
                    Catatan: Estimasi tarif adalah tarif dasar (belum termasuk biaya reefer).
                  </p>
                </div>
              )}
            </div>
          </div>

          {!isWeightValid || !parsedDims.valid ? (
            <div className="p-4 text-center text-xs text-[#505e6c]">
              Perbaiki input berat/dimensi di atas untuk menampilkan hasil estimasi tarif.
            </div>
          ) : matchedRecords.length === 0 ? (
            <div className="p-4">
              <div className="rounded-lg border border-[#ebd3a3] bg-[#fdf6e7] p-3.5 text-xs text-[#5c3d0c]">
                <p className="font-semibold text-[#182534]">
                  Belum ada rute langsung yang sesuai filter dari{' '}
                  {originCode === 'ALL' ? 'semua hub' : activeOriginHub?.originCity} ke{' '}
                  {selectedDestinationCity}.
                </p>
                <p className="mt-1 text-[#4e5d6c]">
                  Dataset 21 tabel saat ini melayani kota tujuan tersebut dari hub asal berikut:
                </p>
                {alternativeOriginsForDest.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {alternativeOriginsForDest.map((alt) => (
                      <button
                        key={alt.originUnlocode}
                        type="button"
                        onClick={() => {
                          setOriginCode(alt.originUnlocode);
                          setModeFilter('');
                          setCarrierFilter('');
                        }}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-md bg-[#183153] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#c44d29]"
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
            activeEstimate &&
            activeEquipmentRec && (
              <div className="divide-y divide-[#e8e2d5]">
                {/* Corridor Stamp Summary Strip */}
                <div className="bg-white px-4 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        title={`UN/LOCODE ${activeRecord.originUnlocode} ke ${activeDestCode}`}
                        className="rounded border border-[#dcd5c7] bg-[#f8f6f1] px-2 py-0.5 text-xs font-bold text-[#183153]"
                      >
                        <span className="text-[#b34220]">{activeRecord.originUnlocode}</span>
                        <span className="text-[#4e5d6c]"> → </span>
                        {activeDestCode}
                      </span>
                      <span className="text-sm font-bold text-[#182534]">
                        {activeOriginHub?.originCity} → {activeRecord.destinationCityRaw}
                      </span>
                    </div>
                    {distanceKm !== null && (
                      <span
                        title="Jarak garis lurus antar hub (Haversine)"
                        className="font-mono text-xs font-semibold text-[#4e5d6c] tabular-nums"
                      >
                        ~{distanceKm.toLocaleString('id-ID')} km
                      </span>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-[#f8f6f1] px-3 py-2.5">
                    <div>
                      <span className="block text-[11px] font-medium text-[#505e6c]">
                        Tarif Door-to-Door ({activeEstimate.billableWeightKg} kg)
                      </span>
                      <span className="mt-0.5 block font-mono text-lg font-bold text-[#183153] tabular-nums">
                        {formatIdr(activeEstimate.totalEstimateIdr)}
                      </span>
                      <span className="mt-0.5 block font-mono text-[10px] text-[#505e6c]">
                        {formatIdr(activeEstimate.tariffPerKgIdr)}/kg · Min. {activeEstimate.minWeightKg} kg
                      </span>
                    </div>
                    <div className="border-l border-[#dcd5c7] pl-3">
                      <span className="block text-[11px] font-medium text-[#505e6c]">
                        Estimasi Lead Time
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 font-mono text-sm font-bold text-[#182534] tabular-nums">
                        <Clock className="h-3.5 w-3.5 text-[#b34220]" />
                        {activeLeadTime ? activeLeadTime.display : DATA_UNAVAILABLE}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-[#4e5d6c]">
                        {activeCarrier?.carrierBrand}
                      </span>
                      {activeUpdatedAt && (
                        <span className="mt-0.5 block font-mono text-[10px] text-[#6b7885]">
                          {activeUpdatedAt.label}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Transparansi Perhitungan & Rekomendasi Kontainer/ULD */}
                  <div className="mt-2.5 space-y-1.5 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[#4e5d6c]">
                      <span className="font-mono">
                        Rumus: {formatIdr(activeEstimate.tariffPerKgIdr)} × {activeEstimate.billableWeightKg} kg
                        {activeEstimate.volumetricWeightKg !== null
                          ? ` (Vol: ${activeEstimate.volumetricWeightKg} kg)`
                          : ''}
                      </span>
                      {activeEstimate.minWeightApplied && (
                        <span className="rounded bg-[#fdf6e7] px-1.5 py-0.5 font-semibold text-[#855206]">
                          Ditagih min. {activeEstimate.minWeightKg} kg
                        </span>
                      )}
                    </div>

                    <div className="rounded-md border border-[#e3dccf] bg-[#faf9f6] px-2.5 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#183153]">
                          Rekomendasi: {activeEquipmentRec.spec.equipmentType}
                        </span>
                        <span className="rounded bg-[#183153] px-1.5 py-0.5 font-mono text-[10px] text-white">
                          {activeEquipmentRec.statusLabel}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-[#505e6c]">
                        Kapasitas: {activeEquipmentRec.spec.capacityM3} m³
                        {activeEquipmentRec.utilizationPct !== null
                          ? ` · Utilisasi ${activeEquipmentRec.utilizationPct}%`
                          : ''}
                      </div>
                      {activeEquipmentRec.note && (
                        <div className="mt-0.5 text-[10px] text-[#855206]">
                          {activeEquipmentRec.note}
                        </div>
                      )}
                    </div>

                    {/* Save Search Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {!savePromptOpen ? (
                        <button
                          type="button"
                          onClick={() => setSavePromptOpen(true)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#d6cfc2] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#183153] hover:border-[#c44d29] hover:text-[#c44d29]"
                        >
                          <Bookmark className="h-3.5 w-3.5" />
                          Simpan Pencarian
                        </button>
                      ) : (
                        <div className="flex w-full items-center gap-1.5">
                          <input
                            type="text"
                            value={saveLabelDraft}
                            onChange={(e) => setSaveLabelDraft(e.target.value)}
                            placeholder="Label opsional (mis. Mesin 250kg)"
                            className="flex-1 rounded-md border border-[#d6cfc2] bg-white px-2 py-1 text-xs text-[#182534] focus:border-[#183153] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleSaveSearch}
                            className="rounded-md bg-[#183153] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#c44d29]"
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            onClick={() => setSavePromptOpen(false)}
                            className="rounded-md px-2 py-1 text-[11px] text-[#505e6c] hover:bg-[#f1ede4]"
                          >
                            Batal
                          </button>
                        </div>
                      )}
                      {saveFeedback && (
                        <span className="text-[11px] font-semibold text-[#1f7a4c]">
                          {saveFeedback}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Carrier & Mode Comparison List */}
                <div className="bg-[#faf9f6] px-4 py-3.5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h2 className="text-xs font-bold text-[#183153]">
                      Pilihan Ekspedisi &amp; Moda ({matchedRecords.length})
                    </h2>
                    <div
                      role="group"
                      aria-label="Urutkan ekspedisi"
                      className="inline-flex rounded-md border border-[#dcd5c7] bg-white p-0.5 text-[11px]"
                    >
                      <button
                        type="button"
                        aria-pressed={sortBy === 'cheapest'}
                        onClick={() => setSortBy('cheapest')}
                        className={`min-h-[28px] rounded px-2.5 py-0.5 font-semibold transition ${
                          sortBy === 'cheapest'
                            ? 'bg-[#183153] text-white'
                            : 'text-[#4e5d6c] hover:text-[#183153]'
                        }`}
                      >
                        Termurah
                      </button>
                      <button
                        type="button"
                        aria-pressed={sortBy === 'fastest'}
                        onClick={() => setSortBy('fastest')}
                        className={`min-h-[28px] rounded px-2.5 py-0.5 font-semibold transition ${
                          sortBy === 'fastest'
                            ? 'bg-[#183153] text-white'
                            : 'text-[#4e5d6c] hover:text-[#183153]'
                        }`}
                      >
                        Tercepat
                      </button>
                    </div>
                  </div>

                  {/* Compare Floating Action Bar */}
                  {compareIds.length > 0 && (
                    <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-[#183153] bg-[#183153] px-3 py-2 text-xs text-white">
                      <span className="font-medium">
                        {compareIds.length}/4 rute dipilih untuk dibandingkan
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCompareIds([])}
                          className="rounded px-2 py-1 text-[11px] text-[#b7c7d9] hover:text-white"
                        >
                          Bersihkan
                        </button>
                        <button
                          type="button"
                          disabled={compareIds.length < 2}
                          onClick={() => setCompareOpen(true)}
                          className="inline-flex items-center gap-1 rounded-md bg-[#c44d29] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#a93f1f] disabled:opacity-50"
                        >
                          <GitCompare className="h-3.5 w-3.5" />
                          Bandingkan
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="-mx-4 border-y border-[#ebe6da] bg-white">
                    <div className="divide-y divide-[#ebe6da]">
                      {matchedRecords.map((rec) => {
                        const est = computeFullTariffEstimate(
                          rec,
                          effectiveWeightKg,
                          parsedDims.dimensions,
                        );
                        const lead = parseLeadTimeStrict(rec.leadTimeRaw);
                        const eq = recommendEquipmentForRecord(
                          rec.transportMode,
                          effectiveWeightKg,
                          est.volumeM3,
                        );
                        const updated = formatUpdatedAt((rec as { scrapedAt?: string }).scrapedAt);
                        const coldWarn = evaluateColdChainWarning(activeCommodity, lead);
                        const carrier = getCarrierById(rec.carrierId);
                        const modeStyle = getModePalette(rec.transportMode);
                        const isSelected = activeRecord.recordId === rec.recordId;
                        const isCompared = compareIds.includes(rec.recordId);

                        return (
                          <div
                            key={rec.recordId}
                            className={`px-4 py-3 transition ${
                              isSelected
                                ? 'bg-[#fef6f3] ring-1 ring-inset ring-[#c44d29]'
                                : 'hover:bg-[#f8f6f1]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedRecordId(rec.recordId)}
                                className="min-w-0 flex-1 text-left"
                              >
                                <div className="flex items-baseline justify-between gap-2">
                                  <span className="text-xs font-bold text-[#182534]">
                                    {carrier?.carrierBrand}
                                    {originCode === 'ALL' && (
                                      <span className="ml-1.5 font-mono text-[10px] font-semibold text-[#b34220]">
                                        ({rec.originUnlocode})
                                      </span>
                                    )}
                                  </span>
                                  <span className="shrink-0 font-mono text-xs font-bold text-[#183153] tabular-nums">
                                    {formatIdr(est.totalEstimateIdr)}
                                  </span>
                                </div>

                                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                                  <span
                                    className="rounded px-1.5 py-0.5 font-semibold"
                                    style={{
                                      backgroundColor: modeStyle.bgTint,
                                      color: modeStyle.color,
                                    }}
                                  >
                                    {modeStyle.labelShort}
                                  </span>
                                  <span className="font-mono text-[#505e6c]">
                                    {formatIdr(est.tariffPerKgIdr)}/kg
                                  </span>
                                  <span className="text-[#9fb3c8]">·</span>
                                  <span className="font-mono text-[#182534]">
                                    {lead ? lead.display : DATA_UNAVAILABLE}
                                  </span>
                                  <span className="text-[#9fb3c8]">·</span>
                                  <span className="text-[#505e6c]">Min {est.minWeightKg} kg</span>
                                </div>

                                <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[10px] text-[#505e6c]">
                                  <span>
                                    {eq.spec.equipmentType} ({eq.statusLabel})
                                  </span>
                                  <span className="font-mono">{updated.label}</span>
                                </div>

                                {est.minWeightApplied && (
                                  <span className="mt-1 inline-block rounded bg-[#fdf6e7] px-1.5 py-0.5 text-[10px] font-semibold text-[#855206]">
                                    Ditagih min. {est.minWeightKg} kg
                                  </span>
                                )}

                                {coldWarn.warning && coldWarn.message && (
                                  <div className="mt-1 rounded bg-[#fef2f2] px-2 py-1 text-[10px] font-medium text-[#b91c1c]">
                                    {coldWarn.message}
                                  </div>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => toggleCompareRecord(rec.recordId)}
                                aria-pressed={isCompared}
                                disabled={!isCompared && compareIds.length >= 4}
                                title="Pilih untuk Compare Side-by-Side (maks. 4)"
                                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition ${
                                  isCompared
                                    ? 'border-[#183153] bg-[#183153] text-white'
                                    : 'border-[#d6cfc2] bg-white text-[#505e6c] hover:border-[#183153]'
                                } disabled:opacity-40`}
                              >
                                {isCompared ? (
                                  <Check className="h-3.5 w-3.5" />
                                ) : (
                                  <GitCompare className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Primary Next-Page Action -> 3D Cargo Visualizer + Secondary 21-Table Details */}
                <div className="space-y-2 bg-white p-4">
                  <Link
                    href={visualizerHref}
                    className="flex min-h-[42px] w-full items-center justify-between rounded-lg bg-[#c44d29] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#a93f1f]"
                  >
                    <span className="flex items-center gap-2">
                      <Box className="h-4 w-4" />
                      Simulasi Muatan di 3D Cargo Visualizer
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setDetailsDrawerOpen((o) => !o);
                      setMobileSheetOpen(false);
                    }}
                    className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#d6cfc2] bg-[#f8f6f1] px-3 py-2 text-xs font-semibold text-[#183153] transition hover:border-[#183153] hover:bg-white"
                  >
                    <Info className="h-3.5 w-3.5 text-[#0e7490]" />
                    {detailsDrawerOpen
                      ? 'Tutup Detail Infrastruktur & 21 Tabel'
                      : 'Lihat Detail Hub, Gudang & Standar (21 Tabel)'}
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}
    </>
  );

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#f8f6f1] text-[#182534]">
      <Navbar visualizerHref={visualizerHref} />

      {/* Screen-reader live region for route and tariff updates */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {routeActive && activeRecord && activeEstimate
          ? `Rute ${activeOriginHub?.originCity} ke ${activeRecord.destinationCityRaw}, ${matchedRecords.length} opsi ekspedisi, estimasi ${formatIdr(activeEstimate.totalEstimateIdr)} untuk ${activeEstimate.billableWeightKg} kilogram.`
          : 'Peta interaktif Nusantara Cargo siap digunakan.'}
      </div>

      {/* Main Interactive Map Workspace */}
      <main className="relative flex-1 overflow-hidden">
        {/* Full-bleed MapLibre GL JS Pos Nusantara Vector Map (isolated z-0 stacking context) */}
        <NusantaraVectorMap
          selectedOriginCode={
            originCode === 'ALL' ? activeRecord?.originUnlocode ?? '' : originCode
          }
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

        {/* UNIFIED ROUTE FINDER PANEL: Left Floating Card (sm+) / Stage-2 Bottom Sheet (< 640px) */}
        <section
          aria-label="Perencana Rute Kargo"
          className={`${
            mobileSheetOpen
              ? 'flex absolute bottom-0 left-0 right-0 z-30 max-h-[70vh] rounded-t-2xl border-t shadow-[0_-12px_32px_rgba(24,49,83,0.22)]'
              : 'hidden sm:flex'
          } flex-col overflow-hidden border-[#dcd5c7] bg-white sm:absolute sm:bottom-auto sm:left-4 sm:right-auto sm:top-4 sm:z-30 sm:max-h-[calc(100%-2rem)] sm:w-[420px] sm:rounded-xl sm:border sm:shadow-[0_12px_32px_rgba(24,49,83,0.16)]`}
        >
          {/* Mobile drag handle bar */}
          <div className="flex justify-center border-b border-[#f0ebe0] py-1.5 sm:hidden">
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              aria-label="Tutup panel bawah untuk melihat peta penuh"
              className="h-1.5 w-10 rounded-full bg-[#d6cfc2]"
            />
          </div>
          <div className="flex flex-1 flex-col overflow-y-auto sm:overflow-hidden">
            {plannerBody}
          </div>
        </section>

        {/* MOBILE (< 640px): COMPACT TOP SEARCH HEADER + STAGE-1 COLLAPSED PEEK BAR (z-30) */}
        <div className="sm:hidden">
          {/* Compact Top Route Header Bar (leaves full map unobstructed below) */}
          <div className="absolute left-3 right-3 top-3 z-30 flex items-center gap-2 rounded-xl border border-[#dcd5c7] bg-white/98 px-3 py-2 shadow-[0_6px_20px_rgba(24,49,83,0.14)]">
            <button
              type="button"
              onClick={() => setMobileSheetOpen((v) => !v)}
              className="flex min-h-[36px] min-w-0 flex-1 items-center gap-2 text-left"
              aria-expanded={mobileSheetOpen}
              aria-label="Buka atau tutup panel pencarian rute"
            >
              <Search className="h-4 w-4 shrink-0 text-[#b34220]" />
              {routeActive && activeOriginHub ? (
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] font-bold text-[#b34220]">
                      {activeOriginHub.originUnlocode}
                    </span>
                    <span className="text-[11px] text-[#4e5d6c]">→</span>
                    <span className="font-mono text-[11px] font-bold text-[#183153]">
                      {activeDestCode}
                    </span>
                    {distanceKm !== null && (
                      <span className="font-mono text-[11px] text-[#505e6c] tabular-nums">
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
                  <div className="truncate text-[11px] text-[#505e6c]">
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
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e3dccf] bg-[#f8f6f1] text-[#505e6c]"
              >
                <X className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileSheetOpen((v) => !v)}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-[#183153] px-2.5 text-[11px] font-semibold text-white"
            >
              {mobileSheetOpen ? (
                <>
                  <MapIcon className="h-3.5 w-3.5" />
                  Peta
                </>
              ) : (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  {routeActive ? 'Tarif' : 'Cari'}
                </>
              )}
            </button>
          </div>

          {/* Stage 1 (Collapsed): Compact Bottom Peek Card leaving >65% of map visible */}
          {!mobileSheetOpen && (
            <section
              aria-label="Ringkasan rute seluler"
              className="absolute bottom-3 left-3 right-3 z-30 rounded-xl border border-[#dcd5c7] bg-white/98 p-3 shadow-[0_10px_28px_rgba(24,49,83,0.18)]"
            >
              {routeActive && activeRecord && activeEstimate ? (
                <div className="flex items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#505e6c]">
                      <span className="truncate font-semibold text-[#182534]">
                        {activeCarrier?.carrierBrand}
                      </span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">
                        {activeLeadTime ? activeLeadTime.display : DATA_UNAVAILABLE}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-base font-bold text-[#183153] tabular-nums">
                      {formatIdr(activeEstimate.totalEstimateIdr)}
                      <span className="ml-1.5 text-[11px] font-medium text-[#505e6c]">
                        ({activeEstimate.billableWeightKg} kg)
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileSheetOpen(true)}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-lg bg-[#c44d29] px-3 py-2 text-xs font-semibold text-white"
                  >
                    <span>Lihat Tarif ({matchedRecords.length})</span>
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#183153]">
                      Pilih tujuan cepat atau ketuk hub di peta
                    </span>
                    <button
                      type="button"
                      onClick={() => setMobileSheetOpen(true)}
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-md bg-[#183153] px-2.5 text-[11px] font-semibold text-white"
                    >
                      Buka Form
                      <ChevronUp className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="mt-2 flex gap-1.5 overflow-x-auto pb-0.5">
                    {POPULAR_DESTINATIONS.map((city) => (
                      <button
                        key={city}
                        type="button"
                        onClick={() => {
                          if (!originCode) setOriginCode('IDJKT');
                          handlePickDestination(city);
                        }}
                        className="min-h-[30px] shrink-0 rounded-md border border-[#e3dccf] bg-[#f8f6f1] px-2.5 py-1 text-xs font-medium text-[#183153]"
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

        {/* RIGHT SLIDE-OVER DRAWER: FULL 21-TABLE INFRASTRUCTURE & REFERENCE STANDARDS (z-40) */}
        {detailsDrawerOpen && activeRecord && activeOriginHub && (
          <>
            {/* Overlay backdrop on tablet & mobile (< 1024px) so drawer never collides with left panel */}
            <div
              onClick={() => setDetailsDrawerOpen(false)}
              aria-hidden="true"
              className="absolute inset-0 z-40 bg-[#183153]/35 backdrop-blur-[1px] lg:hidden"
            />
            <aside
              aria-label="Detail Infrastruktur dan Standar 21 Tabel"
              className="absolute bottom-3 right-3 top-3 z-40 flex w-[360px] max-w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-xl border border-[#dcd5c7] bg-white shadow-[0_14px_36px_rgba(24,49,83,0.22)] sm:bottom-4 sm:right-4 sm:top-4"
            >
              <div className="flex items-center justify-between border-b border-[#ebe6da] bg-[#183153] px-4 py-3 text-white">
                <div>
                  <h2 className="text-sm font-bold">Detail Rute &amp; Referensi Logistik</h2>
                  <p className="font-mono text-[11px] text-[#b7c7d9]">
                    {activeRecord.recordId} · {activeRecord.routeId} · {activeRecord.transportMode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailsDrawerOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-md text-[#b7c7d9] hover:bg-white/10 hover:text-white"
                  aria-label="Tutup panel detail"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 divide-y divide-[#ebe6da] overflow-y-auto text-xs">
                {activeCarrier && (
                  <div className="p-4">
                    <div className="flex items-center gap-1.5 font-bold text-[#183153]">
                      <Ship className="h-3.5 w-3.5 text-[#b34220]" />
                      Profil Carrier &amp; Aliansi Global
                    </div>
                    <p className="mt-1.5 font-semibold text-[#182534]">
                      {activeCarrier.carrierBrand}
                    </p>
                    <p className="text-[11px] text-[#4e5d6c]">
                      {activeCarrier.carrierLegalName} · {activeCarrier.carrierHqLocation}
                    </p>
                    <p className="mt-1 text-[11px] text-[#505e6c]">{activeRecord.routeNotes}</p>
                    <div className="mt-2.5 space-y-1.5">
                      {activeAlliances.map((ap) => (
                        <div
                          key={ap.partnerId}
                          className="flex items-center justify-between rounded-md bg-[#f8f6f1] px-2.5 py-1.5 text-[11px]"
                        >
                          <span className="font-medium text-[#182534]">{ap.partnerName}</span>
                          <span className="font-mono text-[#0e7490] tabular-nums">
                            {(ap.teu / 1_000_000).toFixed(1)}M TEU
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="p-4">
                  <div className="flex items-center gap-1.5 font-bold text-[#183153]">
                    <Anchor className="h-3.5 w-3.5 text-[#0e7490]" />
                    Infrastruktur Hub Asal ({activeOriginHub.originUnlocode})
                  </div>
                  <p className="mt-1 text-[11px] font-medium text-[#182534]">
                    {activeOriginHub.hubName}
                  </p>
                  <p className="text-[11px] text-[#505e6c]">{activeOriginHub.hubOperator}</p>
                  <div className="mt-2.5 space-y-1.5">
                    {activeOriginHub.berths.map((b) => (
                      <div key={b.berthId} className="rounded-md bg-[#f8f6f1] px-2.5 py-1.5">
                        <div className="font-semibold text-[#182534]">{b.terminalName}</div>
                        <div className="font-mono text-[11px] text-[#4e5d6c]">
                          {b.quantity} · {b.lengthMeters} · Draft {b.draftMeters}
                        </div>
                      </div>
                    ))}
                    {activeOriginHub.facilities.map((f) => (
                      <div
                        key={f.facilityId}
                        className="rounded-md border border-[#ebe6da] px-2.5 py-1.5"
                      >
                        <div className="font-semibold text-[#182534]">{f.facilityName}</div>
                        <div className="text-[11px] text-[#4e5d6c]">{f.specification}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {activeWarehouses && (
                  <div className="p-4">
                    <div className="flex items-center gap-1.5 font-bold text-[#183153]">
                      <WarehouseIcon className="h-3.5 w-3.5 text-[#1f7a4c]" />
                      Gudang Asal &amp; Tujuan
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {[
                        ...activeWarehouses.originWarehouses,
                        ...activeWarehouses.destinationWarehouses,
                      ].map((wh) => (
                        <div key={wh.warehouseId} className="rounded-md bg-[#f8f6f1] px-2.5 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#182534]">{wh.warehouseName}</span>
                            <span className="rounded bg-[#183153] px-1.5 py-0.5 font-mono text-[11px] text-white">
                              {wh.city}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#4e5d6c]">
                            {wh.warehouseType} · {wh.capacityNote}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="p-4">
                  <div className="flex items-center gap-1.5 font-bold text-[#183153]">
                    <Package className="h-3.5 w-3.5 text-[#925c08]" />
                    Panduan Teknis Moda ({activeRecord.transportMode})
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {compatibleEquipment.map((eq) => (
                      <span
                        key={eq.specId}
                        className="rounded border border-[#dcd5c7] bg-[#f8f6f1] px-2 py-1 text-[11px] font-medium text-[#182534]"
                      >
                        {eq.equipmentType} ({eq.capacityM3} m³)
                      </span>
                    ))}
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#1f7a4c]" />
                    <span className="text-[11px] text-[#4e5d6c]">Incoterms:</span>
                    {compatibleIncoterms.map((ic) => (
                      <span
                        key={ic.incotermCode}
                        className="rounded bg-[#edf8f2] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#1f7a4c]"
                      >
                        {ic.incotermCode}
                      </span>
                    ))}
                  </div>
                  {compatibleColdChain.length > 0 && (
                    <div className="mt-2 flex items-start gap-1.5 text-[11px] text-[#0e7490]">
                      <Snowflake className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        Rantai Dingin:{' '}
                        {compatibleColdChain
                          .map((c) => `${c.commodityName} (${c.tempRange})`)
                          .join(', ')}
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-4">
                  <div className="flex items-center justify-between font-bold text-[#183153]">
                    <span className="flex items-center gap-1.5">
                      <Compass className="h-3.5 w-3.5 text-[#0e7490]" />
                      Indeks LPI {COUNTRY_LPI.country} ({COUNTRY_LPI.year})
                    </span>
                    <span className="font-mono text-[#b34220] tabular-nums">
                      {COUNTRY_LPI.overall.toFixed(1)} / 5.0
                    </span>
                  </div>
                  <div className="mt-2.5 space-y-2">
                    {[
                      ['Bea Cukai (Customs)', COUNTRY_LPI.customs],
                      ['Infrastruktur', COUNTRY_LPI.infrastructure],
                      ['Ketepatan Waktu', COUNTRY_LPI.timeliness],
                      ['Pelacakan (Tracking)', COUNTRY_LPI.tracking],
                    ].map(([label, val]) => (
                      <div key={label as string}>
                        <div className="flex justify-between text-[11px] text-[#4e5d6c]">
                          <span>{label}</span>
                          <span className="font-mono font-semibold text-[#182534] tabular-nums">
                            {(val as number).toFixed(1)}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#ebe6da]">
                          <div
                            className="h-full rounded-full bg-[#0e7490]"
                            style={{ width: `${((val as number) / 5) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </aside>
          </>
        )}
        <CompareModal
          open={compareOpen}
          records={compareRecords}
          actualWeightKg={effectiveWeightKg}
          dimensions={parsedDims.dimensions}
          onClose={() => setCompareOpen(false)}
          onRemoveRecord={(id) =>
            setCompareIds((prev) => {
              const next = prev.filter((item) => item !== id);
              if (next.length < 2) setCompareOpen(false);
              return next;
            })
          }
          onSimulateRecord={(rec, specId) => {
            setCompareOpen(false);
            window.location.href = buildVisualizerHref(rec, specId);
          }}
        />

        <SavedHistoryDrawer
          open={savedDrawerOpen}
          savedSearches={savedSearches}
          historyItems={historyItems}
          onClose={() => setSavedDrawerOpen(false)}
          onApplySaved={applySavedOrHistory}
          onDeleteSaved={handleDeleteSaved}
          onApplyHistory={applySavedOrHistory}
        />
      </main>
    </div>
  );
}

export default function RouteDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-screen items-center justify-center bg-[#f8f6f1] text-sm font-medium text-[#183153]">
          Memuat Nusantara Cargo...
        </div>
      }
    >
      <RouteDashboardInner />
    </Suspense>
  );
}
