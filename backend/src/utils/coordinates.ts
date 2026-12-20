export interface ParsedCoordinates {
  lat: number;
  lng: number;
}

/**
 * Parse a single latitude or longitude string that may be either:
 * - Signed decimal degrees (e.g. "-6.90063", "107.575996")
 * - DMS with mixed/corrupted separators, spacing inside degrees/decimals,
 *   leading or trailing hemisphere (N/S/E/W or Indonesian T=Timur/B=Barat/U=Utara).
 */
export function parseSingleCoordinate(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. Plain decimal number
  if (/^[+-]?\d+(?:\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    return Number.isFinite(num) ? num : null;
  }

  // 2. Clean DMS quirks found in the real dataset:
  //    - space after decimal dot: "52. 25" -> "52.25"
  //    - space inside degree digits before degree marker: "0 8°" -> "08°", "11 8°" -> "118°"
  let cleaned = trimmed
    .replace(/(\d)\.\s+(\d)/g, '$1.$2')
    .replace(/(\d)\s+(\d)(?=\s*(?:°|º|\bo\b))/gi, '$1$2');

  // Detect hemisphere (either leading or trailing letter)
  let sign = 1;
  const leadingHemi = cleaned.match(/^\s*([NSEWTBU])\b/i);
  const trailingHemi = cleaned.match(/([NSEWTBU])\s*$/i);
  const hemi = (leadingHemi?.[1] ?? trailingHemi?.[1] ?? '').toUpperCase();

  if (hemi === 'S' || hemi === 'W' || hemi === 'B') {
    sign = -1;
  } else if (!hemi && cleaned.startsWith('-')) {
    sign = -1;
  }

  // Strip leading/trailing hemisphere markers and stray hyphens between degree & minute
  cleaned = cleaned
    .replace(/^\s*[NSEWTBU]\b/i, '')
    .replace(/[NSEWTBU]\s*$/i, '');

  const numbers = cleaned.match(/\d+(?:\.\d+)?/g);
  if (!numbers || numbers.length === 0) return null;

  const deg = Number(numbers[0]);
  const min = numbers.length >= 2 ? Number(numbers[1]) : 0;
  const sec = numbers.length >= 3 ? Number(numbers[2]) : 0;

  if (![deg, min, sec].every(Number.isFinite)) return null;

  const decimal = deg + min / 60 + sec / 3600;
  return Number((sign * decimal).toFixed(6));
}

/**
 * Parse a latitude/longitude pair from `hubs`, fixing swapped lat/lng magnitudes
 * (e.g. Jember Airport where 113° appears in latitude and 08° in longitude).
 */
export function parseCoordinates(
  latRaw: string | null | undefined,
  lngRaw: string | null | undefined,
): ParsedCoordinates | null {
  const latVal = parseSingleCoordinate(latRaw);
  const lngVal = parseSingleCoordinate(lngRaw);

  if (latVal === null || lngVal === null) return null;

  let lat = latVal;
  let lng = lngVal;

  // Detect swapped magnitudes while preserving hemisphere signs on their original columns
  if (Math.abs(lat) > 90 && Math.abs(lng) <= 90) {
    const latSign = lat < 0 ? -1 : 1;
    const lngSign = lng < 0 ? -1 : 1;
    lat = Number((latSign * Math.abs(lng)).toFixed(6));
    lng = Number((lngSign * Math.abs(latVal)).toFixed(6));
  }

  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null;
  }

  return { lat, lng };
}

/**
 * Haversine great-circle distance in kilometers between two geographic coordinates.
 */
export function haversineDistanceKm(a: ParsedCoordinates, b: ParsedCoordinates): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);

  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));

  return Number((R * c).toFixed(2));
}
