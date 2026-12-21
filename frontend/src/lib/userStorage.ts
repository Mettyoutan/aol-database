import type { BackendMode } from '@/lib/authContext';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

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

function savedKey(username: string): string {
  return `nusantara_saved_searches_${username}`;
}

function historyKey(username: string): string {
  return `nusantara_calc_history_${username}`;
}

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
    // Ignore quota errors
  }
}

export async function fetchSavedSearches(
  username: string,
  backendMode: BackendMode,
): Promise<SavedSearchItem[]> {
  if (backendMode === 'api') {
    try {
      const res = await fetch(`${API_BASE}/api/user/saved-searches`, { credentials: 'include' });
      if (res.ok) {
        const json = (await res.json()) as { data: SavedSearchItem[] };
        return json.data ?? [];
      }
    } catch {
      // Fallback ke localStorage
    }
  }
  return readLocalArray<SavedSearchItem>(savedKey(username));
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

export async function createSavedSearch(
  username: string,
  backendMode: BackendMode,
  payload: CreateSavedSearchPayload,
): Promise<SavedSearchItem> {
  if (backendMode === 'api') {
    try {
      const res = await fetch(`${API_BASE}/api/user/saved-searches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = (await res.json()) as { data: SavedSearchItem };
        return json.data;
      }
    } catch {
      // Fallback ke localStorage
    }
  }

  const existing = readLocalArray<SavedSearchItem>(savedKey(username));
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
  writeLocalArray(savedKey(username), [item, ...existing].slice(0, 30));
  return item;
}

export async function deleteSavedSearch(
  username: string,
  backendMode: BackendMode,
  searchId: number,
): Promise<void> {
  if (backendMode === 'api') {
    try {
      const res = await fetch(`${API_BASE}/api/user/saved-searches/${searchId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (res.ok) return;
    } catch {
      // Fallback ke localStorage
    }
  }
  const existing = readLocalArray<SavedSearchItem>(savedKey(username));
  writeLocalArray(
    savedKey(username),
    existing.filter((item) => item.search_id !== searchId),
  );
}

export async function fetchCalculationHistory(
  username: string,
  backendMode: BackendMode,
): Promise<CalculationHistoryItem[]> {
  if (backendMode === 'api') {
    try {
      const res = await fetch(`${API_BASE}/api/user/history`, { credentials: 'include' });
      if (res.ok) {
        const json = (await res.json()) as { data: CalculationHistoryItem[] };
        return json.data ?? [];
      }
    } catch {
      // Fallback ke localStorage
    }
  }
  return readLocalArray<CalculationHistoryItem>(historyKey(username));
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

export async function recordCalculationHistory(
  username: string,
  backendMode: BackendMode,
  payload: RecordHistoryPayload,
): Promise<CalculationHistoryItem> {
  if (backendMode === 'api') {
    try {
      const res = await fetch(`${API_BASE}/api/user/history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = (await res.json()) as { data: CalculationHistoryItem };
        return json.data;
      }
    } catch {
      // Fallback ke localStorage
    }
  }

  const existing = readLocalArray<CalculationHistoryItem>(historyKey(username));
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
  writeLocalArray(historyKey(username), [item, ...existing].slice(0, 20));
  return item;
}
