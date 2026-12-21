'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Anchor,
  ArrowUpRight,
  Compass,
  Database,
  Package,
  ShieldCheck,
  Ship,
  Snowflake,
  Warehouse as WarehouseIcon,
  X,
} from 'lucide-react';
import {
  COUNTRY_LPI,
  formatLeadTime,
  type AlliancePartner,
  type Carrier,
  type ColdChainCommodity,
  type EquipmentSpec,
  type Incoterm,
  type OriginHub,
  type ShipmentRecord,
  type Warehouse,
} from '@/lib/cargoData';

export interface RouteDetailsDrawerProps {
  open: boolean;
  onClose: () => void;
  record: ShipmentRecord;
  originHub: OriginHub;
  carrier: Carrier | null;
  alliances: AlliancePartner[];
  warehouses: {
    originWarehouses: Warehouse[];
    destinationWarehouses: Warehouse[];
  } | null;
  compatibleEquipment: EquipmentSpec[];
  compatibleIncoterms: Incoterm[];
  compatibleColdChain: ColdChainCommodity[];
  weightKg: number;
  distanceKm: number | null;
  dataSource: 'api' | 'snapshot';
}

export default function RouteDetailsDrawer({
  open,
  onClose,
  record,
  originHub,
  carrier,
  alliances,
  warehouses,
  compatibleEquipment,
  compatibleIncoterms,
  compatibleColdChain,
  weightKg,
  distanceKm,
  dataSource,
}: RouteDetailsDrawerProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      {/* Backdrop on mobile & tablet (< 1024px) */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className="absolute inset-0 z-40 bg-slate-900/25 backdrop-blur-[1px] lg:hidden"
      />
      <aside
        role="dialog"
        aria-modal="false"
        aria-label="Detail Infrastruktur dan Standar 21 Tabel"
        className="absolute bottom-3 right-3 top-3 z-40 flex w-[380px] max-w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white/98 shadow-[0_16px_40px_rgba(15,23,42,0.16)] backdrop-blur-md sm:bottom-4 sm:right-4 sm:top-4"
      >
        {/* Light SaaS White Drawer Header */}
        <div className="flex shrink-0 items-start justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3.5">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#183153]">Detail Rute &amp; Referensi 21 Tabel</h2>
            <p className="mt-0.5 truncate font-mono text-xs text-slate-600 tabular-nums">
              {record.recordId} · {record.routeId} · {record.transportMode}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-[#182534]"
            aria-label="Tutup panel detail"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Details Body */}
        <div className="flex-1 divide-y divide-slate-100 overflow-y-auto text-xs">
          {/* Distance & Transit Note */}
          <div className="bg-slate-50/70 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#183153]">
                {originHub.originCity} → {record.destinationCityRaw}
              </span>
              <span className="font-mono text-xs font-semibold text-[#183153] tabular-nums">
                {formatLeadTime(record.leadTimeRaw)}
                {distanceKm !== null ? ` · ~${distanceKm.toLocaleString('id-ID')} km` : ''}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Jarak koridor dihitung dengan rumus garis lurus antar hub (<em>Haversine</em>) sebagai
              acuan geografis; tarif dihitung dari tarif tetap per kg pada dataset.
            </p>
          </div>

          {/* Carrier & Global Alliance Partners */}
          {carrier && (
            <div className="p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#183153]">
                <Ship className="h-4 w-4 text-[#b34220]" aria-hidden="true" />
                Profil Carrier &amp; Aliansi Global
              </div>
              <p className="mt-1.5 text-xs font-semibold text-[#182534]">{carrier.carrierBrand}</p>
              <p className="text-xs text-slate-600">
                {carrier.carrierLegalName} · {carrier.carrierHqLocation}
              </p>
              {record.routeNotes && (
                <p className="mt-1 text-xs text-slate-600">{record.routeNotes}</p>
              )}
              <p className="mt-2 text-xs text-slate-600">
                <strong>TEU</strong> (<em>Twenty-foot Equivalent Unit</em>) menunjukkan kapasitas
                armada setara peti kemas 20 kaki milik mitra pelayaran global.
              </p>
              <div className="mt-2 space-y-1.5">
                {alliances.map((ap) => (
                  <div
                    key={ap.partnerId}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-[#182534]">{ap.partnerName}</span>
                    <span className="font-mono font-semibold text-[#0e7490] tabular-nums">
                      {(ap.teu / 1_000_000).toFixed(1)}M TEU
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Origin Hub Infrastructure */}
          <div className="p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#183153]">
              <Anchor className="h-4 w-4 text-[#0e7490]" aria-hidden="true" />
              Infrastruktur Hub Asal ({originHub.originUnlocode})
            </div>
            <p className="mt-1 text-xs font-semibold text-[#182534]">{originHub.hubName}</p>
            <p className="text-xs text-slate-600">{originHub.hubOperator}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              <strong>UN/LOCODE</strong> adalah kode lokasi dagang &amp; transportasi internasional
              resmi PBB. <strong>Draft</strong> adalah kedalaman air minimum dermaga agar kapal
              dapat bersandar aman.
            </p>
            <div className="mt-2.5 space-y-1.5">
              {originHub.berths.map((b) => (
                <div key={b.berthId} className="rounded-lg bg-slate-50 px-3 py-2">
                  <div className="font-semibold text-[#182534]">{b.terminalName}</div>
                  <div className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums">
                    {b.quantity} · {b.lengthMeters} · Draft {b.draftMeters}
                  </div>
                </div>
              ))}
              {originHub.facilities.map((f) => (
                <div
                  key={f.facilityId}
                  className="rounded-lg border border-slate-200/80 bg-white px-3 py-2"
                >
                  <div className="font-semibold text-[#182534]">{f.facilityName}</div>
                  <div className="mt-0.5 text-xs text-slate-600">{f.specification}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Split Warehouses: Gudang Asal & Gudang Tujuan */}
          {warehouses && (
            <div className="space-y-3 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#183153]">
                <WarehouseIcon className="h-4 w-4 text-[#1f7a4c]" aria-hidden="true" />
                Jaringan Gudang Terkait
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#183153]">
                  Gudang Asal ({originHub.originCity})
                </h3>
                {warehouses.originWarehouses.length === 0 ? (
                  <p className="mt-1 text-xs text-slate-600">
                    Belum ada data gudang asal terhubung untuk hub ini.
                  </p>
                ) : (
                  <div className="mt-1.5 space-y-1.5">
                    {warehouses.originWarehouses.map((wh) => (
                      <div key={wh.warehouseId} className="rounded-lg bg-slate-50 px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#182534]">{wh.warehouseName}</span>
                          <span className="shrink-0 rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-xs font-semibold text-[#183153]">
                            {wh.city}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-600">
                          {wh.warehouseType} · {wh.capacityNote}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#183153]">
                  Gudang Tujuan ({record.destinationCityRaw})
                </h3>
                {warehouses.destinationWarehouses.length === 0 ? (
                  <p className="mt-1 text-xs text-slate-600">
                    Belum ada catatan gudang khusus di {record.destinationCityRaw} pada snapshot
                    dataset ini.
                  </p>
                ) : (
                  <div className="mt-1.5 space-y-1.5">
                    {warehouses.destinationWarehouses.map((wh) => (
                      <div key={wh.warehouseId} className="rounded-lg bg-slate-50 px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#182534]">{wh.warehouseName}</span>
                          <span className="shrink-0 rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-xs font-semibold text-[#183153]">
                            {wh.city}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-600">
                          {wh.warehouseType} · {wh.capacityNote}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Compatible Equipment Specs (Clickable Deep-Links), Incoterms & Cold-Chain */}
          <div className="p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#183153]">
              <Package className="h-4 w-4 text-[#925c08]" aria-hidden="true" />
              Panduan Teknis Moda ({record.transportMode})
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Pilih kontainer atau Air ULD di bawah untuk langsung membuka simulasi 3D dengan
              spesifikasi tersebut:
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {compatibleEquipment.map((eq) => (
                <Link
                  key={eq.specId}
                  href={`/cargo-visualizer?record=${encodeURIComponent(record.recordId)}&weight=${weightKg}&spec=${encodeURIComponent(eq.specId)}`}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-[#183153] transition hover:border-[#c44d29] hover:bg-[#fef6f3] hover:text-[#b34220]"
                >
                  <span>
                    {eq.equipmentType} ({eq.capacityM3} m³)
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </Link>
              ))}
            </div>

            <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#1f7a4c]" aria-hidden="true" />
                <span className="font-semibold text-[#183153]">Incoterms:</span>
                {compatibleIncoterms.map((ic) => (
                  <span
                    key={ic.incotermCode}
                    className="rounded bg-[#edf8f2] px-1.5 py-0.5 font-mono text-xs font-bold text-[#1f7a4c]"
                  >
                    {ic.incotermCode}
                  </span>
                ))}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Aturan dagang internasional yang membagi tanggung jawab biaya angkut, asuransi, dan
                risiko antara pengirim dan penerima.
              </p>
            </div>

            {compatibleColdChain.length > 0 && (
              <div className="mt-2.5 flex items-start gap-1.5 text-xs text-[#0e7490]">
                <Snowflake className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Rantai Dingin:{' '}
                  {compatibleColdChain
                    .map((c) => `${c.commodityName} (${c.tempRange})`)
                    .join(', ')}
                </span>
              </div>
            )}
          </div>

          {/* Country LPI Benchmark */}
          <div className="p-4">
            <div className="flex items-center justify-between text-xs font-bold text-[#183153]">
              <span className="flex items-center gap-1.5">
                <Compass className="h-4 w-4 text-[#0e7490]" aria-hidden="true" />
                Indeks LPI {COUNTRY_LPI.country} ({COUNTRY_LPI.year})
              </span>
              <span className="font-mono text-[#b34220] tabular-nums">
                {COUNTRY_LPI.overall.toFixed(1)} / 5.0
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              <em>Logistics Performance Index</em> Bank Dunia (skala 1–5) yang mengukur efisiensi
              bea cukai, infrastruktur, pelacakan, dan ketepatan waktu logistik nasional.
            </p>
            <div className="mt-2.5 space-y-2">
              {[
                ['Bea Cukai (Customs)', COUNTRY_LPI.customs],
                ['Infrastruktur', COUNTRY_LPI.infrastructure],
                ['Ketepatan Waktu', COUNTRY_LPI.timeliness],
                ['Pelacakan (Tracking)', COUNTRY_LPI.tracking],
              ].map(([label, val]) => (
                <div key={label as string}>
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>{label}</span>
                    <span className="font-mono font-semibold text-[#182534] tabular-nums">
                      {(val as number).toFixed(1)}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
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

        {/* Drawer Provenance Footer (Relocated 21 Tabel 3NF badge) */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#183153]">
            <Database className="h-3.5 w-3.5 text-[#0e7490]" aria-hidden="true" />
            21 Tabel 3NF
          </span>
          <span>
            {dataSource === 'api' ? 'Express API aktif' : 'Snapshot dataset lokal'}
          </span>
        </div>
      </aside>
    </>
  );
}
