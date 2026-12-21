'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  CARGO_ITEM_CATALOG,
  doesItemExceedEquipment,
  getPresetChipLabel,
  getShapeLabel,
  isPresetItemModified,
  resetPresetManifestItem,
  type CargoItemKind,
  type CargoManifestItem,
  type EquipmentSpec,
} from '@/lib/cargoData';

const SHAPE_OPTIONS: CargoItemKind[] = ['carton', 'pallet', 'drum', 'crate', 'coldbox'];

const MIN_WEIGHT_KG = 1;
const MAX_WEIGHT_KG = 25000;
const MIN_QTY = 1;
const MAX_QTY = 120;
const MIN_DIM_CM = 10;
const MAX_DIM_CM = 1350;

interface EditorDraft {
  mode: 'add' | 'edit';
  targetId: string | null;
  isCustom: boolean;
  name: string;
  weightKg: string;
  quantity: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  kind: CargoItemKind;
}

interface EditorErrors {
  name?: string;
  weightKg?: string;
  quantity?: string;
  dimensions?: string;
}

interface CargoDetailManifestPanelProps {
  items: CargoManifestItem[];
  activeEquipment: EquipmentSpec;
  totalUnits: number;
  totalManifestWeightKg: number;
  placedWeightKg: number;
  overflowCount: number;
  recommendedEquipment: EquipmentSpec | null;
  hasUserEditedDetail: boolean;
  quickWeightKg: number;
  onChangeItems: (nextItems: CargoManifestItem[], markEdited?: boolean) => void;
  onSeedExample: () => void;
  onApplyQuickEstimate: () => void;
  onUpgradeEquipment: (specId: string) => void;
}

function getCatalogDefaults(kind: CargoItemKind) {
  return CARGO_ITEM_CATALOG.find((c) => c.kind === kind) ?? CARGO_ITEM_CATALOG[0];
}

function createAddDraft(): EditorDraft {
  return {
    mode: 'add',
    targetId: null,
    isCustom: true,
    name: '',
    weightKg: '50',
    quantity: '1',
    lengthCm: '80',
    widthCm: '60',
    heightCm: '60',
    kind: 'carton',
  };
}

function createEditDraft(item: CargoManifestItem): EditorDraft {
  return {
    mode: 'edit',
    targetId: item.id,
    isCustom: Boolean(item.isCustom),
    name: item.name,
    weightKg: String(item.weightKg),
    quantity: String(Math.max(1, item.quantity)),
    lengthCm: String(Math.round(item.lengthM * 100)),
    widthCm: String(Math.round(item.widthM * 100)),
    heightCm: String(Math.round(item.heightM * 100)),
    kind: item.kind,
  };
}

export default function CargoDetailManifestPanel({
  items,
  activeEquipment,
  totalUnits,
  totalManifestWeightKg,
  placedWeightKg,
  overflowCount,
  recommendedEquipment,
  hasUserEditedDetail,
  quickWeightKg,
  onChangeItems,
  onSeedExample,
  onApplyQuickEstimate,
  onUpgradeEquipment,
}: CargoDetailManifestPanelProps) {
  const [editor, setEditor] = useState<EditorDraft | null>(null);
  const [errors, setErrors] = useState<EditorErrors>({});

  const activeItems = useMemo(() => items.filter((item) => item.quantity > 0), [items]);
  const inactivePresets = useMemo(
    () => items.filter((item) => !item.isCustom && item.quantity === 0),
    [items],
  );

  const editingItem = useMemo(
    () => (editor?.targetId ? (items.find((i) => i.id === editor.targetId) ?? null) : null),
    [editor, items],
  );

  const adjustQuantity = (id: string, delta: number) => {
    const next = items.map((item) => {
      if (item.id !== id) return item;
      const nextQty = Math.max(0, Math.min(MAX_QTY, item.quantity + delta));
      return { ...item, quantity: nextQty };
    });
    onChangeItems(next, true);
  };

  const handleQuickAddPreset = (id: string) => {
    const next = items.map((item) => (item.id === id ? { ...item, quantity: 1 } : item));
    onChangeItems(next, true);
  };

  const openAddEditor = () => {
    setErrors({});
    setEditor(createAddDraft());
  };

  const openEditEditor = (item: CargoManifestItem) => {
    setErrors({});
    setEditor(createEditDraft(item));
  };

  const closeEditor = () => {
    setErrors({});
    setEditor(null);
  };

  const handleSaveEditor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor) return;

    const nextErrors: EditorErrors = {};
    const trimmedName = editor.name.trim();
    if (!trimmedName) {
      nextErrors.name = 'Nama barang wajib diisi.';
    } else if (trimmedName.length > 48) {
      nextErrors.name = 'Maksimal 48 karakter.';
    }

    const weightKg = Number(editor.weightKg);
    if (!Number.isFinite(weightKg) || weightKg < MIN_WEIGHT_KG || weightKg > MAX_WEIGHT_KG) {
      nextErrors.weightKg = `Isi ${MIN_WEIGHT_KG}–${MAX_WEIGHT_KG.toLocaleString('id-ID')} kg.`;
    }

    const quantity = Math.floor(Number(editor.quantity));
    if (!Number.isFinite(quantity) || quantity < MIN_QTY || quantity > MAX_QTY) {
      nextErrors.quantity = `Isi ${MIN_QTY}–${MAX_QTY} unit.`;
    }

    const lengthCm = Number(editor.lengthCm);
    const widthCm = Number(editor.widthCm);
    const heightCm = Number(editor.heightCm);
    if (
      !Number.isFinite(lengthCm) ||
      !Number.isFinite(widthCm) ||
      !Number.isFinite(heightCm) ||
      lengthCm < MIN_DIM_CM ||
      lengthCm > MAX_DIM_CM ||
      widthCm < MIN_DIM_CM ||
      widthCm > MAX_DIM_CM ||
      heightCm < MIN_DIM_CM ||
      heightCm > MAX_DIM_CM
    ) {
      nextErrors.dimensions = `Setiap sisi wajib ${MIN_DIM_CM}–${MAX_DIM_CM} cm.`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const shapeDefaults = getCatalogDefaults(editor.kind);
    const roundedWeight = Math.round(weightKg * 100) / 100;
    const lengthM = Math.round(lengthCm) / 100;
    const widthM = Math.round(widthCm) / 100;
    const heightM = Math.round(heightCm) / 100;

    if (editor.mode === 'add') {
      const newItem: CargoManifestItem = {
        id: `custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        kind: editor.kind,
        name: trimmedName,
        lengthM,
        widthM,
        heightM,
        weightKg: roundedWeight,
        maxStack: shapeDefaults.maxStack,
        accentColor: shapeDefaults.accentColor,
        quantity,
        isCustom: true,
      };
      onChangeItems([...items, newItem], true);
    } else if (editor.targetId) {
      const nextItems = items.map((item) => {
        if (item.id !== editor.targetId) return item;
        return {
          ...item,
          kind: editor.kind,
          name: trimmedName,
          lengthM,
          widthM,
          heightM,
          weightKg: roundedWeight,
          maxStack: shapeDefaults.maxStack,
          accentColor: shapeDefaults.accentColor,
          quantity,
        };
      });
      onChangeItems(nextItems, true);
    }

    closeEditor();
  };

  const handleDeleteCustomItem = () => {
    if (!editor?.targetId) return;
    onChangeItems(
      items.filter((item) => item.id !== editor.targetId),
      true,
    );
    closeEditor();
  };

  const handleResetPreset = () => {
    if (!editor?.targetId) return;
    const nextItems = items.map((item) =>
      item.id === editor.targetId ? resetPresetManifestItem(item) : item,
    );
    onChangeItems(nextItems, true);
    closeEditor();
  };

  // Live preview values for inline editor
  const previewDims = useMemo(() => {
    if (!editor) return null;
    const l = Number(editor.lengthCm);
    const w = Number(editor.widthCm);
    const h = Number(editor.heightCm);
    const valid =
      Number.isFinite(l) &&
      Number.isFinite(w) &&
      Number.isFinite(h) &&
      l >= MIN_DIM_CM &&
      w >= MIN_DIM_CM &&
      h >= MIN_DIM_CM;
    if (!valid) return null;
    const lM = l / 100;
    const wM = w / 100;
    const hM = h / 100;
    const vol =
      editor.kind === 'drum'
        ? Math.PI * (Math.min(lM, wM) / 2) ** 2 * hM
        : lM * wM * hM;
    return {
      lM: lM.toFixed(2),
      wM: wM.toFixed(2),
      hM: hM.toFixed(2),
      vol: vol.toFixed(2),
      exceeds: doesItemExceedEquipment(l, w, h, activeEquipment),
    };
  }, [editor, activeEquipment]);

  const canResetPreset =
    editor?.mode === 'edit' && editingItem !== null && isPresetItemModified(editingItem);

  return (
    <div className="mt-3 space-y-3">
      {/* Subtle 2-way sync banner when user has edited Detail Barang */}
      {hasUserEditedDetail && quickWeightKg > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 text-xs text-[#526071]">
          <span>Daftar kustom tersimpan</span>
          <button
            type="button"
            onClick={onApplyQuickEstimate}
            className="font-semibold text-[#183153] underline decoration-slate-300 underline-offset-2 transition hover:text-[#b34220] hover:decoration-[#b34220]"
          >
            Gunakan estimasi{' '}
            <span className="font-mono tabular-nums">
              {quickWeightKg.toLocaleString('id-ID')} kg
            </span>
          </button>
        </div>
      )}

      {/* Active Cargo List or Calm Empty State */}
      {activeItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-[#f8fafc] px-3.5 py-4 text-center">
          <p className="text-xs font-medium text-[#526071]">
            Belum ada barang di dalam kontainer.
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onSeedExample}
              className="inline-flex min-h-[32px] items-center rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-[#183153] transition hover:border-[#183153]"
            >
              Isi contoh
            </button>
            <button
              type="button"
              onClick={openAddEditor}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#183153]/25 bg-white px-3 py-1 text-xs font-semibold text-[#183153] transition hover:border-[#183153]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Barang Custom
            </button>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border-t border-slate-100">
          {activeItems.map((item) => {
            const subtotalKg = Math.round(item.weightKg * item.quantity);
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 py-2.5 first:pt-2.5 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-xs"
                      style={{ backgroundColor: item.accentColor }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-[13px] font-semibold text-[#182534]">
                      {item.name}
                    </span>
                    {item.isCustom && (
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-[#526071]">
                        Custom
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-xs text-[#526071] tabular-nums">
                    {item.weightKg.toLocaleString('id-ID')} kg ·{' '}
                    {Math.round(item.lengthM * 100)}×{Math.round(item.widthM * 100)}×
                    {Math.round(item.heightM * 100)} cm
                    {item.quantity > 1 && (
                      <span className="text-[#475569]">
                        {' '}
                        = {subtotalKg.toLocaleString('id-ID')} kg
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditEditor(item)}
                    aria-label={`Edit ${item.name}`}
                    className="flex h-7 w-7 items-center justify-center rounded-md text-[#526071] transition hover:bg-slate-100 hover:text-[#183153]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustQuantity(item.id, -1)}
                    disabled={item.quantity <= 0}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#183153] transition hover:border-slate-300 hover:bg-white disabled:cursor-not-allowed disabled:opacity-35"
                    aria-label={`Kurangi ${item.name}`}
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <span className="w-6 text-center font-mono text-xs font-bold text-[#183153] tabular-nums">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustQuantity(item.id, 1)}
                    disabled={item.quantity >= MAX_QTY}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#183153] transition hover:border-[#183153] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-35"
                    aria-label={`Tambah ${item.name}`}
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Overflow Inline Note (distinguishes total manifest weight vs placed weight) */}
      {overflowCount > 0 && (
        <div className="rounded-xl border border-[#ebd3a3] bg-[#fdf6e7] px-3 py-2.5 text-xs text-[#925c08]">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0 space-y-1">
              <p className="font-semibold">
                {overflowCount} unit tidak muat dalam {activeEquipment.equipmentType}
              </p>
              <p className="font-mono text-xs tabular-nums">
                Termuat {placedWeightKg.toLocaleString('id-ID')} kg dari total{' '}
                {totalManifestWeightKg.toLocaleString('id-ID')} kg.
              </p>
              {recommendedEquipment && (
                <button
                  type="button"
                  onClick={() => onUpgradeEquipment(recommendedEquipment.specId)}
                  className="mt-1 inline-flex items-center gap-1 font-semibold text-[#183153] underline decoration-[#183153]/30 underline-offset-2 transition hover:decoration-[#183153]"
                >
                  <span>Pindah ke {recommendedEquipment.equipmentType}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Inline Add / Edit Cargo Editor (embedded calmly, never a blocking modal) */}
      {editor && (
        <form
          onSubmit={handleSaveEditor}
          aria-label={editor.mode === 'add' ? 'Tambah barang custom' : `Edit ${editor.name}`}
          className="space-y-3 rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-[#183153]">
              {editor.mode === 'add' ? 'Barang Custom Baru' : 'Edit Barang'}
            </h3>
            {canResetPreset && (
              <button
                type="button"
                onClick={handleResetPreset}
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-[#526071] transition hover:bg-white hover:text-[#183153]"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset bawaan
              </button>
            )}
          </div>

          {/* Name */}
          <div>
            <label
              htmlFor="cargo-editor-name"
              className="block text-xs font-medium text-[#475569]"
            >
              Nama Barang
            </label>
            <input
              id="cargo-editor-name"
              type="text"
              maxLength={48}
              value={editor.name}
              onChange={(e) => setEditor({ ...editor, name: e.target.value })}
              placeholder="Contoh: Mesin Kopi, Karung Beras"
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-[#182534] outline-none transition focus:border-[#183153]"
            />
            {errors.name && <p className="mt-1 text-xs text-[#b32d14]">{errors.name}</p>}
          </div>

          {/* Weight & Quantity */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="cargo-editor-weight"
                className="block text-xs font-medium text-[#475569]"
              >
                Berat / unit (kg)
              </label>
              <input
                id="cargo-editor-weight"
                type="number"
                inputMode="numeric"
                min={MIN_WEIGHT_KG}
                max={MAX_WEIGHT_KG}
                step="any"
                value={editor.weightKg}
                onChange={(e) => setEditor({ ...editor, weightKg: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-[#182534] tabular-nums outline-none transition focus:border-[#183153]"
              />
              {errors.weightKg && (
                <p className="mt-1 text-xs text-[#b32d14]">{errors.weightKg}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="cargo-editor-qty"
                className="block text-xs font-medium text-[#475569]"
              >
                Jumlah (unit)
              </label>
              <input
                id="cargo-editor-qty"
                type="number"
                inputMode="numeric"
                min={MIN_QTY}
                max={MAX_QTY}
                step={1}
                value={editor.quantity}
                onChange={(e) => setEditor({ ...editor, quantity: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-[#182534] tabular-nums outline-none transition focus:border-[#183153]"
              />
              {errors.quantity && (
                <p className="mt-1 text-xs text-[#b32d14]">{errors.quantity}</p>
              )}
            </div>
          </div>

          {/* Parallel Dimensions in cm */}
          <div>
            <span className="block text-xs font-medium text-[#475569]">Dimensi (cm)</span>
            <div className="mt-1 grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="cargo-editor-l" className="block text-xs text-[#526071]">
                  Panjang (P)
                </label>
                <input
                  id="cargo-editor-l"
                  type="number"
                  inputMode="numeric"
                  min={MIN_DIM_CM}
                  max={MAX_DIM_CM}
                  value={editor.lengthCm}
                  onChange={(e) => setEditor({ ...editor, lengthCm: e.target.value })}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs text-[#182534] tabular-nums outline-none transition focus:border-[#183153]"
                />
              </div>
              <div>
                <label htmlFor="cargo-editor-w" className="block text-xs text-[#526071]">
                  Lebar (L)
                </label>
                <input
                  id="cargo-editor-w"
                  type="number"
                  inputMode="numeric"
                  min={MIN_DIM_CM}
                  max={MAX_DIM_CM}
                  value={editor.widthCm}
                  onChange={(e) => setEditor({ ...editor, widthCm: e.target.value })}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs text-[#182534] tabular-nums outline-none transition focus:border-[#183153]"
                />
              </div>
              <div>
                <label htmlFor="cargo-editor-h" className="block text-xs text-[#526071]">
                  Tinggi (T)
                </label>
                <input
                  id="cargo-editor-h"
                  type="number"
                  inputMode="numeric"
                  min={MIN_DIM_CM}
                  max={MAX_DIM_CM}
                  value={editor.heightCm}
                  onChange={(e) => setEditor({ ...editor, heightCm: e.target.value })}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs text-[#182534] tabular-nums outline-none transition focus:border-[#183153]"
                />
              </div>
            </div>

            {errors.dimensions && (
              <p className="mt-1 text-xs text-[#b32d14]">{errors.dimensions}</p>
            )}

            {previewDims && (
              <p className="mt-1.5 font-mono text-xs text-[#526071] tabular-nums">
                {previewDims.lM} × {previewDims.wM} × {previewDims.hM} m · {previewDims.vol} m³
              </p>
            )}

            {previewDims?.exceeds && (
              <p className="mt-1.5 flex items-start gap-1.5 rounded-lg border border-[#ebd3a3] bg-[#fdf6e7] px-2.5 py-1.5 text-xs text-[#925c08]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Dimensi melebihi ruang dalam {activeEquipment.equipmentType} — mungkin tidak muat
                </span>
              </p>
            )}
          </div>

          {/* 5 Compact 3D Shape Buttons */}
          <div>
            <span className="block text-xs font-medium text-[#475569]">Bentuk Visual 3D</span>
            <div
              role="group"
              aria-label="Pilih bentuk visual 3D"
              className="mt-1.5 grid grid-cols-3 gap-1.5 sm:grid-cols-5"
            >
              {SHAPE_OPTIONS.map((kind) => {
                const tpl = getCatalogDefaults(kind);
                const isSelected = editor.kind === kind;
                return (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setEditor({ ...editor, kind })}
                    className={`flex min-h-[32px] items-center justify-center gap-1 rounded-lg border px-1.5 py-1 text-xs transition ${
                      isSelected
                        ? 'border-[#183153] bg-[#183153] font-semibold text-white'
                        : 'border-slate-200 bg-white font-medium text-[#475569] hover:border-slate-300 hover:text-[#183153]'
                    }`}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-xs"
                      style={{
                        backgroundColor: isSelected ? '#ffffff' : tpl.accentColor,
                      }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{getShapeLabel(kind)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editor Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5">
            <div className="flex items-center gap-2">
              {editor.mode === 'edit' && editor.isCustom && (
                <button
                  type="button"
                  onClick={handleDeleteCustomItem}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#e6b3a5] bg-[#fdf1ed] px-2.5 py-1 text-xs font-semibold text-[#b32d14] transition hover:bg-[#fae2dc]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Hapus
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeEditor}
                className="inline-flex min-h-[32px] items-center rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-[#475569] transition hover:border-slate-300 hover:text-[#182534]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[32px] items-center rounded-lg bg-[#183153] px-3.5 py-1 text-xs font-semibold text-white transition hover:bg-[#10233c]"
              >
                Simpan
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Quick-Add Inactive Presets & + Barang Custom */}
      {(inactivePresets.length > 0 || (totalUnits > 0 && !editor)) && (
        <div className="space-y-2 border-t border-slate-100 pt-2.5">
          {inactivePresets.length > 0 && (
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#526071]">Tambah cepat</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {inactivePresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleQuickAddPreset(preset.id)}
                    className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1 text-xs font-medium text-[#475569] transition hover:border-[#183153]/40 hover:bg-white hover:text-[#183153]"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-xs"
                      style={{ backgroundColor: preset.accentColor }}
                      aria-hidden="true"
                    />
                    <span>+ {getPresetChipLabel(preset.kind)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {!editor && totalUnits > 0 && (
            <button
              type="button"
              onClick={openAddEditor}
              className="inline-flex min-h-[32px] w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#183153] transition hover:border-[#183153] hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Barang Custom
            </button>
          )}
        </div>
      )}
    </div>
  );
}
