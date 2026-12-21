'use client';

import React, { useState } from 'react';
import {
  getQuickWeightPresets,
  sliderToWeightKg,
  weightKgToSlider,
  type TransportMode,
} from '@/lib/cargoData';

const MIN_QUICK_WEIGHT_KG = 1;
const MAX_QUICK_WEIGHT_KG = 30000;

interface CargoQuickWeightPanelProps {
  weightKg: number;
  maxPayloadKg: number;
  transportMode: TransportMode;
  isAirEquipment: boolean;
  overweight: boolean;
  onChangeWeight: (nextWeightKg: number) => void;
}

function clampQuickWeight(raw: number): number {
  if (!Number.isFinite(raw) || raw < MIN_QUICK_WEIGHT_KG) {
    return MIN_QUICK_WEIGHT_KG;
  }
  if (raw > MAX_QUICK_WEIGHT_KG) {
    return MAX_QUICK_WEIGHT_KG;
  }
  return Math.round(raw);
}

export default function CargoQuickWeightPanel({
  weightKg,
  maxPayloadKg,
  transportMode,
  isAirEquipment,
  overweight,
  onChangeWeight,
}: CargoQuickWeightPanelProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [draftValue, setDraftValue] = useState<string>(String(weightKg));

  const presets = getQuickWeightPresets(transportMode);
  const sliderPos = weightKgToSlider(weightKg, maxPayloadKg, isAirEquipment);
  const sliderPct = Math.min(100, Math.max(0, (sliderPos / 1000) * 100));
  const trackFillColor = overweight ? '#b32d14' : '#c44d29';

  const commitDraft = (rawText: string) => {
    const trimmed = rawText.trim();
    const parsed = trimmed === '' ? MIN_QUICK_WEIGHT_KG : Number(trimmed);
    const clamped = clampQuickWeight(parsed);
    setDraftValue(String(clamped));
    onChangeWeight(clamped);
  };

  const handleNumericChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextText = e.target.value;
    setDraftValue(nextText);

    const trimmed = nextText.trim();
    if (trimmed === '') return;

    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) return;

    if (parsed >= MIN_QUICK_WEIGHT_KG) {
      onChangeWeight(clampQuickWeight(parsed));
    }
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const pos = Number(e.target.value);
    const nextWeight = sliderToWeightKg(pos, maxPayloadKg, isAirEquipment);
    setDraftValue(String(nextWeight));
    onChangeWeight(nextWeight);
  };

  const handleSelectChip = (presetWeightKg: number) => {
    setIsFocused(false);
    setDraftValue(String(presetWeightKg));
    onChangeWeight(presetWeightKg);
  };

  const displayedInputValue = isFocused ? draftValue : String(weightKg);

  return (
    <div className="mt-3 space-y-3">
      {/* Primary Numeric Weight Input */}
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor="quick-weight-input"
            className="text-xs font-medium text-[#526071]"
          >
            Berat Muatan
          </label>
          <span
            className={`font-mono text-xs tabular-nums ${
              overweight ? 'font-semibold text-[#b32d14]' : 'text-[#526071]'
            }`}
          >
            Maks. {(maxPayloadKg / 1000).toFixed(1)} t
          </span>
        </div>

        <div
          className={`mt-1.5 flex items-baseline justify-between rounded-xl border bg-[#f8fafc] px-3.5 py-2 transition focus-within:bg-white ${
            overweight
              ? 'border-[#e6b3a5] bg-[#fdf1ed]/60 focus-within:border-[#b32d14]'
              : 'border-slate-200/90 focus-within:border-[#183153]'
          }`}
        >
          <input
            id="quick-weight-input"
            type="number"
            inputMode="numeric"
            min={MIN_QUICK_WEIGHT_KG}
            max={MAX_QUICK_WEIGHT_KG}
            step={1}
            value={displayedInputValue}
            onFocus={() => {
              setDraftValue(String(weightKg));
              setIsFocused(true);
            }}
            onChange={handleNumericChange}
            onBlur={(e) => {
              setIsFocused(false);
              commitDraft(e.currentTarget.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitDraft(e.currentTarget.value);
              }
            }}
            aria-invalid={overweight}
            className={`w-full bg-transparent font-mono text-[22px] font-bold leading-tight tracking-[-0.02em] tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${
              overweight ? 'text-[#b32d14]' : 'text-[#183153]'
            }`}
          />
          <span className="ml-2 shrink-0 font-mono text-sm font-semibold text-[#526071]">
            kg
          </span>
        </div>
      </div>

      {/* Piecewise Non-Linear Range Slider */}
      <div>
        <input
          id="quick-weight-slider"
          type="range"
          min={0}
          max={1000}
          step={1}
          value={sliderPos}
          onChange={handleSliderChange}
          aria-label="Rentang berat muatan (kg)"
          aria-valuetext={`${weightKg.toLocaleString('id-ID')} kg`}
          className={`nc-weight-slider w-full ${
            overweight
              ? '[&::-moz-range-thumb]:border-[#b32d14] [&::-webkit-slider-thumb]:border-[#b32d14]'
              : ''
          }`}
          style={{
            background: `linear-gradient(to right, ${trackFillColor} 0%, ${trackFillColor} ${sliderPct}%, #e2e8f0 ${sliderPct}%, #e2e8f0 100%)`,
          }}
        />
        <div className="mt-1.5 flex items-center justify-between font-mono text-xs text-[#526071] tabular-nums">
          <span>10 kg</span>
          <span>{maxPayloadKg.toLocaleString('id-ID')} kg</span>
        </div>
      </div>

      {/* Single-Row Mode-Adaptive Quick Weight Chips */}
      <div
        role="group"
        aria-label="Pilihan cepat berat muatan"
        className="grid grid-cols-5 gap-1 sm:gap-1.5"
      >
        {presets.map((preset) => {
          const isActive = weightKg === preset.weightKg;
          return (
            <button
              key={preset.weightKg}
              type="button"
              aria-pressed={isActive}
              onClick={() => handleSelectChip(preset.weightKg)}
              className={`min-h-[32px] whitespace-nowrap rounded-lg border px-1 py-1 font-mono text-xs tabular-nums transition ${
                isActive
                  ? 'border-[#183153] bg-[#183153] font-semibold text-white'
                  : 'border-slate-200/90 bg-slate-50/70 font-medium text-[#475569] hover:border-slate-300 hover:bg-white hover:text-[#183153]'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
