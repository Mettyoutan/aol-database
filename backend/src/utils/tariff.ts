export interface CargoDimensionsCm {
  lengthCm: number;
  widthCm: number;
  heightCm: number;
}

export interface TariffEstimateResult {
  requestedWeightKg: number;
  minWeightKg: number | null;
  volumetricWeightKg: number | null;
  volumeM3: number | null;
  volumetricDivisor: number | null;
  billableWeightKg: number;
  minWeightApplied: boolean;
  volumetricApplied: boolean;
  tariffPerKgIdr: number | null;
  estimatedTariffIdr: number | null;
}

/**
 * Compute Tariff Estimate = tariff_idr_parsed * max(requestedWeightKg, volumetricWeightKg ?? 0, min_weight_kg ?? 50).
 * Volumetric divisor: 6000 for Udara, 4000 for Darat / Laut / Multimodal.
 */
export function computeTariffEstimate(
  tariffIdrParsed: number | null | undefined,
  minWeightKg: number | null | undefined,
  requestedWeightKg: number,
  dimensions?: CargoDimensionsCm | null,
  transportMode?: string | null,
): TariffEstimateResult {
  const safeRequested =
    Number.isFinite(requestedWeightKg) && requestedWeightKg > 0 ? requestedWeightKg : 50;
  const validMin =
    typeof minWeightKg === 'number' && Number.isFinite(minWeightKg) && minWeightKg > 0
      ? minWeightKg
      : null;

  let volumetricWeightKg: number | null = null;
  let volumeM3: number | null = null;
  let volumetricDivisor: number | null = null;

  if (
    dimensions &&
    Number.isFinite(dimensions.lengthCm) &&
    dimensions.lengthCm > 0 &&
    Number.isFinite(dimensions.widthCm) &&
    dimensions.widthCm > 0 &&
    Number.isFinite(dimensions.heightCm) &&
    dimensions.heightCm > 0
  ) {
    const cubicCm = dimensions.lengthCm * dimensions.widthCm * dimensions.heightCm;
    volumetricDivisor = transportMode?.trim().toLowerCase() === 'udara' ? 6000 : 4000;
    volumetricWeightKg = Number((cubicCm / volumetricDivisor).toFixed(2));
    volumeM3 = Number((cubicCm / 1_000_000).toFixed(4));
  }

  const effectiveMin = validMin ?? 50;
  const billableWeightKg = Math.max(safeRequested, volumetricWeightKg ?? 0, effectiveMin);
  const minWeightApplied = validMin !== null && validMin > safeRequested && billableWeightKg === validMin;
  const volumetricApplied =
    volumetricWeightKg !== null &&
    volumetricWeightKg > safeRequested &&
    billableWeightKg === volumetricWeightKg;

  const validTariff =
    typeof tariffIdrParsed === 'number' && Number.isFinite(tariffIdrParsed) && tariffIdrParsed >= 0
      ? tariffIdrParsed
      : null;
  const estimatedTariffIdr =
    validTariff !== null ? Math.round(validTariff * billableWeightKg) : null;

  return {
    requestedWeightKg: safeRequested,
    minWeightKg: validMin,
    volumetricWeightKg,
    volumeM3,
    volumetricDivisor,
    billableWeightKg,
    minWeightApplied,
    volumetricApplied,
    tariffPerKgIdr: validTariff,
    estimatedTariffIdr,
  };
}
