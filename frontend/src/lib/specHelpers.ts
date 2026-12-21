import {
  EQUIPMENT_SPECS,
  type ColdChainCommodity,
  type EquipmentSpec,
  type ShipmentRecord,
  type TransportMode,
} from '@/lib/cargoData';

export const MIN_SHIPPING_WEIGHT_KG = 50;
export const MIN_WEIGHT_ERROR_MSG = 'Minimal berat untuk shipping adalah 50 kg';
export const DATA_UNAVAILABLE = 'Data tidak tersedia';
export const FALLBACK_SCRAPED_DATE = '2026-12-09';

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

export interface DimensionsCmInput {
  lengthCm: number;
  widthCm: number;
  heightCm: number;
}

export interface FullTariffEstimate {
  actualWeightKg: number;
  volumetricWeightKg: number | null;
  volumeM3: number | null;
  volumetricDivisor: number | null;
  minWeightKg: number;
  billableWeightKg: number;
  minWeightApplied: boolean;
  volumetricApplied: boolean;
  tariffPerKgIdr: number;
  totalEstimateIdr: number;
}

export function formatUpdatedAt(scrapedAt?: string | null): { dateIso: string; label: string } {
  const raw = (scrapedAt ?? '').trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const dateIso = match ? `${match[1]}-${match[2]}-${match[3]}` : FALLBACK_SCRAPED_DATE;
  const [y, m, d] = dateIso.split('-').map(Number);
  const monthLabel = MONTH_NAMES_ID[(m ?? 12) - 1] ?? 'Des';
  const dayLabel = String(d ?? 9).padStart(2, '0');
  return {
    dateIso,
    label: `Updated at ${dayLabel} ${monthLabel} ${y || 2026}`,
  };
}

export function parseLeadTimeStrict(
  leadTimeRaw: string | null | undefined,
): { minDays: number; maxDays: number; avgDays: number; display: string } | null {
  if (!leadTimeRaw) return null;
  const trimmed = leadTimeRaw.trim();
  if (!trimmed) return null;
  if (!/(?:^|[\d\s])(hari|days?)(?:\b|$)/i.test(trimmed)) {
    return null;
  }
  const nums = trimmed.match(/\d+/g)?.map(Number).filter((n) => Number.isFinite(n) && n > 0);
  if (!nums || nums.length === 0) return null;
  const minDays = nums.length === 1 ? nums[0] : Math.min(nums[0], nums[1]);
  const maxDays = nums.length === 1 ? nums[0] : Math.max(nums[0], nums[1]);
  return {
    minDays,
    maxDays,
    avgDays: (minDays + maxDays) / 2,
    display: trimmed.replace(/\s*HARI\b/i, ' hari'),
  };
}

export function parseDimensions(
  lengthStr: string,
  widthStr: string,
  heightStr: string,
): { valid: boolean; partialError: string | null; dimensions: DimensionsCmInput | null } {
  const raw = [lengthStr.trim(), widthStr.trim(), heightStr.trim()];
  const filledCount = raw.filter(Boolean).length;
  if (filledCount === 0) {
    return { valid: true, partialError: null, dimensions: null };
  }
  if (filledCount < 3) {
    return {
      valid: false,
      partialError: 'Lengkapi panjang, lebar, dan tinggi (cm) atau kosongkan ketiganya.',
      dimensions: null,
    };
  }
  const [l, w, h] = raw.map(Number);
  if (!Number.isFinite(l) || l <= 0 || !Number.isFinite(w) || w <= 0 || !Number.isFinite(h) || h <= 0) {
    return {
      valid: false,
      partialError: 'Dimensi panjang, lebar, dan tinggi harus lebih besar dari 0 cm.',
      dimensions: null,
    };
  }
  return {
    valid: true,
    partialError: null,
    dimensions: { lengthCm: l, widthCm: w, heightCm: h },
  };
}

export function computeFullTariffEstimate(
  record: ShipmentRecord,
  actualWeightKg: number,
  dimensions?: DimensionsCmInput | null,
): FullTariffEstimate {
  const safeActual = Number.isFinite(actualWeightKg) && actualWeightKg > 0 ? actualWeightKg : 50;
  let volumetricWeightKg: number | null = null;
  let volumeM3: number | null = null;
  let volumetricDivisor: number | null = null;

  if (dimensions) {
    const cubicCm = dimensions.lengthCm * dimensions.widthCm * dimensions.heightCm;
    volumetricDivisor = record.transportMode === 'Udara' ? 6000 : 4000;
    volumetricWeightKg = Number((cubicCm / volumetricDivisor).toFixed(2));
    volumeM3 = Number((cubicCm / 1_000_000).toFixed(4));
  }

  const effectiveMin = Math.max(MIN_SHIPPING_WEIGHT_KG, record.minWeightKg || MIN_SHIPPING_WEIGHT_KG);
  const billableWeightKg = Math.max(safeActual, volumetricWeightKg ?? 0, effectiveMin);
  const minWeightApplied = record.minWeightKg > safeActual && billableWeightKg === record.minWeightKg;
  const volumetricApplied =
    volumetricWeightKg !== null &&
    volumetricWeightKg > safeActual &&
    billableWeightKg === volumetricWeightKg;

  return {
    actualWeightKg: safeActual,
    volumetricWeightKg,
    volumeM3,
    volumetricDivisor,
    minWeightKg: record.minWeightKg,
    billableWeightKg,
    minWeightApplied,
    volumetricApplied,
    tariffPerKgIdr: record.tariffIdrParsed,
    totalEstimateIdr: Math.round(record.tariffIdrParsed * billableWeightKg),
  };
}

export interface EquipmentRecommendation {
  spec: EquipmentSpec;
  isAirUldDbNull: boolean;
  utilizationPct: number | null;
  status: 'LCL' | 'FCL' | 'MULTI_UNIT';
  statusLabel: string;
  unitsNeeded: number;
  note: string | null;
}

export function recommendEquipmentForRecord(
  transportMode: TransportMode,
  actualWeightKg: number,
  volumeM3: number | null,
): EquipmentRecommendation {
  const compatible = EQUIPMENT_SPECS.filter((eq) =>
    eq.compatibleModes.includes(transportMode),
  ).sort((a, b) => a.capacityM3 - b.capacityM3);

  const pool = compatible.length > 0 ? compatible : EQUIPMENT_SPECS;
  const isAir = transportMode === 'Udara';

  if (isAir && volumeM3 === null) {
    const ld2 = pool.find((s) => s.specId === 'S06') ?? pool[0];
    return {
      spec: ld2,
      isAirUldDbNull: true,
      utilizationPct: null,
      status: 'LCL',
      statusLabel: 'LCL / Konsolidasi',
      unitsNeeded: 1,
      note: 'Isi dimensi (p×l×t) untuk rekomendasi ULD lebih akurat',
    };
  }

  const fitting = pool.find((eq) => {
    const payloadOk = isAir ? true : actualWeightKg <= eq.payloadKg;
    const volumeOk = volumeM3 === null ? true : volumeM3 <= eq.capacityM3;
    return payloadOk && volumeOk;
  });

  const chosen = fitting ?? pool[pool.length - 1];
  const weightRatio = isAir ? 0 : actualWeightKg / chosen.payloadKg;
  const volumeRatio = volumeM3 !== null ? volumeM3 / chosen.capacityM3 : 0;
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
    spec: chosen,
    isAirUldDbNull: isAir,
    utilizationPct,
    status,
    statusLabel,
    unitsNeeded,
    note: isAir
      ? 'Atribut tare, payload, & dimensi ULD pada DB bernilai NULL (rekomendasi mengacu pada volume m³).'
      : null,
  };
}

export function evaluateColdChainWarning(
  commodity: ColdChainCommodity | null,
  leadTime: ReturnType<typeof parseLeadTimeStrict>,
): { warning: boolean; message: string | null } {
  if (!commodity || !leadTime) return { warning: false, message: null };
  const nums = commodity.shelfLife.match(/\d+/g)?.map(Number).filter(Number.isFinite) ?? [];
  if (nums.length === 0) return { warning: false, message: null };
  const isMonth = /month|bulan/i.test(commodity.shelfLife);
  const mult = isMonth ? 30 : 1;
  const minDays = nums[0] * mult;
  const maxDays = (nums[1] ?? nums[0]) * mult;

  if (leadTime.maxDays >= minDays * 0.7) {
    const exceeded = leadTime.maxDays > maxDays;
    return {
      warning: true,
      message: exceeded
        ? `Estimasi kirim (${leadTime.display}) berisiko melebihi umur simpan ${commodity.commodityName} (${commodity.shelfLife}).`
        : `Estimasi kirim (${leadTime.display}) mendekati batas umur simpan ${commodity.commodityName} (${commodity.shelfLife}).`,
    };
  }
  return { warning: false, message: null };
}
