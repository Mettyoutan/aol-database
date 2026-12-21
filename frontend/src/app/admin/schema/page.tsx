'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Database,
  Eye,
  GitBranch,
  Info,
  KeyRound,
  Layers,
  Link2,
  ShieldCheck,
  Table2,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import { useAuth } from '@/lib/authContext';
import {
  FALLBACK_RELATIONSHIPS,
  FALLBACK_SCHEMA_TABLES,
  SCHEMA_AUDIT_NOTES,
  type SchemaRelationship,
  type SchemaTableMeta,
} from '@/lib/schemaMetadata';
import { DATA_UNAVAILABLE } from '@/lib/specHelpers';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

interface ApiSchemaResponse {
  database: string;
  summary: {
    core3nfCount: number;
    appAuthCount: number;
    totalTables: number;
  };
  tables: Array<{
    name: string;
    group: 'core_3nf' | 'app_auth';
    erdColumn: 'left' | 'middle' | 'right' | 'app';
    erdOrder: number;
    description: string;
    rowCount: number;
    columns: SchemaTableMeta['columns'];
  }>;
  relationships: SchemaRelationship[];
}

interface PreviewState {
  columns: string[];
  rows: Array<Record<string, unknown>>;
  totalRows: number;
  loading: boolean;
}

export default function AdminSchemaViewerPage() {
  const { backendMode } = useAuth();
  const [tables, setTables] = useState<SchemaTableMeta[]>(FALLBACK_SCHEMA_TABLES);
  const [relationships, setRelationships] = useState<SchemaRelationship[]>(FALLBACK_RELATIONSHIPS);
  const [selectedTableName, setSelectedTableName] = useState<string>('shipment_records');
  const [inspectorTab, setInspectorTab] = useState<'columns' | 'preview' | 'audit'>('columns');
  const [preview, setPreview] = useState<PreviewState>({
    columns: [],
    rows: [],
    totalRows: 0,
    loading: false,
  });

  // Load schema metadata from backend when online
  useEffect(() => {
    if (backendMode !== 'api') {
      setTables(FALLBACK_SCHEMA_TABLES);
      setRelationships(FALLBACK_RELATIONSHIPS);
      return;
    }

    let active = true;
    fetch(`${API_BASE}/api/admin/schema`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: ApiSchemaResponse | null) => {
        if (!active || !json?.tables) return;
        const fallbackMap = new Map(FALLBACK_SCHEMA_TABLES.map((t) => [t.name, t]));
        setTables(
          json.tables.map((t) => ({
            ...t,
            sampleRows: fallbackMap.get(t.name)?.sampleRows ?? [],
          })),
        );
        setRelationships(json.relationships ?? FALLBACK_RELATIONSHIPS);
      })
      .catch(() => {
        // Keep fallback metadata
      });

    return () => {
      active = false;
    };
  }, [backendMode]);

  const selectedTable = useMemo(
    () => tables.find((t) => t.name === selectedTableName) ?? tables[0],
    [tables, selectedTableName],
  );

  // Load read-only row preview whenever selectedTableName changes
  useEffect(() => {
    if (!selectedTable) return;
    if (backendMode !== 'api') {
      setPreview({
        columns: selectedTable.columns.map((c) => c.name).filter((n) => !(selectedTable.name === 'users' && n === 'password_hash')),
        rows: selectedTable.sampleRows,
        totalRows: selectedTable.rowCount,
        loading: false,
      });
      return;
    }

    let active = true;
    setPreview((prev) => ({ ...prev, loading: true }));
    fetch(`${API_BASE}/api/admin/schema/${encodeURIComponent(selectedTable.name)}/preview?limit=15`, {
      credentials: 'include',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            columns: string[];
            rows: Array<Record<string, unknown>>;
            totalRows: number;
          } | null,
        ) => {
          if (!active) return;
          if (json) {
            setPreview({
              columns: json.columns,
              rows: json.rows,
              totalRows: json.totalRows,
              loading: false,
            });
          } else {
            setPreview({
              columns: selectedTable.columns.map((c) => c.name),
              rows: selectedTable.sampleRows,
              totalRows: selectedTable.rowCount,
              loading: false,
            });
          }
        },
      )
      .catch(() => {
        if (!active) return;
        setPreview({
          columns: selectedTable.columns.map((c) => c.name),
          rows: selectedTable.sampleRows,
          totalRows: selectedTable.rowCount,
          loading: false,
        });
      });

    return () => {
      active = false;
    };
  }, [selectedTable, backendMode]);

  const relatedTables = useMemo(() => {
    const set = new Set<string>();
    for (const rel of relationships) {
      if (rel.fromTable === selectedTableName) set.add(rel.toTable);
      if (rel.toTable === selectedTableName) set.add(rel.fromTable);
    }
    return set;
  }, [relationships, selectedTableName]);

  const selectedRelationships = useMemo(
    () =>
      relationships.filter(
        (r) => r.fromTable === selectedTableName || r.toTable === selectedTableName,
      ),
    [relationships, selectedTableName],
  );

  const leftColTables = useMemo(
    () =>
      tables
        .filter((t) => t.erdColumn === 'left')
        .sort((a, b) => a.erdOrder - b.erdOrder),
    [tables],
  );
  const middleColTables = useMemo(
    () =>
      tables
        .filter((t) => t.erdColumn === 'middle')
        .sort((a, b) => a.erdOrder - b.erdOrder),
    [tables],
  );
  const rightColTables = useMemo(
    () =>
      tables
        .filter((t) => t.erdColumn === 'right')
        .sort((a, b) => a.erdOrder - b.erdOrder),
    [tables],
  );
  const appTables = useMemo(
    () =>
      tables
        .filter((t) => t.erdColumn === 'app')
        .sort((a, b) => a.erdOrder - b.erdOrder),
    [tables],
  );

  const renderErdNode = (table: SchemaTableMeta) => {
    const isSelected = table.name === selectedTableName;
    const isRelated = relatedTables.has(table.name);
    const pkCount = table.columns.filter((c) => c.isPrimaryKey).length;
    const fkCount = table.columns.filter((c) => c.isForeignKey).length;

    return (
      <button
        key={table.name}
        type="button"
        onClick={() => setSelectedTableName(table.name)}
        className={`w-full rounded-xl border p-3 text-left transition ${
          isSelected
            ? 'border-[#c44d29] bg-[#fef6f3] ring-2 ring-[#c44d29]/30'
            : isRelated
              ? 'border-[#0e7490] bg-[#ecf7fa]'
              : 'border-[#dcd5c7] bg-white hover:border-[#183153]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-mono text-xs font-bold text-[#183153]">{table.name}</span>
          <span className="shrink-0 rounded bg-[#f1ede4] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#4e5d6c]">
            {table.rowCount} rows
          </span>
        </div>
        <p className="mt-1 line-clamp-1 text-[11px] text-[#505e6c]">{table.description}</p>
        <div className="mt-2 flex flex-wrap gap-1 font-mono text-[10px]">
          <span className="rounded bg-[#183153]/10 px-1.5 py-0.5 text-[#183153]">
            {table.columns.length} kol
          </span>
          {pkCount > 0 && (
            <span className="rounded bg-[#fdf6e7] px-1.5 py-0.5 text-[#925c08]">
              PK:{pkCount}
            </span>
          )}
          {fkCount > 0 && (
            <span className="rounded bg-[#ecf7fa] px-1.5 py-0.5 text-[#0e7490]">
              FK:{fkCount}
            </span>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f6f1] text-[#182534]">
      <Navbar />

      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-5 sm:px-6">
        {/* Header Banner */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dcd5c7] bg-white p-4 sm:p-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#183153] px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                <ShieldCheck className="h-3.5 w-3.5 text-[#f4b084]" />
                ADMIN · READ-ONLY
              </span>
              <span className="rounded-md bg-[#edf8f2] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1f7a4c]">
                21 Tabel Inti 3NF + 3 Tabel App/Auth
              </span>
            </div>
            <h1 className="mt-2 text-lg font-bold text-[#183153] sm:text-xl">
              Database Schema Viewer (<code className="font-mono">logistics_db</code>)
            </h1>
            <p className="mt-0.5 text-xs text-[#4e5d6c]">
              Tata letak 3-kolom mengikuti PDF ERD, dengan nama kolom &amp; tipe data aktual dari{' '}
              <code className="font-mono text-[#183153]">schema_mysql.sql</code>. Klik tabel mana
              pun untuk menyorot relasi FK, struktur kolom, dan preview data.
            </p>
          </div>
          <div className="rounded-xl border border-[#e3dccf] bg-[#faf9f6] px-3.5 py-2.5 text-xs">
            <div className="text-[11px] font-semibold text-[#505e6c]">Tabel Aktif</div>
            <div className="mt-0.5 font-mono text-sm font-bold text-[#c44d29]">
              {selectedTable?.name}
            </div>
            <div className="font-mono text-[11px] text-[#4e5d6c]">
              {selectedTable?.group === 'core_3nf' ? 'Core 3NF' : 'App / Auth'} ·{' '}
              {selectedTable?.rowCount} baris
            </div>
          </div>
        </section>

        {/* Main Split: 3-Column Interactive ERD + Right Inspector */}
        <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
          {/* Left: 3-Column ERD + App Tables */}
          <section className="space-y-4 rounded-2xl border border-[#dcd5c7] bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#183153]">
                <Layers className="h-4 w-4 text-[#c44d29]" />
                ERD Interaktif 3-Kolom (21 Tabel Inti 3NF)
              </h2>
              <span className="text-[11px] text-[#505e6c]">
                Biru = terhubung FK ke tabel terpilih
              </span>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <div className="space-y-2">
                <div className="rounded-lg bg-[#f8f6f1] px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wide text-[#4e5d6c]">
                  Kolom 1 · Master &amp; Referensi ({leftColTables.length})
                </div>
                <div className="space-y-2">{leftColTables.map(renderErdNode)}</div>
              </div>

              <div className="space-y-2">
                <div className="rounded-lg bg-[#f8f6f1] px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wide text-[#4e5d6c]">
                  Kolom 2 · Rute, Lokasi &amp; M:N ({middleColTables.length})
                </div>
                <div className="space-y-2">{middleColTables.map(renderErdNode)}</div>
              </div>

              <div className="space-y-2">
                <div className="rounded-lg bg-[#f8f6f1] px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wide text-[#4e5d6c]">
                  Kolom 3 · Fakta, Gudang &amp; Hub ({rightColTables.length})
                </div>
                <div className="space-y-2">{rightColTables.map(renderErdNode)}</div>
              </div>
            </div>

            {/* Separate Block for App/Auth Tables */}
            <div className="border-t border-[#ebe6da] pt-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-bold text-[#183153]">
                  <Database className="h-3.5 w-3.5 text-[#0e7490]" />
                  Tabel Aplikasi &amp; Autentikasi Terpisah ({appTables.length}) —{' '}
                  <code className="font-mono">schema_auth.sql</code>
                </h3>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">{appTables.map(renderErdNode)}</div>
            </div>
          </section>

          {/* Right: Table Structure, Preview & Audit */}
          <section className="flex flex-col overflow-hidden rounded-2xl border border-[#dcd5c7] bg-white">
            <div className="border-b border-[#ebe6da] bg-[#183153] px-4 py-3 text-white">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-mono text-sm font-bold">{selectedTable?.name}</h2>
                  <p className="text-[11px] text-[#b7c7d9]">{selectedTable?.description}</p>
                </div>
                <span className="rounded bg-white/15 px-2 py-0.5 font-mono text-[11px]">
                  {selectedTable?.group === 'core_3nf' ? 'Core 3NF' : 'App/Auth'}
                </span>
              </div>
            </div>

            {/* Inspector Tabs */}
            <div className="grid grid-cols-3 border-b border-[#ebe6da] bg-[#f8f6f1] p-1 text-xs">
              <button
                type="button"
                onClick={() => setInspectorTab('columns')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition ${
                  inspectorTab === 'columns'
                    ? 'bg-white text-[#183153] shadow-xs'
                    : 'text-[#505e6c] hover:text-[#183153]'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                Struktur ({selectedTable?.columns.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('preview')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition ${
                  inspectorTab === 'preview'
                    ? 'bg-white text-[#183153] shadow-xs'
                    : 'text-[#505e6c] hover:text-[#183153]'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Preview Data
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('audit')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition ${
                  inspectorTab === 'audit'
                    ? 'bg-white text-[#183153] shadow-xs'
                    : 'text-[#505e6c] hover:text-[#183153]'
                }`}
              >
                <Info className="h-3.5 w-3.5" />
                Audit ERD
              </button>
            </div>

            <div className="flex-1 overflow-auto p-4 text-xs">
              {inspectorTab === 'columns' && selectedTable && (
                <div className="space-y-4">
                  <div className="overflow-x-auto rounded-xl border border-[#e3dccf]">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-[#e3dccf] bg-[#f8f6f1] text-[11px] font-bold text-[#4e5d6c]">
                          <th className="px-3 py-2">Kolom</th>
                          <th className="px-3 py-2">Tipe Aktual</th>
                          <th className="px-3 py-2">Key</th>
                          <th className="px-3 py-2">Null</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ebe6da]">
                        {selectedTable.columns.map((c) => (
                          <tr key={c.name} className="hover:bg-[#faf9f6]">
                            <td className="px-3 py-2 font-mono font-semibold text-[#183153]">
                              {c.name}
                            </td>
                            <td className="px-3 py-2 font-mono text-[11px] text-[#4e5d6c]">
                              {c.dataType}
                            </td>
                            <td className="px-3 py-2">
                              <div className="flex flex-wrap gap-1 font-mono text-[10px]">
                                {c.isPrimaryKey && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-[#fdf6e7] px-1.5 py-0.5 font-bold text-[#925c08]">
                                    <KeyRound className="h-2.5 w-2.5" />
                                    PK
                                  </span>
                                )}
                                {c.isForeignKey && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-[#ecf7fa] px-1.5 py-0.5 font-bold text-[#0e7490]">
                                    <Link2 className="h-2.5 w-2.5" />
                                    FK → {c.referencesTable}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-2 font-mono text-[11px] text-[#505e6c]">
                              {c.nullable ? 'YES' : 'NO'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Connected FK Relationships */}
                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#183153]">
                      <GitBranch className="h-3.5 w-3.5 text-[#0e7490]" />
                      Relasi Foreign Key ({selectedRelationships.length})
                    </h3>
                    {selectedRelationships.length === 0 ? (
                      <p className="text-[11px] text-[#505e6c]">Tidak ada relasi FK langsung.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {selectedRelationships.map((rel, idx) => (
                          <div
                            key={`${rel.fromTable}-${rel.fromColumn}-${idx}`}
                            className="flex items-center justify-between rounded-lg bg-[#f8f6f1] px-2.5 py-1.5 font-mono text-[11px]"
                          >
                            <span>
                              <strong className="text-[#183153]">{rel.fromTable}</strong>.
                              {rel.fromColumn}
                            </span>
                            <span className="text-[#c44d29]">→</span>
                            <span>
                              <strong className="text-[#0e7490]">{rel.toTable}</strong>.{rel.toColumn}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {inspectorTab === 'preview' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-[#505e6c]">
                    <span>
                      Menampilkan {preview.rows.length} dari {preview.totalRows} baris (read-only)
                    </span>
                    {selectedTable?.name === 'users' && (
                      <span className="font-mono text-[#925c08]">password_hash disembunyikan</span>
                    )}
                  </div>
                  {preview.loading ? (
                    <div className="py-8 text-center text-[#505e6c]">Memuat preview data...</div>
                  ) : preview.rows.length === 0 ? (
                    <div className="rounded-xl border border-[#e3dccf] bg-[#faf9f6] p-6 text-center text-[#505e6c]">
                      {DATA_UNAVAILABLE} (belum ada baris pada tabel ini).
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-[#e3dccf]">
                      <table className="w-full border-collapse text-left">
                        <thead>
                          <tr className="border-b border-[#e3dccf] bg-[#f8f6f1] font-mono text-[10px] font-bold text-[#183153]">
                            {preview.columns.map((colName) => (
                              <th key={colName} className="whitespace-nowrap px-2.5 py-2">
                                {colName}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#ebe6da]">
                          {preview.rows.map((row, rowIdx) => (
                            <tr key={rowIdx} className="hover:bg-[#faf9f6]">
                              {preview.columns.map((colName) => {
                                const val = row[colName];
                                const isMissing = val === null || val === undefined || val === '';
                                return (
                                  <td
                                    key={colName}
                                    className={`max-w-[200px] truncate whitespace-nowrap px-2.5 py-2 font-mono text-[11px] ${
                                      isMissing ? 'italic text-[#8b95a1]' : 'text-[#182534]'
                                    }`}
                                    title={isMissing ? DATA_UNAVAILABLE : String(val)}
                                  >
                                    {isMissing ? DATA_UNAVAILABLE : String(val)}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {inspectorTab === 'audit' && (
                <div className="space-y-2.5">
                  <p className="text-[11px] leading-relaxed text-[#4e5d6c]">
                    Tipe data aktual dari <code className="font-mono">schema_mysql.sql</code>{' '}
                    dipertahankan sebagai sumber kebenaran agar 100% kompatibel dengan{' '}
                    <code className="font-mono">seed_data.sql</code>:
                  </p>
                  {SCHEMA_AUDIT_NOTES.map((note) => (
                    <div
                      key={note.aspect}
                      className="rounded-xl border border-[#e3dccf] bg-[#faf9f6] p-3"
                    >
                      <div className="font-bold text-[#183153]">{note.aspect}</div>
                      <div className="mt-1 text-[11px] text-[#505e6c]">
                        <span className="font-semibold">PDF ERD:</span> {note.pdfErd}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#0e7490]">
                        <span className="font-semibold">MySQL Aktual:</span> {note.actualSql}
                      </div>
                      <div className="mt-1 text-[11px] text-[#4e5d6c]">{note.reason}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
