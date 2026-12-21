'use client';

import React, { Suspense, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  CheckCircle2,
  Clock,
  DoorOpen,
  Eye,
  MapPin,
  Minus,
  Package,
  Plus,
  RotateCcw,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import AccurateCargoScene, {
  type CameraAnglePreset,
  type ShellViewMode,
} from '@/components/visualizer/AccurateCargoScene';
import {
  CARGO_ITEM_CATALOG,
  EQUIPMENT_SPECS,
  SHIPMENT_RECORDS,
  computeTariffEstimate,
  formatIdr,
  formatLeadTime,
  getCarrierById,
  getHubById,
  getModePalette,
  getOriginHubByCode,
  haversineKm,
  packCargoIntoContainer,
  parseLeadTimeDays,
  type CargoItemKind,
  type CargoLoadQuantities,
  type EquipmentSpec,
  type ShipmentRecord,
} from '@/lib/cargoData';

const EMPTY_QUANTITIES: CargoLoadQuantities = {
  pallet: 0,
  carton: 0,
  drum: 0,
  crate: 0,
  coldbox: 0,
};

function starterManifestForEquipment(equipment: EquipmentSpec): CargoLoadQuantities {
  if (equipment.category === 'Air ULD') {
    return { pallet: 0, carton: 6, drum: 0, crate: 0, coldbox: 0 };
  }
  return { pallet: 1, carton: 4, drum: 0, crate: 0, coldbox: 0 };
}

function CargoVisualizerInner() {
  const searchParams = useSearchParams();

  // Resolve active corridor from (?origin=...&dest=...) or legacy (?record=...)
  const routeContext = useMemo(() => {
    const recordParam = (searchParams.get('record') ?? '').trim();
    const specParam = (searchParams.get('spec') ?? '').trim();
    const originParam = (searchParams.get('origin') ?? '').trim().toUpperCase();
    const destParam = (searchParams.get('dest') ?? '').trim();

    let originCode = originParam;
    let destCity = destParam;
    let initialRecordId = recordParam;

    if (recordParam) {
      const found = SHIPMENT_RECORDS.find((r) => r.recordId === recordParam);
      if (found) {
        if (!originCode) originCode = found.originUnlocode;
        if (!destCity) destCity = found.destinationCityRaw;
      }
    }

    const matched =
      originCode && destCity
        ? SHIPMENT_RECORDS.filter(
            (r) =>
              r.originUnlocode === originCode &&
              r.destinationCityRaw.toLowerCase() === destCity.toLowerCase(),
          )
        : [];

    const originHub = originCode ? (getOriginHubByCode(originCode) ?? null) : null;
    const canonicalDest = matched[0]?.destinationCityRaw ?? destCity;
    const destHub = matched[0] ? (getHubById(matched[0].destinationHubId) ?? null) : null;

    const distanceKm =
      originHub && destHub
        ? Math.round(haversineKm(originHub.lat, originHub.lng, destHub.lat, destHub.lng))
        : null;

    return {
      originCode,
      originHub,
      destCity: canonicalDest,
      destHub,
      distanceKm,
      matched,
      initialRecordId,
      specParam,
    };
  }, [searchParams]);

  const [sortBy, setSortBy] = useState<'cheapest' | 'fastest'>('cheapest');

  // Initial active record
  const defaultRecord = useMemo(() => {
    if (routeContext.matched.length === 0) return null;
    if (routeContext.initialRecordId) {
      const exact = routeContext.matched.find((r) => r.recordId === routeContext.initialRecordId);
      if (exact) return exact;
    }
    return routeContext.matched
      .slice()
      .sort((a, b) => a.tariffIdrParsed - b.tariffIdrParsed)[0];
  }, [routeContext]);

  const [selectedRecordId, setSelectedRecordId] = useState<string>(defaultRecord?.recordId ?? '');

  // Initial compatible equipment spec
  const initialEquipment = useMemo(() => {
    if (routeContext.specParam) {
      const requested = EQUIPMENT_SPECS.find(
        (eq) => eq.specId.toLowerCase() === routeContext.specParam.toLowerCase(),
      );
      if (requested) return requested;
    }
    if (defaultRecord) {
      const match = EQUIPMENT_SPECS.find((eq) =>
        eq.compatibleModes.includes(defaultRecord.transportMode),
      );
      if (match) return match;
    }
    return EQUIPMENT_SPECS[0];
  }, [defaultRecord, routeContext.specParam]);

  const [selectedSpecId, setSelectedSpecId] = useState<string>(initialEquipment.specId);
  const [shellMode, setShellMode] = useState<ShellViewMode>('cutaway');
  const [doorsOpen, setDoorsOpen] = useState<boolean>(true);
  const [cameraPreset, setCameraPreset] = useState<CameraAnglePreset>('iso');
  const [presetTrigger, setPresetTrigger] = useState<number>(0);

  const [quantities, setQuantities] = useState<CargoLoadQuantities>(() =>
    starterManifestForEquipment(initialEquipment),
  );

  const carrierRowRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeEquipment = useMemo(
    () => EQUIPMENT_SPECS.find((e) => e.specId === selectedSpecId) ?? EQUIPMENT_SPECS[0],
    [selectedSpecId],
  );

  // Pure 3D-driven bin packing & weight calculation
  const packResult = useMemo(
    () => packCargoIntoContainer(activeEquipment, quantities),
    [activeEquipment, quantities],
  );

  // Sorted carriers for this corridor (sorted using current 3D loaded weight when available)
  const sortedRecords = useMemo(() => {
    const list = routeContext.matched.slice();
    const evalWeight = Math.max(1, packResult.placedWeightKg);
    list.sort((a, b) => {
      if (sortBy === 'fastest') {
        const d = parseLeadTimeDays(a.leadTimeRaw).avgDays - parseLeadTimeDays(b.leadTimeRaw).avgDays;
        if (d !== 0) return d;
      }
      return (
        computeTariffEstimate(a, evalWeight).totalEstimateIdr -
        computeTariffEstimate(b, evalWeight).totalEstimateIdr
      );
    });
    return list;
  }, [routeContext.matched, sortBy, packResult.placedWeightKg]);

  const activeRecord: ShipmentRecord | null = useMemo(() => {
    if (sortedRecords.length === 0) return null;
    return sortedRecords.find((r) => r.recordId === selectedRecordId) ?? sortedRecords[0];
  }, [sortedRecords, selectedRecordId]);

  const handleSelectCarrier = (rec: ShipmentRecord) => {
    setSelectedRecordId(rec.recordId);
    // Keep container/ULD aligned when switching between sea/land and air modes
    const currentSpec = EQUIPMENT_SPECS.find((e) => e.specId === selectedSpecId);
    if (!currentSpec || !currentSpec.compatibleModes.includes(rec.transportMode)) {
      const compatible = EQUIPMENT_SPECS.find((e) =>
        e.compatibleModes.includes(rec.transportMode),
      );
      if (compatible) {
        setSelectedSpecId(compatible.specId);
      }
    }
  };

  const handleCarrierKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (sortedRecords.length === 0) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      const next = (idx + 1) % sortedRecords.length;
      handleSelectCarrier(sortedRecords[next]);
      carrierRowRefs.current[next]?.focus();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = (idx - 1 + sortedRecords.length) % sortedRecords.length;
      handleSelectCarrier(sortedRecords[prev]);
      carrierRowRefs.current[prev]?.focus();
    }
  };

  const triggerCamera = (preset: CameraAnglePreset) => {
    setCameraPreset(preset);
    setPresetTrigger((n) => n + 1);
  };

  const adjustQuantity = (kind: CargoItemKind, delta: number) => {
    setQuantities((prev) => ({
      ...prev,
      [kind]: Math.max(0, Math.min(80, (prev[kind] ?? 0) + delta)),
    }));
  };

  const routeBackHref =
    routeContext.originCode && routeContext.destCity
      ? `/?origin=${encodeURIComponent(routeContext.originCode)}&dest=${encodeURIComponent(routeContext.destCity)}`
      : '/';

  // Route Guard: require choosing a route on Stage 1 first
  if (!activeRecord || !routeContext.originHub) {
    return (
      <div className="flex min-h-screen flex-col bg-[#f8fafc] text-[#182534]">
        <Navbar routeBackHref="/" />
        <main className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-6 text-center shadow-[0_8px_24px_rgba(24,49,83,0.06)]">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#fef6f3] text-[#c44d29]">
              <MapPin className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-base font-bold tracking-tight text-[#183153]">
              Pilih rute terlebih dahulu
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Tentukan lokasi asal dan kota tujuan di peta sebelum menyusun muatan dan mengecek
              estimasi harga.
            </p>
            <Link
              href="/"
              className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#c44d29] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#a93f1f]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Pilih Rute di Peta
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const activeCarrier = getCarrierById(activeRecord.carrierId);
  const activeModePalette = getModePalette(activeRecord.transportMode);
  const hasLoadedCargo = packResult.placedWeightKg > 0;
  const activeEstimate = hasLoadedCargo
    ? computeTariffEstimate(activeRecord, packResult.placedWeightKg)
    : null;

  const orderedEquipment = EQUIPMENT_SPECS.slice().sort((a, b) => {
    const aCompat = a.compatibleModes.includes(activeRecord.transportMode) ? 0 : 1;
    const bCompat = b.compatibleModes.includes(activeRecord.transportMode) ? 0 : 1;
    return aCompat - bCompat;
  });

  const balanceLabel =
    !hasLoadedCargo
      ? 'Kosong'
      : Math.abs(packResult.centerOfGravityRatio) < 0.25
        ? 'Seimbang'
        : packResult.centerOfGravityRatio < 0
          ? 'Condong depan'
          : 'Condong pintu';

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc] text-[#182534]">
      <Navbar routeBackHref={routeBackHref} />

      {/* Clean Route Context Strip */}
      <div className="border-b border-slate-200/90 bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={routeBackHref}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#183153] transition hover:border-slate-300 hover:bg-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Ubah Rute
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-sm font-bold tracking-tight text-[#183153] sm:text-base">
                {routeContext.originHub.originCity} → {routeContext.destCity}
              </h1>
              {routeContext.distanceKm !== null && (
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  ~{routeContext.distanceKm.toLocaleString('id-ID')} km
                </span>
              )}
            </div>
          </div>

          {/* Concise Live Fit Status Pill */}
          <div>
            {!hasLoadedCargo && packResult.requestedCount === 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600">
                Belum ada muatan
              </span>
            ) : packResult.overweight ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#e6b3a5] bg-[#fdf1ed] px-3 py-1.5 text-xs font-semibold text-[#b32d14]">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Melebihi batas berat ({packResult.payloadUtilizationPct}%)
              </span>
            ) : packResult.overflowCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#ebd3a3] bg-[#fdf6e7] px-3 py-1.5 text-xs font-semibold text-[#925c08]">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                {packResult.overflowCount} unit tidak muat
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#b7dec7] bg-[#edf8f2] px-3 py-1.5 text-xs font-semibold text-[#1f7a4c]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Muat aman · {packResult.placed.length} unit
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main Two-Column Workspace */}
      <main className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-5 px-4 py-5 sm:px-6 lg:grid-cols-12">
        {/* LEFT (8 cols): Accurate 3D Studio Viewport + Physical Telemetry */}
        <section className="flex flex-col lg:col-span-8">
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_8px_24px_rgba(24,49,83,0.06)]">
            {/* Viewport Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-white px-4 py-2.5">
              <div className="flex items-center gap-2">
                <Box className="h-4 w-4 text-[#c44d29]" aria-hidden="true" />
                <span className="text-sm font-bold text-[#183153]">
                  {activeEquipment.equipmentType}
                </span>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 tabular-nums">
                  {activeEquipment.dimensions}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Camera Angle Presets */}
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs">
                  {(
                    [
                      ['iso', 'Isometrik'],
                      ['side', 'Samping'],
                      ['top', 'Atas'],
                      ['rear', 'Pintu'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => triggerCamera(key)}
                      className={`rounded-md px-2.5 py-1 font-medium transition ${
                        cameraPreset === key
                          ? 'bg-white font-semibold text-[#183153] shadow-xs'
                          : 'text-slate-600 hover:text-[#183153]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Shell Visibility */}
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs">
                  {(
                    [
                      ['cutaway', 'Cutaway'],
                      ['xray', 'X-Ray'],
                      ['solid', 'Tertutup'],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setShellMode(mode)}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                        shellMode === mode
                          ? 'bg-white font-semibold text-[#183153] shadow-xs'
                          : 'text-slate-600 hover:text-[#183153]'
                      }`}
                    >
                      {mode === 'xray' && <Eye className="h-3 w-3" aria-hidden="true" />}
                      {label}
                    </button>
                  ))}
                </div>

                {activeEquipment.category === 'Sea Container' && (
                  <button
                    type="button"
                    onClick={() => setDoorsOpen((v) => !v)}
                    aria-pressed={doorsOpen}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      doorsOpen
                        ? 'border-slate-300 bg-slate-100 text-[#183153]'
                        : 'border-slate-200 bg-white text-slate-600 hover:text-[#183153]'
                    }`}
                  >
                    <DoorOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    {doorsOpen ? 'Pintu buka' : 'Pintu tutup'}
                  </button>
                )}
              </div>
            </div>

            {/* 3D Canvas Stage */}
            <div className="h-[420px] w-full sm:h-[520px]">
              <AccurateCargoScene
                equipment={activeEquipment}
                placedUnits={packResult.placed}
                shellMode={shellMode}
                cameraPreset={cameraPreset}
                presetTrigger={presetTrigger}
                doorsOpen={doorsOpen}
              />
            </div>

            {/* Quiet 4-Column Physical Telemetry Strip */}
            <div className="grid grid-cols-2 divide-y divide-slate-100 border-t border-slate-100 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <div className="p-3.5">
                <span className="block text-xs text-slate-500">Berat Muatan</span>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span
                    className={`font-mono text-base font-bold tabular-nums ${
                      packResult.overweight ? 'text-[#b32d14]' : 'text-[#183153]'
                    }`}
                  >
                    {packResult.placedWeightKg.toLocaleString('id-ID')} kg
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    / {(activeEquipment.payloadKg / 1000).toFixed(1)} t
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all ${
                      packResult.overweight ? 'bg-[#b32d14]' : 'bg-[#0e7490]'
                    }`}
                    style={{ width: `${Math.min(100, packResult.payloadUtilizationPct)}%` }}
                  />
                </div>
              </div>

              <div className="p-3.5">
                <span className="block text-xs text-slate-500">Ruang Terpakai</span>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-mono text-base font-bold text-[#183153] tabular-nums">
                    {packResult.placedVolumeM3.toFixed(1)} m³
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[#c44d29] tabular-nums">
                    {packResult.volumeUtilizationPct}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#c44d29] transition-all"
                    style={{ width: `${packResult.volumeUtilizationPct}%` }}
                  />
                </div>
              </div>

              <div className="p-3.5">
                <span className="block text-xs text-slate-500">Unit Termuat</span>
                <div className="mt-1 font-mono text-base font-bold text-[#183153] tabular-nums">
                  {packResult.placed.length}
                  <span className="text-xs font-medium text-slate-400">
                    {' '}
                    / {packResult.requestedCount}
                  </span>
                </div>
                <span className="mt-1 block text-xs text-slate-500">
                  {packResult.overflowCount > 0
                    ? `${packResult.overflowCount} belum muat`
                    : packResult.placed.length > 0
                      ? 'Tersusun rapi'
                      : 'Siap diisi'}
                </span>
              </div>

              <div className="p-3.5">
                <span className="block text-xs text-slate-500">Keseimbangan</span>
                <div className="mt-1 text-xs font-bold text-[#183153]">{balanceLabel}</div>
                <div className="mt-2.5 flex items-center gap-1.5 font-mono text-[10px] text-slate-400">
                  <span>Depan</span>
                  <div className="relative h-1.5 flex-1 rounded-full bg-slate-100">
                    <span
                      className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#183153] shadow-xs transition-all"
                      style={{
                        left: `${hasLoadedCargo ? 50 + packResult.centerOfGravityRatio * 42 : 50}%`,
                      }}
                    />
                  </div>
                  <span>Pintu</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT (4 cols): Price Summary, Carrier Selector, Equipment & Cargo Builder */}
        <aside className="space-y-4 lg:col-span-4">
          {/* 1. Live Price Summary Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_4px_16px_rgba(24,49,83,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Estimasi Biaya</span>
              <span
                className="rounded-md px-2 py-0.5 text-xs font-semibold"
                style={{
                  backgroundColor: activeModePalette.bgTint,
                  color: activeModePalette.color,
                }}
              >
                {activeModePalette.labelShort}
              </span>
            </div>

            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <span
                className={`font-mono text-2xl font-bold tracking-tight tabular-nums ${
                  hasLoadedCargo ? 'text-[#183153]' : 'text-slate-400'
                }`}
              >
                {activeEstimate ? formatIdr(activeEstimate.totalEstimateIdr) : 'Rp 0'}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-slate-600 tabular-nums">
                <Clock className="h-3.5 w-3.5 text-[#b34220]" aria-hidden="true" />
                {formatLeadTime(activeRecord.leadTimeRaw)}
              </span>
            </div>

            <div className="mt-2 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
              {activeEstimate ? (
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-medium text-[#182534]">{activeCarrier?.carrierBrand}</span>
                  <span className="font-mono text-slate-500 tabular-nums">
                    {activeEstimate.minWeightApplied ? 'Min. ' : ''}
                    {activeEstimate.chargeableWeightKg.toLocaleString('id-ID')} kg ×{' '}
                    {formatIdr(activeRecord.tariffIdrParsed)}/kg
                  </span>
                </div>
              ) : (
                <p className="text-slate-500">
                  Tambahkan barang di bawah untuk menghitung estimasi biaya.
                </p>
              )}

              {activeEstimate?.minWeightApplied && (
                <p className="mt-1.5 text-xs text-[#925c08]">
                  Tarif minimum layanan ini berlaku mulai {activeRecord.minWeightKg} kg (muatan saat
                  ini {packResult.placedWeightKg} kg).
                </p>
              )}

              {packResult.overflowCount > 0 && (
                <p className="mt-1.5 text-xs text-[#925c08]">
                  {packResult.overflowCount} unit belum termuat — pilih kontainer lebih besar untuk
                  menghitung seluruh barang.
                </p>
              )}
            </div>
          </div>

          {/* 2. Carrier & Mode Selection */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold text-[#183153]">
                Layanan{sortedRecords.length > 1 ? ` (${sortedRecords.length})` : ''}
              </h2>

              {sortedRecords.length > 1 && (
                <div
                  role="group"
                  aria-label="Urutkan layanan"
                  className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs"
                >
                  <button
                    type="button"
                    aria-pressed={sortBy === 'cheapest'}
                    onClick={() => setSortBy('cheapest')}
                    className={`rounded-md px-2.5 py-1 font-semibold transition ${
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
                    className={`rounded-md px-2.5 py-1 font-semibold transition ${
                      sortBy === 'fastest'
                        ? 'bg-white text-[#183153] shadow-xs'
                        : 'text-slate-600 hover:text-[#183153]'
                    }`}
                  >
                    Tercepat
                  </button>
                </div>
              )}
            </div>

            <div
              role="radiogroup"
              aria-label="Pilihan carrier dan moda"
              className="mt-2.5 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/90"
            >
              {sortedRecords.map((rec, idx) => {
                const carrier = getCarrierById(rec.carrierId);
                const modeStyle = getModePalette(rec.transportMode);
                const isSelected = activeRecord.recordId === rec.recordId;
                const rowEst = hasLoadedCargo
                  ? computeTariffEstimate(rec, packResult.placedWeightKg)
                  : null;
                const badge =
                  sortedRecords.length > 1 && idx === 0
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
                    onClick={() => handleSelectCarrier(rec)}
                    onKeyDown={(e) => handleCarrierKeyDown(e, idx)}
                    className={`flex w-full items-center justify-between gap-2 border-l-[3px] px-3 py-2.5 text-left transition ${
                      isSelected
                        ? 'border-l-[#c44d29] bg-[#fef6f3]'
                        : 'border-l-transparent bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-[#182534]">
                          {carrier?.carrierBrand}
                        </span>
                        {badge && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-[#183153]">
                            {badge}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                        <span
                          className="rounded px-1.5 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: modeStyle.bgTint,
                            color: modeStyle.color,
                          }}
                        >
                          {modeStyle.labelShort}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatLeadTime(rec.leadTimeRaw)}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="font-mono text-xs font-bold text-[#183153] tabular-nums">
                        {rowEst
                          ? formatIdr(rowEst.totalEstimateIdr)
                          : `${formatIdr(rec.tariffIdrParsed)}/kg`}
                      </div>
                      {rowEst && (
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                          {formatIdr(rec.tariffIdrParsed)}/kg
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Container / Air ULD Picker */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-[#183153]">Kontainer / Air ULD</h2>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                Maks. {(activeEquipment.payloadKg / 1000).toFixed(1)} t
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              {orderedEquipment.map((spec) => {
                const isSelected = activeEquipment.specId === spec.specId;
                const isCompatible = spec.compatibleModes.includes(activeRecord.transportMode);

                return (
                  <button
                    key={spec.specId}
                    type="button"
                    onClick={() => setSelectedSpecId(spec.specId)}
                    className={`flex flex-col justify-between rounded-xl border px-2.5 py-2 text-left transition ${
                      isSelected
                        ? 'border-[#c44d29] bg-[#fef6f3]'
                        : 'border-slate-200/90 bg-slate-50/70 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-xs font-semibold leading-snug text-[#182534]">
                        {spec.equipmentType
                          .replace(' Dry Container', '')
                          .replace(' Air ULD', ' ULD')}
                      </span>
                      {isCompatible && (
                        <span
                          title="Sesuai dengan moda terpilih"
                          className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1f7a4c]"
                        />
                      )}
                    </div>
                    <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-slate-500 tabular-nums">
                      <span>{spec.capacityM3} m³</span>
                      <span>{(spec.payloadKg / 1000).toFixed(1)} t</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Pure 3D Cargo Manifest Builder */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-xs font-bold text-[#183153]">
                <Package className="h-3.5 w-3.5 text-[#c44d29]" aria-hidden="true" />
                Muatan Barang
              </h2>
              {packResult.requestedCount > 0 ? (
                <button
                  type="button"
                  onClick={() => setQuantities(EMPTY_QUANTITIES)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-[#182534]"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Kosongkan
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setQuantities(starterManifestForEquipment(activeEquipment))}
                  className="rounded-md px-2 py-1 text-xs font-semibold text-[#183153] transition hover:bg-slate-100"
                >
                  Isi contoh
                </button>
              )}
            </div>

            <div className="mt-2.5 divide-y divide-slate-100 border-t border-slate-100">
              {CARGO_ITEM_CATALOG.map((item) => {
                const qty = quantities[item.kind] ?? 0;
                return (
                  <div
                    key={item.kind}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-xs"
                          style={{ backgroundColor: item.accentColor }}
                        />
                        <span className="truncate text-xs font-semibold text-[#182534]">
                          {item.name}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                        {item.weightKg} kg · {item.lengthM.toFixed(1)}×{item.widthM.toFixed(1)}×
                        {item.heightM.toFixed(1)} m
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => adjustQuantity(item.kind, -1)}
                        disabled={qty <= 0}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#183153] transition hover:border-slate-300 hover:bg-white disabled:opacity-35"
                        aria-label={`Kurangi ${item.name}`}
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="w-7 text-center font-mono text-xs font-bold text-[#183153] tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => adjustQuantity(item.kind, 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#183153] text-white transition hover:bg-[#c44d29]"
                        aria-label={`Tambah ${item.name}`}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}

export default function CargoVisualizerPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-screen items-center justify-center bg-[#f8fafc] text-sm font-medium text-[#183153]">
          Memuat simulasi muatan...
        </div>
      }
    >
      <CargoVisualizerInner />
    </Suspense>
  );
}
