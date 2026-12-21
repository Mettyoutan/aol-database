'use client';

import React from 'react';
import { Award, Box, Clock, Scale, ShieldAlert, X } from 'lucide-react';
import {
  formatIdr,
  getCarrierById,
  getModePalette,
  getOriginHubByCode,
  type ShipmentRecord,
} from '@/lib/cargoData';
import {
  DATA_UNAVAILABLE,
  computeFullTariffEstimate,
  formatUpdatedAt,
  parseLeadTimeStrict,
  recommendEquipmentForRecord,
  type DimensionsCmInput,
} from '@/lib/specHelpers';

interface CompareModalProps {
  open: boolean;
  records: ShipmentRecord[];
  actualWeightKg: number;
  dimensions: DimensionsCmInput | null;
  onClose: () => void;
  onRemoveRecord: (recordId: string) => void;
  onSimulateRecord: (record: ShipmentRecord, specId: string) => void;
}

export default function CompareModal({
  open,
  records,
  actualWeightKg,
  dimensions,
  onClose,
  onRemoveRecord,
  onSimulateRecord,
}: CompareModalProps) {
  if (!open || records.length === 0) return null;

  const items = records.map((rec) => {
    const est = computeFullTariffEstimate(rec, actualWeightKg, dimensions);
    const lead = parseLeadTimeStrict(rec.leadTimeRaw);
    const eq = recommendEquipmentForRecord(rec.transportMode, actualWeightKg, est.volumeM3);
    const carrier = getCarrierById(rec.carrierId);
    const originHub = getOriginHubByCode(rec.originUnlocode);
    const updated = formatUpdatedAt((rec as { scrapedAt?: string }).scrapedAt);
    return { rec, est, lead, eq, carrier, originHub, updated };
  });

  const minTotalIdr = Math.min(...items.map((i) => i.est.totalEstimateIdr));
  const validDays = items.map((i) => i.lead?.minDays ?? Infinity).filter(Number.isFinite);
  const minDays = validDays.length > 0 ? Math.min(...validDays) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Perbandingan Rute Side-by-Side"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#183153]/55 p-3 backdrop-blur-[2px] sm:p-6"
    >
      <div className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#dcd5c7] bg-white shadow-[0_24px_60px_rgba(24,49,83,0.3)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#ebe6da] bg-[#183153] px-5 py-3.5 text-white">
          <div>
            <h2 className="text-base font-bold">
              Perbandingan Rute Side-by-Side ({items.length} Rute)
            </h2>
            <p className="text-[11px] text-[#b7c7d9]">
              Tarif door-to-door indikatif · Berat aktual {actualWeightKg} kg
              {dimensions
                ? ` · Dimensi ${dimensions.lengthCm}×${dimensions.widthCm}×${dimensions.heightCm} cm`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#b7c7d9] hover:bg-white/10 hover:text-white"
            aria-label="Tutup perbandingan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Comparison Table */}
        <div className="flex-1 overflow-auto p-4 sm:p-5">
          <div className="min-w-[680px] overflow-hidden rounded-xl border border-[#e3dccf]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e3dccf] bg-[#f8f6f1]">
                  <th className="w-44 px-3.5 py-3 font-bold text-[#183153]">Parameter</th>
                  {items.map(({ rec, carrier, originHub, est, lead }) => {
                    const isCheapest = est.totalEstimateIdr === minTotalIdr;
                    const isFastest = minDays !== null && lead?.minDays === minDays;
                    return (
                      <th key={rec.recordId} className="border-l border-[#e3dccf] px-3.5 py-3 align-top">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-[#183153]">
                              {carrier?.carrierBrand ?? DATA_UNAVAILABLE}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] font-medium text-[#505e6c]">
                              {originHub?.originCity ?? rec.originUnlocode} ({rec.originUnlocode}) →{' '}
                              {rec.destinationCityRaw}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveRecord(rec.recordId)}
                            className="rounded p-1 text-[#505e6c] hover:bg-[#ebe6da] hover:text-[#182534]"
                            title="Hapus dari perbandingan"
                            aria-label={`Hapus ${rec.recordId} dari perbandingan`}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {isCheapest && (
                            <span className="inline-flex items-center gap-1 rounded bg-[#edf8f2] px-2 py-0.5 text-[10px] font-bold text-[#1f7a4c]">
                              <Award className="h-3 w-3" />
                              Termurah
                            </span>
                          )}
                          {isFastest && (
                            <span className="inline-flex items-center gap-1 rounded bg-[#ecf7fa] px-2 py-0.5 text-[10px] font-bold text-[#0e7490]">
                              <Clock className="h-3 w-3" />
                              Tercepat
                            </span>
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe6da]">
                <tr>
                  <td className="bg-[#faf9f6] px-3.5 py-2.5 font-semibold text-[#4e5d6c]">
                    Moda &amp; Layanan
                  </td>
                  {items.map(({ rec }) => {
                    const pal = getModePalette(rec.transportMode);
                    return (
                      <td key={rec.recordId} className="border-l border-[#ebe6da] px-3.5 py-2.5">
                        <span
                          className="inline-block rounded px-2 py-0.5 text-[11px] font-semibold"
                          style={{ backgroundColor: pal.bgTint, color: pal.color }}
                        >
                          {rec.transportMode}
                        </span>
                        <div className="mt-1 text-[11px] text-[#505e6c]">
                          {rec.serviceTier || DATA_UNAVAILABLE}
                        </div>
                      </td>
                    );
                  })}
                </tr>

                <tr>
                  <td className="bg-[#faf9f6] px-3.5 py-2.5 font-semibold text-[#4e5d6c]">
                    Harga Total (Door-to-Door)
                  </td>
                  {items.map(({ rec, est }) => (
                    <td key={rec.recordId} className="border-l border-[#ebe6da] px-3.5 py-2.5">
                      <div className="font-mono text-sm font-bold text-[#183153] tabular-nums">
                        {formatIdr(est.totalEstimateIdr)}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[#505e6c]">
                        {formatIdr(est.tariffPerKgIdr)}/kg
                      </div>
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="bg-[#faf9f6] px-3.5 py-2.5 font-semibold text-[#4e5d6c]">
                    <span className="inline-flex items-center gap-1">
                      <Scale className="h-3.5 w-3.5 text-[#b34220]" />
                      Berat Tertagih &amp; Min.
                    </span>
                  </td>
                  {items.map(({ rec, est }) => (
                    <td key={rec.recordId} className="border-l border-[#ebe6da] px-3.5 py-2.5">
                      <div className="font-mono font-bold text-[#182534] tabular-nums">
                        {est.billableWeightKg} kg
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#505e6c]">
                        Min. rute: {est.minWeightKg} kg
                        {est.volumetricWeightKg !== null
                          ? ` · Vol: ${est.volumetricWeightKg} kg (/${est.volumetricDivisor})`
                          : ''}
                      </div>
                      {est.minWeightApplied && (
                        <span className="mt-1 inline-block rounded bg-[#fdf6e7] px-1.5 py-0.5 text-[10px] font-semibold text-[#855206]">
                          Ditagih min. {est.minWeightKg} kg
                        </span>
                      )}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="bg-[#faf9f6] px-3.5 py-2.5 font-semibold text-[#4e5d6c]">
                    Estimasi Lead Time
                  </td>
                  {items.map(({ rec, lead }) => (
                    <td key={rec.recordId} className="border-l border-[#ebe6da] px-3.5 py-2.5">
                      {lead ? (
                        <span className="font-mono font-semibold text-[#182534]">{lead.display}</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] italic text-[#6b7885]">
                          <ShieldAlert className="h-3.5 w-3.5 text-[#925c08]" />
                          {DATA_UNAVAILABLE}
                        </span>
                      )}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="bg-[#faf9f6] px-3.5 py-2.5 font-semibold text-[#4e5d6c]">
                    Rekomendasi Kontainer / ULD
                  </td>
                  {items.map(({ rec, eq }) => (
                    <td key={rec.recordId} className="border-l border-[#ebe6da] px-3.5 py-2.5">
                      <div className="font-semibold text-[#183153]">{eq.spec.equipmentType}</div>
                      <div className="mt-0.5 text-[11px] text-[#4e5d6c]">
                        {eq.statusLabel}
                        {eq.utilizationPct !== null ? ` (${eq.utilizationPct}%)` : ''} ·{' '}
                        {eq.spec.capacityM3} m³
                      </div>
                      {eq.isAirUldDbNull && (
                        <div className="mt-0.5 text-[10px] text-[#6b7885]">
                          Payload &amp; dimensi DB: {DATA_UNAVAILABLE}
                        </div>
                      )}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="bg-[#faf9f6] px-3.5 py-2.5 font-semibold text-[#4e5d6c]">
                    Kesegaran Data
                  </td>
                  {items.map(({ rec, updated }) => (
                    <td
                      key={rec.recordId}
                      className="border-l border-[#ebe6da] px-3.5 py-2.5 font-mono text-[11px] text-[#505e6c]"
                    >
                      {updated.label}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="bg-[#faf9f6] px-3.5 py-2.5 font-semibold text-[#4e5d6c]">
                    Aksi 3D
                  </td>
                  {items.map(({ rec, eq }) => (
                    <td key={rec.recordId} className="border-l border-[#ebe6da] px-3.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => onSimulateRecord(rec, eq.spec.specId)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#c44d29] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#a93f1f]"
                      >
                        <Box className="h-3.5 w-3.5" />
                        Simulasi 3D
                      </button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
