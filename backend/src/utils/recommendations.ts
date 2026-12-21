import type { ParsedLeadTime } from './leadTime.js';

const MONTH_NAMES_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const FALLBACK_SCRAPED_DATE = '2026-12-09';

export interface UpdatedAtInfo {
  dateIso: string;
  label: string;
}

export function formatUpdatedAt(scrapedAt: string | null | undefined): UpdatedAtInfo {
  const raw = (scrapedAt ?? '').trim();
  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const dateIso = isoMatch ? `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}` : FALLBACK_SCRAPED_DATE;

  const [y, m, d] = dateIso.split('-').map(Number);
  const monthLabel = MONTH_NAMES_ID[(m ?? 12) - 1] ?? 'Des';
  const dayLabel = String(d ?? 9).padStart(2, '0');
  return {
    dateIso,
    label: `Updated at ${dayLabel} ${monthLabel} ${y || 2026}`,
  };
}

export interface EquipmentSpecCandidate {
  spec_id: string;
  equipment_type: string | null;
  tare_kg: number | null;
  payload_kg: number | null;
  capacity_m3: number | null;
  dimensions: string | null;
}

export interface EquipmentRecommendationResult {
  specId: string | null;
  equipmentType: string | null;
  payloadKg: number | null;
  capacityM3: number | null;
  dimensions: string | null;
  utilizationPct: number | null;
  status: 'LCL' | 'FCL' | 'MULTI_UNIT' | null;
  statusLabel: string;
  unitsNeeded: number;
  note: string | null;
}

export function recommendEquipment(
  specs: EquipmentSpecCandidate[],
  actualWeightKg: number,
  volumeM3: number | null,
  transportMode: string | null | undefined,
): EquipmentRecommendationResult {
  if (!specs || specs.length === 0) {
    return {
      specId: null,
      equipmentType: null,
      payloadKg: null,
      capacityM3: null,
      dimensions: null,
      utilizationPct: null,
      status: null,
      statusLabel: 'Data tidak tersedia',
      unitsNeeded: 1,
      note: null,
    };
  }

  const sorted = [...specs].sort((a, b) => (a.capacity_m3 ?? 999) - (b.capacity_m3 ?? 999));
  const isAir = (transportMode ?? '').trim().toLowerCase() === 'udara';

  if (isAir && volumeM3 === null) {
    const ld2 = sorted.find((s) => s.spec_id === 'S06') ?? sorted[0];
    return {
      specId: ld2.spec_id,
      equipmentType: ld2.equipment_type,
      payloadKg: ld2.payload_kg,
      capacityM3: ld2.capacity_m3,
      dimensions: ld2.dimensions,
      utilizationPct: null,
      status: 'LCL',
      statusLabel: 'LCL / Konsolidasi',
      unitsNeeded: 1,
      note: 'Isi dimensi (p×l×t) untuk rekomendasi ULD lebih akurat',
    };
  }

  const fitting = sorted.find((spec) => {
    const weightOk =
      spec.payload_kg === null || spec.payload_kg <= 0 || actualWeightKg <= spec.payload_kg;
    const volumeOk =
      volumeM3 === null || spec.capacity_m3 === null || spec.capacity_m3 <= 0 || volumeM3 <= spec.capacity_m3;
    return weightOk && volumeOk;
  });

  const chosen = fitting ?? sorted[sorted.length - 1];
  const weightRatio =
    chosen.payload_kg && chosen.payload_kg > 0 ? actualWeightKg / chosen.payload_kg : 0;
  const volumeRatio =
    volumeM3 !== null && chosen.capacity_m3 && chosen.capacity_m3 > 0
      ? volumeM3 / chosen.capacity_m3
      : 0;
  const maxRatio = Math.max(weightRatio, volumeRatio);
  const utilizationPct = maxRatio > 0 ? Math.round(maxRatio * 100) : null;

  let status: 'LCL' | 'FCL' | 'MULTI_UNIT' = 'LCL';
  let statusLabel = 'LCL / Konsolidasi';
  let unitsNeeded = 1;

  if (maxRatio > 1) {
    status = 'MULTI_UNIT';
    unitsNeeded = Math.max(2, Math.ceil(maxRatio));
    statusLabel = `Multi-Unit (${unitsNeeded} unit)`;
  } else if (maxRatio >= 0.5) {
    status = 'FCL';
    statusLabel = 'FCL / Optimal';
  }

  return {
    specId: chosen.spec_id,
    equipmentType: chosen.equipment_type,
    payloadKg: chosen.payload_kg,
    capacityM3: chosen.capacity_m3,
    dimensions: chosen.dimensions,
    utilizationPct,
    status,
    statusLabel,
    unitsNeeded,
    note:
      isAir && chosen.payload_kg === null
        ? 'Kapasitas berat Air ULD di dataset bernilai NULL (mengacu pada volume m³).'
        : null,
  };
}

export interface ColdChainShelfLifeEvaluation {
  shelfLifeDaysMin: number | null;
  shelfLifeDaysMax: number | null;
  warning: boolean;
  warningMessage: string | null;
}

export function evaluateColdChainShelfLife(
  shelfLifeRaw: string | null | undefined,
  leadTime: ParsedLeadTime | null,
): ColdChainShelfLifeEvaluation {
  if (!shelfLifeRaw) {
    return { shelfLifeDaysMin: null, shelfLifeDaysMax: null, warning: false, warningMessage: null };
  }

  const nums = shelfLifeRaw.match(/\d+/g)?.map(Number).filter(Number.isFinite) ?? [];
  if (nums.length === 0) {
    return { shelfLifeDaysMin: null, shelfLifeDaysMax: null, warning: false, warningMessage: null };
  }

  const isMonth = /month|bulan/i.test(shelfLifeRaw);
  const multiplier = isMonth ? 30 : 1;
  const shelfLifeDaysMin = nums[0] * multiplier;
  const shelfLifeDaysMax = (nums[1] ?? nums[0]) * multiplier;

  if (!leadTime) {
    return { shelfLifeDaysMin, shelfLifeDaysMax, warning: false, warningMessage: null };
  }

  if (leadTime.maxDays >= shelfLifeDaysMin * 0.7) {
    const isExceeded = leadTime.maxDays > shelfLifeDaysMax;
    return {
      shelfLifeDaysMin,
      shelfLifeDaysMax,
      warning: true,
      warningMessage: isExceeded
        ? `Durasi kirim (${leadTime.minDays}–${leadTime.maxDays} hari) berisiko melebihi umur simpan (${shelfLifeRaw}).`
        : `Durasi kirim (${leadTime.minDays}–${leadTime.maxDays} hari) mendekati batas umur simpan (${shelfLifeRaw}).`,
    };
  }

  return { shelfLifeDaysMin, shelfLifeDaysMax, warning: false, warningMessage: null };
}
