'use client';

import React, { useState } from 'react';
import {
  Anchor,
  Compass,
  Crosshair,
  Globe2,
  Layers,
  MapPin,
  Package,
  RotateCw,
  Search,
  ShieldCheck,
  Ship,
  Snowflake,
  Warehouse as WarehouseIcon,
  X,
} from 'lucide-react';
import ThreeArchipelagoScene from './ThreeArchipelagoScene';
import {
  ALLIANCE_PARTNERS,
  COLD_CHAIN_COMMODITIES,
  COUNTRY_LPI,
  EQUIPMENT_SPECS,
  INCOTERMS,
  ORIGIN_HUBS,
  TRANSPORT_MODES,
  computeTariffEstimate,
  findNearestOriginHub,
  formatIdr,
  getCarrierById,
  getHubById,
  getModeColor,
  getOriginHubByCode,
  getWarehousesForShipment,
  type HubNode,
  type PrototypeFilterState,
  type ShipmentRecord,
} from '@/data/prototypeData';

interface VariantAProps {
  filters: PrototypeFilterState;
  setFilters: React.Dispatch<React.SetStateAction<PrototypeFilterState>>;
  shipments: ShipmentRecord[];
  selectedRecord: ShipmentRecord | null;
  onSelectRecord: (record: ShipmentRecord) => void;
}

export const VARIANT_A_NAME = '3D Archipelago Command';

export default function VariantAArchipelago({
  filters,
  setFilters,
  shipments,
  selectedRecord,
  onSelectRecord,
}: VariantAProps) {
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<'overview' | 'focus' | 'java'>('overview');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  const triggerPreset = (preset: 'overview' | 'focus' | 'java') => {
    setCameraPreset(preset);
    setPresetTrigger((n) => n + 1);
  };

  const handleUseMyLocation = () => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      setGeoStatus('Detecting GPS...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { originHub, distanceKm } = findNearestOriginHub(
            pos.coords.latitude,
            pos.coords.longitude,
          );
          setFilters((f) => ({ ...f, originUnlocode: originHub.originUnlocode }));
          setGeoStatus(`Nearest: ${originHub.originCity} (${distanceKm} km)`);
        },
        () => {
          // Graceful prototype fallback (simulates Jakarta Selatan coordinates)
          const { originHub, distanceKm } = findNearestOriginHub(-6.26, 106.81);
          setFilters((f) => ({ ...f, originUnlocode: originHub.originUnlocode }));
          setGeoStatus(`Simulated GPS → ${originHub.originCity} (${distanceKm} km)`);
        },
        { timeout: 4000 },
      );
    } else {
      const { originHub, distanceKm } = findNearestOriginHub(-7.25, 112.75);
      setFilters((f) => ({ ...f, originUnlocode: originHub.originUnlocode }));
      setGeoStatus(`Simulated GPS → ${originHub.originCity} (${distanceKm} km)`);
    }
  };

  const handleSelectHubFrom3D = (hub: HubNode) => {
    if (hub.originUnlocode) {
      setFilters((f) => ({
        ...f,
        originUnlocode: f.originUnlocode === hub.originUnlocode ? '' : hub.originUnlocode!,
      }));
    } else {
      setFilters((f) => ({
        ...f,
        destinationQuery: f.destinationQuery.toLowerCase() === hub.city.toLowerCase() ? '' : hub.city,
      }));
    }
  };

  const activeEstimate = selectedRecord
    ? computeTariffEstimate(selectedRecord, filters.weightKg)
    : null;
  const activeCarrier = selectedRecord ? getCarrierById(selectedRecord.carrierId) : null;
  const activeOrigin = selectedRecord ? getOriginHubByCode(selectedRecord.originUnlocode) : null;
  const activeDestHub = selectedRecord ? getHubById(selectedRecord.destinationHubId) : null;
  const activeWarehouses = selectedRecord ? getWarehousesForShipment(selectedRecord) : null;
  const activeAlliances = activeCarrier
    ? ALLIANCE_PARTNERS.filter((a) => activeCarrier.alliancePartnerIds.includes(a.partnerId))
    : [];
  const compatibleEquipment = selectedRecord
    ? EQUIPMENT_SPECS.filter((e) => e.compatibleModes.includes(selectedRecord.transportMode))
    : [];
  const compatibleIncoterms = selectedRecord
    ? INCOTERMS.filter((i) => i.compatibleModes.includes(selectedRecord.transportMode))
    : [];
  const compatibleColdChain = selectedRecord
    ? COLD_CHAIN_COMMODITIES.filter((c) => c.compatibleModes.includes(selectedRecord.transportMode))
    : [];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#040b16] text-slate-100">
      {/* Full-bleed 3D Three.js Archipelago Viewport */}
      <ThreeArchipelagoScene
        shipments={shipments}
        selectedRecord={selectedRecord}
        onSelectHub={handleSelectHubFrom3D}
        autoOrbit={autoOrbit}
        cameraPreset={cameraPreset}
        presetTrigger={presetTrigger}
      />

      {/* Top Floating Telemetry Bar */}
      <header className="pointer-events-none absolute inset-x-0 top-4 z-20 flex items-center justify-between px-5">
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-cyan-500/30 bg-slate-950/80 px-4 py-2.5 shadow-2xl backdrop-blur-xl">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/40">
            <Globe2 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold tracking-wide text-white">
                NUSANTARA CARGO 3D COMMAND
              </h1>
              <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                21-TABLE 3NF
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              {shipments.length} Shipment Records · {filters.weightKg} kg ·{' '}
              {filters.originUnlocode || 'All 4 Origin Hubs'}
            </p>
          </div>
        </div>

        {/* Camera Controls */}
        <div className="pointer-events-auto hidden items-center gap-1.5 rounded-2xl border border-slate-700/60 bg-slate-950/80 p-1.5 shadow-xl backdrop-blur-xl md:flex">
          <button
            onClick={() => triggerPreset('overview')}
            className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
              cameraPreset === 'overview'
                ? 'bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Archipelago
          </button>
          <button
            onClick={() => triggerPreset('focus')}
            className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
              cameraPreset === 'focus'
                ? 'bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Focus Route
          </button>
          <button
            onClick={() => triggerPreset('java')}
            className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
              cameraPreset === 'java'
                ? 'bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Java Hubs
          </button>
          <div className="mx-1 h-4 w-px bg-slate-700" />
          <button
            onClick={() => setAutoOrbit((v) => !v)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
              autoOrbit ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-white'
            }`}
          >
            <RotateCw className={`h-3.5 w-3.5 ${autoOrbit ? 'animate-spin' : ''}`} style={{ animationDuration: '6s' }} />
            Orbit
          </button>
        </div>

        {/* Right Drawer Toggle */}
        <button
          onClick={() => setDrawerOpen((o) => !o)}
          className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-slate-700/60 bg-slate-950/80 px-3.5 py-2 text-xs font-medium text-slate-200 shadow-xl backdrop-blur-xl hover:border-cyan-400/50 hover:text-cyan-200"
        >
          <Layers className="h-4 w-4 text-cyan-400" />
          {drawerOpen ? 'Hide Telemetry' : 'Inspect Route'}
        </button>
      </header>

      {/* Left Floating Command Dock */}
      <aside className="absolute bottom-20 left-5 top-20 z-20 flex w-[340px] flex-col overflow-hidden rounded-2xl border border-slate-700/60 bg-slate-950/82 shadow-2xl backdrop-blur-xl">
        <div className="space-y-3 border-b border-slate-800/80 p-4">
          {/* Origin Hub + Nearest GPS */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Origin Hub
              </label>
              <button
                onClick={handleUseMyLocation}
                className="flex items-center gap-1 rounded-md bg-cyan-500/15 px-2 py-0.5 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/25"
              >
                <Crosshair className="h-3 w-3" />
                Nearest Hub
              </button>
            </div>
            <div className="grid grid-cols-5 gap-1">
              <button
                onClick={() => setFilters((f) => ({ ...f, originUnlocode: '' }))}
                className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                  filters.originUnlocode === ''
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                All
              </button>
              {ORIGIN_HUBS.map((oh) => (
                <button
                  key={oh.originUnlocode}
                  onClick={() => setFilters((f) => ({ ...f, originUnlocode: oh.originUnlocode }))}
                  className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                    filters.originUnlocode === oh.originUnlocode
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  {oh.originCity.slice(0, 3).toUpperCase()}
                </button>
              ))}
            </div>
            {geoStatus && <p className="mt-1 text-[10px] text-cyan-300/90">{geoStatus}</p>}
          </div>

          {/* Destination Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={filters.destinationQuery}
              onChange={(e) => setFilters((f) => ({ ...f, destinationQuery: e.target.value }))}
              placeholder="Search Destination (Makassar, Medan, Jayapura...)"
              className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400"
            />
          </div>

          {/* Weight Slider + Live Tariff Mode */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-slate-400">Cargo Weight</span>
              <span className="font-mono font-bold text-cyan-300">{filters.weightKg} kg</span>
            </div>
            <input
              type="range"
              min={10}
              max={2000}
              step={10}
              value={filters.weightKg}
              onChange={(e) => setFilters((f) => ({ ...f, weightKg: Number(e.target.value) }))}
              className="h-1.5 w-full cursor-pointer accent-cyan-400"
            />
            <div className="mt-2 flex items-center justify-between gap-1.5">
              <select
                value={filters.transportMode}
                onChange={(e) => setFilters((f) => ({ ...f, transportMode: e.target.value }))}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-200 outline-none"
              >
                <option value="">All Transport Modes</option>
                {TRANSPORT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <button
                onClick={() =>
                  setFilters((f) => ({
                    ...f,
                    sortBy: f.sortBy === 'cheapest' ? 'fastest' : 'cheapest',
                  }))
                }
                className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/25"
              >
                {filters.sortBy === 'cheapest' ? 'Rp Cheapest' : '⚡ Fastest'}
              </button>
            </div>
          </div>
        </div>

        {/* Shipment Records Scrollable Feed */}
        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {shipments.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No matching Shipment Records. Clear filters to view all corridors.
            </div>
          ) : (
            shipments.map((rec) => {
              const est = computeTariffEstimate(rec, filters.weightKg);
              const carrier = getCarrierById(rec.carrierId);
              const origin = getOriginHubByCode(rec.originUnlocode);
              const isSelected = selectedRecord?.recordId === rec.recordId;
              const modeColor = getModeColor(rec.transportMode);

              return (
                <button
                  key={rec.recordId}
                  onClick={() => {
                    onSelectRecord(rec);
                    triggerPreset('focus');
                    setDrawerOpen(true);
                  }}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    isSelected
                      ? 'border-cyan-400 bg-cyan-500/15 shadow-lg shadow-cyan-500/10'
                      : 'border-slate-800/90 bg-slate-900/60 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                        <span>{origin?.originCity}</span>
                        <span className="text-cyan-400">→</span>
                        <span>{rec.destinationCityRaw}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {carrier?.carrierBrand}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-xs font-bold text-emerald-300">
                        {formatIdr(est.totalEstimateIdr)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {formatIdr(rec.tariffIdrParsed)}/kg
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[10px]">
                    <span
                      className="rounded-full px-2 py-0.5 font-medium"
                      style={{
                        backgroundColor: `${modeColor}22`,
                        color: modeColor,
                      }}
                    >
                      {rec.transportMode}
                    </span>
                    <span className="font-mono text-slate-300">{rec.leadTimeRaw}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Floating 21-Table Telemetry Drawer */}
      {drawerOpen && selectedRecord && activeEstimate && (
        <aside className="absolute bottom-20 right-5 top-20 z-20 flex w-[370px] flex-col overflow-hidden rounded-2xl border border-slate-700/60 bg-slate-950/86 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <div>
              <span className="font-mono text-[10px] text-cyan-400">
                {selectedRecord.recordId} · {selectedRecord.routeId}
              </span>
              <h2 className="text-sm font-bold text-white">
                {activeOrigin?.originCity} → {selectedRecord.destinationCityRaw}
              </h2>
            </div>
            <button
              onClick={() => setDrawerOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
            {/* Tariff Estimate Hero */}
            <div className="rounded-xl border border-cyan-500/30 bg-gradient-to-br from-cyan-500/15 to-slate-900/90 p-3.5">
              <div className="flex items-center justify-between text-[11px] text-cyan-200">
                <span>Tariff Estimate ({activeEstimate.chargeableWeightKg} kg chargeable)</span>
                <span className="font-mono">{selectedRecord.leadTimeRaw}</span>
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-white">
                {formatIdr(activeEstimate.totalEstimateIdr)}
              </div>
              <div className="mt-1 flex flex-wrap gap-2 text-[10px] text-slate-300">
                <span>Rate: {formatIdr(selectedRecord.tariffIdrParsed)}/kg</span>
                <span>·</span>
                <span>Min Weight: {selectedRecord.minWeightKg} kg</span>
                {activeEstimate.minWeightApplied && (
                  <span className="rounded bg-amber-500/20 px-1.5 text-amber-300">
                    Min weight applied
                  </span>
                )}
              </div>
            </div>

            {/* Carrier & Alliance Partners */}
            {activeCarrier && (
              <section className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                <div className="flex items-center gap-2 font-semibold text-slate-200">
                  <Ship className="h-3.5 w-3.5 text-cyan-400" />
                  Carrier & Alliance Partners
                </div>
                <div className="text-slate-300">
                  <div className="font-semibold text-white">{activeCarrier.carrierBrand}</div>
                  <div className="text-[11px] text-slate-400">
                    {activeCarrier.carrierLegalName} · {activeCarrier.carrierHqLocation}
                  </div>
                </div>
                <div className="space-y-1 pt-1">
                  {activeAlliances.map((ap) => (
                    <div
                      key={ap.partnerId}
                      className="flex items-center justify-between rounded-lg bg-slate-950/70 px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="text-slate-200">{ap.partnerName}</span>
                      <span className="font-mono text-cyan-300">
                        {(ap.teu / 1_000_000).toFixed(1)}M TEU · {ap.ships} ships
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Origin Hub Berths & Facilities */}
            {activeOrigin && (
              <section className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                <div className="flex items-center gap-2 font-semibold text-slate-200">
                  <Anchor className="h-3.5 w-3.5 text-cyan-400" />
                  Origin Hub Infrastructure ({activeOrigin.originUnlocode})
                </div>
                <div className="text-[11px] text-slate-300">{activeOrigin.hubName}</div>
                {activeDestHub && (
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-300">
                    <MapPin className="h-3 w-3" />
                    Dest Hub: {activeDestHub.hubName}
                  </div>
                )}
                <div className="space-y-1">
                  {activeOrigin.berths.map((b) => (
                    <div key={b.berthId} className="rounded-lg bg-slate-950/70 px-2.5 py-1.5 text-[11px]">
                      <div className="font-medium text-slate-200">{b.terminalName}</div>
                      <div className="text-[10px] text-slate-400">
                        {b.quantity} · {b.lengthMeters} · Draft {b.draftMeters}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Linked Warehouses */}
            {activeWarehouses && (
              <section className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                <div className="flex items-center gap-2 font-semibold text-slate-200">
                  <WarehouseIcon className="h-3.5 w-3.5 text-cyan-400" />
                  Origin & Destination Warehouses
                </div>
                {[...activeWarehouses.originWarehouses, ...activeWarehouses.destinationWarehouses].map(
                  (w) => (
                    <div key={w.warehouseId} className="rounded-lg bg-slate-950/70 px-2.5 py-1.5 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-200">{w.warehouseName}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-cyan-300">
                          {w.city}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {w.warehouseType} · {w.capacityNote}
                      </div>
                    </div>
                  ),
                )}
              </section>
            )}

            {/* Equipment Specs, Incoterms & Cold-Chain */}
            <section className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <div className="flex items-center gap-2 font-semibold text-slate-200">
                <Package className="h-3.5 w-3.5 text-amber-400" />
                Mode Standards ({selectedRecord.transportMode})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {compatibleEquipment.slice(0, 3).map((eq) => (
                  <span
                    key={eq.specId}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] text-slate-200"
                  >
                    {eq.equipmentType} ({eq.capacityM3} m³)
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-[11px] text-slate-400">Incoterms:</span>
                {compatibleIncoterms.map((ic) => (
                  <span
                    key={ic.incotermCode}
                    className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300"
                  >
                    {ic.incotermCode}
                  </span>
                ))}
              </div>
              {compatibleColdChain.length > 0 && (
                <div className="flex items-center gap-1.5 pt-0.5 text-[11px] text-sky-300">
                  <Snowflake className="h-3.5 w-3.5" />
                  Cold-Chain: {compatibleColdChain.map((c) => c.commodityName).join(', ')}
                </div>
              )}
            </section>

            {/* Indonesia Country LPI 2022 */}
            <section className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <div className="flex items-center justify-between font-semibold text-slate-200">
                <span className="flex items-center gap-1.5">
                  <Compass className="h-3.5 w-3.5 text-cyan-400" />
                  Country LPI ({COUNTRY_LPI.country} {COUNTRY_LPI.year})
                </span>
                <span className="font-mono text-cyan-300">{COUNTRY_LPI.overall.toFixed(1)} / 5.0</span>
              </div>
              {[
                ['Customs', COUNTRY_LPI.customs],
                ['Infrastructure', COUNTRY_LPI.infrastructure],
                ['Timeliness', COUNTRY_LPI.timeliness],
                ['Tracking', COUNTRY_LPI.tracking],
              ].map(([label, val]) => (
                <div key={label as string} className="space-y-0.5">
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>{label}</span>
                    <span className="font-mono text-slate-200">{(val as number).toFixed(1)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400"
                      style={{ width: `${((val as number) / 5) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </section>
          </div>
        </aside>
      )}
    </div>
  );
}
