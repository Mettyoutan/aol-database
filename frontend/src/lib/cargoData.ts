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

export interface CargoManifestItem {
  id: string;
  kind: CargoItemKind;
  name: string;
  lengthM: number;
  widthM: number;
  heightM: number;
  weightKg: number;
  maxStack: number;
  accentColor: string;
  quantity: number;
  isCustom?: boolean;
}

export type CargoLoadInput = CargoLoadQuantities | CargoManifestItem[];

export interface PlacedCargoUnit {
  id: string;
  item: CargoManifestItem;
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

const CATALOG_BY_KIND = new Map<CargoItemKind, CargoItemTemplate>(
  CARGO_ITEM_CATALOG.map((tpl) => [tpl.kind, tpl]),
);

export function createDefaultManifestItems(): CargoManifestItem[] {
  return CARGO_ITEM_CATALOG.map((tpl) => ({
    id: `preset-${tpl.kind}`,
    kind: tpl.kind,
    name: tpl.name,
    lengthM: tpl.lengthM,
    widthM: tpl.widthM,
    heightM: tpl.heightM,
    weightKg: tpl.weightKg,
    maxStack: tpl.maxStack,
    accentColor: tpl.accentColor,
    quantity: 0,
    isCustom: false,
  }));
}

export function mergeSimulatedManifestWithDefaults(
  simulated: CargoManifestItem[],
): CargoManifestItem[] {
  const qtyById = new Map<string, number>();
  for (const item of simulated) {
    qtyById.set(item.id, Math.max(0, Math.floor(item.quantity ?? 0)));
  }
  return createDefaultManifestItems().map((preset) => ({
    ...preset,
    quantity: qtyById.get(preset.id) ?? 0,
  }));
}

export function isPresetItemModified(item: CargoManifestItem): boolean {
  if (item.isCustom) return false;
  const base = CATALOG_BY_KIND.get(item.kind);
  if (!base) return false;
  return (
    item.name !== base.name ||
    item.weightKg !== base.weightKg ||
    Math.abs(item.lengthM - base.lengthM) > 1e-4 ||
    Math.abs(item.widthM - base.widthM) > 1e-4 ||
    Math.abs(item.heightM - base.heightM) > 1e-4
  );
}

export function resetPresetManifestItem(item: CargoManifestItem): CargoManifestItem {
  const base = CATALOG_BY_KIND.get(item.kind);
  if (!base) return item;
  return {
    ...item,
    name: base.name,
    lengthM: base.lengthM,
    widthM: base.widthM,
    heightM: base.heightM,
    weightKg: base.weightKg,
    maxStack: base.maxStack,
    accentColor: base.accentColor,
    isCustom: false,
  };
}

export function getPresetChipLabel(kind: CargoItemKind): string {
  switch (kind) {
    case 'pallet':
      return 'Palet Euro';
    case 'carton':
      return 'Kardus';
    case 'drum':
      return 'Drum 200L';
    case 'crate':
      return 'Peti Kayu';
    case 'coldbox':
      return 'Boks Dingin';
  }
}

export function getShapeLabel(kind: CargoItemKind): string {
  switch (kind) {
    case 'pallet':
      return 'Palet';
    case 'carton':
      return 'Kardus';
    case 'drum':
      return 'Drum';
    case 'crate':
      return 'Peti Kayu';
    case 'coldbox':
      return 'Boks Dingin';
  }
}

export function doesItemExceedEquipment(
  lengthCm: number,
  widthCm: number,
  heightCm: number,
  equipment: EquipmentSpec,
): boolean {
  const wallMargin = 0.05;
  const isAirUld = equipment.category === 'Air ULD';
  const usableL = equipment.lengthM - wallMargin * 2;
  const usableW = isAirUld
    ? equipment.widthM - wallMargin * 2 - 0.16
    : equipment.widthM - wallMargin * 2;
  const usableH = equipment.heightM - 0.08;

  const lengthM = lengthCm / 100;
  const widthM = widthCm / 100;
  const heightM = heightCm / 100;

  return lengthM > usableL + 1e-6 || widthM > usableW + 1e-6 || heightM > usableH + 1e-6;
}

export function manifestItemsFromQuantities(
  quantities: CargoLoadQuantities,
): CargoManifestItem[] {
  return createDefaultManifestItems().map((item) => ({
    ...item,
    quantity: Math.max(0, Math.floor(quantities[item.kind] ?? 0)),
  }));
}

function itemToTemplate(item: CargoManifestItem): CargoItemTemplate {
  const base = CATALOG_BY_KIND.get(item.kind);
  return {
    kind: item.kind,
    name: item.name,
    subtitle: item.isCustom ? 'Muatan custom' : (base?.subtitle ?? ''),
    lengthM: item.lengthM,
    widthM: item.widthM,
    heightM: item.heightM,
    weightKg: item.weightKg,
    maxStack: item.maxStack,
    accentColor: item.accentColor,
  };
}

/**
 * Deterministic 3D shelf-and-layer cargo packer for arbitrary manifest items
 * honoring exact container interior meters and Air ULD angled bottom chamfer geometry.
 */
export function packCargoItemsIntoContainer(
  equipment: EquipmentSpec,
  items: CargoManifestItem[],
): CargoPackResult {
  const L = equipment.lengthM;
  const W = equipment.widthM;
  const H = equipment.heightM;
  const isAirUld = equipment.category === 'Air ULD';

  // Sort item definitions by footprint area descending, then weight descending, then id ascending
  const sortedItems = items
    .filter((item) => Math.max(0, Math.floor(item.quantity ?? 0)) > 0)
    .slice()
    .sort((a, b) => {
      const areaDiff = b.lengthM * b.widthM - a.lengthM * a.widthM;
      if (Math.abs(areaDiff) > 1e-6) return areaDiff;
      const weightDiff = b.weightKg - a.weightKg;
      if (weightDiff !== 0) return weightDiff;
      return a.id.localeCompare(b.id);
    });

  const itemsToPlace: CargoManifestItem[] = [];
  let totalWeightKg = 0;

  for (const item of sortedItems) {
    const qty = Math.max(0, Math.floor(item.quantity ?? 0));
    for (let i = 0; i < qty; i++) {
      itemsToPlace.push(item);
      totalWeightKg += item.weightKg;
    }
  }

  const placed: PlacedCargoUnit[] = [];
  const gap = 0.04;
  const wallMargin = 0.05;
  const usableW = isAirUld ? W - wallMargin * 2 - 0.16 : W - wallMargin * 2;
  const usableL = L - wallMargin * 2;
  const usableH = H - 0.08;
  const maxZ = -W / 2 + wallMargin + usableW;
  const maxX = -L / 2 + wallMargin + usableL;

  // Shelf cursor: X runs from front wall (-L/2) toward rear doors (+L/2)
  let cursorX = -L / 2 + wallMargin;
  let currentShelfMaxL = 0;
  let cursorZ = -W / 2 + wallMargin;
  let currentStackH = 0;
  let currentStackCount = 0;
  let currentStackItemId: string | null = null;
  let currentFootprintL = 0;
  let currentFootprintW = 0;

  let overflowCount = 0;

  for (let i = 0; i < itemsToPlace.length; i++) {
    const item = itemsToPlace[i];
    const itemL = item.lengthM;
    const itemW = item.widthM;
    const itemH = item.heightM;
    const maxStack = Math.max(1, Math.floor(item.maxStack ?? 1));

    if (
      itemL <= 0 ||
      itemW <= 0 ||
      itemH <= 0 ||
      itemL > usableL ||
      itemW > usableW ||
      itemH > usableH
    ) {
      overflowCount++;
      continue;
    }

    // Try stacking on current column if same item.id and fits height & maxStack
    const canStack =
      currentStackItemId === item.id &&
      currentStackCount < maxStack &&
      currentStackH + itemH + gap <= usableH;

    if (canStack) {
      const centerX = cursorX + currentFootprintL / 2;
      const centerZ = cursorZ + currentFootprintW / 2;
      const centerY = -H / 2 + 0.04 + currentStackH + itemH / 2;

      placed.push({
        id: `${item.id}-${i}`,
        item,
        template: itemToTemplate(item),
        x: centerX,
        y: centerY,
        z: centerZ,
        layerIndex: currentStackCount + 1,
      });
      currentStackH += itemH + gap;
      currentStackCount += 1;
      continue;
    }

    // Compute candidate column/shelf position before mutating cursors
    let nextX = cursorX;
    let nextZ = currentStackCount > 0 ? cursorZ + currentFootprintW + gap : cursorZ;
    let nextShelfMaxL = currentShelfMaxL;

    if (nextZ + itemW > maxZ + 0.001) {
      nextX = cursorX + currentShelfMaxL + gap;
      nextZ = -W / 2 + wallMargin;
      nextShelfMaxL = 0;
    }

    if (nextX + itemL > maxX + 0.001) {
      overflowCount++;
      continue;
    }

    cursorX = nextX;
    cursorZ = nextZ;

    const centerX = cursorX + itemL / 2;
    const centerZ = cursorZ + itemW / 2;
    const centerY = -H / 2 + 0.04 + itemH / 2;

    placed.push({
      id: `${item.id}-${i}`,
      item,
      template: itemToTemplate(item),
      x: centerX,
      y: centerY,
      z: centerZ,
      layerIndex: 1,
    });

    currentStackItemId = item.id;
    currentStackCount = 1;
    currentStackH = itemH + gap;
    currentFootprintL = itemL;
    currentFootprintW = itemW;
    currentShelfMaxL = Math.max(nextShelfMaxL, itemL);
  }

  let placedWeightKg = 0;
  let placedVolumeM3 = 0;
  let weightedXSum = 0;

  for (const unit of placed) {
    placedWeightKg += unit.item.weightKg;
    const vol =
      unit.item.kind === 'drum'
        ? Math.PI * (Math.min(unit.item.lengthM, unit.item.widthM) / 2) ** 2 * unit.item.heightM
        : unit.item.lengthM * unit.item.widthM * unit.item.heightM;
    placedVolumeM3 += vol;
    weightedXSum += unit.x * unit.item.weightKg;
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
 * Backward-compatible wrapper accepting legacy 5-kind CargoLoadQuantities.
 */
export function packCargoIntoContainer(
  equipment: EquipmentSpec,
  quantities: CargoLoadQuantities,
): CargoPackResult {
  return packCargoItemsIntoContainer(equipment, manifestItemsFromQuantities(quantities));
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

function normalizeLoadToItems(
  load: CargoLoadInput | null | undefined,
): CargoManifestItem[] | null {
  if (!load) return null;
  if (Array.isArray(load)) return load;
  return manifestItemsFromQuantities(load);
}

function hasAnyManifestUnits(items: CargoManifestItem[] | null): boolean {
  if (!items) return false;
  return items.some((item) => Math.max(0, Math.floor(item.quantity ?? 0)) > 0);
}

function sortBySmallestCapacity(specs: EquipmentSpec[]): EquipmentSpec[] {
  return specs
    .slice()
    .sort((a, b) => a.capacityM3 - b.capacityM3 || a.payloadKg - b.payloadKg);
}

function specAccommodatesLoad(
  spec: EquipmentSpec,
  weightKg: number,
  items: CargoManifestItem[] | null,
): boolean {
  if (weightKg > spec.payloadKg) return false;
  if (!items || !hasAnyManifestUnits(items)) return true;
  const pack = packCargoItemsIntoContainer(spec, items);
  return pack.overflowCount === 0 && !pack.overweight && pack.placedWeightKg <= spec.payloadKg;
}

/**
 * Scales a candidate quantity mix down proportionally when needed so that
 * simulated 3D cargo fills the target container cleanly with zero false overflow.
 */
function fitSimulatedQuantitiesToEquipment(
  equipment: EquipmentSpec,
  desired: CargoLoadQuantities,
): CargoManifestItem[] {
  const initialItems = manifestItemsFromQuantities(desired);
  if (packCargoItemsIntoContainer(equipment, initialItems).overflowCount === 0) {
    return initialItems;
  }

  const kinds: CargoItemKind[] = ['crate', 'pallet', 'drum', 'coldbox', 'carton'];
  const scaleQuantities = (factor: number): CargoManifestItem[] => {
    const scaled: CargoLoadQuantities = {
      pallet: 0,
      carton: 0,
      drum: 0,
      crate: 0,
      coldbox: 0,
    };
    for (const kind of kinds) {
      scaled[kind] = Math.floor((desired[kind] ?? 0) * factor);
    }
    return manifestItemsFromQuantities(scaled);
  };

  let lo = 0;
  let hi = 1;
  let best: CargoManifestItem[] | null = null;

  for (let iter = 0; iter < 8; iter++) {
    const mid = (lo + hi) / 2;
    const candidate = scaleQuantities(mid);
    const pack = packCargoItemsIntoContainer(equipment, candidate);
    if (pack.overflowCount === 0) {
      best = candidate;
      lo = mid;
    } else {
      hi = mid;
    }
  }

  // Fallback guarantee: at least 1 carton fits inside every Equipment Spec
  if (!best || !hasAnyManifestUnits(best)) {
    return manifestItemsFromQuantities({
      pallet: 0,
      carton: 1,
      drum: 0,
      crate: 0,
      coldbox: 0,
    });
  }

  // Top up remaining spare shelf space greedily (without exceeding desired counts)
  const current = best.map((item) => ({ ...item }));
  const topUpOrder: CargoItemKind[] = ['crate', 'pallet', 'drum', 'coldbox', 'carton'];
  for (const kind of topUpOrder) {
    const targetQty = desired[kind] ?? 0;
    if (targetQty <= 0) continue;
    const item = current.find((entry) => entry.kind === kind);
    if (!item) continue;
    while (item.quantity < targetQty) {
      item.quantity += 1;
      if (packCargoItemsIntoContainer(equipment, current).overflowCount > 0) {
        item.quantity -= 1;
        break;
      }
    }
  }

  return current;
}

/**
 * Generates a full-scale, realistic 3D cargo manifest matching targetWeightKg
 * from 10 kg up to maximum Sea Container (28,560 kg) or Air ULD (1,588 kg) payload,
 * proportionally filling the active Equipment Spec with zero false overflow.
 */
export function buildSimulatedManifestForWeight(
  targetWeightKg: number,
  equipment: EquipmentSpec,
  mode?: TransportMode,
): CargoManifestItem[] {
  const safeWeight = Math.max(1, Number.isFinite(targetWeightKg) ? targetWeightKg : 1);
  const isAir = mode === 'Udara' || equipment.category === 'Air ULD';

  if (isAir) {
    if (safeWeight <= 120) {
      return fitSimulatedQuantitiesToEquipment(equipment, {
        pallet: 0,
        carton: Math.max(1, Math.round(safeWeight / 24)),
        drum: 0,
        crate: 0,
        coldbox: 0,
      });
    }

    const payloadSpan = Math.max(1, equipment.payloadKg - 120);
    const progress = Math.min(1, Math.max(0, (safeWeight - 120) / payloadSpan));
    const maxVisualWeight = Math.max(180, equipment.capacityM3 * 95);
    const visualWeight = 120 + progress * (maxVisualWeight - 120);

    const coldboxes = Math.max(1, Math.min(6, Math.floor((visualWeight * 0.45) / 48)));
    const rem = Math.max(24, visualWeight - coldboxes * 48);
    const cartons = Math.max(2, Math.min(20, Math.round(rem / 24)));

    return fitSimulatedQuantitiesToEquipment(equipment, {
      pallet: 0,
      carton: cartons,
      drum: 0,
      crate: 0,
      coldbox: coldboxes,
    });
  }

  // Non-air (Sea Container)
  if (safeWeight < 250) {
    return fitSimulatedQuantitiesToEquipment(equipment, {
      pallet: 0,
      carton: Math.max(1, Math.round(safeWeight / 24)),
      drum: 0,
      crate: 0,
      coldbox: 0,
    });
  }

  if (safeWeight <= 3000) {
    const pallets = Math.max(1, Math.floor((safeWeight * 0.72) / 420));
    const rem = Math.max(0, safeWeight - pallets * 420);
    const cartons = Math.min(20, Math.max(1, Math.round(rem / 24)));
    return fitSimulatedQuantitiesToEquipment(equipment, {
      pallet: pallets,
      carton: cartons,
      drum: 0,
      crate: 0,
      coldbox: 0,
    });
  }

  // > 3,000 kg: scale smoothly across full container volume up to max payload (no 14-pallet cap)
  const payloadSpan = Math.max(1, equipment.payloadKg - 3000);
  const progress = Math.min(1, Math.max(0, (safeWeight - 3000) / payloadSpan));

  // Transition naturally from balanced mixed loads to high-density crate-led full loads
  const crateShare = 0.35 + progress * 0.50; // 0.35 -> 0.85
  const palletShare = 0.40 - progress * 0.30; // 0.40 -> 0.10
  const drumShare = 0.15 - progress * 0.15; // 0.15 -> 0.00
  const cartonShare = 0.10 - progress * 0.05; // 0.10 -> 0.05

  // Compute physical target weight scaled toward full container payload
  const minVisualWeight = Math.min(equipment.payloadKg, 4200);
  const visualWeight = minVisualWeight + progress * Math.max(0, equipment.payloadKg - minVisualWeight);

  const crates = Math.max(1, Math.round((visualWeight * crateShare) / 650));
  const pallets = Math.max(1, Math.round((visualWeight * palletShare) / 420));
  const drums = progress >= 0.8 ? 0 : Math.max(1, Math.round((visualWeight * drumShare) / 210));
  const cartons = Math.max(2, Math.min(60, Math.round((visualWeight * cartonShare) / 24)));

  return fitSimulatedQuantitiesToEquipment(equipment, {
    pallet: pallets,
    carton: cartons,
    drum: drums,
    crate: crates,
    coldbox: 0,
  });
}

/**
 * Selects the default compatible Equipment Spec for a Transport Mode.
 * When a non-empty load is provided, picks the smallest compatible spec that fits it;
 * otherwise returns the first spec in the mode's primary category.
 */
export function getDefaultCompatibleEquipment(
  mode: TransportMode,
  load?: CargoLoadInput | null,
  weightKg = 0,
): EquipmentSpec {
  const { primary } = getEquipmentSpecsForMode(mode);
  const items = normalizeLoadToItems(load);
  const safeWeight = Math.max(0, Number.isFinite(weightKg) ? weightKg : 0);

  if (!hasAnyManifestUnits(items) && safeWeight === 0) {
    return primary[0] ?? EQUIPMENT_SPECS[0];
  }

  const ordered = sortBySmallestCapacity(primary);
  const fit = ordered.find((spec) => specAccommodatesLoad(spec, safeWeight, items));
  return fit ?? primary[0] ?? EQUIPMENT_SPECS[0];
}

/**
 * Finds the smallest compatible Equipment Spec (excluding currentSpecId) that
 * accommodates both the load weight and physical cargo dimensions without overflow
 * or payload overrun. Returns null if no compatible spec can fit the load.
 */
export function findRecommendedEquipment(
  weightKg: number,
  load: CargoLoadInput | null | undefined,
  mode: TransportMode,
  currentSpecId: string,
): EquipmentSpec | null {
  const safeWeight = Math.max(0, Number.isFinite(weightKg) ? weightKg : 0);
  const items = normalizeLoadToItems(load);
  const { primary } = getEquipmentSpecsForMode(mode);
  const candidates = sortBySmallestCapacity(
    primary.filter((spec) => spec.specId !== currentSpecId),
  );

  for (const candidate of candidates) {
    if (specAccommodatesLoad(candidate, safeWeight, items)) {
      return candidate;
    }
  }
  return null;
}

// --- Stage 2 Quick Weight (Piecewise Slider & Mode-Adaptive Presets) ---

export const MIN_QUICK_WEIGHT_KG = 1;
export const MAX_QUICK_WEIGHT_KG = 30000;

export function clampQuickWeight(value: number): number {
  if (!Number.isFinite(value) || value < MIN_QUICK_WEIGHT_KG) {
    return MIN_QUICK_WEIGHT_KG;
  }
  if (value > MAX_QUICK_WEIGHT_KG) {
    return MAX_QUICK_WEIGHT_KG;
  }
  return Math.round(value);
}

export interface QuickWeightPreset {
  weightKg: number;
  label: string;
}

export function getDefaultQuickWeightKg(mode: TransportMode): number {
  return mode === 'Udara' ? 100 : 500;
}

export function getQuickWeightPresets(mode: TransportMode): QuickWeightPreset[] {
  if (mode === 'Udara') {
    return [
      { weightKg: 20, label: '20 kg' },
      { weightKg: 100, label: '100 kg' },
      { weightKg: 300, label: '300 kg' },
      { weightKg: 800, label: '800 kg' },
      { weightKg: 1200, label: '1,2 ton' },
    ];
  }
  return [
    { weightKg: 100, label: '100 kg' },
    { weightKg: 500, label: '500 kg' },
    { weightKg: 1000, label: '1 ton' },
    { weightKg: 5000, label: '5 ton' },
    { weightKg: 15000, label: '15 ton' },
  ];
}

function roundToStep(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/**
 * Converts a piecewise non-linear slider position (0..1000) to cargo weight (kg).
 * Sea Container: 0..350 -> 10..1,000 (step 10), 350..700 -> 1,000..10,000 (step 100), 700..1000 -> 10,000..maxPayload (step 250).
 * Air ULD: 0..500 -> 10..300 (step 5), 500..1000 -> 300..maxPayload (step 25).
 */
export function sliderToWeightKg(
  sliderPos: number,
  maxPayloadKg: number,
  isAir: boolean,
): number {
  const pos = Math.max(0, Math.min(1000, Number.isFinite(sliderPos) ? sliderPos : 0));
  const safeMax = Math.max(isAir ? 350 : 10500, Number.isFinite(maxPayloadKg) ? maxPayloadKg : 10500);

  if (pos <= 0) return 10;
  if (pos >= 1000) return safeMax;

  if (isAir) {
    if (pos <= 500) {
      const raw = 10 + (pos / 500) * (300 - 10);
      return Math.max(10, Math.min(300, roundToStep(raw, 5)));
    }
    const raw = 300 + ((pos - 500) / 500) * (safeMax - 300);
    return Math.max(300, Math.min(safeMax, roundToStep(raw, 25)));
  }

  if (pos <= 350) {
    const raw = 10 + (pos / 350) * (1000 - 10);
    return Math.max(10, Math.min(1000, roundToStep(raw, 10)));
  }
  if (pos <= 700) {
    const raw = 1000 + ((pos - 350) / 350) * (10000 - 1000);
    return Math.max(1000, Math.min(10000, roundToStep(raw, 100)));
  }
  const raw = 10000 + ((pos - 700) / 300) * (safeMax - 10000);
  return Math.max(10000, Math.min(safeMax, roundToStep(raw, 250)));
}

/**
 * Inverse of sliderToWeightKg: converts cargo weight (kg) to slider position (0..1000).
 * Weights above maxPayloadKg pin cleanly at 1000.
 */
export function weightKgToSlider(
  weightKg: number,
  maxPayloadKg: number,
  isAir: boolean,
): number {
  const safeWeight = Number.isFinite(weightKg) ? weightKg : 10;
  const safeMax = Math.max(isAir ? 350 : 10500, Number.isFinite(maxPayloadKg) ? maxPayloadKg : 10500);

  if (safeWeight <= 10) return 0;
  if (safeWeight >= safeMax) return 1000;

  if (isAir) {
    if (safeWeight <= 300) {
      return Math.round(((safeWeight - 10) / (300 - 10)) * 500);
    }
    return Math.round(500 + ((safeWeight - 300) / (safeMax - 300)) * 500);
  }

  if (safeWeight <= 1000) {
    return Math.round(((safeWeight - 10) / (1000 - 10)) * 350);
  }
  if (safeWeight <= 10000) {
    return Math.round(350 + ((safeWeight - 1000) / (10000 - 1000)) * 350);
  }
  return Math.round(700 + ((safeWeight - 10000) / (safeMax - 10000)) * 300);
}
