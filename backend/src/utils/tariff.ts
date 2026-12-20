export interface TariffEstimateResult {
  requestedWeightKg: number;
  minWeightKg: number | null;
  billableWeightKg: number;
  tariffPerKgIdr: number | null;
  estimatedTariffIdr: number | null;
}

/**
 * Compute Tariff Estimate = tariff_idr_parsed * max(requestedWeightKg, min_weight_kg ?? 1).
 * Matches ADR-0001 and GLOSSARY.md.
 */
export function computeTariffEstimate(
  tariffIdrParsed: number | null | undefined,
  minWeightKg: number | null | undefined,
  requestedWeightKg: number,
): TariffEstimateResult {
  const safeRequested = Number.isFinite(requestedWeightKg) && requestedWeightKg > 0
    ? requestedWeightKg
    : 1;
  const validMin = typeof minWeightKg === 'number' && Number.isFinite(minWeightKg) && minWeightKg > 0
    ? minWeightKg
    : null;
  const billableWeightKg = validMin !== null ? Math.max(safeRequested, validMin) : safeRequested;

  const validTariff =
    typeof tariffIdrParsed === 'number' && Number.isFinite(tariffIdrParsed) && tariffIdrParsed >= 0
      ? tariffIdrParsed
      : null;
  const estimatedTariffIdr = validTariff !== null
    ? Math.round(validTariff * billableWeightKg)
    : null;

  return {
    requestedWeightKg: safeRequested,
    minWeightKg: validMin,
    billableWeightKg,
    tariffPerKgIdr: validTariff,
    estimatedTariffIdr,
  };
}
