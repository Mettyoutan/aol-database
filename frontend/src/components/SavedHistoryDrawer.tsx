'use client';

import React, { useState } from 'react';
import { Bookmark, Clock, RotateCcw, Trash2, X } from 'lucide-react';
import { formatIdr } from '@/lib/cargoData';
import type { CalculationHistoryItem, SavedSearchItem } from '@/lib/userStorage';

interface SavedHistoryDrawerProps {
  open: boolean;
  savedSearches: SavedSearchItem[];
  historyItems: CalculationHistoryItem[];
  onClose: () => void;
  onApplySaved: (item: SavedSearchItem) => void;
  onDeleteSaved: (searchId: number) => void;
  onApplyHistory: (item: CalculationHistoryItem) => void;
}

function formatTimestamp(raw: string): string {
  try {
    const dt = new Date(raw);
    return dt.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return raw;
  }
}

export default function SavedHistoryDrawer({
  open,
  savedSearches,
  historyItems,
  onClose,
  onApplySaved,
  onDeleteSaved,
  onApplyHistory,
}: SavedHistoryDrawerProps) {
  const [tab, setTab] = useState<'saved' | 'history'>('saved');

  if (!open) return null;

  return (
    <>
      <div
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 z-40 bg-[#183153]/35 backdrop-blur-[1px]"
      />
      <aside
        aria-label="Pencarian Tersimpan dan Riwayat Kalkulasi"
        className="fixed bottom-3 right-3 top-16 z-50 flex w-[380px] max-w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-xl border border-[#dcd5c7] bg-white shadow-[0_16px_40px_rgba(24,49,83,0.22)]"
      >
        <div className="flex items-center justify-between border-b border-[#ebe6da] bg-[#183153] px-4 py-3 text-white">
          <div>
            <h2 className="text-sm font-bold">Simpan &amp; Riwayat</h2>
            <p className="text-[11px] text-[#b7c7d9]">
              Buka ulang rute atau kelola daftar pencarian tersimpan Anda
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#b7c7d9] hover:bg-white/10 hover:text-white"
            aria-label="Tutup panel simpan dan riwayat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 border-b border-[#ebe6da] bg-[#f8f6f1] p-1 text-xs">
          <button
            type="button"
            onClick={() => setTab('saved')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition ${
              tab === 'saved'
                ? 'bg-white text-[#183153] shadow-xs'
                : 'text-[#505e6c] hover:text-[#183153]'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5 text-[#c44d29]" />
            Tersimpan ({savedSearches.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition ${
              tab === 'history'
                ? 'bg-white text-[#183153] shadow-xs'
                : 'text-[#505e6c] hover:text-[#183153]'
            }`}
          >
            <Clock className="h-3.5 w-3.5 text-[#0e7490]" />
            Riwayat ({historyItems.length})
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 divide-y divide-[#ebe6da] overflow-y-auto text-xs">
          {tab === 'saved' ? (
            savedSearches.length === 0 ? (
              <div className="p-6 text-center text-[#505e6c]">
                Belum ada pencarian yang disimpan. Gunakan tombol <strong>Simpan Pencarian</strong>{' '}
                setelah mencari rute.
              </div>
            ) : (
              savedSearches.map((item) => (
                <div key={item.search_id} className="p-3.5 hover:bg-[#faf9f6]">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-[#183153]">
                        {item.label ||
                          `${item.origin_unlocode || 'Semua Hub'} → ${item.destination_query}`}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[#4e5d6c]">
                        {item.origin_unlocode || 'ALL'} → {item.destination_query} · {item.weight_kg}{' '}
                        kg
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteSaved(item.search_id)}
                      className="rounded p-1 text-[#6b7885] hover:bg-[#fef2f2] hover:text-[#b91c1c]"
                      aria-label="Hapus pencarian tersimpan"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[#505e6c]">
                    <span>
                      {item.cargo_type === 'coldchain' ? 'Cold-Chain' : 'Reguler'} ·{' '}
                      {formatTimestamp(item.created_at)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onApplySaved(item)}
                      className="inline-flex items-center gap-1 rounded-md bg-[#183153] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#c44d29]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Buka
                    </button>
                  </div>
                </div>
              ))
            )
          ) : historyItems.length === 0 ? (
            <div className="p-6 text-center text-[#505e6c]">
              Belum ada riwayat kalkulasi. Riwayat terekam otomatis saat Anda mencari atau menghitung
              tarif rute.
            </div>
          ) : (
            historyItems.map((item) => (
              <div key={item.history_id} className="p-3.5 hover:bg-[#faf9f6]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-[#183153]">
                      {item.origin_unlocode || 'Semua Hub'} → {item.destination_query}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-[#4e5d6c]">
                      {item.weight_kg} kg
                      {item.billable_weight_kg ? ` (tertagih ${item.billable_weight_kg} kg)` : ''} ·{' '}
                      {item.result_count} opsi
                    </div>
                  </div>
                  {item.estimated_tariff_idr !== null && (
                    <span className="font-mono font-bold text-[#c44d29] tabular-nums">
                      {formatIdr(item.estimated_tariff_idr)}
                    </span>
                  )}
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-[#505e6c]">
                  <span>{formatTimestamp(item.created_at)}</span>
                  <button
                    type="button"
                    onClick={() => onApplyHistory(item)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#dcd5c7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#183153] hover:border-[#183153]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Muat Ulang
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </>
  );
}
