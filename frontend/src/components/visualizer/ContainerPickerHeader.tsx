'use client';

import React, { useEffect, useState } from 'react';
import { ChevronDown, Info } from 'lucide-react';
import {
  getEquipmentCategoryForMode,
  getEquipmentShortLabel,
  type EquipmentSpec,
  type TransportMode,
} from '@/lib/cargoData';

interface ContainerPickerHeaderProps {
  activeEquipment: EquipmentSpec;
  activeMode: TransportMode;
  primarySpecs: EquipmentSpec[];
  secondarySpecs: EquipmentSpec[];
  isCompatible: boolean;
  onSelectSpec: (specId: string) => void;
}

export default function ContainerPickerHeader({
  activeEquipment,
  activeMode,
  primarySpecs,
  secondarySpecs,
  isCompatible,
  onSelectSpec,
}: ContainerPickerHeaderProps) {
  const [showAllTypes, setShowAllTypes] = useState(false);

  const primaryCategory = getEquipmentCategoryForMode(activeMode);

  // Close the secondary drawer when switching between air and sea/land mode categories
  useEffect(() => {
    setShowAllTypes(false);
  }, [primaryCategory]);

  const secondaryHeading =
    primaryCategory === 'Air ULD' ? 'Kontainer (Laut & Darat)' : 'Air ULD (Udara)';

  const typicalModeLabel =
    activeEquipment.category === 'Air ULD' ? 'Udara' : 'Laut & Darat';

  const primaryCategoryLabel =
    primaryCategory === 'Air ULD' ? 'Air ULD' : 'Kontainer';

  const interiorDimsLabel = `${activeEquipment.lengthM.toFixed(2)}×${activeEquipment.widthM.toFixed(2)}×${activeEquipment.heightM.toFixed(2)} m · Maks ${(activeEquipment.payloadKg / 1000).toFixed(1)} t`;

  return (
    <div className="rounded-t-2xl bg-white">
      {/* Primary Single-Row 3D Stage Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5 lg:flex-nowrap">
        <div
          role="group"
          aria-label="Pilihan Equipment Spec"
          className="flex flex-wrap items-center gap-1.5 lg:flex-nowrap"
        >
          {primarySpecs.map((spec) => {
            const isSelected = activeEquipment.specId === spec.specId;
            return (
              <button
                key={spec.specId}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  onSelectSpec(spec.specId);
                  setShowAllTypes(false);
                }}
                className={`min-h-[32px] shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs transition ${
                  isSelected
                    ? 'border-[#c44d29] bg-[#fef6f3] font-semibold text-[#183153]'
                    : 'border-slate-200/80 bg-slate-50/70 font-medium text-[#475569] hover:border-slate-300 hover:bg-white hover:text-[#183153]'
                }`}
              >
                {getEquipmentShortLabel(spec)}
              </button>
            );
          })}

          <button
            type="button"
            aria-expanded={showAllTypes}
            aria-controls="equipment-all-types-strip"
            onClick={() => setShowAllTypes((prev) => !prev)}
            className={`inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs transition ${
              showAllTypes
                ? 'border-[#183153] bg-[#183153] font-semibold text-white'
                : !isCompatible
                  ? 'border-[#c44d29] bg-[#fef6f3] font-semibold text-[#b34220]'
                  : 'border-slate-200/80 bg-white font-medium text-[#475569] hover:border-slate-300 hover:text-[#183153]'
            }`}
          >
            <span>Semua tipe</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-150 ${
                showAllTypes ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        <span
          className="shrink-0 whitespace-nowrap font-mono text-xs font-medium text-[#526071] tabular-nums"
          title={activeEquipment.equipmentType}
        >
          {interiorDimsLabel}
        </span>
      </div>

      {/* On-Demand Secondary Category Strip */}
      {showAllTypes && (
        <div
          id="equipment-all-types-strip"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2"
        >
          <span className="text-xs font-medium text-[#526071]">
            {secondaryHeading}:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {secondarySpecs.map((spec) => {
              const isSelected = activeEquipment.specId === spec.specId;
              return (
                <button
                  key={spec.specId}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    onSelectSpec(spec.specId);
                    setShowAllTypes(false);
                  }}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs transition ${
                    isSelected
                      ? 'border-[#c44d29] bg-[#fef6f3] font-semibold text-[#183153]'
                      : 'border-slate-200 bg-white font-medium text-[#475569] hover:border-slate-300 hover:text-[#183153]'
                  }`}
                >
                  <span>{getEquipmentShortLabel(spec)}</span>
                  <span className="font-mono text-xs text-[#526071] tabular-nums">
                    {(spec.payloadKg / 1000).toFixed(1)} t
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Calm 1-Line Cross-Mode Simulation Note */}
      {!isCompatible && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-[#fdf6e7]/80 px-4 py-2 text-xs text-[#925c08]"
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Simulasi ruang — {activeEquipment.equipmentType} umumnya digunakan untuk moda{' '}
              {typicalModeLabel}.
            </span>
          </span>
          {primarySpecs[0] && (
            <button
              type="button"
              onClick={() => onSelectSpec(primarySpecs[0].specId)}
              className="shrink-0 font-semibold text-[#7c4d07] underline decoration-[#925c08]/40 underline-offset-2 transition hover:text-[#183153]"
            >
              Kembali ke {primaryCategoryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
