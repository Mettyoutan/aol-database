'use client';

import React from 'react';
import { ArrowRight, Clock } from 'lucide-react';
import {
  formatIdr,
  formatLeadTime,
  getEquipmentShortLabel,
  getModePalette,
  type EquipmentSpec,
  type ShipmentRecord,
} from '@/lib/cargoData';

export interface TariffEstimateSnapshot {
  chargeableWeightKg: number;
  minWeightApplied: boolean;
  totalEstimateIdr: number;
}

interface Stage2PriceFooterProps {
  activeRecord: ShipmentRecord;
  activeCarrierName: string;
  estimate: TariffEstimateSnapshot | null;
  overflowCount: number;
  overweight: boolean;
  totalManifestWeightKg?: number;
  placedWeightKg?: number;
  recommendedEquipment: EquipmentSpec | null;
  onUpgradeEquipment: (specId: string) => void;
}

export default function Stage2PriceFooter({
  activeRecord,
  activeCarrierName,
  estimate,
  overflowCount,
  overweight,
  totalManifestWeightKg,
  placedWeightKg,
  recommendedEquipment,
  onUpgradeEquipment,
}: Stage2PriceFooterProps) {
  const modePalette = getModePalette(activeRecord.transportMode);
  const leadTimeLabel = formatLeadTime(activeRecord.leadTimeRaw);
  const needsUpgrade = (overweight || overflowCount > 0) && recommendedEquipment !== null;

  return (
    <>
      {/* Desktop Sticky Footer inside Right Panel */}
      <div className="hidden rounded-b-2xl border-t border-slate-200/90 bg-white/95 p-4 backdrop-blur-sm lg:sticky lg:bottom-0 lg:block">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#526071]">Estimasi Biaya</span>
          <span
            className="rounded-md px-2 py-0.5 text-xs font-semibold"
            style={{
              backgroundColor: modePalette.bgTint,
              color: modePalette.color,
            }}
          >
            {modePalette.labelShort}
          </span>
        </div>

        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <span
            className={`font-mono text-2xl font-bold tracking-[-0.03em] tabular-nums ${
              estimate ? 'text-[#183153]' : 'text-slate-400'
            }`}
          >
            {estimate ? formatIdr(estimate.totalEstimateIdr) : 'Rp 0'}
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#475569] tabular-nums">
            <Clock className="h-3.5 w-3.5 text-[#526071]" aria-hidden="true" />
            {leadTimeLabel}
          </span>
        </div>

        <div className="mt-2.5 border-t border-slate-100 pt-2.5 text-xs text-[#526071]">
          {estimate ? (
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="font-medium text-[#182534]">{activeCarrierName}</span>
              <span className="font-mono text-xs text-[#526071] tabular-nums">
                {estimate.minWeightApplied ? 'Min. ' : ''}
                {estimate.chargeableWeightKg.toLocaleString('id-ID')} kg ×{' '}
                {formatIdr(activeRecord.tariffIdrParsed)}/kg
              </span>
            </div>
          ) : (
            <p className="text-xs text-[#526071]">
              Tambahkan barang untuk melihat estimasi biaya
            </p>
          )}

          {estimate?.minWeightApplied && (
            <p className="mt-1.5 text-xs text-[#925c08]">
              Tarif minimum layanan ini berlaku mulai{' '}
              <span className="font-mono tabular-nums">{activeRecord.minWeightKg} kg</span>.
            </p>
          )}

          {overflowCount > 0 && (
            <p className="mt-1.5 text-xs text-[#925c08]">
              <span className="font-mono tabular-nums">{overflowCount}</span> unit belum termuat
              {totalManifestWeightKg !== undefined && placedWeightKg !== undefined ? (
                <>
                  {' '}
                  (
                  <span className="font-mono tabular-nums">
                    {placedWeightKg.toLocaleString('id-ID')} kg
                  </span>{' '}
                  termuat dari{' '}
                  <span className="font-mono tabular-nums">
                    {totalManifestWeightKg.toLocaleString('id-ID')} kg
                  </span>
                  )
                </>
              ) : (
                ''
              )}{' '}
              — pilih kontainer lebih besar agar seluruh barang terhitung.
            </p>
          )}
        </div>

        {needsUpgrade && recommendedEquipment && (
          <button
            type="button"
            onClick={() => onUpgradeEquipment(recommendedEquipment.specId)}
            className="mt-3 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#183153] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#10233c]"
          >
            <span>Pindah ke {recommendedEquipment.equipmentType}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Mobile Compact Sticky Bottom Bar (< lg) */}
      <div
        aria-label="Ringkasan Estimasi Biaya"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-2.5 shadow-[0_-6px_20px_rgba(24,49,83,0.08)] backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#526071]">Estimasi Biaya</span>
              <span
                className="rounded px-1.5 py-0.5 text-xs font-semibold"
                style={{
                  backgroundColor: modePalette.bgTint,
                  color: modePalette.color,
                }}
              >
                {modePalette.labelShort}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span
                className={`font-mono text-lg font-bold tracking-[-0.02em] tabular-nums ${
                  estimate ? 'text-[#183153]' : 'text-slate-400'
                }`}
              >
                {estimate ? formatIdr(estimate.totalEstimateIdr) : 'Rp 0'}
              </span>
              <span className="font-mono text-xs text-[#526071] tabular-nums">
                {leadTimeLabel}
              </span>
            </div>
            {estimate ? (
              <p className="truncate text-xs text-[#526071]">
                {activeCarrierName} ·{' '}
                <span className="font-mono tabular-nums">
                  {estimate.minWeightApplied ? 'Min. ' : ''}
                  {estimate.chargeableWeightKg.toLocaleString('id-ID')} kg ×{' '}
                  {formatIdr(activeRecord.tariffIdrParsed)}/kg
                </span>
              </p>
            ) : (
              <p className="truncate text-xs text-[#526071]">
                Tambahkan barang untuk melihat estimasi biaya
              </p>
            )}
            {estimate?.minWeightApplied && (
              <p className="mt-0.5 text-xs text-[#925c08]">
                Min. layanan{' '}
                <span className="font-mono tabular-nums">{activeRecord.minWeightKg} kg</span>{' '}
                berlaku.
              </p>
            )}
            {overflowCount > 0 && (
              <p className="mt-0.5 text-xs text-[#925c08]">
                <span className="font-mono tabular-nums">{overflowCount}</span> unit belum termuat
                {totalManifestWeightKg !== undefined &&
                  placedWeightKg !== undefined &&
                  totalManifestWeightKg > placedWeightKg && (
                    <>
                      {' '}
                      <span className="font-mono tabular-nums">
                        ({placedWeightKg.toLocaleString('id-ID')} /{' '}
                        {totalManifestWeightKg.toLocaleString('id-ID')} kg)
                      </span>
                    </>
                  )}
              </p>
            )}
          </div>

          {needsUpgrade && recommendedEquipment && (
            <button
              type="button"
              onClick={() => onUpgradeEquipment(recommendedEquipment.specId)}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl bg-[#183153] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#10233c]"
            >
              <span>Pindah ke {getEquipmentShortLabel(recommendedEquipment)}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </>
  );
}
