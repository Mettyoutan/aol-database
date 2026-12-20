'use client';

import React, { useState } from 'react';
import {
  Activity,
  Anchor,
  ArrowUpRight,
  Building2,
  Database,
  Filter,
  GitBranch,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Warehouse as WarehouseIcon,
} from 'lucide-react';
import ThreeNetworkGraphScene from './ThreeNetworkGraphScene';
import {
  ALLIANCE_PARTNERS,
  CARRIERS,
  COUNTRY_LPI,
  HUB_NODES,
  ORIGIN_HUBS,
  TRANSPORT_MODES,
  WAREHOUSES,
  computeTariffEstimate,
  formatIdr,
  getCarrierById,
  getModeColor,
  getOriginHubByCode,
  type PrototypeFilterState,
  type ShipmentRecord,
  type TransportMode,
} from '@/data/prototypeData';

interface VariantCProps {
  filters: PrototypeFilterState;
  setFilters: React.Dispatch<React.SetStateAction<PrototypeFilterState>>;
  shipments: ShipmentRecord[];
  allRecordsCount: number;
  selectedRecord: ShipmentRecord | null;
  onSelectRecord: (record: ShipmentRecord) => void;
  onAddStubRecord: (record: ShipmentRecord) => void;
  onDeleteStubRecord: (recordId: string) => void;
}

export const VARIANT_C_NAME = 'Swiss Dispatch & 3D Topology';

type WorkspaceModule = 'dispatch' | 'infrastructure' | 'admin';

const WEIGHT_PRESETS = [30, 100, 250, 500, 1000, 5000];

export default function VariantCDispatch({
  filters,
  setFilters,
  shipments,
  allRecordsCount,
  selectedRecord,
  onSelectRecord,
  onAddStubRecord,
  onDeleteStubRecord,
}: VariantCProps) {
  const [activeModule, setActiveModule] = useState<WorkspaceModule>('dispatch');
  const [highlightMode, setHighlightMode] = useState<'all' | 'selected'>('all');

  // In-memory Admin CRUD stub form state
  const [draftOrigin, setDraftOrigin] = useState<'IDJKT' | 'IDBDO' | 'IDSUB' | 'IDMLG'>('IDJKT');
  const [draftCarrier, setDraftCarrier] = useState<string>('C01');
  const [draftDestCity, setDraftDestCity] = useState<string>('Makassar');
  const [draftMode, setDraftMode] = useState<TransportMode>('Laut');
  const [draftTariff, setDraftTariff] = useState<number>(4500);
  const [draftMinKg, setDraftMinKg] = useState<number>(100);
  const [draftLeadTime, setDraftLeadTime] = useState<string>('4-6 HARI');
  const [adminToast, setAdminToast] = useState<string | null>(null);

  const handleCreateStub = (e: React.FormEvent) => {
    e.preventDefault();
    const matchedHub =
      HUB_NODES.find((h) => h.city.toLowerCase() === draftDestCity.trim().toLowerCase()) ??
      HUB_NODES.find((h) => h.id === 'HUB-UPG')!;
    const originObj = getOriginHubByCode(draftOrigin);
    const id = `LOG-STUB-${Math.floor(100 + Math.random() * 900)}`;

    const newRec: ShipmentRecord = {
      recordId: id,
      carrierId: draftCarrier,
      routeId: `R-STUB-${Math.floor(10 + Math.random() * 89)}`,
      routeTitle: `${originObj?.originCity ?? draftOrigin} – ${draftDestCity.trim()} Prototype Corridor`,
      originUnlocode: draftOrigin,
      destinationCityRaw: draftDestCity.trim() || 'Makassar',
      destinationHubId: matchedHub.id,
      transportMode: draftMode,
      serviceTier: 'Prototype Stub Entry',
      tariffIdrParsed: Math.max(500, draftTariff),
      minWeightKg: Math.max(1, draftMinKg),
      leadTimeRaw: draftLeadTime.trim() || '3-5 HARI',
      routeNotes: 'IN-MEMORY PROTOTYPE STUB (NOT PERSISTED)',
    };

    onAddStubRecord(newRec);
    onSelectRecord(newRec);
    setAdminToast(`Added ${id} to in-memory state. Switch to Dispatch to view in 3D Topology.`);
  };

  const activeEstimate = selectedRecord
    ? computeTariffEstimate(selectedRecord, filters.weightKg)
    : null;
  const activeCarrier = selectedRecord ? getCarrierById(selectedRecord.carrierId) : null;
  const activeOrigin = selectedRecord ? getOriginHubByCode(selectedRecord.originUnlocode) : null;

  return (
    <div className="flex min-h-screen bg-[#f4f4f5] pb-20 text-zinc-950">
      {/* LEFT SLIM INDUSTRIAL MODULE RAIL */}
      <nav className="sticky top-0 flex h-screen w-16 shrink-0 flex-col items-center justify-between border-r border-zinc-800 bg-zinc-950 py-5 text-zinc-400">
        <div className="flex flex-col items-center gap-5">
          <div className="flex h-10 w-10 items-center justify-center bg-lime-400 font-mono text-sm font-black text-zinc-950">
            NF
          </div>

          <button
            onClick={() => setActiveModule('dispatch')}
            className={`group flex flex-col items-center gap-1 p-2 transition ${
              activeModule === 'dispatch' ? 'text-lime-400' : 'hover:text-white'
            }`}
            title="Dispatch & 3D Topology"
          >
            <GitBranch className="h-5 w-5" />
            <span className="font-mono text-[9px] uppercase">Graph</span>
          </button>

          <button
            onClick={() => setActiveModule('infrastructure')}
            className={`group flex flex-col items-center gap-1 p-2 transition ${
              activeModule === 'infrastructure' ? 'text-lime-400' : 'hover:text-white'
            }`}
            title="Hub Infrastructure & Warehouses"
          >
            <Anchor className="h-5 w-5" />
            <span className="font-mono text-[9px] uppercase">Hubs</span>
          </button>

          <button
            onClick={() => setActiveModule('admin')}
            className={`group flex flex-col items-center gap-1 p-2 transition ${
              activeModule === 'admin' ? 'text-lime-400' : 'hover:text-white'
            }`}
            title="Admin CRUD Sandbox (In-Memory)"
          >
            <Database className="h-5 w-5" />
            <span className="font-mono text-[9px] uppercase">Admin</span>
          </button>
        </div>

        <div className="flex flex-col items-center gap-1 font-mono text-[9px] text-zinc-500">
          <Activity className="h-4 w-4 text-lime-400" />
          <span>{allRecordsCount}</span>
        </div>
      </nav>

      {/* MAIN CONTENT SHELL */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* TOP SWISS COMMAND STRIP */}
        <header className="border-b border-zinc-300 bg-white px-5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h1 className="font-mono text-sm font-black uppercase tracking-wider text-zinc-950">
                NUSANTARA FREIGHT // DISPATCH STUDIO
              </h1>
              <span className="border border-zinc-900 bg-zinc-950 px-2 py-0.5 font-mono text-[10px] font-bold text-lime-400">
                {activeModule.toUpperCase()}
              </span>
              <span className="hidden font-mono text-[11px] text-zinc-500 sm:inline">
                MATCHED: {shipments.length} / {allRecordsCount} RECORDS
              </span>
            </div>

            {/* Instant Weight Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 font-mono text-[10px] font-bold uppercase text-zinc-500">
                WEIGHT (KG):
              </span>
              {WEIGHT_PRESETS.map((kg) => (
                <button
                  key={kg}
                  onClick={() => setFilters((f) => ({ ...f, weightKg: kg }))}
                  className={`border px-2 py-1 font-mono text-[11px] font-bold transition ${
                    filters.weightKg === kg
                      ? 'border-zinc-950 bg-zinc-950 text-lime-400'
                      : 'border-zinc-300 bg-zinc-50 text-zinc-700 hover:border-zinc-950'
                  }`}
                >
                  {kg >= 1000 ? `${kg / 1000}T` : kg}
                </button>
              ))}
              <input
                type="number"
                min={1}
                value={filters.weightKg}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, weightKg: Math.max(1, Number(e.target.value) || 1) }))
                }
                className="w-20 border border-zinc-400 bg-white px-2 py-1 font-mono text-xs font-bold outline-none focus:border-blue-600"
              />
            </div>
          </div>

          {/* Filter Strip */}
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-200 pt-2.5">
            <div className="flex items-center gap-1">
              <Filter className="h-3.5 w-3.5 text-zinc-500" />
              <button
                onClick={() => setFilters((f) => ({ ...f, originUnlocode: '' }))}
                className={`border px-2.5 py-1 font-mono text-[11px] font-bold ${
                  filters.originUnlocode === ''
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-zinc-300 bg-white text-zinc-700 hover:border-zinc-900'
                }`}
              >
                ALL HUBS
              </button>
              {ORIGIN_HUBS.map((oh) => (
                <button
                  key={oh.originUnlocode}
                  onClick={() =>
                    setFilters((f) => ({
                      ...f,
                      originUnlocode: f.originUnlocode === oh.originUnlocode ? '' : oh.originUnlocode,
                    }))
                  }
                  className={`border px-2.5 py-1 font-mono text-[11px] font-bold ${
                    filters.originUnlocode === oh.originUnlocode
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-zinc-300 bg-white text-zinc-700 hover:border-zinc-900'
                  }`}
                >
                  {oh.originUnlocode}
                </button>
              ))}
            </div>

            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-400" />
              <input
                type="text"
                value={filters.destinationQuery}
                onChange={(e) => setFilters((f) => ({ ...f, destinationQuery: e.target.value }))}
                placeholder="Filter destination, route, carrier..."
                className="w-full border border-zinc-300 bg-zinc-50 py-1 pl-8 pr-3 font-mono text-xs outline-none focus:border-zinc-950 focus:bg-white"
              />
            </div>

            <select
              value={filters.carrierId}
              onChange={(e) => setFilters((f) => ({ ...f, carrierId: e.target.value }))}
              className="border border-zinc-300 bg-white px-2.5 py-1 font-mono text-xs outline-none focus:border-zinc-950"
            >
              <option value="">ALL CARRIERS</option>
              {CARRIERS.map((c) => (
                <option key={c.carrierId} value={c.carrierId}>
                  {c.carrierBrand}
                </option>
              ))}
            </select>

            <select
              value={filters.transportMode}
              onChange={(e) => setFilters((f) => ({ ...f, transportMode: e.target.value }))}
              className="border border-zinc-300 bg-white px-2.5 py-1 font-mono text-xs outline-none focus:border-zinc-950"
            >
              <option value="">ALL MODES</option>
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
              className="border border-zinc-950 bg-lime-400 px-3 py-1 font-mono text-[11px] font-black uppercase text-zinc-950 hover:bg-lime-300"
            >
              SORT: {filters.sortBy}
            </button>
          </div>
        </header>

        {/* MODULE 1: DISPATCH & 3D RELATIONAL TOPOLOGY */}
        {activeModule === 'dispatch' && (
          <div className="flex flex-1 flex-col">
            {/* Upper Split: 3D Relational Graph (8 cols) + Active Tariff Spec Sheet (4 cols) */}
            <div className="grid grid-cols-1 border-b border-zinc-300 lg:grid-cols-12">
              <div className="relative h-[430px] border-b border-zinc-800 bg-zinc-950 lg:col-span-8 lg:border-b-0 lg:border-r">
                <ThreeNetworkGraphScene
                  shipments={shipments}
                  selectedRecord={selectedRecord}
                  onSelectOrigin={(code) =>
                    setFilters((f) => ({
                      ...f,
                      originUnlocode: f.originUnlocode === code ? '' : code,
                    }))
                  }
                  onSelectCarrier={(cid) =>
                    setFilters((f) => ({
                      ...f,
                      carrierId: f.carrierId === cid ? '' : cid,
                    }))
                  }
                  onSelectDestination={(city) =>
                    setFilters((f) => ({
                      ...f,
                      destinationQuery:
                        f.destinationQuery.toLowerCase() === city.toLowerCase() ? '' : city,
                    }))
                  }
                  highlightMode={highlightMode}
                />

                {/* Top-left 3D Topology Controls */}
                <div className="absolute left-3 top-3 flex items-center gap-1.5">
                  <button
                    onClick={() => setHighlightMode('all')}
                    className={`border px-2.5 py-1 font-mono text-[10px] font-bold uppercase ${
                      highlightMode === 'all'
                        ? 'border-lime-400 bg-lime-400 text-zinc-950'
                        : 'border-zinc-700 bg-zinc-950/90 text-zinc-300 hover:border-zinc-500'
                    }`}
                  >
                    All Corridors
                  </button>
                  <button
                    onClick={() => setHighlightMode('selected')}
                    className={`border px-2.5 py-1 font-mono text-[10px] font-bold uppercase ${
                      highlightMode === 'selected'
                        ? 'border-lime-400 bg-lime-400 text-zinc-950'
                        : 'border-zinc-700 bg-zinc-950/90 text-zinc-300 hover:border-zinc-500'
                    }`}
                  >
                    Isolate Active Path
                  </button>
                </div>
              </div>

              {/* Right Active Tariff Spec Panel */}
              <div className="flex flex-col justify-between bg-white p-5 lg:col-span-4">
                {selectedRecord && activeEstimate ? (
                  <div className="space-y-4">
                    <div className="flex items-start justify-between border-b border-zinc-200 pb-3">
                      <div>
                        <div className="font-mono text-[11px] font-bold text-blue-600">
                          {selectedRecord.recordId} // {selectedRecord.routeId}
                        </div>
                        <h2 className="mt-1 text-xl font-black tracking-tight text-zinc-950">
                          {activeOrigin?.originCity} → {selectedRecord.destinationCityRaw}
                        </h2>
                        <p className="text-xs text-zinc-500">{selectedRecord.routeTitle}</p>
                      </div>
                      <span
                        className="px-2 py-1 font-mono text-[10px] font-bold text-white"
                        style={{ backgroundColor: getModeColor(selectedRecord.transportMode) }}
                      >
                        {selectedRecord.transportMode}
                      </span>
                    </div>

                    {/* Tariff Calculation Formula Box */}
                    <div className="border-2 border-zinc-950 bg-zinc-950 p-4 text-white">
                      <div className="flex items-center justify-between font-mono text-[10px] uppercase text-zinc-400">
                        <span>Tariff Estimate</span>
                        <span>Lead Time: {selectedRecord.leadTimeRaw}</span>
                      </div>
                      <div className="mt-1 font-mono text-3xl font-black text-lime-400">
                        {formatIdr(activeEstimate.totalEstimateIdr)}
                      </div>
                      <div className="mt-2 border-t border-zinc-800 pt-2 font-mono text-[11px] text-zinc-300">
                        {formatIdr(selectedRecord.tariffIdrParsed)}/kg ×{' '}
                        {activeEstimate.chargeableWeightKg} kg
                        {activeEstimate.minWeightApplied && (
                          <span className="ml-2 bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-zinc-950">
                            MIN {selectedRecord.minWeightKg} KG APPLIED
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Key-Value Technical Grid */}
                    <dl className="grid grid-cols-2 gap-2 font-mono text-xs">
                      <div className="border border-zinc-200 bg-zinc-50 p-2.5">
                        <dt className="text-[10px] uppercase text-zinc-500">Carrier</dt>
                        <dd className="mt-0.5 font-bold text-zinc-950">
                          {activeCarrier?.carrierBrand}
                        </dd>
                      </div>
                      <div className="border border-zinc-200 bg-zinc-50 p-2.5">
                        <dt className="text-[10px] uppercase text-zinc-500">Origin Hub</dt>
                        <dd className="mt-0.5 font-bold text-zinc-950">
                          {activeOrigin?.originUnlocode} · {activeOrigin?.originCity}
                        </dd>
                      </div>
                      <div className="col-span-2 border border-zinc-200 bg-zinc-50 p-2.5">
                        <dt className="text-[10px] uppercase text-zinc-500">Route Notes</dt>
                        <dd className="mt-0.5 text-[11px] text-zinc-700">
                          {selectedRecord.routeNotes}
                        </dd>
                      </div>
                    </dl>
                  </div>
                ) : (
                  <div className="flex h-full items-center justify-center font-mono text-xs text-zinc-500">
                    SELECT A SHIPMENT RECORD BELOW
                  </div>
                )}

                <div className="mt-4 flex items-center justify-between border-t border-zinc-200 pt-3 font-mono text-[11px]">
                  <span className="text-zinc-500">INDONESIA LPI ({COUNTRY_LPI.year})</span>
                  <span className="font-bold text-zinc-950">
                    {COUNTRY_LPI.overall.toFixed(1)} / 5.0 (TIMELINESS {COUNTRY_LPI.timeliness})
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Horizontal Dispatch Tape */}
            <section className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-mono text-xs font-black uppercase tracking-wider text-zinc-700">
                  DISPATCH QUEUE ({shipments.length} MATCHED SHIPMENT RECORDS)
                </h3>
                <span className="font-mono text-[11px] text-zinc-500">
                  CLICK CARD TO ISOLATE PATH IN 3D TOPOLOGY
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {shipments.map((rec) => {
                  const est = computeTariffEstimate(rec, filters.weightKg);
                  const carrier = getCarrierById(rec.carrierId);
                  const origin = getOriginHubByCode(rec.originUnlocode);
                  const isSelected = selectedRecord?.recordId === rec.recordId;

                  return (
                    <button
                      key={rec.recordId}
                      onClick={() => onSelectRecord(rec)}
                      className={`group flex flex-col justify-between border p-3.5 text-left transition ${
                        isSelected
                          ? 'border-2 border-zinc-950 bg-lime-50 shadow-[4px_4px_0px_#09090b]'
                          : 'border-zinc-300 bg-white hover:border-zinc-950'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between font-mono text-[10px]">
                          <span className="font-bold text-blue-600">{rec.recordId}</span>
                          <span className="text-zinc-500">{rec.leadTimeRaw}</span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-sm font-black text-zinc-950">
                          <span>
                            {origin?.originUnlocode} → {rec.destinationCityRaw}
                          </span>
                          <ArrowUpRight className="h-4 w-4 text-zinc-400 group-hover:text-zinc-950" />
                        </div>
                        <div className="mt-0.5 text-xs text-zinc-600">{carrier?.carrierBrand}</div>
                      </div>

                      <div className="mt-3 flex items-end justify-between border-t border-zinc-200 pt-2">
                        <span
                          className="px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-white"
                          style={{ backgroundColor: getModeColor(rec.transportMode) }}
                        >
                          {rec.transportMode}
                        </span>
                        <div className="text-right font-mono">
                          <div className="text-sm font-black text-zinc-950">
                            {formatIdr(est.totalEstimateIdr)}
                          </div>
                          <div className="text-[10px] text-zinc-500">
                            {formatIdr(rec.tariffIdrParsed)}/kg
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* MODULE 2: HUB INFRASTRUCTURE, WAREHOUSES & ALLIANCES */}
        {activeModule === 'infrastructure' && (
          <div className="space-y-6 p-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {ORIGIN_HUBS.map((oh) => (
                <div key={oh.originUnlocode} className="border border-zinc-900 bg-white p-4">
                  <div className="flex items-start justify-between border-b border-zinc-200 pb-3">
                    <div>
                      <span className="bg-zinc-950 px-2 py-0.5 font-mono text-[10px] font-bold text-lime-400">
                        {oh.originUnlocode}
                      </span>
                      <h2 className="mt-1.5 text-lg font-black">{oh.hubName}</h2>
                      <p className="text-xs text-zinc-500">{oh.hubOperator}</p>
                    </div>
                    <span className="font-mono text-[11px] text-zinc-500">
                      {oh.lat.toFixed(3)}, {oh.lng.toFixed(3)}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <div className="mb-1.5 font-mono text-[10px] font-bold uppercase text-zinc-500">
                        Hub Berths ({oh.berths.length})
                      </div>
                      <div className="space-y-1.5">
                        {oh.berths.map((b) => (
                          <div key={b.berthId} className="border border-zinc-200 bg-zinc-50 p-2 text-xs">
                            <div className="font-bold">{b.terminalName}</div>
                            <div className="font-mono text-[10px] text-zinc-600">
                              {b.quantity} · {b.lengthMeters} · {b.draftMeters}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 font-mono text-[10px] font-bold uppercase text-zinc-500">
                        Hub Facilities ({oh.facilities.length})
                      </div>
                      <div className="space-y-1.5">
                        {oh.facilities.map((f) => (
                          <div key={f.facilityId} className="border border-zinc-200 bg-zinc-50 p-2 text-xs">
                            <div className="font-bold">{f.facilityName}</div>
                            <div className="text-[11px] text-zinc-600">{f.specification}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Warehouses & Global Alliance Partners */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="border border-zinc-300 bg-white p-4 lg:col-span-2">
                <div className="mb-3 flex items-center gap-2 font-mono text-xs font-black uppercase">
                  <WarehouseIcon className="h-4 w-4 text-blue-600" />
                  Linked Warehouses Directory ({WAREHOUSES.length} sampled)
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {WAREHOUSES.map((w) => (
                    <div key={w.warehouseId} className="border border-zinc-200 bg-zinc-50 p-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold">{w.warehouseName}</span>
                        <span className="bg-zinc-900 px-1.5 py-0.5 font-mono text-[9px] text-white">
                          {w.city}
                        </span>
                      </div>
                      <div className="mt-1 font-mono text-[10px] text-blue-700">{w.warehouseType}</div>
                      <div className="text-[11px] text-zinc-600">{w.capacityNote}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border border-zinc-300 bg-white p-4">
                <div className="mb-3 flex items-center gap-2 font-mono text-xs font-black uppercase">
                  <Building2 className="h-4 w-4 text-blue-600" />
                  Global Alliance Partners
                </div>
                <div className="space-y-2.5">
                  {ALLIANCE_PARTNERS.map((ap) => (
                    <div key={ap.partnerId} className="border border-zinc-200 bg-zinc-50 p-3">
                      <div className="text-sm font-black">{ap.partnerName}</div>
                      <div className="font-mono text-[11px] text-zinc-500">{ap.country}</div>
                      <div className="mt-2 flex justify-between border-t border-zinc-200 pt-1.5 font-mono text-xs font-bold">
                        <span>{ap.teu.toLocaleString('id-ID')} TEU</span>
                        <span className="text-blue-600">{ap.ships} Ships</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODULE 3: ADMIN CRUD SANDBOX (IN-MEMORY STUB) */}
        {activeModule === 'admin' && (
          <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-12">
            <div className="border-2 border-zinc-950 bg-white p-5 lg:col-span-5">
              <div className="flex items-center gap-2 bg-amber-300 px-3 py-2 font-mono text-[11px] font-bold text-zinc-950">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                PROTOTYPE STUB: Mutations stay in browser memory only (no MySQL writes).
              </div>

              <h2 className="mt-4 font-mono text-sm font-black uppercase">
                Create Shipment Record (Stub)
              </h2>

              <form onSubmit={handleCreateStub} className="mt-4 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-[10px] font-bold uppercase text-zinc-500">
                      Origin Hub
                    </label>
                    <select
                      value={draftOrigin}
                      onChange={(e) =>
                        setDraftOrigin(e.target.value as 'IDJKT' | 'IDBDO' | 'IDSUB' | 'IDMLG')
                      }
                      className="mt-1 w-full border border-zinc-300 px-2.5 py-2 font-mono"
                    >
                      {ORIGIN_HUBS.map((o) => (
                        <option key={o.originUnlocode} value={o.originUnlocode}>
                          {o.originUnlocode} ({o.originCity})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] font-bold uppercase text-zinc-500">
                      Carrier
                    </label>
                    <select
                      value={draftCarrier}
                      onChange={(e) => setDraftCarrier(e.target.value)}
                      className="mt-1 w-full border border-zinc-300 px-2.5 py-2 font-mono"
                    >
                      {CARRIERS.map((c) => (
                        <option key={c.carrierId} value={c.carrierId}>
                          {c.carrierBrand}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-[10px] font-bold uppercase text-zinc-500">
                      Destination City
                    </label>
                    <input
                      type="text"
                      value={draftDestCity}
                      onChange={(e) => setDraftDestCity(e.target.value)}
                      className="mt-1 w-full border border-zinc-300 px-2.5 py-2 font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] font-bold uppercase text-zinc-500">
                      Transport Mode
                    </label>
                    <select
                      value={draftMode}
                      onChange={(e) => setDraftMode(e.target.value as TransportMode)}
                      className="mt-1 w-full border border-zinc-300 px-2.5 py-2 font-mono"
                    >
                      {TRANSPORT_MODES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-mono text-[10px] font-bold uppercase text-zinc-500">
                      Tariff (IDR/kg)
                    </label>
                    <input
                      type="number"
                      value={draftTariff}
                      onChange={(e) => setDraftTariff(Number(e.target.value))}
                      className="mt-1 w-full border border-zinc-300 px-2.5 py-2 font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] font-bold uppercase text-zinc-500">
                      Min Weight (kg)
                    </label>
                    <input
                      type="number"
                      value={draftMinKg}
                      onChange={(e) => setDraftMinKg(Number(e.target.value))}
                      className="mt-1 w-full border border-zinc-300 px-2.5 py-2 font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] font-bold uppercase text-zinc-500">
                      Lead Time Raw
                    </label>
                    <input
                      type="text"
                      value={draftLeadTime}
                      onChange={(e) => setDraftLeadTime(e.target.value)}
                      className="mt-1 w-full border border-zinc-300 px-2.5 py-2 font-mono"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 border-2 border-zinc-950 bg-lime-400 py-2.5 font-mono text-xs font-black uppercase text-zinc-950 hover:bg-lime-300"
                >
                  <Plus className="h-4 w-4" />
                  Insert In-Memory Record
                </button>

                {adminToast && (
                  <p className="border border-emerald-600 bg-emerald-50 p-2.5 font-mono text-[11px] text-emerald-900">
                    {adminToast}
                  </p>
                )}
              </form>
            </div>

            <div className="border border-zinc-300 bg-white p-5 lg:col-span-7">
              <h2 className="font-mono text-sm font-black uppercase">
                Live In-Memory Shipment Records ({shipments.length} visible)
              </h2>
              <div className="mt-3 max-h-[460px] overflow-y-auto border border-zinc-200">
                <table className="w-full text-left font-mono text-xs">
                  <thead className="sticky top-0 bg-zinc-950 text-[10px] uppercase text-zinc-300">
                    <tr>
                      <th className="px-3 py-2">ID</th>
                      <th className="px-3 py-2">Corridor</th>
                      <th className="px-3 py-2">Mode</th>
                      <th className="px-3 py-2 text-right">Tariff/kg</th>
                      <th className="px-3 py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {shipments.map((rec) => (
                      <tr key={rec.recordId} className="hover:bg-zinc-50">
                        <td className="px-3 py-2 font-bold text-blue-600">{rec.recordId}</td>
                        <td className="px-3 py-2">
                          {rec.originUnlocode} → {rec.destinationCityRaw}
                        </td>
                        <td className="px-3 py-2 text-[11px]">{rec.transportMode}</td>
                        <td className="px-3 py-2 text-right font-bold">
                          {formatIdr(rec.tariffIdrParsed)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            onClick={() => onDeleteStubRecord(rec.recordId)}
                            className="inline-flex items-center gap-1 border border-red-300 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700 hover:bg-red-600 hover:text-white"
                          >
                            <Trash2 className="h-3 w-3" />
                            Del
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
