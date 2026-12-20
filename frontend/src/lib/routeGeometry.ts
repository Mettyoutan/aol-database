import type { HubNode, OriginHub, TransportMode } from '@/lib/cargoData';
import { haversineKm } from '@/lib/cargoData';

export type RouteGeometryCategory = 'air' | 'sea' | 'land' | 'multimodal';

export interface RoutePathResult {
  category: RouteGeometryCategory;
  /** Smooth 2D [lng, lat] coordinates for surface line / sea lane / road corridor / air ground shadow */
  coordinates: [number, number][];
  /** Elevated 3D [lng, lat, altitudeMeters] coordinates (populated for air and optionally elevated arcs) */
  elevatedPoints: [number, number, number][];
  /** Midpoint [lng, lat] along the path for stamp placement */
  midpoint: [number, number];
  /** Midpoint altitude in meters (0 for sea/land, peak height for air) */
  midpointAltitudeM: number;
  /** Great-circle distance in km */
  distanceKm: number;
}

type LngLat = [number, number];

// Maritime open-water waypoint graph covering Indonesian straits and shipping corridors
const SEA_NODES: Record<string, LngLat> = {
  JKT_OFF: [106.88, -5.88],
  SUNDA_N: [106.02, -5.72],
  SUNDA_S: [105.05, -6.52],
  MENTAWAI: [100.85, -3.45],
  PDG_OFF: [100.12, -1.12],
  BANGKA_S: [106.25, -3.55],
  BANGKA_N: [105.42, -1.65],
  BATAM_OFF: [104.22, 1.28],
  MALACCA_S: [102.05, 2.22],
  MALACCA_N: [99.38, 4.18],
  ACEH_N: [96.15, 5.88],
  KARIMATA: [108.15, -2.45],
  PNK_OFF: [108.92, -0.05],
  JAVA_W: [108.65, -5.85],
  JAVA_C: [110.85, -5.82],
  JAVA_E: [112.95, -6.48],
  SUB_OFF: [112.78, -6.96],
  MADURA_E: [114.25, -7.22],
  BALI_N: [115.22, -7.92],
  FLORES_W: [118.25, -7.55],
  FLORES_E: [121.85, -8.15],
  SAVU_SEA: [123.12, -9.88],
  BANJAR_OFF: [114.42, -3.88],
  MAKASSAR_S: [117.55, -5.05],
  MAKASSAR_C: [117.95, -2.35],
  MAKASSAR_N: [118.88, 0.42],
  BPN_OFF: [117.12, -1.32],
  TRK_OFF: [118.08, 3.12],
  UPG_OFF: [119.12, -5.14],
  PALU_OFF: [119.52, -0.58],
  SULAWESI_SEA: [121.65, 2.18],
  MDC_OFF: [125.28, 1.55],
  SELAYAR_S: [120.72, -6.38],
  BANDA_W: [123.15, -4.68],
  KDI_OFF: [122.88, -4.05],
  BANDA_C: [126.35, -4.12],
  AMQ_OFF: [128.05, -3.82],
  SERAM_SEA: [129.65, -2.28],
  SOQ_OFF: [131.02, -0.82],
  PAPUA_NW: [132.65, -0.22],
  PAPUA_N: [136.85, -1.12],
  DJJ_OFF: [140.78, -2.35],
};

const SEA_EDGES: [string, string][] = [
  ['JKT_OFF', 'SUNDA_N'],
  ['JKT_OFF', 'JAVA_W'],
  ['JKT_OFF', 'BANGKA_S'],
  ['JKT_OFF', 'KARIMATA'],
  ['SUNDA_N', 'SUNDA_S'],
  ['SUNDA_N', 'BANGKA_S'],
  ['SUNDA_S', 'MENTAWAI'],
  ['MENTAWAI', 'PDG_OFF'],
  ['BANGKA_S', 'BANGKA_N'],
  ['BANGKA_S', 'KARIMATA'],
  ['BANGKA_N', 'BATAM_OFF'],
  ['BANGKA_N', 'KARIMATA'],
  ['BATAM_OFF', 'MALACCA_S'],
  ['MALACCA_S', 'MALACCA_N'],
  ['MALACCA_N', 'ACEH_N'],
  ['KARIMATA', 'PNK_OFF'],
  ['KARIMATA', 'JAVA_W'],
  ['JAVA_W', 'JAVA_C'],
  ['JAVA_C', 'JAVA_E'],
  ['JAVA_C', 'BANJAR_OFF'],
  ['JAVA_E', 'SUB_OFF'],
  ['JAVA_E', 'MADURA_E'],
  ['JAVA_E', 'BANJAR_OFF'],
  ['JAVA_E', 'MAKASSAR_S'],
  ['SUB_OFF', 'MADURA_E'],
  ['MADURA_E', 'BALI_N'],
  ['MADURA_E', 'MAKASSAR_S'],
  ['BALI_N', 'FLORES_W'],
  ['FLORES_W', 'FLORES_E'],
  ['FLORES_W', 'SELAYAR_S'],
  ['FLORES_E', 'SAVU_SEA'],
  ['FLORES_E', 'BANDA_W'],
  ['BANJAR_OFF', 'MAKASSAR_S'],
  ['MAKASSAR_S', 'UPG_OFF'],
  ['MAKASSAR_S', 'MAKASSAR_C'],
  ['MAKASSAR_S', 'SELAYAR_S'],
  ['UPG_OFF', 'SELAYAR_S'],
  ['MAKASSAR_C', 'BPN_OFF'],
  ['MAKASSAR_C', 'MAKASSAR_N'],
  ['BPN_OFF', 'MAKASSAR_N'],
  ['MAKASSAR_N', 'PALU_OFF'],
  ['MAKASSAR_N', 'TRK_OFF'],
  ['MAKASSAR_N', 'SULAWESI_SEA'],
  ['TRK_OFF', 'SULAWESI_SEA'],
  ['SULAWESI_SEA', 'MDC_OFF'],
  ['SELAYAR_S', 'BANDA_W'],
  ['BANDA_W', 'KDI_OFF'],
  ['BANDA_W', 'BANDA_C'],
  ['BANDA_C', 'AMQ_OFF'],
  ['AMQ_OFF', 'SERAM_SEA'],
  ['MDC_OFF', 'SERAM_SEA'],
  ['SERAM_SEA', 'SOQ_OFF'],
  ['SOQ_OFF', 'PAPUA_NW'],
  ['PAPUA_NW', 'PAPUA_N'],
  ['PAPUA_N', 'DJJ_OFF'],
];

// Island-spine road & RoRo ferry waypoint graph (Java + Sumatra + Bali)
const LAND_NODES: Record<string, LngLat> = {
  JKT: [106.8606, -6.1056],
  MERAK: [106.0, -5.93],
  BAKAUHENI: [105.75, -5.86],
  TKG: [105.1825, -5.2468],
  PLM: [104.6981, -2.8977],
  JAMBI: [103.61, -1.61],
  PKU: [101.4467, 0.4633],
  PDG: [100.3705, -0.9959],
  RANTAU: [99.83, 2.1],
  MES: [98.6928, 3.7875],
  BTJ: [95.4173, 5.518],
  CIKAMPEK: [107.45, -6.42],
  BDO: [107.576, -6.9006],
  CIREBON: [108.55, -6.72],
  SRG: [110.4238, -6.9421],
  JOG: [110.4313, -7.7869],
  SOLO: [110.82, -7.56],
  MADIUN: [111.52, -7.63],
  SUB: [112.7281, -7.2064],
  MLG: [112.7145, -7.9266],
  PROBOLINGGO: [113.21, -7.75],
  KETAPANG: [114.4, -8.14],
  GILIMANUK: [114.44, -8.16],
  DPS: [115.211, -8.7467],
};

const LAND_EDGES: [string, string][] = [
  ['JKT', 'MERAK'],
  ['MERAK', 'BAKAUHENI'],
  ['BAKAUHENI', 'TKG'],
  ['TKG', 'PLM'],
  ['PLM', 'JAMBI'],
  ['JAMBI', 'PKU'],
  ['JAMBI', 'PDG'],
  ['PKU', 'PDG'],
  ['PKU', 'RANTAU'],
  ['RANTAU', 'MES'],
  ['MES', 'BTJ'],
  ['JKT', 'CIKAMPEK'],
  ['CIKAMPEK', 'BDO'],
  ['CIKAMPEK', 'CIREBON'],
  ['BDO', 'CIREBON'],
  ['CIREBON', 'SRG'],
  ['SRG', 'SOLO'],
  ['SOLO', 'JOG'],
  ['SOLO', 'MADIUN'],
  ['MADIUN', 'SUB'],
  ['MADIUN', 'MLG'],
  ['SUB', 'MLG'],
  ['SUB', 'PROBOLINGGO'],
  ['MLG', 'PROBOLINGGO'],
  ['PROBOLINGGO', 'KETAPANG'],
  ['KETAPANG', 'GILIMANUK'],
  ['GILIMANUK', 'DPS'],
];

const HUB_TO_SEA_ANCHOR: Record<string, string> = {
  'HUB-JKT': 'JKT_OFF',
  'HUB-BDO': 'JKT_OFF',
  'HUB-SUB': 'SUB_OFF',
  'HUB-MLG': 'SUB_OFF',
  'HUB-BTJ': 'ACEH_N',
  'HUB-MES': 'MALACCA_N',
  'HUB-PKU': 'MALACCA_S',
  'HUB-PDG': 'PDG_OFF',
  'HUB-PLM': 'BANGKA_S',
  'HUB-TKG': 'SUNDA_N',
  'HUB-BTH': 'BATAM_OFF',
  'HUB-SRG': 'JAVA_C',
  'HUB-JOG': 'JAVA_C',
  'HUB-DPS': 'BALI_N',
  'HUB-KOE': 'SAVU_SEA',
  'HUB-PNK': 'PNK_OFF',
  'HUB-PKY': 'BANJAR_OFF',
  'HUB-BDJ': 'BANJAR_OFF',
  'HUB-BPN': 'BPN_OFF',
  'HUB-TRK': 'TRK_OFF',
  'HUB-UPG': 'UPG_OFF',
  'HUB-PLW': 'PALU_OFF',
  'HUB-MDC': 'MDC_OFF',
  'HUB-KDI': 'KDI_OFF',
  'HUB-AMQ': 'AMQ_OFF',
  'HUB-SOQ': 'SOQ_OFF',
  'HUB-DJJ': 'DJJ_OFF',
};

const HUB_TO_LAND_ANCHOR: Record<string, string> = {
  'HUB-JKT': 'JKT',
  'HUB-BDO': 'BDO',
  'HUB-SUB': 'SUB',
  'HUB-MLG': 'MLG',
  'HUB-BTJ': 'BTJ',
  'HUB-MES': 'MES',
  'HUB-PKU': 'PKU',
  'HUB-PDG': 'PDG',
  'HUB-PLM': 'PLM',
  'HUB-TKG': 'TKG',
  'HUB-SRG': 'SRG',
  'HUB-JOG': 'JOG',
  'HUB-DPS': 'DPS',
};

function findShortestPath(
  nodes: Record<string, LngLat>,
  edges: [string, string][],
  startKey: string,
  endKey: string,
): LngLat[] | null {
  if (!nodes[startKey] || !nodes[endKey]) return null;
  if (startKey === endKey) return [nodes[startKey]];

  const adj = new Map<string, { to: string; w: number }[]>();
  for (const [a, b] of edges) {
    const pa = nodes[a];
    const pb = nodes[b];
    if (!pa || !pb) continue;
    const w = haversineKm(pa[1], pa[0], pb[1], pb[0]);
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)!.push({ to: b, w });
    adj.get(b)!.push({ to: a, w });
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, string>();
  const unvisited = new Set<string>(Object.keys(nodes));
  dist.set(startKey, 0);

  while (unvisited.size > 0) {
    let curr: string | null = null;
    let best = Infinity;
    for (const k of unvisited) {
      const d = dist.get(k) ?? Infinity;
      if (d < best) {
        best = d;
        curr = k;
      }
    }
    if (!curr || best === Infinity) break;
    if (curr === endKey) break;
    unvisited.delete(curr);

    for (const { to, w } of adj.get(curr) ?? []) {
      if (!unvisited.has(to)) continue;
      const alt = best + w;
      if (alt < (dist.get(to) ?? Infinity)) {
        dist.set(to, alt);
        prev.set(to, curr);
      }
    }
  }

  if (!prev.has(endKey)) return null;
  const path: LngLat[] = [];
  let cur: string | undefined = endKey;
  while (cur) {
    path.unshift(nodes[cur]);
    cur = prev.get(cur);
  }
  return path;
}

/** Catmull-Rom spline interpolation for silky nautical & road polylines */
function smoothPolyline(controlPoints: LngLat[], subdivisionsPerSeg = 10): LngLat[] {
  if (controlPoints.length <= 2) return controlPoints;
  const out: LngLat[] = [];
  const n = controlPoints.length;

  for (let i = 0; i < n - 1; i++) {
    const p0 = controlPoints[Math.max(0, i - 1)];
    const p1 = controlPoints[i];
    const p2 = controlPoints[i + 1];
    const p3 = controlPoints[Math.min(n - 1, i + 2)];

    for (let s = 0; s < subdivisionsPerSeg; s++) {
      const t = s / subdivisionsPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const lng =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const lat =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([lng, lat]);
    }
  }
  out.push(controlPoints[n - 1]);
  return out;
}

function sampleMidpoint(coords: LngLat[]): LngLat {
  if (coords.length === 0) return [115, -2.5];
  if (coords.length === 1) return coords[0];
  let total = 0;
  const segs: number[] = [];
  for (let i = 1; i < coords.length; i++) {
    const d = Math.hypot(coords[i][0] - coords[i - 1][0], coords[i][1] - coords[i - 1][1]);
    segs.push(d);
    total += d;
  }
  const half = total / 2;
  let acc = 0;
  for (let i = 0; i < segs.length; i++) {
    if (acc + segs[i] >= half) {
      const ratio = segs[i] > 0 ? (half - acc) / segs[i] : 0;
      return [
        coords[i][0] + (coords[i + 1][0] - coords[i][0]) * ratio,
        coords[i][1] + (coords[i + 1][1] - coords[i][1]) * ratio,
      ];
    }
    acc += segs[i];
  }
  return coords[Math.floor(coords.length / 2)];
}

export function classifyTransportMode(mode?: TransportMode | null): RouteGeometryCategory {
  if (!mode) return 'sea';
  if (mode === 'Udara') return 'air';
  if (mode === 'Darat') return 'land';
  if (mode === 'Laut' || mode === 'Laut / RoRo / Pelni') return 'sea';
  return 'multimodal';
}

function originToHubId(origin: OriginHub): string {
  switch (origin.originUnlocode) {
    case 'IDJKT':
      return 'HUB-JKT';
    case 'IDBDO':
      return 'HUB-BDO';
    case 'IDSUB':
      return 'HUB-SUB';
    case 'IDMLG':
      return 'HUB-MLG';
  }
}

/**
 * Builds mode-aware route geometry:
 * - Air (Udara): True 3D parabolic WebGL flight arc + ground shadow
 * - Sea (Laut / RoRo): Maritime shipping lane through real Indonesian straits
 * - Land (Darat): Trans-Java / Trans-Sumatra road spine
 * - Multimodal (Darat / Laut, Darat / Multimodal): Road corridor when land-connected, or road+sea hybrid across islands
 */
export function buildModeAwareRoute(
  origin: OriginHub,
  dest: HubNode,
  mode?: TransportMode | null,
): RoutePathResult {
  const start: LngLat = [origin.lng, origin.lat];
  const end: LngLat = [dest.lng, dest.lat];
  const distanceKm = Math.round(haversineKm(origin.lat, origin.lng, dest.lat, dest.lng));
  const category = classifyTransportMode(mode);
  const originHubId = originToHubId(origin);

  // 1. AIR FREIGHT — 3D elevated geodesic parabolic arc
  if (category === 'air') {
    const segments = 56;
    const peakAltitudeM = Math.max(85_000, Math.min(360_000, distanceKm * 185));
    const coordinates: LngLat[] = [];
    const elevatedPoints: [number, number, number][] = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const lng = start[0] + (end[0] - start[0]) * t;
      const lat = start[1] + (end[1] - start[1]) * t;
      // Gentle geodesic curve northward in 2D for visual elegance + parabolic Z elevation
      const subtleCurve = Math.sin(Math.PI * t) * Math.min(0.65, distanceKm * 0.00025);
      const altM = 4 * t * (1 - t) * peakAltitudeM;
      coordinates.push([lng, lat + subtleCurve]);
      elevatedPoints.push([lng, lat + subtleCurve, altM]);
    }

    const midIdx = Math.floor(segments / 2);
    return {
      category: 'air',
      coordinates,
      elevatedPoints,
      midpoint: coordinates[midIdx],
      midpointAltitudeM: peakAltitudeM,
      distanceKm,
    };
  }

  // 2. LAND / ROAD-FERRY CONNECTED MULTIMODAL
  const startLand = HUB_TO_LAND_ANCHOR[originHubId];
  const endLand = HUB_TO_LAND_ANCHOR[dest.id];
  if ((category === 'land' || category === 'multimodal') && startLand && endLand) {
    const landPath = findShortestPath(LAND_NODES, LAND_EDGES, startLand, endLand);
    if (landPath && landPath.length >= 2) {
      const raw: LngLat[] = [start, ...landPath.slice(1, -1), end];
      const coordinates = smoothPolyline(raw, 8);
      return {
        category,
        coordinates,
        elevatedPoints: [],
        midpoint: sampleMidpoint(coordinates),
        midpointAltitudeM: 0,
        distanceKm,
      };
    }
  }

  // 3. SEA / INTER-ISLAND MULTIMODAL — Maritime strait routing
  const startSea = HUB_TO_SEA_ANCHOR[originHubId];
  const endSea = HUB_TO_SEA_ANCHOR[dest.id];
  if (startSea && endSea) {
    const seaPath = findShortestPath(SEA_NODES, SEA_EDGES, startSea, endSea);
    if (seaPath && seaPath.length >= 1) {
      const raw: LngLat[] = [start, ...seaPath, end];
      const coordinates = smoothPolyline(raw, 8);
      // Give sea lanes a subtle 3D ribbon option when pitched (elevation 0, crisp nautical track)
      return {
        category,
        coordinates,
        elevatedPoints: [],
        midpoint: sampleMidpoint(coordinates),
        midpointAltitudeM: 0,
        distanceKm,
      };
    }
  }

  // Fallback gentle maritime arc
  const segments = 40;
  const coordinates: LngLat[] = [];
  const dLng = end[0] - start[0];
  const dLat = end[1] - start[1];
  const dist = Math.hypot(dLng, dLat);
  const curve = Math.min(1.6, Math.max(0.15, dist * 0.1));
  const midLng = (start[0] + end[0]) / 2;
  const midLat = (start[1] + end[1]) / 2 + curve;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const inv = 1 - t;
    coordinates.push([
      inv * inv * start[0] + 2 * inv * t * midLng + t * t * end[0],
      inv * inv * start[1] + 2 * inv * t * midLat + t * t * end[1],
    ]);
  }
  return {
    category,
    coordinates,
    elevatedPoints: [],
    midpoint: sampleMidpoint(coordinates),
    midpointAltitudeM: 0,
    distanceKm,
  };
}

/**
 * Generates background network corridors radiating from the 4 Origin Hubs
 * so the "Jaringan Rute" toggle can illuminate Indonesia's freight backbone.
 */
export function buildNetworkArcsGeoJson(
  origins: OriginHub[],
  hubs: HubNode[],
  records: { originUnlocode: string; destinationHubId: string; transportMode: TransportMode }[],
): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  const seen = new Set<string>();
  const features: GeoJSON.Feature<GeoJSON.LineString>[] = [];

  for (const rec of records) {
    const key = `${rec.originUnlocode}->${rec.destinationHubId}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const origin = origins.find((o) => o.originUnlocode === rec.originUnlocode);
    const dest = hubs.find((h) => h.id === rec.destinationHubId);
    if (!origin || !dest) continue;

    const path = buildModeAwareRoute(origin, dest, rec.transportMode);
    features.push({
      type: 'Feature',
      properties: {
        origin: rec.originUnlocode,
        dest: dest.city,
        category: path.category,
      },
      geometry: {
        type: 'LineString',
        coordinates: path.coordinates,
      },
    });
  }

  return { type: 'FeatureCollection', features };
}
