'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Anchor,
  ArrowRight,
  Box,
  ChevronDown,
  Clock,
  Compass,
  Crosshair,
  Info,
  MapPin,
  Navigation,
  Package,
  Scale,
  ShieldCheck,
  Ship,
  Snowflake,
  Warehouse as WarehouseIcon,
  X,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import {
  ALLIANCE_PARTNERS,
  COLD_CHAIN_COMMODITIES,
  COUNTRY_LPI,
  DESTINATION_OPTIONS,
  EQUIPMENT_SPECS,
  INCOTERMS,
  ORIGIN_HUBS,
  POPULAR_DESTINATIONS,
  QUICK_GPS_PRESETS,
  SHIPMENT_RECORDS,
  computeTariffEstimate,
  findNearestOriginHub,
  formatIdr,
  getCarrierById,
  getHubById,
  getModePalette,
  getOriginHubByCode,
  getWarehousesForShipment,
  haversineKm,
  parseLeadTimeDays,
  type ShipmentRecord,
} from '@/lib/cargoData';

const NusantaraLeafletMap = dynamic(
  () => import('@/components/map/NusantaraLeafletMap'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#dce8ee] text-sm font-medium text-[#4e5d6c]">
        Memuat peta interaktif Indonesia...
      </div>
    ),
  },
);

const WEIGHT_PRESETS = [50, 100, 250, 500, 1000];

function RouteDashboardInner() {
  const searchParams = useSearchParams();
  const initialOrigin = (searchParams.get('origin') ?? '').toUpperCase();
  const initialDest = searchParams.get('dest') ?? '';
  const initialWeight = Number(searchParams.get('weight') ?? '');

  // Progressive search state: starts clean over the full Indonesia map unless deep-linked
  const [originCode, setOriginCode] = useState<string>(() =>
    ORIGIN_HUBS.some((h) => h.originUnlocode === initialOrigin) ? initialOrigin : '',
  );
  const [destinationInput, setDestinationInput] = useState<string>(initialDest);
  const [selectedDestinationCity, setSelectedDestinationCity] = useState<string>(initialDest);
  const [destDropdownOpen, setDestDropdownOpen] = useState(false);
  const [activeDestIdx, setActiveDestIdx] = useState(-1);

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
    Number.isFinite(initialWeight) && initialWeight > 0 ? initialWeight : 150,
  );
  const [sortBy, setSortBy] = useState<'cheapest' | 'fastest'>('cheapest');
  const [selectedRecordId, setSelectedRecordId] = useState<string>('');
  const [detailsDrawerOpen, setDetailsDrawerOpen] = useState(false);

  const destContainerRef = useRef<HTMLDivElement | null>(null);
  const originSelectRef = useRef<HTMLSelectElement | null>(null);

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

  // Escape key dismissal for open popovers / drawers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (destDropdownOpen) setDestDropdownOpen(false);
      else if (gpsPickerOpen) setGpsPickerOpen(false);
      else if (detailsDrawerOpen) setDetailsDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [destDropdownOpen, gpsPickerOpen, detailsDrawerOpen]);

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

  const routeActive = Boolean(originCode && selectedDestinationCity);

  const activeOriginHub = originCode ? getOriginHubByCode(originCode) ?? null : null;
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

  const activeEstimate = activeRecord ? computeTariffEstimate(activeRecord, weightKg) : null;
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
    setUserLocation(null);
    setSelectedRecordId('');
    setDetailsDrawerOpen(false);
  };

  const visualizerHref = activeRecord
    ? `/cargo-visualizer?record=${encodeURIComponent(activeRecord.recordId)}&weight=${weightKg}`
    : '/cargo-visualizer';

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#f8f6f1] text-[#182534]">
      <Navbar visualizerHref={visualizerHref} />

      {/* Main Interactive Map Workspace */}
      <main className="relative flex-1 overflow-hidden">
        {/* Full-bleed real Leaflet Map */}
        <NusantaraLeafletMap
          selectedOriginCode={originCode}
          selectedDestinationCity={selectedDestinationCity}
          selectedRecord={activeRecord}
          userLocation={userLocation}
          onPickOriginHub={(code) => {
            setOriginCode(code);
            setUserLocation(null);
          }}
          onPickDestinationCity={(city) => {
            handlePickDestination(city);
          }}
        />

        {/* LEFT FLOATING ROUTE FINDER PANEL */}
        <section
          aria-label="Perencana Rute Kargo"
          className="absolute left-3 right-3 top-3 z-[450] flex max-h-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-xl border border-[#dcd5c7] bg-white shadow-[0_12px_32px_rgba(24,49,83,0.16)] sm:left-4 sm:right-auto sm:top-4 sm:w-[420px]"
        >
          {/* Step 1: Origin & Destination Search Header */}
          <div className="border-b border-[#ebe6da] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-[16px] font-bold tracking-tight text-[#183153]">
                Cek Rute &amp; Tarif Kargo
              </h1>
              {(originCode || selectedDestinationCity) && (
                <button
                  type="button"
                  onClick={handleClearRoute}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#505e6c] transition hover:bg-[#f1ede4] hover:text-[#182534]"
                >
                  <X className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>

            <div className="mt-3 space-y-2.5">
              {/* Origin Selector + 4 Quick Origin Hub Chips + Use My Location */}
              <div>
                <div className="mb-1 flex items-center justify-between">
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
                    className="inline-flex items-center gap-1 rounded-md bg-[#f1ede4] px-2 py-0.5 text-[11px] font-semibold text-[#183153] transition hover:bg-[#e5dfd2] disabled:opacity-60"
                  >
                    <Crosshair className="h-3 w-3 text-[#c44d29]" />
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
                    {ORIGIN_HUBS.map((oh) => (
                      <option key={oh.originUnlocode} value={oh.originUnlocode}>
                        {oh.originCity} ({oh.originUnlocode}) — {oh.hubName}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 text-[#505e6c]" />
                </div>

                {/* 4 Quick Origin Hub Chips */}
                <div className="mt-1.5 grid grid-cols-4 gap-1.5" role="group" aria-label="Pilih cepat 4 hub asal">
                  {ORIGIN_HUBS.map((oh) => {
                    const active = originCode === oh.originUnlocode;
                    return (
                      <button
                        key={oh.originUnlocode}
                        type="button"
                        onClick={() => {
                          setOriginCode(oh.originUnlocode);
                          setUserLocation(null);
                        }}
                        className={`rounded-md border px-2 py-1 text-center text-[11px] font-semibold transition ${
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
                  <p className="mt-1.5 rounded-md bg-[#ecf7fa] px-2.5 py-1 text-[11px] text-[#0e7490]">
                    <strong>{userLocation.label}</strong> → Hub terdekat:{' '}
                    <strong>{activeOriginHub.originCity}</strong> ({userLocation.nearestDistanceKm}{' '}
                    km)
                  </p>
                )}

                {gpsPickerOpen && (
                  <div className="mt-1.5 rounded-lg border border-[#dcd5c7] bg-[#f8f6f1] p-2.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#183153]">
                      <span>Izin GPS tidak aktif — pilih titik uji lokasi:</span>
                      <button
                        type="button"
                        onClick={() => setGpsPickerOpen(false)}
                        className="text-[#505e6c] hover:text-[#182534]"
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
                          className="rounded-md border border-[#d6cfc2] bg-white px-2 py-1 text-[11px] font-medium text-[#182534] transition hover:border-[#c44d29] hover:text-[#c44d29]"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Destination Combobox with Keyboard Arrow & Enter support */}
              <div ref={destContainerRef} className="relative">
                <label
                  htmlFor="destination-city-input"
                  className="mb-1 block text-xs font-semibold text-[#4e5d6c]"
                >
                  Kota Tujuan
                </label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#c44d29]" />
                  <input
                    id="destination-city-input"
                    type="text"
                    role="combobox"
                    aria-expanded={destDropdownOpen}
                    aria-controls="destination-suggestions-listbox"
                    aria-autocomplete="list"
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
                    className="w-full rounded-lg border border-[#d6cfc2] bg-[#faf9f6] py-2 pl-9 pr-8 text-sm font-medium text-[#182534] placeholder:text-[#5a6876] transition focus:border-[#c44d29] focus:bg-white focus:outline-none"
                  />
                  {destinationInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setDestinationInput('');
                        setSelectedDestinationCity('');
                        setDestDropdownOpen(true);
                      }}
                      className="absolute right-2.5 top-2.5 text-[#505e6c] hover:text-[#182534]"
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
                          <span className="rounded bg-[#f1ede4] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#183153]">
                            {opt.routeCount} rute
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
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
                  {POPULAR_DESTINATIONS.map((city) => (
                    <button
                      key={city}
                      type="button"
                      onClick={() => handlePickDestination(city)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                        selectedDestinationCity.toLowerCase() === city.toLowerCase()
                          ? 'border-[#c44d29] bg-[#fef6f3] text-[#c44d29]'
                          : 'border-[#e3dccf] bg-[#f8f6f1] text-[#183153] hover:border-[#c44d29] hover:bg-white hover:text-[#c44d29]'
                      }`}
                    >
                      {city}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Step 2: PROGRESSIVE ROUTE RESULTS, WEIGHT RANGE & FIXED-COLUMN CARRIER LIST */}
          {routeActive && (
            <div className="flex-1 overflow-y-auto bg-[#faf9f6]">
              {matchedRecords.length === 0 ? (
                <div className="p-4">
                  <div className="rounded-lg border border-[#ebd3a3] bg-[#fdf6e7] p-3.5 text-xs text-[#5c3d0c]">
                    <p className="font-semibold text-[#182534]">
                      Belum ada rute langsung dari {activeOriginHub?.originCity} ke{' '}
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
                            onClick={() => setOriginCode(alt.originUnlocode)}
                            className="inline-flex items-center gap-1 rounded-md bg-[#183153] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#c44d29]"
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
                  <div className="divide-y divide-[#e8e2d5]">
                    {/* Corridor Stamp Summary Strip */}
                    <div className="bg-white px-4 py-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded border border-[#183153] bg-[#f8f6f1] px-2 py-0.5 font-mono text-xs font-bold text-[#183153]">
                            <span className="text-[#c44d29]">{activeRecord.originUnlocode}</span>
                            {' → '}
                            {activeDestHub ? activeDestHub.id.replace('HUB-', '') : 'DST'}
                          </span>
                          <span className="text-sm font-bold text-[#182534]">
                            {activeOriginHub?.originCity} → {activeRecord.destinationCityRaw}
                          </span>
                        </div>
                        {distanceKm !== null && (
                          <span className="font-mono text-xs font-semibold text-[#4e5d6c] tabular-nums">
                            {distanceKm.toLocaleString('id-ID')} km
                          </span>
                        )}
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg border border-[#e6e0d4] bg-[#f8f6f1] p-3">
                        <div>
                          <span className="block text-[11px] font-medium text-[#505e6c]">
                            Estimasi Biaya ({activeEstimate.chargeableWeightKg} kg)
                          </span>
                          <span className="mt-0.5 block font-mono text-lg font-bold text-[#183153] tabular-nums">
                            {formatIdr(activeEstimate.totalEstimateIdr)}
                          </span>
                        </div>
                        <div className="border-l border-[#dcd5c7] pl-3">
                          <span className="block text-[11px] font-medium text-[#505e6c]">
                            Estimasi Waktu
                          </span>
                          <span className="mt-0.5 flex items-center gap-1.5 font-mono text-sm font-bold text-[#182534] tabular-nums">
                            <Clock className="h-3.5 w-3.5 text-[#c44d29]" />
                            {activeRecord.leadTimeRaw}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-[#4e5d6c]">
                            {activeCarrier?.carrierBrand}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Cargo Weight Range Control */}
                    <div className="bg-white px-4 py-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="cargo-weight-range"
                          className="flex items-center gap-1.5 text-xs font-semibold text-[#183153]"
                        >
                          <Scale className="h-3.5 w-3.5 text-[#c44d29]" />
                          Berat Barang (kg)
                        </label>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            max={30000}
                            value={weightKg}
                            onChange={(e) =>
                              setWeightKg(Math.max(1, Math.min(30000, Number(e.target.value) || 1)))
                            }
                            aria-label="Input berat barang dalam kilogram"
                            className="w-20 rounded-md border border-[#d6cfc2] bg-[#faf9f6] px-2 py-1 text-right font-mono text-xs font-bold text-[#183153] tabular-nums focus:border-[#c44d29] focus:bg-white focus:outline-none"
                          />
                          <span className="font-mono text-xs text-[#505e6c]">kg</span>
                        </div>
                      </div>

                      <input
                        id="cargo-weight-range"
                        type="range"
                        min={10}
                        max={5000}
                        step={10}
                        value={Math.min(5000, weightKg)}
                        onChange={(e) => setWeightKg(Number(e.target.value))}
                        className="mt-2.5 h-1.5 w-full cursor-pointer accent-[#c44d29]"
                      />

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {WEIGHT_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setWeightKg(preset)}
                            className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums transition ${
                              weightKg === preset
                                ? 'border-[#183153] bg-[#183153] text-white'
                                : 'border-[#e0d9cb] bg-[#f8f6f1] text-[#4e5d6c] hover:border-[#183153]'
                            }`}
                          >
                            {preset >= 1000 ? `${preset / 1000} ton` : `${preset} kg`}
                          </button>
                        ))}
                      </div>

                      <p className="mt-2.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#4e5d6c]">
                        <span className="font-mono tabular-nums">
                          Rumus: {formatIdr(activeRecord.tariffIdrParsed)}/kg ×{' '}
                          {activeEstimate.chargeableWeightKg} kg
                        </span>
                        {activeEstimate.minWeightApplied && (
                          <span className="rounded bg-[#fdf6e7] px-1.5 py-0.5 font-semibold text-[#855206]">
                            Min. {activeRecord.minWeightKg} kg berlaku
                          </span>
                        )}
                      </p>
                    </div>

                    {/* Fixed-Column Carrier & Mode Comparison */}
                    <div className="bg-[#faf9f6] px-4 py-3.5">
                      <div className="mb-2 flex items-center justify-between">
                        <h2 className="text-xs font-bold text-[#183153]">
                          Pilihan Ekspedisi &amp; Moda ({matchedRecords.length})
                        </h2>
                        <div className="inline-flex rounded-md border border-[#dcd5c7] bg-white p-0.5 text-[11px]">
                          <button
                            type="button"
                            onClick={() => setSortBy('cheapest')}
                            className={`rounded px-2 py-0.5 font-semibold transition ${
                              sortBy === 'cheapest'
                                ? 'bg-[#183153] text-white'
                                : 'text-[#4e5d6c] hover:text-[#183153]'
                            }`}
                          >
                            Termurah
                          </button>
                          <button
                            type="button"
                            onClick={() => setSortBy('fastest')}
                            className={`rounded px-2 py-0.5 font-semibold transition ${
                              sortBy === 'fastest'
                                ? 'bg-[#183153] text-white'
                                : 'text-[#4e5d6c] hover:text-[#183153]'
                            }`}
                          >
                            Tercepat
                          </button>
                        </div>
                      </div>

                      <div className="overflow-hidden rounded-lg border border-[#dcd5c7] bg-white">
                        {/* Fixed-column header strip */}
                        <div className="grid grid-cols-[minmax(0,1.25fr)_76px_68px_94px] items-center gap-1.5 border-b border-[#ebe6da] bg-[#f8f6f1] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-[#505e6c]">
                          <span>Carrier</span>
                          <span>Moda</span>
                          <span>Hari</span>
                          <span className="text-right">Total</span>
                        </div>
                        <div className="divide-y divide-[#ebe6da]">
                          {matchedRecords.map((rec) => {
                            const est = computeTariffEstimate(rec, weightKg);
                            const carrier = getCarrierById(rec.carrierId);
                            const modeStyle = getModePalette(rec.transportMode);
                            const isSelected = activeRecord.recordId === rec.recordId;

                            return (
                              <button
                                key={rec.recordId}
                                type="button"
                                onClick={() => setSelectedRecordId(rec.recordId)}
                                className={`grid w-full grid-cols-[minmax(0,1.25fr)_76px_68px_94px] items-center gap-1.5 px-3 py-2.5 text-left transition ${
                                  isSelected
                                    ? 'bg-[#fef6f3] ring-1 ring-inset ring-[#c44d29]'
                                    : 'hover:bg-[#f8f6f1]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-bold text-[#182534]">
                                    {carrier?.carrierBrand}
                                  </div>
                                  <div className="truncate font-mono text-[10px] text-[#505e6c] tabular-nums">
                                    {formatIdr(rec.tariffIdrParsed)}/kg
                                  </div>
                                </div>
                                <span
                                  className="inline-block truncate rounded px-1.5 py-0.5 text-center text-[10px] font-semibold"
                                  style={{
                                    backgroundColor: modeStyle.bgTint,
                                    color: modeStyle.color,
                                  }}
                                >
                                  {modeStyle.labelShort}
                                </span>
                                <span className="font-mono text-[11px] font-medium text-[#182534] tabular-nums">
                                  {rec.leadTimeRaw.replace(' HARI', ' hr')}
                                </span>
                                <span className="text-right font-mono text-xs font-bold text-[#183153] tabular-nums">
                                  {formatIdr(est.totalEstimateIdr)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Primary Next-Page Action -> 3D Cargo Visualizer + Secondary 21-Table Details */}
                    <div className="space-y-2 bg-white p-4">
                      <Link
                        href={visualizerHref}
                        className="flex w-full items-center justify-between rounded-lg bg-[#c44d29] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#a93f1f]"
                      >
                        <span className="flex items-center gap-2">
                          <Box className="h-4 w-4" />
                          Simulasi Muatan di 3D Cargo Visualizer
                        </span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>

                      <button
                        type="button"
                        onClick={() => setDetailsDrawerOpen((o) => !o)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#d6cfc2] bg-[#f8f6f1] px-3 py-2 text-xs font-semibold text-[#183153] transition hover:border-[#183153] hover:bg-white"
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
        </section>

        {/* RIGHT SLIDE-OVER DRAWER: FULL 21-TABLE INFRASTRUCTURE & REFERENCE STANDARDS */}
        {detailsDrawerOpen && activeRecord && activeOriginHub && (
          <aside
            aria-label="Detail Infrastruktur dan Standar 21 Tabel"
            className="absolute bottom-4 right-4 top-4 z-[450] flex w-[360px] max-w-[calc(100%-2rem)] flex-col overflow-hidden rounded-xl border border-[#dcd5c7] bg-white shadow-[0_14px_36px_rgba(24,49,83,0.18)]"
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
                className="rounded-md p-1 text-[#b7c7d9] hover:bg-white/10 hover:text-white"
                aria-label="Tutup panel detail"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 divide-y divide-[#ebe6da] overflow-y-auto text-xs">
              {activeCarrier && (
                <div className="p-4">
                  <div className="flex items-center gap-1.5 font-bold text-[#183153]">
                    <Ship className="h-3.5 w-3.5 text-[#c44d29]" />
                    Profil Carrier &amp; Aliansi Global
                  </div>
                  <p className="mt-1.5 font-semibold text-[#182534]">{activeCarrier.carrierBrand}</p>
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
                      <div className="font-mono text-[10px] text-[#4e5d6c]">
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
                          <span className="rounded bg-[#183153] px-1.5 py-0.5 font-mono text-[10px] text-white">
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
                      className="rounded bg-[#edf8f2] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1f7a4c]"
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
                  <span className="font-mono text-[#c44d29] tabular-nums">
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
        )}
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
