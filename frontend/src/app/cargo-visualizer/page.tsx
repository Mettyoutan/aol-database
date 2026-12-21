'use client';

import React, { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  CheckCircle2,
  DoorOpen,
  Eye,
  Minus,
  Package,
  Plus,
  RotateCcw,
  ShieldCheck,
  Snowflake,
  Sparkles,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import AccurateCargoScene, {
  type CameraAnglePreset,
  type ShellViewMode,
} from '@/components/visualizer/AccurateCargoScene';
import {
  CARGO_ITEM_CATALOG,
  COLD_CHAIN_COMMODITIES,
  EQUIPMENT_SPECS,
  INCOTERMS,
  SHIPMENT_RECORDS,
  buildSuggestedManifestForWeight,
  computeTariffEstimate,
  formatIdr,
  getCarrierById,
  getModePalette,
  getOriginHubByCode,
  packCargoIntoContainer,
  type CargoItemKind,
  type CargoLoadQuantities,
} from '@/lib/cargoData';

function CargoVisualizerInner() {
  const searchParams = useSearchParams();
  const recordParam = searchParams.get('record') ?? '';
  const weightParam = Number(searchParams.get('weight') ?? '');
  const specParam = searchParams.get('spec') ?? '';
  const lengthParam = Number(searchParams.get('length') ?? '');
  const widthParam = Number(searchParams.get('width') ?? '');
  const heightParam = Number(searchParams.get('height') ?? '');

  const hasDimsFromRoute =
    Number.isFinite(lengthParam) &&
    lengthParam > 0 &&
    Number.isFinite(widthParam) &&
    widthParam > 0 &&
    Number.isFinite(heightParam) &&
    heightParam > 0;
  const routeVolumeM3 = hasDimsFromRoute
    ? Number(((lengthParam * widthParam * heightParam) / 1_000_000).toFixed(3))
    : null;

  const linkedRecord = useMemo(
    () => SHIPMENT_RECORDS.find((r) => r.recordId === recordParam) ?? null,
    [recordParam],
  );
  const targetRouteWeight =
    Number.isFinite(weightParam) && weightParam >= 50 ? weightParam : 1200;

  // Choose initial compatible equipment spec based on passed spec or linked route mode
  const initialSpecId = useMemo(() => {
    if (specParam && EQUIPMENT_SPECS.some((eq) => eq.specId === specParam)) {
      return specParam;
    }
    if (linkedRecord) {
      const match = EQUIPMENT_SPECS.find((eq) =>
        eq.compatibleModes.includes(linkedRecord.transportMode),
      );
      if (match) return match.specId;
    }
    return 'S01'; // 20ft Dry Container
  }, [specParam, linkedRecord]);

  const [selectedSpecId, setSelectedSpecId] = useState<string>(initialSpecId);
  const [shellMode, setShellMode] = useState<ShellViewMode>('cutaway');
  const [doorsOpen, setDoorsOpen] = useState<boolean>(true);
  const [cameraPreset, setCameraPreset] = useState<CameraAnglePreset>('iso');
  const [presetTrigger, setPresetTrigger] = useState<number>(0);

  const [quantities, setQuantities] = useState<CargoLoadQuantities>(() =>
    linkedRecord
      ? buildSuggestedManifestForWeight(targetRouteWeight, linkedRecord.transportMode)
      : { pallet: 4, carton: 12, drum: 4, crate: 1, coldbox: 2 },
  );

  const activeEquipment = useMemo(
    () => EQUIPMENT_SPECS.find((e) => e.specId === selectedSpecId) ?? EQUIPMENT_SPECS[0],
    [selectedSpecId],
  );

  const packResult = useMemo(
    () => packCargoIntoContainer(activeEquipment, quantities),
    [activeEquipment, quantities],
  );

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

  const applyPresetManifest = (preset: 'route' | 'umkm' | 'pallets' | 'clear') => {
    if (preset === 'route') {
      setQuantities(
        buildSuggestedManifestForWeight(targetRouteWeight, linkedRecord?.transportMode),
      );
    } else if (preset === 'umkm') {
      setQuantities({ pallet: 3, carton: 16, drum: 2, crate: 0, coldbox: 3 });
    } else if (preset === 'pallets') {
      const count = activeEquipment.category === 'Air ULD' ? 0 : activeEquipment.lengthM > 10 ? 18 : 8;
      setQuantities({
        pallet: count,
        carton: activeEquipment.category === 'Air ULD' ? 14 : 0,
        drum: 0,
        crate: 0,
        coldbox: 0,
      });
    } else {
      setQuantities({ pallet: 0, carton: 0, drum: 0, crate: 0, coldbox: 0 });
    }
  };

  const linkedCarrier = linkedRecord ? getCarrierById(linkedRecord.carrierId) : null;
  const linkedOrigin = linkedRecord ? getOriginHubByCode(linkedRecord.originUnlocode) : null;
  const linkedEstimate = linkedRecord
    ? computeTariffEstimate(linkedRecord, Math.max(1, packResult.placedWeightKg || targetRouteWeight))
    : null;
  const linkedModePalette = linkedRecord ? getModePalette(linkedRecord.transportMode) : null;

  const compatibleIncoterms = linkedRecord
    ? INCOTERMS.filter((ic) => ic.compatibleModes.includes(linkedRecord.transportMode))
    : INCOTERMS;

  const balanceLabel =
    Math.abs(packResult.centerOfGravityRatio) < 0.25
      ? 'Seimbang (Tengah)'
      : packResult.centerOfGravityRatio < 0
        ? 'Condong Depan (Bulkhead)'
        : 'Condong Belakang (Pintu)';

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f6f1] text-[#182534]">
      <Navbar />

      {/* Top Route Context Ribbon */}
      <div className="border-b border-[#dcd5c7] bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6cfc2] bg-[#f8f6f1] px-3 py-1.5 text-xs font-semibold text-[#183153] transition hover:border-[#183153] hover:bg-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Peta Rute
            </Link>

            <div>
              <h1 className="text-base font-bold tracking-tight text-[#183153]">
                3D Cargo Load Visualizer
              </h1>
              {linkedRecord && linkedOrigin && linkedModePalette ? (
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#4e5d6c]">
                  <span className="font-mono font-bold text-[#c44d29]">
                    {linkedRecord.originUnlocode} → {linkedRecord.destinationCityRaw}
                  </span>
                  <span>·</span>
                  <span>{linkedCarrier?.carrierBrand}</span>
                  <span
                    className="rounded px-1.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: linkedModePalette.bgTint,
                      color: linkedModePalette.color,
                    }}
                  >
                    {linkedRecord.transportMode}
                  </span>
                  {linkedEstimate && (
                    <>
                      <span>·</span>
                      <span className="font-mono font-bold text-[#183153] tabular-nums">
                        Est. {formatIdr(linkedEstimate.totalEstimateIdr)}
                      </span>
                    </>
                  )}
                  {hasDimsFromRoute && routeVolumeM3 !== null && (
                    <>
                      <span>·</span>
                      <span className="font-mono font-semibold text-[#0e7490]">
                        {lengthParam}×{widthParam}×{heightParam} cm ({routeVolumeM3} m³)
                      </span>
                    </>
                  )}
                  {activeEquipment.category === 'Air ULD' && (
                    <span className="rounded bg-[#fdf6e7] px-1.5 py-0.5 text-[10px] font-medium text-[#855206]">
                      DB tare/payload/dimensi ULD: Data tidak tersedia (visualisasi memakai standar IATA)
                    </span>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#4e5d6c]">
                  Simulasi penataan muatan 3D berdasarkan dimensi interior nyata kontainer laut &amp;
                  Air ULD.
                </p>
              )}
            </div>
          </div>

          {/* Quick Live Load Status Badge */}
          <div className="flex items-center gap-2">
            {packResult.overweight ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#e6b3a5] bg-[#fdf1ed] px-3 py-1.5 text-xs font-semibold text-[#b32d14]">
                <AlertTriangle className="h-3.5 w-3.5" />
                Melebihi Payload Maksimum ({packResult.payloadUtilizationPct}%)
              </span>
            ) : packResult.overflowCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#ebd3a3] bg-[#fdf6e7] px-3 py-1.5 text-xs font-semibold text-[#9a6309]">
                <AlertTriangle className="h-3.5 w-3.5" />
                {packResult.overflowCount} unit tidak muat — coba kontainer lebih besar
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#b7dec7] bg-[#edf8f2] px-3 py-1.5 text-xs font-semibold text-[#1f7a4c]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Seluruh {packResult.placed.length} unit muat aman
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <main className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-6 px-4 py-5 sm:px-6 lg:grid-cols-12">
        {/* LEFT (8 cols): Interactive Accurate 3D Studio Viewport + Telemetry Bar */}
        <section className="flex flex-col gap-4 lg:col-span-8">
          <div className="overflow-hidden rounded-xl border border-[#dcd5c7] bg-white shadow-[0_8px_24px_rgba(24,49,83,0.08)]">
            {/* Viewport Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ebe6da] bg-[#faf9f6] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <Box className="h-4 w-4 text-[#c44d29]" />
                <span className="text-sm font-bold text-[#183153]">
                  {activeEquipment.equipmentType}
                </span>
                <span className="rounded bg-[#f1ede4] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#4e5d6c] tabular-nums">
                  {activeEquipment.dimensions}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Camera Angle Presets */}
                <div className="inline-flex rounded-lg border border-[#dcd5c7] bg-white p-0.5 text-xs">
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
                          ? 'bg-[#183153] text-white'
                          : 'text-[#4e5d6c] hover:text-[#183153]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Shell Visibility Toggle */}
                <div className="inline-flex rounded-lg border border-[#dcd5c7] bg-white p-0.5 text-xs">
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
                          ? 'bg-[#c44d29] text-white'
                          : 'text-[#4e5d6c] hover:text-[#183153]'
                      }`}
                    >
                      {mode === 'xray' && <Eye className="h-3 w-3" />}
                      {label}
                    </button>
                  ))}
                </div>

                {activeEquipment.category === 'Sea Container' && (
                  <button
                    type="button"
                    onClick={() => setDoorsOpen((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      doorsOpen
                        ? 'border-[#183153] bg-[#f1ede4] text-[#183153]'
                        : 'border-[#dcd5c7] bg-white text-[#4e5d6c]'
                    }`}
                  >
                    <DoorOpen className="h-3.5 w-3.5" />
                    {doorsOpen ? 'Pintu Buka' : 'Pintu Tutup'}
                  </button>
                )}
              </div>
            </div>

            {/* 3D Canvas Stage */}
            <div className="h-[440px] w-full sm:h-[500px]">
              <AccurateCargoScene
                equipment={activeEquipment}
                placedUnits={packResult.placed}
                shellMode={shellMode}
                cameraPreset={cameraPreset}
                presetTrigger={presetTrigger}
                doorsOpen={doorsOpen}
              />
            </div>

            {/* Live Physical Telemetry Strip (Strictly aligned below canvas) */}
            <div className="grid grid-cols-2 divide-y divide-[#ebe6da] border-t border-[#ebe6da] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <div className="p-3.5">
                <span className="block text-[11px] font-medium text-[#505e6c]">
                  Berat Termuat / Max Payload
                </span>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span
                    className={`font-mono text-base font-bold tabular-nums ${
                      packResult.overweight ? 'text-[#b32d14]' : 'text-[#183153]'
                    }`}
                  >
                    {packResult.placedWeightKg.toLocaleString('id-ID')} kg
                  </span>
                  <span className="font-mono text-[11px] text-[#505e6c] tabular-nums">
                    / {activeEquipment.payloadKg.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#ebe6da]">
                  <div
                    className={`h-full rounded-full transition-all ${
                      packResult.overweight ? 'bg-[#b32d14]' : 'bg-[#0e7490]'
                    }`}
                    style={{ width: `${Math.min(100, packResult.payloadUtilizationPct)}%` }}
                  />
                </div>
              </div>

              <div className="p-3.5">
                <span className="block text-[11px] font-medium text-[#505e6c]">
                  Utilisasi Volume
                </span>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-mono text-base font-bold text-[#183153] tabular-nums">
                    {packResult.placedVolumeM3.toFixed(1)} m³
                  </span>
                  <span className="font-mono text-[11px] text-[#c44d29] tabular-nums">
                    ({packResult.volumeUtilizationPct}%)
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#ebe6da]">
                  <div
                    className="h-full rounded-full bg-[#c44d29] transition-all"
                    style={{ width: `${packResult.volumeUtilizationPct}%` }}
                  />
                </div>
              </div>

              <div className="p-3.5">
                <span className="block text-[11px] font-medium text-[#505e6c]">
                  Status Penempatan Unit
                </span>
                <div className="mt-1 font-mono text-base font-bold text-[#183153] tabular-nums">
                  {packResult.placed.length} / {packResult.requestedCount} unit
                </div>
                <span className="mt-1 block text-[11px] text-[#4e5d6c]">
                  {packResult.overflowCount > 0
                    ? `${packResult.overflowCount} unit melampaui ruang`
                    : 'Semua tersusun rapi'}
                </span>
              </div>

              <div className="p-3.5">
                <span className="block text-[11px] font-medium text-[#505e6c]">
                  Distribusi Pusat Beban
                </span>
                <div className="mt-1 text-xs font-bold text-[#183153]">{balanceLabel}</div>
                <div className="mt-2 flex items-center gap-1 text-[10px] font-mono text-[#505e6c]">
                  <span>Depan</span>
                  <div className="relative h-1.5 flex-1 rounded-full bg-[#ebe6da]">
                    <span
                      className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#183153] shadow-xs"
                      style={{ left: `${50 + packResult.centerOfGravityRatio * 42}%` }}
                    />
                  </div>
                  <span>Pintu</span>
                </div>
              </div>
            </div>
          </div>

          {/* Reference Standards Strip: Incoterms & Cold-Chain */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#dcd5c7] bg-white p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#183153]">
                <ShieldCheck className="h-4 w-4 text-[#1f7a4c]" />
                Standar Tanggung Jawab Incoterms
              </div>
              <div className="mt-2.5 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#ebe6da] text-[11px] text-[#505e6c]">
                      <th className="py-1.5 font-semibold">Kode</th>
                      <th className="py-1.5 font-semibold">Ekspor</th>
                      <th className="py-1.5 font-semibold">Angkutan Utama</th>
                      <th className="py-1.5 font-semibold">Impor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1ede4]">
                    {compatibleIncoterms.map((ic) => (
                      <tr key={ic.incotermCode}>
                        <td className="py-1.5 font-mono font-bold text-[#c44d29]">
                          {ic.incotermCode}
                        </td>
                        <td className="py-1.5 text-[#182534]">{ic.exportResponsibility}</td>
                        <td className="py-1.5 text-[#182534]">{ic.mainCarriageResponsibility}</td>
                        <td className="py-1.5 text-[#182534]">{ic.importResponsibility}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-[#dcd5c7] bg-white p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#183153]">
                <Snowflake className="h-4 w-4 text-[#0e7490]" />
                Panduan Komoditas Rantai Dingin (Cold-Chain)
              </div>
              <div className="mt-2.5 divide-y divide-[#f1ede4]">
                {COLD_CHAIN_COMMODITIES.map((cc) => (
                  <div
                    key={cc.commodityId}
                    className="flex items-center justify-between gap-2 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#182534]">{cc.commodityName}</span>
                      <span className="ml-2 text-[11px] text-[#505e6c]">
                        Kelembapan {cc.humidity}
                      </span>
                    </div>
                    <div className="text-right font-mono text-[11px] text-[#0e7490] tabular-nums">
                      {cc.tempRange}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT (4 cols): Equipment Selector + Interactive Cargo Manifest Builder */}
        <aside className="space-y-4 lg:col-span-4">
          {/* Equipment Spec Picker */}
          <div className="rounded-xl border border-[#dcd5c7] bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#183153]">Pilih Kontainer / Air ULD</h2>
              <span className="font-mono text-[11px] text-[#505e6c]">
                Tare {activeEquipment.tareKg.toLocaleString('id-ID')} kg
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              {EQUIPMENT_SPECS.map((spec) => {
                const isSelected = activeEquipment.specId === spec.specId;
                const matchesRouteMode = linkedRecord
                  ? spec.compatibleModes.includes(linkedRecord.transportMode)
                  : false;

                return (
                  <button
                    key={spec.specId}
                    type="button"
                    onClick={() => setSelectedSpecId(spec.specId)}
                    className={`flex flex-col justify-between rounded-lg border px-2.5 py-2 text-left transition ${
                      isSelected
                        ? 'border-[#c44d29] bg-[#fef6f3]'
                        : 'border-[#e6e0d4] bg-[#faf9f6] hover:border-[#183153] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-[11px] font-bold leading-snug text-[#182534]">
                        {spec.equipmentType
                          .replace(' Dry Container', '')
                          .replace(' Air ULD', ' ULD')}
                      </span>
                      {matchesRouteMode && (
                        <span className="shrink-0 rounded bg-[#edf8f2] px-1 py-0.5 text-[9px] font-bold text-[#1f7a4c]">
                          Cocok
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-[#505e6c] tabular-nums">
                      <span className="font-semibold text-[#183153]">{spec.capacityM3} m³</span>
                      <span>{(spec.payloadKg / 1000).toFixed(1)} t</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Cargo Manifest Builder */}
          <div className="rounded-xl border border-[#dcd5c7] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#183153]">
                <Package className="h-4 w-4 text-[#c44d29]" />
                Daftar Muatan Barang
              </h2>
              <button
                type="button"
                onClick={() => applyPresetManifest('clear')}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#505e6c] hover:bg-[#f1ede4] hover:text-[#182534]"
              >
                <RotateCcw className="h-3 w-3" />
                Kosongkan
              </button>
            </div>

            {/* Preset Load Scenarios */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyPresetManifest('route')}
                className="inline-flex items-center gap-1 rounded-md border border-[#183153] bg-[#183153] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#c44d29] hover:border-[#c44d29]"
              >
                <Sparkles className="h-3 w-3" />
                Sesuai Berat ({targetRouteWeight} kg)
              </button>
              <button
                type="button"
                onClick={() => applyPresetManifest('umkm')}
                className="rounded-md border border-[#d6cfc2] bg-[#f8f6f1] px-2.5 py-1 text-[11px] font-medium text-[#183153] hover:border-[#183153]"
              >
                Campuran UMKM
              </button>
              <button
                type="button"
                onClick={() => applyPresetManifest('pallets')}
                className="rounded-md border border-[#d6cfc2] bg-[#f8f6f1] px-2.5 py-1 text-[11px] font-medium text-[#183153] hover:border-[#183153]"
              >
                Isi Palet Penuh
              </button>
            </div>

            {/* Individual Cargo Item Steppers */}
            <div className="mt-3 divide-y divide-[#f0ebe0] border-t border-[#f0ebe0]">
              {CARGO_ITEM_CATALOG.map((item) => {
                const qty = quantities[item.kind] ?? 0;
                return (
                  <div
                    key={item.kind}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-xs"
                          style={{ backgroundColor: item.accentColor }}
                        />
                        <span className="text-xs font-bold text-[#182534]">{item.name}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#505e6c]">{item.subtitle}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-[#4e5d6c] tabular-nums">
                        {item.lengthM.toFixed(2)}×{item.widthM.toFixed(2)}×{item.heightM.toFixed(2)} m ·{' '}
                        {item.weightKg} kg/unit
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => adjustQuantity(item.kind, -1)}
                        disabled={qty <= 0}
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-[#d6cfc2] bg-[#f8f6f1] text-[#183153] transition hover:border-[#183153] hover:bg-white disabled:opacity-40"
                        aria-label={`Kurangi ${item.name}`}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-7 text-center font-mono text-xs font-bold text-[#183153] tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => adjustQuantity(item.kind, 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-[#183153] bg-[#183153] text-white transition hover:bg-[#c44d29] hover:border-[#c44d29]"
                        aria-label={`Tambah ${item.name}`}
                      >
                        <Plus className="h-3.5 w-3.5" />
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
        <div className="flex h-screen w-screen items-center justify-center bg-[#f8f6f1] text-sm font-medium text-[#183153]">
          Menyiapkan 3D Cargo Visualizer...
        </div>
      }
    >
      <CargoVisualizerInner />
    </Suspense>
  );
}
