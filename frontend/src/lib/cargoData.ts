import {
  ALLIANCE_PARTNERS,
  CARRIERS,
  COLD_CHAIN_COMMODITIES,
  COUNTRY_LPI,
  EQUIPMENT_SPECS as BASE_EQUIPMENT_SPECS,
  HUB_NODES,
  INCOTERMS,
  ORIGIN_HUBS,
  SHIPMENT_RECORDS,
  TRANSPORT_MODES,
  WAREHOUSES,
  computeTariffEstimate,
  findNearestOriginHub,
  formatIdr,
  getCarrierById,
  getHubById,
  getOriginHubByCode,
  getWarehousesForShipment,
  haversineKm,
  parseLeadTimeDays,
  type AlliancePartner,
  type Carrier,
  type ColdChainCommodity,
  type CountryLpi,
  type EquipmentSpec,
  type HubNode,
  type Incoterm,
  type OriginHub,
  type ShipmentRecord,
  type TransportMode,
  type Warehouse,
} from '@/data/prototypeData';

export {
  ALLIANCE_PARTNERS,
  CARRIERS,
  COLD_CHAIN_COMMODITIES,
  COUNTRY_LPI,
  HUB_NODES,
  INCOTERMS,
  ORIGIN_HUBS,
  SHIPMENT_RECORDS,
  TRANSPORT_MODES,
  WAREHOUSES,
  computeTariffEstimate,
  findNearestOriginHub,
  formatIdr,
  getCarrierById,
  getHubById,
  getOriginHubByCode,
  getWarehousesForShipment,
  haversineKm,
  parseLeadTimeDays,
};

export type {
  AlliancePartner,
  Carrier,
  ColdChainCommodity,
  CountryLpi,
  EquipmentSpec,
  HubNode,
  Incoterm,
  OriginHub,
  ShipmentRecord,
  TransportMode,
  Warehouse,
};

// Complete 8 equipment specifications from the 21-table dataset (4 Sea Containers + 4 Air ULDs)
export const EQUIPMENT_SPECS: EquipmentSpec[] = [
  ...BASE_EQUIPMENT_SPECS.slice(0, 5),
  {
    specId: 'S06',
    equipmentType: 'LD2 (DPE) Air ULD',
    category: 'Air ULD',
    tareKg: 92,
    payloadKg: 1225,
    capacityM3: 3.5,
    dimensions: '1.56 m × 1.53 m × 1.63 m',
    lengthM: 1.56,
    widthM: 1.53,
    heightM: 1.63,
    compatibleModes: ['Udara'],
  },
  ...BASE_EQUIPMENT_SPECS.slice(5),
];

export function getEquipmentCategoryForMode(mode: TransportMode): EquipmentSpec['category'] {
  return mode === 'Udara' ? 'Air ULD' : 'Sea Container';
}

export function isEquipmentCompatibleWithMode(
  spec: EquipmentSpec,
  mode: TransportMode,
): boolean {
  return spec.category === getEquipmentCategoryForMode(mode);
}

export function getEquipmentSpecsForMode(mode: TransportMode): {
  primary: EquipmentSpec[];
  secondary: EquipmentSpec[];
} {
  const targetCategory = getEquipmentCategoryForMode(mode);
  const primary: EquipmentSpec[] = [];
  const secondary: EquipmentSpec[] = [];
  for (const spec of EQUIPMENT_SPECS) {
    if (spec.category === targetCategory) {
      primary.push(spec);
    } else {
      secondary.push(spec);
    }
  }
  return { primary, secondary };
}

export function getEquipmentShortLabel(spec: EquipmentSpec): string {
  switch (spec.specId) {
    case 'S01':
      return '20ft';
    case 'S02':
      return '40ft';
    case 'S03':
      return '40ft HC';
    case 'S04':
      return '45ft HC';
    case 'S05':
      return 'LD3-45';
    case 'S06':
      return 'LD2';
    case 'S07':
      return 'LD3 (AKE)';
    case 'S08':
      return 'LD1 (AKC)';
    default:
      return spec.equipmentType
        .replace(' High Cube Dry Container', ' HC')
        .replace(' Dry Container', '')
        .replace(' Air ULD', '');
  }
}

// Semantic colors per transport mode (WCAG AA compliant contrast on tinted badges)
export function getModePalette(mode: TransportMode): {
  color: string;
  bgTint: string;
  borderTint: string;
  labelShort: string;
} {
  switch (mode) {
    case 'Udara':
      return {
        color: '#925c08',
        bgTint: '#fdf6e7',
        borderTint: '#ebd3a3',
        labelShort: 'Udara',
      };
    case 'Laut':
    case 'Laut / RoRo / Pelni':
      return {
        color: '#0e7490',
        bgTint: '#ecf7fa',
        borderTint: '#b4dce7',
        labelShort: mode === 'Laut' ? 'Laut' : 'Laut / RoRo',
      };
    case 'Darat':
      return {
        color: '#1f7a4c',
        bgTint: '#edf8f2',
        borderTint: '#b7dec7',
        labelShort: 'Darat',
      };
    case 'Darat / Laut':
    case 'Darat / Multimodal':
      return {
        color: '#6d28d9',
        bgTint: '#f5f0fd',
        borderTint: '#d7c3fa',
        labelShort: mode,
      };
  }
}

export interface DestinationOption {
  city: string;
  island: string;
  hubId: string;
  hubName: string;
  lat: number;
  lng: number;
  routeCount: number;
}

export const DESTINATION_OPTIONS: DestinationOption[] = (() => {
  const byCity = new Map<string, DestinationOption>();
  for (const rec of SHIPMENT_RECORDS) {
    const key = rec.destinationCityRaw.toLowerCase();
    const hub = getHubById(rec.destinationHubId);
    if (!hub) continue;
    const existing = byCity.get(key);
    if (existing) {
      existing.routeCount += 1;
    } else {
      byCity.set(key, {
        city: rec.destinationCityRaw,
        island: hub.island,
        hubId: hub.id,
        hubName: hub.hubName,
        lat: hub.lat,
        lng: hub.lng,
        routeCount: 1,
      });
    }
  }
  return Array.from(byCity.values()).sort((a, b) => a.city.localeCompare(b.city));
})();

export const POPULAR_DESTINATIONS = [
  'Makassar',
  'Medan',
  'Balikpapan',
  'Denpasar',
];

export interface SimulatedUserCity {
  label: string;
  lat: number;
  lng: number;
}

export const QUICK_GPS_PRESETS: SimulatedUserCity[] = [
  { label: 'Jakarta Selatan', lat: -6.225, lng: 106.809 },
  { label: 'Bandung Kota', lat: -6.917, lng: 107.619 },
  { label: 'Surabaya Pusat', lat: -7.257, lng: 112.752 },
  { label: 'Malang Kota', lat: -7.966, lng: 112.632 },
];

export const ISLAND_GROUP_ORDER = [
  'Sumatra',
  'Java',
  'Bali & Nusa Tenggara',
  'Kalimantan',
  'Sulawesi',
  'Maluku',
  'Papua',
] as const;

/**
 * Normalizes raw Lead Time strings from the dataset (e.g. "5-7 HARI", "1-2 HARI")
 * into a single consistent Bahasa Indonesia format ("5–7 hari") without inventing
 * dates or SLAs for unparseable/missing values.
 */
export function formatLeadTime(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return 'Estimasi belum tersedia';

  const rangeMatch = trimmed.match(/^(\d+)\s*[-–—]\s*(\d+)\s*(?:hari|hr\.?)?$/i);
  if (rangeMatch) {
    return `${rangeMatch[1]}–${rangeMatch[2]} hari`;
  }

  const singleMatch = trimmed.match(/^(\d+)\s*(?:hari|hr\.?)?$/i);
  if (singleMatch) {
    return `${singleMatch[1]} hari`;
  }

  return trimmed
    .replace(/\bHARI\b/g, 'hari')
    .replace(/\bhr\.?\b/gi, 'hari')
    .replace(/\s*-\s*/g, '–');
}

// Generate smooth curved geodesic-like polyline coordinates [lat, lng] between two points
export function buildCurvedRoutePoints(
  start: [number, number],
  end: [number, number],
  segments = 36,
): [number, number][] {
  const [lat1, lng1] = start;
  const [lat2, lng2] = end;
  const dLat = lat2 - lat1;
  const dLng = lng2 - lng1;
  const dist = Math.hypot(dLat, dLng);

  // Subtle perpendicular northward curve proportional to distance
  const curvature = Math.min(2.6, Math.max(0.22, dist * 0.14));
  const midLat = (lat1 + lat2) / 2 + curvature * 0.65;
  const midLng = (lng1 + lng2) / 2;

  const pts: [number, number][] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const inv = 1 - t;
    const lat = inv * inv * lat1 + 2 * inv * t * midLat + t * t * lat2;
    const lng = inv * inv * lng1 + 2 * inv * t * midLng + t * t * lng2;
    pts.push([lat, lng]);
  }
  return pts;
}

// Optional live backend probe (gracefully falls back to built-in 21-table snapshot)
const API_BASE = process.env.NEXT_PUBLIC_API_URL?.trim() ?? '';

export async function checkBackendHealth(): Promise<'api' | 'snapshot'> {
  if (!API_BASE) return 'snapshot';
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1100);
    const res = await fetch(`${API_BASE}/api/health`, { signal: ctrl.signal });
    clearTimeout(timer);
    if (res.ok) return 'api';
  } catch {
    // Backend Express is offline; fall back cleanly to local 21-table snapshot
  }
  return 'snapshot';
}

// --- Accurate 3D Cargo Visualizer Types & Bin-Packing Engine ---

export type CargoItemKind = 'pallet' | 'carton' | 'drum' | 'crate' | 'coldbox';

export interface CargoItemTemplate {
  kind: CargoItemKind;
  name: string;
  subtitle: string;
  lengthM: number;
  widthM: number;
  heightM: number;
  weightKg: number;
  maxStack: number;
  accentColor: string;
}

export const CARGO_ITEM_CATALOG: CargoItemTemplate[] = [
  {
    kind: 'pallet',
    name: 'Palet Euro Standar',
    subtitle: 'Palet kayu + muatan stretch-wrap',
    lengthM: 1.2,
    widthM: 0.8,
    heightM: 1.0,
    weightKg: 420,
    maxStack: 2,
    accentColor: '#c48f5a',
  },
  {
    kind: 'carton',
    name: 'Kardus Ekspor Besar',
    subtitle: 'Karton 2-ply lakban & label kirim',
    lengthM: 0.6,
    widthM: 0.4,
    heightM: 0.45,
    weightKg: 24,
    maxStack: 5,
    accentColor: '#d4a373',
  },
  {
    kind: 'drum',
    name: 'Drum Industri 200L',
    subtitle: 'Silinder baja cair/kimia non-DG',
    lengthM: 0.6,
    widthM: 0.6,
    heightM: 0.88,
    weightKg: 210,
    maxStack: 2,
    accentColor: '#1d5b8c',
  },
  {
    kind: 'crate',
    name: 'Peti Kayu Mesin',
    subtitle: 'Rangka kayu ekspos kargo berat',
    lengthM: 1.45,
    widthM: 1.05,
    heightM: 1.1,
    weightKg: 650,
    maxStack: 2,
    accentColor: '#a67b43',
  },
  {
    kind: 'coldbox',
    name: 'Boks Rantai Dingin',
    subtitle: 'Insulated thermal chest 0–4 °C',
    lengthM: 0.8,
    widthM: 0.6,
    heightM: 0.65,
    weightKg: 48,
    maxStack: 3,
    accentColor: '#0e7490',
  },
];

export type CargoLoadQuantities = Record<CargoItemKind, number>;

export interface PlacedCargoUnit {
  id: string;
  template: CargoItemTemplate;
  // Center position in meters relative to container center (X = length, Y = height, Z = width)
  x: number;
  y: number;
  z: number;
  layerIndex: number;
}

export interface CargoPackResult {
  placed: PlacedCargoUnit[];
  overflowCount: number;
  requestedCount: number;
  totalWeightKg: number;
  placedWeightKg: number;
  placedVolumeM3: number;
  volumeUtilizationPct: number;
  payloadUtilizationPct: number;
  overweight: boolean;
  centerOfGravityRatio: number; // -1 (belakang/pintu) to +1 (depan/dinding)
}

/**
 * Deterministic 3D shelf-and-layer cargo packer honoring exact container interior meters
 * and Air ULD angled bottom chamfer geometry.
 */
export function packCargoIntoContainer(
  equipment: EquipmentSpec,
  quantities: CargoLoadQuantities,
): CargoPackResult {
  const L = equipment.lengthM;
  const W = equipment.widthM;
  const H = equipment.heightM;
  const isAirUld = equipment.category === 'Air ULD';

  // Expand items ordered largest-footprint first so heavy pallets/crates pack neatly at base
  const orderedKinds: CargoItemKind[] = ['crate', 'pallet', 'drum', 'coldbox', 'carton'];
  const itemsToPlace: CargoItemTemplate[] = [];
  let totalWeightKg = 0;

  for (const kind of orderedKinds) {
    const qty = Math.max(0, Math.floor(quantities[kind] ?? 0));
    const tpl = CARGO_ITEM_CATALOG.find((c) => c.kind === kind)!;
    for (let i = 0; i < qty; i++) {
      itemsToPlace.push(tpl);
      totalWeightKg += tpl.weightKg;
    }
  }

  // Group by kind into clean rows & stacks for neat realistic warehouse stuffing
  const placed: PlacedCargoUnit[] = [];
  const gap = 0.04;
  const wallMargin = 0.05;

  // Shelf cursor: X runs from front wall (-L/2) toward rear doors (+L/2)
  let cursorX = -L / 2 + wallMargin;
  let currentShelfMaxL = 0;
  let cursorZ = -W / 2 + wallMargin;
  let currentStackH = 0;
  let currentStackCount = 0;
  let currentStackKind: CargoItemKind | null = null;
  let currentFootprintL = 0;
  let currentFootprintW = 0;

  let overflowCount = 0;

  for (let i = 0; i < itemsToPlace.length; i++) {
    const item = itemsToPlace[i];
    const itemL = item.lengthM;
    const itemW = item.widthM;
    const itemH = item.heightM;

    // Air ULD has chamfered lower-right edge on Z > W*0.18 at Y < 0.55m; keep slightly tighter width
    const usableW = isAirUld ? W - wallMargin * 2 - 0.16 : W - wallMargin * 2;
    const usableL = L - wallMargin * 2;
    const usableH = H - 0.08;

    if (itemL > usableL || itemW > usableW || itemH > usableH) {
      overflowCount++;
      continue;
    }

    // Try stacking on current column if same item type and fits height & maxStack
    const canStack =
      currentStackKind === item.kind &&
      currentStackCount < item.maxStack &&
      currentStackH + itemH + gap <= usableH;

    if (canStack) {
      const centerX = cursorX + currentFootprintL / 2;
      const centerZ = cursorZ + currentFootprintW / 2;
      const centerY = -H / 2 + 0.04 + currentStackH + itemH / 2;

      placed.push({
        id: `${item.kind}-${i}`,
        template: item,
        x: centerX,
        y: centerY,
        z: centerZ,
        layerIndex: currentStackCount + 1,
      });
      currentStackH += itemH + gap;
      currentStackCount += 1;
      continue;
    }

    // Otherwise advance along Z (across container width) if we already placed something on this column
    if (currentStackCount > 0) {
      cursorZ += currentFootprintW + gap;
    }

    // Check if item fits in remaining Z width on this X shelf
    const maxZ = -W / 2 + wallMargin + usableW;
    if (cursorZ + itemW > maxZ + 0.001) {
      // Advance to next X shelf along container length
      cursorX += currentShelfMaxL + gap;
      cursorZ = -W / 2 + wallMargin;
      currentShelfMaxL = 0;
    }

    // Check if item fits in remaining X length
    const maxX = -L / 2 + wallMargin + usableL;
    if (cursorX + itemL > maxX + 0.001) {
      overflowCount++;
      continue;
    }

    // Place at base of new column
    const centerX = cursorX + itemL / 2;
    const centerZ = cursorZ + itemW / 2;
    const centerY = -H / 2 + 0.04 + itemH / 2;

    placed.push({
      id: `${item.kind}-${i}`,
      template: item,
      x: centerX,
      y: centerY,
      z: centerZ,
      layerIndex: 1,
    });

    currentStackKind = item.kind;
    currentStackCount = 1;
    currentStackH = itemH + gap;
    currentFootprintL = itemL;
    currentFootprintW = itemW;
    currentShelfMaxL = Math.max(currentShelfMaxL, itemL);
  }

  let placedWeightKg = 0;
  let placedVolumeM3 = 0;
  let weightedXSum = 0;

  for (const unit of placed) {
    placedWeightKg += unit.template.weightKg;
    const vol =
      unit.template.kind === 'drum'
        ? Math.PI * (unit.template.lengthM / 2) ** 2 * unit.template.heightM
        : unit.template.lengthM * unit.template.widthM * unit.template.heightM;
    placedVolumeM3 += vol;
    weightedXSum += unit.x * unit.template.weightKg;
  }

  const volumeUtilizationPct = Math.min(
    100,
    Math.round((placedVolumeM3 / Math.max(equipment.capacityM3, 0.1)) * 100),
  );
  const payloadUtilizationPct = Math.round(
    (placedWeightKg / Math.max(equipment.payloadKg, 1)) * 100,
  );
  const centerOfGravityRatio =
    placedWeightKg > 0 ? Math.max(-1, Math.min(1, weightedXSum / placedWeightKg / (L / 2))) : 0;

  return {
    placed,
    overflowCount,
    requestedCount: itemsToPlace.length,
    totalWeightKg,
    placedWeightKg,
    placedVolumeM3,
    volumeUtilizationPct,
    payloadUtilizationPct,
    overweight: placedWeightKg > equipment.payloadKg,
    centerOfGravityRatio,
  };
}

/**
 * Generates a realistic mixed cargo manifest matching a target route weight (kg) and transport mode.
 */
export function buildSuggestedManifestForWeight(
  targetWeightKg: number,
  mode?: TransportMode,
): CargoLoadQuantities {
  const safeWeight = Math.max(20, targetWeightKg);
  if (mode === 'Udara') {
    const coldBoxes = Math.min(4, Math.floor(safeWeight / 90));
    const rem = Math.max(0, safeWeight - coldBoxes * 48);
    const cartons = Math.max(1, Math.min(28, Math.round(rem / 24)));
    return { pallet: 0, carton: cartons, drum: 0, crate: 0, coldbox: coldBoxes };
  }

  if (safeWeight < 350) {
    const cartons = Math.max(2, Math.round(safeWeight / 24));
    return { pallet: 0, carton: cartons, drum: 0, crate: 0, coldbox: 0 };
  }

  const pallets = Math.min(14, Math.max(1, Math.floor((safeWeight * 0.55) / 420)));
  const drums = safeWeight >= 900 ? Math.min(8, Math.max(2, Math.floor((safeWeight * 0.25) / 210))) : 0;
  const rem = Math.max(0, safeWeight - pallets * 420 - drums * 210);
  const cartons = Math.max(2, Math.min(32, Math.round(rem / 24)));
  return { pallet: pallets, carton: cartons, drum: drums, crate: 0, coldbox: 0 };
}

function sortBySmallestCapacity(specs: EquipmentSpec[]): EquipmentSpec[] {
  return specs
    .slice()
    .sort((a, b) => a.capacityM3 - b.capacityM3 || a.payloadKg - b.payloadKg);
}

function specAccommodatesLoad(
  spec: EquipmentSpec,
  weightKg: number,
  quantities?: CargoLoadQuantities,
): boolean {
  if (weightKg > spec.payloadKg) return false;
  if (!quantities) return true;
  const pack = packCargoIntoContainer(spec, quantities);
  return pack.overflowCount === 0 && !pack.overweight && pack.placedWeightKg <= spec.payloadKg;
}

/**
 * Selects the default compatible Equipment Spec for a Transport Mode.
 * When a non-empty load is provided, picks the smallest compatible spec that fits it;
 * otherwise returns the first spec in the mode's primary category.
 */
export function getDefaultCompatibleEquipment(
  mode: TransportMode,
  quantities?: CargoLoadQuantities,
  weightKg = 0,
): EquipmentSpec {
  const { primary } = getEquipmentSpecsForMode(mode);
  const hasItems = quantities
    ? Object.values(quantities).some((qty) => Math.max(0, Math.floor(qty ?? 0)) > 0)
    : false;
  const safeWeight = Math.max(0, Number.isFinite(weightKg) ? weightKg : 0);

  if (!hasItems && safeWeight === 0) {
    return primary[0] ?? EQUIPMENT_SPECS[0];
  }

  const ordered = sortBySmallestCapacity(primary);
  const fit = ordered.find((spec) => specAccommodatesLoad(spec, safeWeight, quantities));
  return fit ?? primary[0] ?? EQUIPMENT_SPECS[0];
}

/**
 * Finds the smallest compatible Equipment Spec (excluding currentSpecId) that
 * accommodates both the load weight and physical cargo dimensions without overflow
 * or payload overrun. Returns null if no compatible spec can fit the load.
 */
export function findRecommendedEquipment(
  weightKg: number,
  quantities: CargoLoadQuantities,
  mode: TransportMode,
  currentSpecId: string,
): EquipmentSpec | null {
  const safeWeight = Math.max(0, Number.isFinite(weightKg) ? weightKg : 0);
  const { primary } = getEquipmentSpecsForMode(mode);
  const candidates = sortBySmallestCapacity(
    primary.filter((spec) => spec.specId !== currentSpecId),
  );

  for (const candidate of candidates) {
    if (specAccommodatesLoad(candidate, safeWeight, quantities)) {
      return candidate;
    }
  }
  return null;
}
