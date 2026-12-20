export interface ParsedLeadTime {
  minDays: number;
  maxDays: number;
}

/**
 * Parse raw lead time strings such as "1 - 2 HARI", "12–14 hari", "7-10Hari",
 * "2-3 hari kerja", or "14 Hari" into { minDays, maxDays }.
 * Returns null for missing values or non-duration artifacts (e.g. "100 Kg", "50 Kg", "NEGO").
 */
export function parseLeadTime(raw: string | null | undefined): ParsedLeadTime | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Require a day unit ("hari" or "day"), allowing digits to directly precede it (e.g. "7-10Hari")
  if (!/(?:^|[\d\s])(hari|days?)(?:\b|$)/i.test(trimmed)) {
    return null;
  }

  const nums = trimmed.match(/\d+/g)?.map(Number).filter((n) => Number.isFinite(n) && n > 0);
  if (!nums || nums.length === 0) return null;

  if (nums.length === 1) {
    return { minDays: nums[0], maxDays: nums[0] };
  }

  const minDays = Math.min(nums[0], nums[1]);
  const maxDays = Math.max(nums[0], nums[1]);
  return { minDays, maxDays };
}
