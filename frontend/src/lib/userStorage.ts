export interface SavedSearchItem {
  search_id: number;
  label: string | null;
  origin_unlocode: string | null;
  destination_query: string;
  weight_kg: number;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  cargo_type: 'regular' | 'coldchain';
  commodity_id: string | null;
  transport_mode: string | null;
  carrier_id: string | null;
  created_at: string;
}

export interface CalculationHistoryItem {
  history_id: number;
  origin_unlocode: string | null;
  destination_query: string;
  weight_kg: number;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  cargo_type: 'regular' | 'coldchain';
  commodity_id: string | null;
  selected_record_id: string | null;
  estimated_tariff_idr: number | null;
  billable_weight_kg: number | null;
  result_count: number;
  created_at: string;
}

const SAVED_SEARCHES_KEY = 'nusantara_saved_searches_v1';
const CALC_HISTORY_KEY = 'nusantara_calc_history_v1';

function readLocalArray<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeLocalArray<T>(key: string, items: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function fetchSavedSearches(): SavedSearchItem[] {
  return readLocalArray<SavedSearchItem>(SAVED_SEARCHES_KEY);
}

export interface CreateSavedSearchPayload {
  label?: string | null;
  originUnlocode?: string | null;
  destinationQuery: string;
  weightKg: number;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  cargoType: 'regular' | 'coldchain';
  commodityId?: string | null;
  transportMode?: string | null;
  carrierId?: string | null;
}

export function createSavedSearch(payload: CreateSavedSearchPayload): SavedSearchItem {
  const existing = readLocalArray<SavedSearchItem>(SAVED_SEARCHES_KEY);
  const item: SavedSearchItem = {
    search_id: Date.now(),
    label: payload.label ?? null,
    origin_unlocode: payload.originUnlocode ?? null,
    destination_query: payload.destinationQuery,
    weight_kg: payload.weightKg,
    length_cm: payload.lengthCm ?? null,
    width_cm: payload.widthCm ?? null,
    height_cm: payload.heightCm ?? null,
    cargo_type: payload.cargoType,
    commodity_id: payload.commodityId ?? null,
    transport_mode: payload.transportMode ?? null,
    carrier_id: payload.carrierId ?? null,
    created_at: new Date().toISOString(),
  };
  writeLocalArray(SAVED_SEARCHES_KEY, [item, ...existing].slice(0, 30));
  return item;
}

export function deleteSavedSearch(searchId: number): void {
  const existing = readLocalArray<SavedSearchItem>(SAVED_SEARCHES_KEY);
  writeLocalArray(
    SAVED_SEARCHES_KEY,
    existing.filter((item) => item.search_id !== searchId),
  );
}

export function fetchCalculationHistory(): CalculationHistoryItem[] {
  return readLocalArray<CalculationHistoryItem>(CALC_HISTORY_KEY);
}

export interface RecordHistoryPayload {
  originUnlocode?: string | null;
  destinationQuery: string;
  weightKg: number;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  cargoType: 'regular' | 'coldchain';
  commodityId?: string | null;
  selectedRecordId?: string | null;
  estimatedTariffIdr?: number | null;
  billableWeightKg?: number | null;
  resultCount: number;
}

export function recordCalculationHistory(payload: RecordHistoryPayload): CalculationHistoryItem {
  const existing = readLocalArray<CalculationHistoryItem>(CALC_HISTORY_KEY);
  const item: CalculationHistoryItem = {
    history_id: Date.now(),
    origin_unlocode: payload.originUnlocode ?? null,
    destination_query: payload.destinationQuery,
    weight_kg: payload.weightKg,
    length_cm: payload.lengthCm ?? null,
    width_cm: payload.widthCm ?? null,
    height_cm: payload.heightCm ?? null,
    cargo_type: payload.cargoType,
    commodity_id: payload.commodityId ?? null,
    selected_record_id: payload.selectedRecordId ?? null,
    estimated_tariff_idr: payload.estimatedTariffIdr ?? null,
    billable_weight_kg: payload.billableWeightKg ?? null,
    result_count: payload.resultCount,
    created_at: new Date().toISOString(),
  };
  writeLocalArray(CALC_HISTORY_KEY, [item, ...existing].slice(0, 20));
  return item;
}
