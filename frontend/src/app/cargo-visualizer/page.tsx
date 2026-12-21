'use client';

import React, { Suspense, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import AccurateCargoScene from '@/components/visualizer/AccurateCargoScene';
import CargoDetailManifestPanel from '@/components/visualizer/CargoDetailManifestPanel';
import CargoQuickWeightPanel from '@/components/visualizer/CargoQuickWeightPanel';
import ContainerPickerHeader from '@/components/visualizer/ContainerPickerHeader';
import Stage2PriceFooter from '@/components/visualizer/Stage2PriceFooter';
import {
  EQUIPMENT_SPECS,
  SHIPMENT_RECORDS,
  buildSimulatedManifestForWeight,
  clampQuickWeight,
  computeTariffEstimate,
  createDefaultManifestItems,
  findRecommendedEquipment,
  formatIdr,
  formatLeadTime,
  getCarrierById,
  getDefaultCompatibleEquipment,
  getDefaultQuickWeightKg,
  getEquipmentSpecsForMode,
  getHubById,
  getModePalette,
  getOriginHubByCode,
  haversineKm,
  isEquipmentCompatibleWithMode,
  mergeSimulatedManifestWithDefaults,
  packCargoItemsIntoContainer,
  parseLeadTimeDays,
  type CargoManifestItem,
  type ShipmentRecord,
} from '@/lib/cargoData';

type CargoInputMode = 'quick' | 'detail';

function parseInitialWeightParam(raw: string | null): number | null {
  if (!raw || raw.trim() === '') return null;
  const parsed = Number(raw.trim());
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > 30000) {
    return null;
  }
  return Math.round(parsed);
}

function parseInitialModeParam(raw: string | null): CargoInputMode {
  return (raw ?? '').trim().toLowerCase() === 'detail' ? 'detail' : 'quick';
}

function parseOptionalDimensionParam(raw: string | null): number | null {
  if (!raw || raw.trim() === '') return null;
  const parsed = Number(raw.trim());
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function CargoVisualizerWorkspace({
  searchParams,
}: {
  searchParams: ReturnType<typeof useSearchParams>;
}) {
  // Resolve active corridor from (?origin=...&dest=...) or legacy (?record=...&spec=...)
  const routeContext = useMemo(() => {
    const recordParam = (searchParams.get('record') ?? '').trim();
    const specParam = (searchParams.get('spec') ?? '').trim();
    const originParam = (searchParams.get('origin') ?? '').trim().toUpperCase();
    const destParam = (searchParams.get('dest') ?? '').trim();
    const weightParam = parseInitialWeightParam(searchParams.get('weight'));
    const modeParam = parseInitialModeParam(searchParams.get('mode'));
    const lengthCm = parseOptionalDimensionParam(searchParams.get('length'));
    const widthCm = parseOptionalDimensionParam(searchParams.get('width'));
    const heightCm = parseOptionalDimensionParam(searchParams.get('height'));
    const hasDims = lengthCm !== null && widthCm !== null && heightCm !== null;
    const routeVolumeM3 = hasDims
      ? Number(((lengthCm * widthCm * heightCm) / 1_000_000).toFixed(3))
      : null;

    let originCode = originParam;
    let destCity = destParam;
    const initialRecordId = recordParam;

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
      weightParam,
      modeParam,
      lengthCm,
      widthCm,
      heightCm,
      hasDims,
      routeVolumeM3,
    };
  }, [searchParams]);

  const [sortBy, setSortBy] = useState<'cheapest' | 'fastest'>('cheapest');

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

  const initialEquipment = useMemo(() => {
    if (routeContext.specParam) {
      const requested = EQUIPMENT_SPECS.find(
        (eq) => eq.specId.toLowerCase() === routeContext.specParam.toLowerCase(),
      );
      if (requested) return requested;
    }
    if (defaultRecord) {
      return getDefaultCompatibleEquipment(defaultRecord.transportMode);
    }
    return EQUIPMENT_SPECS[0];
  }, [defaultRecord, routeContext.specParam]);

  const [selectedSpecId, setSelectedSpecId] = useState<string>(initialEquipment.specId);
  const [cargoMode, setCargoMode] = useState<CargoInputMode>(routeContext.modeParam);
  const [quickWeightKg, setQuickWeightKg] = useState<number>(() => {
    if (routeContext.weightParam !== null) return routeContext.weightParam;
    return getDefaultQuickWeightKg(defaultRecord?.transportMode ?? 'Laut');
  });
  const [hasUserEditedDetail, setHasUserEditedDetail] = useState<boolean>(false);
  const [detailItems, setDetailItems] = useState<CargoManifestItem[]>(() => {
    const startWeight =
      routeContext.weightParam !== null
        ? routeContext.weightParam
        : getDefaultQuickWeightKg(defaultRecord?.transportMode ?? 'Laut');
    return mergeSimulatedManifestWithDefaults(
      buildSimulatedManifestForWeight(
        startWeight,
        initialEquipment,
        defaultRecord?.transportMode ?? 'Laut',
      ),
    );
  });

  const carrierRowRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeEquipment = useMemo(
    () => EQUIPMENT_SPECS.find((e) => e.specId === selectedSpecId) ?? EQUIPMENT_SPECS[0],
    [selectedSpecId],
  );

  // Resolve active record first so mode-appropriate simulation & sorting stay aligned
  const prePackRecord: ShipmentRecord | null = useMemo(() => {
    if (routeContext.matched.length === 0) return null;
    return (
      routeContext.matched.find((r) => r.recordId === selectedRecordId) ??
      defaultRecord ??
      routeContext.matched[0]
    );
  }, [routeContext.matched, selectedRecordId, defaultRecord]);

  const simulatedItems = useMemo(() => {
    if (cargoMode !== 'quick' || !prePackRecord) return null;
    return buildSimulatedManifestForWeight(
      quickWeightKg,
      activeEquipment,
      prePackRecord.transportMode,
    );
  }, [cargoMode, quickWeightKg, activeEquipment, prePackRecord]);

  const packResult = useMemo(() => {
    if (cargoMode === 'quick' && simulatedItems) {
      return packCargoItemsIntoContainer(activeEquipment, simulatedItems);
    }
    return packCargoItemsIntoContainer(activeEquipment, detailItems);
  }, [cargoMode, simulatedItems, activeEquipment, detailItems]);

  const totalDetailUnits = useMemo(
    () => detailItems.reduce((sum, item) => sum + Math.max(0, Math.floor(item.quantity)), 0),
    [detailItems],
  );

  // Exact effective weight: quickWeightKg in Cepat (kg) mode; placedWeightKg in Detail Barang mode
  const effectiveWeightKg = cargoMode === 'quick' ? quickWeightKg : packResult.placedWeightKg;
  const isOverweight =
    cargoMode === 'quick' ? quickWeightKg > activeEquipment.payloadKg : packResult.overweight;
  const payloadUtilizationPct =
    cargoMode === 'quick'
      ? Math.round((quickWeightKg / Math.max(activeEquipment.payloadKg, 1)) * 100)
      : packResult.payloadUtilizationPct;
  const activeOverflowCount = cargoMode === 'quick' ? 0 : packResult.overflowCount;

  const sortedRecords = useMemo(() => {
    const list = routeContext.matched.slice();
    const evalWeight = Math.max(1, effectiveWeightKg);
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
  }, [routeContext.matched, sortBy, effectiveWeightKg]);

  const activeRecord: ShipmentRecord | null = useMemo(() => {
    if (sortedRecords.length === 0) return null;
    return sortedRecords.find((r) => r.recordId === selectedRecordId) ?? sortedRecords[0];
  }, [sortedRecords, selectedRecordId]);

  const recommendedEquipment = useMemo(() => {
    if (!activeRecord) return null;
    if (!isOverweight && activeOverflowCount === 0) return null;
    if (cargoMode === 'quick') {
      return findRecommendedEquipment(
        quickWeightKg,
        null,
        activeRecord.transportMode,
        activeEquipment.specId,
      );
    }
    return findRecommendedEquipment(
      packResult.totalWeightKg,
      detailItems,
      activeRecord.transportMode,
      activeEquipment.specId,
    );
  }, [
    activeRecord,
    isOverweight,
    activeOverflowCount,
    cargoMode,
    quickWeightKg,
    packResult.totalWeightKg,
    detailItems,
    activeEquipment.specId,
  ]);

  const handleSwitchCargoMode = (nextMode: CargoInputMode) => {
    if (nextMode === cargoMode) return;

    if (nextMode === 'detail') {
      // Cepat -> Detail: seed only if user has not customized detail manifest
      if (!hasUserEditedDetail && prePackRecord) {
        const seeded = mergeSimulatedManifestWithDefaults(
          buildSimulatedManifestForWeight(
            quickWeightKg,
            activeEquipment,
            prePackRecord.transportMode,
          ),
        );
        setDetailItems(seeded);
      }
      setCargoMode('detail');
      return;
    }

    // Detail -> Cepat: keep user detail edits in memory, sync quickWeightKg when detail weight > 0
    const detailTotalWeight = detailItems.reduce(
      (sum, item) => sum + item.weightKg * Math.max(0, Math.floor(item.quantity)),
      0,
    );
    if (detailTotalWeight > 0) {
      setQuickWeightKg(clampQuickWeight(detailTotalWeight));
    }
    setCargoMode('quick');
  };

  const handleChangeDetailItems = (nextItems: CargoManifestItem[], markEdited = true) => {
    setDetailItems(nextItems);
    if (markEdited) {
      setHasUserEditedDetail(true);
    }
  };

  const handleSeedDetailFromQuick = () => {
    const mode = prePackRecord?.transportMode ?? 'Laut';
    const seeded = mergeSimulatedManifestWithDefaults(
      buildSimulatedManifestForWeight(quickWeightKg, activeEquipment, mode),
    );
    setDetailItems(seeded);
    setHasUserEditedDetail(false);
  };

  const handleClearDetail = () => {
    setDetailItems(createDefaultManifestItems());
    setHasUserEditedDetail(true);
  };

  const handleSelectCarrier = (rec: ShipmentRecord) => {
    setSelectedRecordId(rec.recordId);
    const currentSpec = EQUIPMENT_SPECS.find((e) => e.specId === selectedSpecId);
    if (!currentSpec || !isEquipmentCompatibleWithMode(currentSpec, rec.transportMode)) {
      const compatible = getDefaultCompatibleEquipment(
        rec.transportMode,
        cargoMode === 'detail' ? detailItems : null,
        cargoMode === 'quick' ? quickWeightKg : packResult.totalWeightKg,
      );
      setSelectedSpecId(compatible.specId);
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

  const routeBackHref =
    routeContext.originCode && routeContext.destCity
      ? `/?origin=${encodeURIComponent(routeContext.originCode)}&dest=${encodeURIComponent(routeContext.destCity)}`
      : '/';

  // Route Guard: require choosing a valid Origin Hub and Destination on Stage 1 first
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
            <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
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
  const hasLoadedCargo = effectiveWeightKg > 0;
  const activeEstimate = hasLoadedCargo
    ? computeTariffEstimate(activeRecord, effectiveWeightKg)
    : null;

  const { primary: primarySpecs, secondary: secondarySpecs } = getEquipmentSpecsForMode(
    activeRecord.transportMode,
  );
  const isEquipmentCompatible = isEquipmentCompatibleWithMode(
    activeEquipment,
    activeRecord.transportMode,
  );

  const balanceLabel =
    packResult.placed.length === 0
      ? 'Kosong'
      : Math.abs(packResult.centerOfGravityRatio) < 0.25
        ? 'Seimbang'
        : packResult.centerOfGravityRatio < 0
          ? 'Condong depan'
          : 'Condong pintu';

  const hasMultipleRecords = sortedRecords.length > 1;

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc] text-[#182534]">
      <Navbar routeBackHref={routeBackHref} />

      {/* Route Context Strip */}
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

            <div className="flex flex-wrap items-baseline gap-2">
              <h1 className="text-base font-bold tracking-[-0.02em] text-[#183153] sm:text-lg">
                {routeContext.originHub.originCity} → {routeContext.destCity}
              </h1>
              {routeContext.distanceKm !== null && (
                <span className="font-mono text-xs text-[#526071] tabular-nums">
                  ~{routeContext.distanceKm.toLocaleString('id-ID')} km
                </span>
              )}
              {routeContext.hasDims && routeContext.routeVolumeM3 !== null && (
                <span className="font-mono text-xs font-semibold text-[#0e7490] tabular-nums">
                  · {routeContext.lengthCm}×{routeContext.widthCm}×{routeContext.heightCm} cm (
                  {routeContext.routeVolumeM3} m³)
                </span>
              )}
              {activeEquipment.category === 'Air ULD' && (
                <span className="rounded bg-[#fdf6e7] px-1.5 py-0.5 text-[10px] font-medium text-[#855206]">
                  DB tare/payload/dimensi ULD: Data tidak tersedia (visualisasi memakai standar IATA)
                </span>
              )}
            </div>
          </div>

          {/* Concise Live Fit Status Pill + 1-Click Upgrade Recommendation */}
          <div className="flex flex-wrap items-center gap-2">
            {cargoMode === 'detail' && !hasLoadedCargo && packResult.requestedCount === 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-[#526071]">
                Belum ada muatan
              </span>
            ) : isOverweight ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#e6b3a5] bg-[#fdf1ed] px-3 py-1.5 text-xs font-semibold text-[#b32d14]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Melebihi batas berat (
                  <span className="font-mono tabular-nums">{payloadUtilizationPct}%</span>)
                </span>
              </span>
            ) : activeOverflowCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#ebd3a3] bg-[#fdf6e7] px-3 py-1.5 text-xs font-semibold text-[#925c08]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  <span className="font-mono tabular-nums">{activeOverflowCount}</span> unit tidak
                  muat
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#b7dec7] bg-[#edf8f2] px-3 py-1.5 text-xs font-semibold text-[#1f7a4c]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Muat aman ·{' '}
                  {cargoMode === 'quick' ? (
                    <span className="font-mono tabular-nums">
                      {quickWeightKg.toLocaleString('id-ID')} kg
                    </span>
                  ) : (
                    <>
                      <span className="font-mono tabular-nums">{packResult.placed.length}</span>{' '}
                      unit
                    </>
                  )}
                </span>
              </span>
            )}

            {(isOverweight || activeOverflowCount > 0) && recommendedEquipment && (
              <button
                type="button"
                onClick={() => setSelectedSpecId(recommendedEquipment.specId)}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#183153]/25 bg-white px-3 py-1 text-xs font-semibold text-[#183153] transition hover:border-[#183153] hover:bg-slate-50"
              >
                <span>Pindah ke {recommendedEquipment.equipmentType}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Two-Column Workspace */}
      <main className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-5 px-4 pt-5 pb-32 sm:px-6 lg:grid-cols-12 lg:items-start lg:pb-6">
        {/* LEFT (8 cols, sticky on desktop): Mode-Filtered Equipment Header + 3D Stage + Telemetry */}
        <section className="flex flex-col lg:sticky lg:top-5 lg:col-span-8">
          <div className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_8px_24px_rgba(24,49,83,0.06)]">
            <ContainerPickerHeader
              activeEquipment={activeEquipment}
              activeMode={activeRecord.transportMode}
              primarySpecs={primarySpecs}
              secondarySpecs={secondarySpecs}
              isCompatible={isEquipmentCompatible}
              onSelectSpec={setSelectedSpecId}
            />

            {/* 3D Canvas Stage (owns floating glass camera/shell/door controls & auto-fading hint) */}
            <div className="h-[400px] w-full overflow-hidden sm:h-[480px] lg:h-[520px]">
              <AccurateCargoScene equipment={activeEquipment} placedUnits={packResult.placed} />
            </div>

            {/* Quiet 4-Column Physical Telemetry Strip */}
            <div className="grid grid-cols-2 divide-y divide-slate-100 overflow-hidden rounded-b-2xl border-t border-slate-100 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <div className="p-3.5">
                <span className="block text-xs font-medium text-[#526071]">Berat Muatan</span>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span
                    className={`font-mono text-base font-bold tabular-nums ${
                      isOverweight ? 'text-[#b32d14]' : 'text-[#183153]'
                    }`}
                  >
                    {effectiveWeightKg.toLocaleString('id-ID')} kg
                  </span>
                  <span className="font-mono text-xs text-[#526071] tabular-nums">
                    / {(activeEquipment.payloadKg / 1000).toFixed(1)} t
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      isOverweight ? 'bg-[#b32d14]' : 'bg-[#0e7490]'
                    }`}
                    style={{ width: `${Math.min(100, payloadUtilizationPct)}%` }}
                  />
                </div>
              </div>

              <div className="p-3.5">
                <span className="block text-xs font-medium text-[#526071]">Ruang Terpakai</span>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-mono text-base font-bold text-[#183153] tabular-nums">
                    {packResult.placedVolumeM3.toFixed(1)} m³
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#475569] tabular-nums">
                    {packResult.volumeUtilizationPct}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#183153] transition-all duration-200"
                    style={{ width: `${packResult.volumeUtilizationPct}%` }}
                  />
                </div>
              </div>

              <div className="p-3.5">
                <span className="block text-xs font-medium text-[#526071]">Isi 3D</span>
                {cargoMode === 'quick' ? (
                  <>
                    <div className="mt-1 font-mono text-base font-bold text-[#183153] tabular-nums">
                      {packResult.placed.length}{' '}
                      <span className="text-xs font-medium text-[#526071]">unit</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#526071]">
                      <span>Simulasi otomatis</span>
                      <button
                        type="button"
                        onClick={() => handleSwitchCargoMode('detail')}
                        className="font-medium text-[#183153] underline decoration-slate-300 underline-offset-2 transition hover:text-[#b34220] hover:decoration-[#b34220]"
                      >
                        Atur detail barang →
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mt-1 font-mono text-base font-bold text-[#183153] tabular-nums">
                      {packResult.placed.length}
                      <span className="text-xs font-medium text-[#526071]">
                        {' '}
                        / {packResult.requestedCount} unit
                      </span>
                    </div>
                    <span className="mt-1 block text-xs text-[#526071]">
                      {packResult.overflowCount > 0
                        ? `${packResult.overflowCount} belum muat`
                        : packResult.placed.length > 0
                          ? 'Tersusun rapi'
                          : 'Siap diisi'}
                    </span>
                  </>
                )}
              </div>

              <div className="p-3.5">
                <span className="block text-xs font-medium text-[#526071]">Keseimbangan</span>
                <div className="mt-1 text-xs font-semibold text-[#183153]">{balanceLabel}</div>
                <div className="mt-2.5 flex items-center gap-1.5 text-xs text-[#526071]">
                  <span>Depan</span>
                  <div className="relative h-1.5 flex-1 rounded-full bg-slate-100">
                    <span
                      className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#183153] shadow-xs transition-all duration-200"
                      style={{
                        left: `${packResult.placed.length > 0 ? 50 + packResult.centerOfGravityRatio * 42 : 50}%`,
                      }}
                    />
                  </div>
                  <span>Pintu</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT (4 cols): Single Quiet Hairline-Divided Panel (Muatan -> Layanan -> Sticky Tariff Estimate) */}
        <aside className="lg:col-span-4">
          <div className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_4px_16px_rgba(24,49,83,0.04)]">
            {/* Section 1: Muatan (Dual-Mode: Cepat (kg) | Detail Barang) */}
            <section aria-labelledby="section-muatan-heading" className="p-4">
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="section-muatan-heading"
                  className="text-[13px] font-semibold tracking-[-0.01em] text-[#183153]"
                >
                  Muatan
                </h2>

                {cargoMode === 'detail' && totalDetailUnits > 0 && (
                  <button
                    type="button"
                    onClick={handleClearDetail}
                    className="inline-flex min-h-[28px] items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#526071] transition hover:bg-slate-100 hover:text-[#182534]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Kosongkan
                  </button>
                )}
              </div>

              {/* Mode Switcher */}
              <div
                role="tablist"
                aria-label="Mode input muatan"
                className="mt-2.5 grid grid-cols-2 rounded-lg bg-slate-100 p-0.5 text-xs"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={cargoMode === 'quick'}
                  onClick={() => handleSwitchCargoMode('quick')}
                  className={`min-h-[32px] rounded-md px-2.5 py-1 transition ${
                    cargoMode === 'quick'
                      ? 'bg-white font-semibold text-[#183153] shadow-xs'
                      : 'font-medium text-[#475569] hover:text-[#183153]'
                  }`}
                >
                  Cepat (kg)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={cargoMode === 'detail'}
                  onClick={() => handleSwitchCargoMode('detail')}
                  className={`min-h-[32px] rounded-md px-2.5 py-1 transition ${
                    cargoMode === 'detail'
                      ? 'bg-white font-semibold text-[#183153] shadow-xs'
                      : 'font-medium text-[#475569] hover:text-[#183153]'
                  }`}
                >
                  Detail Barang
                </button>
              </div>

              {cargoMode === 'quick' ? (
                <CargoQuickWeightPanel
                  weightKg={quickWeightKg}
                  maxPayloadKg={activeEquipment.payloadKg}
                  transportMode={activeRecord.transportMode}
                  isAirEquipment={activeEquipment.category === 'Air ULD'}
                  overweight={isOverweight}
                  onChangeWeight={setQuickWeightKg}
                />
              ) : (
                <CargoDetailManifestPanel
                  items={detailItems}
                  activeEquipment={activeEquipment}
                  totalUnits={totalDetailUnits}
                  totalManifestWeightKg={packResult.totalWeightKg}
                  placedWeightKg={packResult.placedWeightKg}
                  overflowCount={packResult.overflowCount}
                  recommendedEquipment={recommendedEquipment}
                  hasUserEditedDetail={hasUserEditedDetail}
                  quickWeightKg={quickWeightKg}
                  onChangeItems={handleChangeDetailItems}
                  onSeedExample={handleSeedDetailFromQuick}
                  onApplyQuickEstimate={handleSeedDetailFromQuick}
                  onUpgradeEquipment={setSelectedSpecId}
                />
              )}
            </section>

            {/* Section 2: Layanan (Carrier & Transport Mode Radiogroup) */}
            <section
              aria-labelledby="section-layanan-heading"
              className="border-t border-slate-100 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="section-layanan-heading"
                  className="text-[13px] font-semibold tracking-[-0.01em] text-[#183153]"
                >
                  Layanan{hasMultipleRecords ? ` (${sortedRecords.length})` : ''}
                </h2>

                {hasMultipleRecords && (
                  <div
                    role="group"
                    aria-label="Urutkan layanan"
                    className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs"
                  >
                    <button
                      type="button"
                      aria-pressed={sortBy === 'cheapest'}
                      onClick={() => setSortBy('cheapest')}
                      className={`rounded-md px-2.5 py-1 font-medium transition ${
                        sortBy === 'cheapest'
                          ? 'bg-white font-semibold text-[#183153] shadow-xs'
                          : 'text-[#475569] hover:text-[#183153]'
                      }`}
                    >
                      Termurah
                    </button>
                    <button
                      type="button"
                      aria-pressed={sortBy === 'fastest'}
                      onClick={() => setSortBy('fastest')}
                      className={`rounded-md px-2.5 py-1 font-medium transition ${
                        sortBy === 'fastest'
                          ? 'bg-white font-semibold text-[#183153] shadow-xs'
                          : 'text-[#475569] hover:text-[#183153]'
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
                className="mt-2.5 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/80"
              >
                {sortedRecords.map((rec, idx) => {
                  const carrier = getCarrierById(rec.carrierId);
                  const modeStyle = getModePalette(rec.transportMode);
                  const isSelected = activeRecord.recordId === rec.recordId;
                  const rowEst = hasLoadedCargo
                    ? computeTariffEstimate(rec, effectiveWeightKg)
                    : null;
                  const rankBadge =
                    hasMultipleRecords && idx === 0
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
                          <span className="text-[13px] font-semibold text-[#182534]">
                            {carrier?.carrierBrand}
                          </span>
                          {rankBadge && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-[#183153]">
                              {rankBadge}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#526071]">
                          <span
                            className="whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-semibold"
                            style={{
                              backgroundColor: modeStyle.bgTint,
                              color: modeStyle.color,
                            }}
                          >
                            {modeStyle.labelShort}
                          </span>
                          <span className="whitespace-nowrap font-mono tabular-nums">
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
                          <div className="mt-0.5 font-mono text-xs text-[#526071] tabular-nums">
                            {formatIdr(rec.tariffIdrParsed)}/kg
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Section 3: Sticky Tariff Estimate Footer */}
            <Stage2PriceFooter
              activeRecord={activeRecord}
              activeCarrierName={activeCarrier?.carrierBrand ?? ''}
              estimate={activeEstimate}
              overflowCount={activeOverflowCount}
              overweight={isOverweight}
              totalManifestWeightKg={cargoMode === 'detail' ? packResult.totalWeightKg : undefined}
              placedWeightKg={cargoMode === 'detail' ? packResult.placedWeightKg : undefined}
              recommendedEquipment={recommendedEquipment}
              onUpgradeEquipment={setSelectedSpecId}
            />
          </div>
        </aside>
      </main>
    </div>
  );
}

function CargoVisualizerInner() {
  const searchParams = useSearchParams();
  return <CargoVisualizerWorkspace key={searchParams.toString()} searchParams={searchParams} />;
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
