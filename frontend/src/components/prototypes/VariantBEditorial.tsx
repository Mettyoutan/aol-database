'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Box,
  CheckCircle2,
  Eye,
  Pin,
  Scale,
  Search,
  Snowflake,
  Sparkles,
  X,
} from 'lucide-react';
import ThreeCargoLabScene from './ThreeCargoLabScene';
import {
  CARRIERS,
  COLD_CHAIN_COMMODITIES,
  COUNTRY_LPI,
  EQUIPMENT_SPECS,
  INCOTERMS,
  ORIGIN_HUBS,
  TRANSPORT_MODES,
  computeTariffEstimate,
  formatIdr,
  getCarrierById,
  getOriginHubByCode,
  type PrototypeFilterState,
  type ShipmentRecord,
} from '@/data/prototypeData';

interface VariantBProps {
  filters: PrototypeFilterState;
  setFilters: React.Dispatch<React.SetStateAction<PrototypeFilterState>>;
  shipments: ShipmentRecord[];
  selectedRecord: ShipmentRecord | null;
  onSelectRecord: (record: ShipmentRecord) => void;
}

export const VARIANT_B_NAME = 'Editorial Atlas & 3D Cargo Lab';

export default function VariantBEditorial({
  filters,
  setFilters,
  shipments,
  selectedRecord,
  onSelectRecord,
}: VariantBProps) {
  const [pinnedIds, setPinnedIds] = useState<string[]>(['LOG-0008', 'LOG-0142']);
  const [selectedSpecId, setSelectedSpecId] = useState<string>('S01');
  const [xrayMode, setXrayMode] = useState(true);

  const activeEquipment = useMemo(() => {
    const exact = EQUIPMENT_SPECS.find((e) => e.specId === selectedSpecId);
    return exact ?? EQUIPMENT_SPECS[0];
  }, [selectedSpecId]);

  const togglePin = (recordId: string) => {
    setPinnedIds((prev) => {
      if (prev.includes(recordId)) return prev.filter((id) => id !== recordId);
      if (prev.length >= 3) return [...prev.slice(1), recordId];
      return [...prev, recordId];
    });
  };

  const pinnedRecords = shipments.filter((s) => pinnedIds.includes(s.recordId));
  const payloadPct = Math.min(100, Math.round((filters.weightKg / activeEquipment.payloadKg) * 100));

  const compatibleIncoterms = selectedRecord
    ? INCOTERMS.filter((i) => i.compatibleModes.includes(selectedRecord.transportMode))
    : INCOTERMS;

  return (
    <div className="min-h-screen bg-[#f6f3ec] pb-24 text-[#14221f]">
      {/* Editorial Masthead */}
      <header className="border-b border-[#d6cfc2] bg-[#faf8f3]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div>
            <div className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#c85a28]">
              <span>Archipelago Freight Atlas</span>
              <span>·</span>
              <span>Indonesia LPI {COUNTRY_LPI.overall.toFixed(1)} ({COUNTRY_LPI.year})</span>
            </div>
            <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-[#14221f]">
              Domestic Cargo Tariff &amp; 3D Load Planner
            </h1>
          </div>

          {/* Live State Summary Pill */}
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#d6cfc2] bg-[#f6f3ec] px-4 py-2.5 text-xs">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#64706c]">Origin Scope</div>
              <div className="font-mono font-bold">{filters.originUnlocode || 'ALL (4 HUBS)'}</div>
            </div>
            <div className="h-7 w-px bg-[#d6cfc2]" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#64706c]">Cargo Weight</div>
              <div className="font-mono font-bold text-[#c85a28]">{filters.weightKg} kg</div>
            </div>
            <div className="h-7 w-px bg-[#d6cfc2]" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#64706c]">Matched Records</div>
              <div className="font-mono font-bold">{shipments.length} routes</div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Split Stage */}
      <main className="mx-auto grid max-w-[1440px] grid-cols-1 gap-8 px-6 py-7 lg:grid-cols-12">
        {/* LEFT COLUMN (7 cols): Filters + Comparison Strip + Scannable Editorial Table */}
        <section className="space-y-6 lg:col-span-7">
          {/* Editorial Filter Ribbon */}
          <div className="rounded-2xl border border-[#d6cfc2] bg-[#faf8f3] p-4 shadow-sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="relative sm:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64706c]" />
                <input
                  type="text"
                  value={filters.destinationQuery}
                  onChange={(e) => setFilters((f) => ({ ...f, destinationQuery: e.target.value }))}
                  placeholder="Destination city, route, or carrier..."
                  className="w-full rounded-xl border border-[#d6cfc2] bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#c85a28]"
                />
              </div>

              <select
                value={filters.originUnlocode}
                onChange={(e) => setFilters((f) => ({ ...f, originUnlocode: e.target.value }))}
                className="rounded-xl border border-[#d6cfc2] bg-white px-3 py-2 text-sm outline-none focus:border-[#c85a28]"
              >
                <option value="">All Origin Hubs</option>
                {ORIGIN_HUBS.map((o) => (
                  <option key={o.originUnlocode} value={o.originUnlocode}>
                    {o.originCity} ({o.originUnlocode})
                  </option>
                ))}
              </select>

              <select
                value={filters.transportMode}
                onChange={(e) => setFilters((f) => ({ ...f, transportMode: e.target.value }))}
                className="rounded-xl border border-[#d6cfc2] bg-white px-3 py-2 text-sm outline-none focus:border-[#c85a28]"
              >
                <option value="">All Modes</option>
                {TRANSPORT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#e8e2d6] pt-3">
              <div className="flex flex-1 items-center gap-3">
                <Scale className="h-4 w-4 text-[#c85a28]" />
                <span className="text-xs font-semibold uppercase tracking-wider text-[#64706c]">
                  Weight
                </span>
                <input
                  type="range"
                  min={20}
                  max={25000}
                  step={50}
                  value={filters.weightKg}
                  onChange={(e) => setFilters((f) => ({ ...f, weightKg: Number(e.target.value) }))}
                  className="h-1.5 flex-1 cursor-pointer accent-[#c85a28]"
                />
                <span className="w-24 text-right font-mono text-sm font-bold text-[#14221f]">
                  {filters.weightKg.toLocaleString('id-ID')} kg
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {(['cheapest', 'fastest'] as const).map((sortKey) => (
                  <button
                    key={sortKey}
                    onClick={() => setFilters((f) => ({ ...f, sortBy: sortKey }))}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                      filters.sortBy === sortKey
                        ? 'bg-[#14221f] text-[#faf8f3]'
                        : 'bg-[#ebe6dc] text-[#4b5753] hover:bg-[#ded8cc]'
                    }`}
                  >
                    {sortKey}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Side-by-Side Pinned Comparison Matrix */}
          {pinnedRecords.length > 0 && (
            <div className="rounded-2xl border border-[#c85a28]/40 bg-[#fffaf2] p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#c85a28]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Side-by-Side Route Comparison ({pinnedRecords.length}/3 pinned)
                </div>
                <button
                  onClick={() => setPinnedIds([])}
                  className="text-[11px] font-medium text-[#64706c] hover:text-[#14221f]"
                >
                  Clear pins
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {pinnedRecords.map((rec) => {
                  const est = computeTariffEstimate(rec, filters.weightKg);
                  const carrier = getCarrierById(rec.carrierId);
                  const origin = getOriginHubByCode(rec.originUnlocode);
                  return (
                    <div
                      key={rec.recordId}
                      className="relative rounded-xl border border-[#e3d9c8] bg-white p-3.5 shadow-xs"
                    >
                      <button
                        onClick={() => togglePin(rec.recordId)}
                        className="absolute right-2.5 top-2.5 text-[#8a9490] hover:text-[#14221f]"
                        aria-label="Unpin route"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                      <div className="font-mono text-[10px] text-[#64706c]">{rec.recordId}</div>
                      <div className="mt-0.5 flex items-center gap-1 text-sm font-bold">
                        <span>{origin?.originCity}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#c85a28]" />
                        <span>{rec.destinationCityRaw}</span>
                      </div>
                      <div className="text-xs text-[#55615d]">{carrier?.carrierBrand}</div>
                      <div className="mt-2.5 border-t border-[#efeae0] pt-2">
                        <div className="font-mono text-base font-extrabold text-[#14221f]">
                          {formatIdr(est.totalEstimateIdr)}
                        </div>
                        <div className="mt-0.5 flex justify-between text-[11px] text-[#64706c]">
                          <span>{rec.leadTimeRaw}</span>
                          <span>Min {rec.minWeightKg} kg</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Editorial Shipment Records Ledger */}
          <div className="overflow-hidden rounded-2xl border border-[#d6cfc2] bg-[#faf8f3]">
            <div className="flex items-center justify-between border-b border-[#d6cfc2] px-4 py-3">
              <h2 className="font-serif text-lg font-bold">Shipment Records Ledger</h2>
              <span className="text-xs text-[#64706c]">Click row to inspect · Pin to compare</span>
            </div>
            <div className="max-h-[540px] divide-y divide-[#e8e2d6] overflow-y-auto">
              {shipments.map((rec) => {
                const est = computeTariffEstimate(rec, filters.weightKg);
                const carrier = getCarrierById(rec.carrierId);
                const origin = getOriginHubByCode(rec.originUnlocode);
                const isSelected = selectedRecord?.recordId === rec.recordId;
                const isPinned = pinnedIds.includes(rec.recordId);

                return (
                  <div
                    key={rec.recordId}
                    onClick={() => {
                      onSelectRecord(rec);
                      // Automatically pick a matching Equipment Spec for the 3D Cargo Lab!
                      const matchSpec = EQUIPMENT_SPECS.find((eq) =>
                        eq.compatibleModes.includes(rec.transportMode),
                      );
                      if (matchSpec) setSelectedSpecId(matchSpec.specId);
                    }}
                    className={`flex cursor-pointer items-center justify-between gap-4 px-4 py-3.5 transition ${
                      isSelected ? 'bg-[#efe8da]' : 'hover:bg-[#f2ede3]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-[#c85a28]">
                          {origin?.originUnlocode}
                        </span>
                        <span className="font-semibold text-[#14221f]">
                          {origin?.originCity} → {rec.destinationCityRaw}
                        </span>
                        <span className="rounded-full border border-[#d6cfc2] bg-white px-2 py-0.5 text-[10px] font-medium text-[#4b5753]">
                          {rec.transportMode}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5f6b67]">
                        <span>{carrier?.carrierBrand}</span>
                        <span>·</span>
                        <span>{rec.serviceTier}</span>
                        <span>·</span>
                        <span className="font-mono text-[11px]">{rec.leadTimeRaw}</span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-mono text-sm font-bold text-[#14221f]">
                        {formatIdr(est.totalEstimateIdr)}
                      </div>
                      <div className="font-mono text-[11px] text-[#64706c]">
                        {formatIdr(rec.tariffIdrParsed)}/kg · min {rec.minWeightKg} kg
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePin(rec.recordId);
                      }}
                      className={`rounded-lg border p-2 transition ${
                        isPinned
                          ? 'border-[#c85a28] bg-[#c85a28] text-white'
                          : 'border-[#d6cfc2] bg-white text-[#64706c] hover:border-[#14221f] hover:text-[#14221f]'
                      }`}
                      title={isPinned ? 'Unpin from comparison' : 'Pin to compare'}
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN (5 cols): Sticky Interactive Three.js 3D Cargo Container / ULD Lab */}
        <aside className="space-y-5 lg:col-span-5">
          <div className="sticky top-5 space-y-5">
            <div className="overflow-hidden rounded-2xl border border-[#d6cfc2] bg-[#faf8f3] shadow-sm">
              <div className="flex items-center justify-between border-b border-[#d6cfc2] px-4 py-3">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#c85a28]">
                    <Box className="h-3.5 w-3.5" />
                    3D Equipment &amp; Load Visualizer
                  </div>
                  <h2 className="font-serif text-lg font-bold text-[#14221f]">
                    {activeEquipment.equipmentType}
                  </h2>
                </div>
                <button
                  onClick={() => setXrayMode((v) => !v)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    xrayMode
                      ? 'border-[#14221f] bg-[#14221f] text-white'
                      : 'border-[#d6cfc2] bg-white text-[#14221f]'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  {xrayMode ? 'X-Ray On' : 'Solid Hull'}
                </button>
              </div>

              {/* Three.js 3D Container Canvas */}
              <div className="relative h-[300px] w-full bg-[#efeae0]">
                <ThreeCargoLabScene
                  equipment={activeEquipment}
                  weightKg={filters.weightKg}
                  xrayMode={xrayMode}
                />
                <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-[#faf8f3]/90 px-2.5 py-1 font-mono text-[11px] text-[#14221f] shadow-xs backdrop-blur-xs">
                  {activeEquipment.dimensions} · {activeEquipment.capacityM3} m³
                </div>
                <div className="pointer-events-none absolute bottom-3 right-3 rounded-lg bg-[#14221f]/90 px-2.5 py-1 font-mono text-[11px] font-bold text-[#faf8f3]">
                  Payload {payloadPct}%
                </div>
              </div>

              {/* Equipment Spec Switcher */}
              <div className="space-y-3 p-4">
                <div className="flex flex-wrap gap-1.5">
                  {EQUIPMENT_SPECS.map((spec) => (
                    <button
                      key={spec.specId}
                      onClick={() => setSelectedSpecId(spec.specId)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                        activeEquipment.specId === spec.specId
                          ? 'border-[#c85a28] bg-[#c85a28] text-white'
                          : 'border-[#d6cfc2] bg-white text-[#4b5753] hover:border-[#14221f]'
                      }`}
                    >
                      {spec.equipmentType.replace(' Dry Container', '').replace(' Air ULD', '')}
                    </button>
                  ))}
                </div>

                {/* Spec Telemetry Grid */}
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#e3d9c8] bg-white p-3 text-center">
                  <div>
                    <div className="text-[10px] uppercase text-[#64706c]">Tare</div>
                    <div className="font-mono text-xs font-bold">
                      {activeEquipment.tareKg.toLocaleString('id-ID')} kg
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-[#64706c]">Max Payload</div>
                    <div className="font-mono text-xs font-bold text-[#c85a28]">
                      {activeEquipment.payloadKg.toLocaleString('id-ID')} kg
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-[#64706c]">Volume</div>
                    <div className="font-mono text-xs font-bold">{activeEquipment.capacityM3} m³</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Incoterms Responsibility Matrix & Cold-Chain Guide */}
            <div className="rounded-2xl border border-[#d6cfc2] bg-[#faf8f3] p-4 shadow-sm">
              <h3 className="font-serif text-base font-bold text-[#14221f]">
                Incoterms &amp; Cold-Chain Reference
              </h3>
              <p className="mt-0.5 text-xs text-[#64706c]">
                Standards for{' '}
                <span className="font-semibold text-[#14221f]">
                  {selectedRecord?.transportMode ?? 'All Transport Modes'}
                </span>
              </p>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="border-b border-[#d6cfc2] text-[#64706c]">
                      <th className="py-1.5">Code</th>
                      <th className="py-1.5">Export</th>
                      <th className="py-1.5">Carriage</th>
                      <th className="py-1.5">Import</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ebe6dc]">
                    {compatibleIncoterms.map((ic) => (
                      <tr key={ic.incotermCode}>
                        <td className="py-1.5 font-mono font-bold text-[#c85a28]">
                          {ic.incotermCode}
                        </td>
                        <td className="py-1.5">{ic.exportResponsibility}</td>
                        <td className="py-1.5">{ic.mainCarriageResponsibility}</td>
                        <td className="py-1.5">{ic.importResponsibility}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#e3d9c8] pt-3">
                {COLD_CHAIN_COMMODITIES.slice(0, 4).map((cc) => (
                  <div key={cc.commodityId} className="rounded-lg border border-[#e3d9c8] bg-white p-2 text-[11px]">
                    <div className="flex items-center gap-1 font-semibold text-[#14221f]">
                      <Snowflake className="h-3 w-3 text-sky-600" />
                      {cc.commodityName}
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#64706c]">{cc.tempRange}</div>
                    <div className="text-[10px] text-[#64706c]">Shelf: {cc.shelfLife}</div>
                  </div>
                ))}
              </div>

              {/* Carrier count footer */}
              <div className="mt-3 flex items-center justify-between border-t border-[#e3d9c8] pt-2.5 text-[11px] text-[#64706c]">
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                  {CARRIERS.length} verified Carriers indexed
                </span>
                <span className="font-mono">Drag 3D container to inspect</span>
              </div>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
