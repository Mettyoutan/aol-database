import { Router } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { queryRows } from '../config/db.js';
import { env } from '../config/env.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';

const router = Router();
router.use(requireAdmin);

type SchemaGroup = 'core_3nf' | 'app_auth';
type ErdColumnLayout = 'left' | 'middle' | 'right' | 'app';

interface AllowlistedTable {
  name: string;
  group: SchemaGroup;
  erdColumn: ErdColumnLayout;
  erdOrder: number;
  description: string;
}

const SCHEMA_TABLES: AllowlistedTable[] = [
  // Left Column (Master & Reference — 9)
  { name: 'carriers', group: 'core_3nf', erdColumn: 'left', erdOrder: 1, description: 'Master ekspedisi/carrier' },
  { name: 'alliance_partners', group: 'core_3nf', erdColumn: 'left', erdOrder: 2, description: 'Mitra aliansi pelayaran global' },
  { name: 'hubs', group: 'core_3nf', erdColumn: 'left', erdOrder: 3, description: 'Node pelabuhan/bandara/hub' },
  { name: 'warehouses', group: 'core_3nf', erdColumn: 'left', erdOrder: 4, description: 'Gudang & fasilitas berikat (PPLBI)' },
  { name: 'country_lpi', group: 'core_3nf', erdColumn: 'left', erdOrder: 5, description: 'Skor Logistics Performance Index' },
  { name: 'equipment_specs', group: 'core_3nf', erdColumn: 'left', erdOrder: 6, description: 'Spesifikasi kontainer & Air ULD' },
  { name: 'transport_modes', group: 'core_3nf', erdColumn: 'left', erdOrder: 7, description: 'Klasifikasi 6 moda transportasi' },
  { name: 'coldchain_commodities', group: 'core_3nf', erdColumn: 'left', erdOrder: 8, description: 'Komoditas rantai dingin' },
  { name: 'incoterms', group: 'core_3nf', erdColumn: 'left', erdOrder: 9, description: 'Aturan tanggung jawab Incoterms' },

  // Middle Column (Routes, Locations & Junctions — 7)
  { name: 'routes', group: 'core_3nf', erdColumn: 'middle', erdOrder: 1, description: 'Koridor rute milik carrier' },
  { name: 'carrier_alliance_partners', group: 'core_3nf', erdColumn: 'middle', erdOrder: 2, description: 'Relasi M:N carrier & alliance' },
  { name: 'destinations', group: 'core_3nf', erdColumn: 'middle', erdOrder: 3, description: '235 kota tujuan kargo' },
  { name: 'origin_hubs', group: 'core_3nf', erdColumn: 'middle', erdOrder: 4, description: '4 hub asal utama (UN/LOCODE)' },
  { name: 'transport_mode_equipment', group: 'core_3nf', erdColumn: 'middle', erdOrder: 5, description: 'Relasi M:N moda & equipment' },
  { name: 'transport_mode_commodities', group: 'core_3nf', erdColumn: 'middle', erdOrder: 6, description: 'Relasi M:N moda & cold-chain' },
  { name: 'transport_mode_incoterms', group: 'core_3nf', erdColumn: 'middle', erdOrder: 7, description: 'Relasi M:N moda & incoterms' },

  // Right Column (Fact Tariffs, Warehouses & Hub Infra — 5)
  { name: 'shipment_records', group: 'core_3nf', erdColumn: 'right', erdOrder: 1, description: 'Tabel fakta tarif & lead time' },
  { name: 'origin_hub_warehouses', group: 'core_3nf', erdColumn: 'right', erdOrder: 2, description: 'Relasi M:N hub asal & gudang' },
  { name: 'destination_city_warehouses', group: 'core_3nf', erdColumn: 'right', erdOrder: 3, description: 'Relasi M:N tujuan & gudang' },
  { name: 'hub_berths', group: 'core_3nf', erdColumn: 'right', erdOrder: 4, description: 'Kapasitas dermaga hub asal' },
  { name: 'hub_facilities', group: 'core_3nf', erdColumn: 'right', erdOrder: 5, description: 'Fasilitas crane & alat hub asal' },

  // App & Auth Tables (3)
  { name: 'users', group: 'app_auth', erdColumn: 'app', erdOrder: 1, description: 'Akun autentikasi & peran RBAC' },
  { name: 'saved_searches', group: 'app_auth', erdColumn: 'app', erdOrder: 2, description: 'Pencarian tersimpan per user' },
  { name: 'calculation_history', group: 'app_auth', erdColumn: 'app', erdOrder: 3, description: 'Riwayat kalkulasi per user' },
];

const TABLE_MAP = new Map(SCHEMA_TABLES.map((t) => [t.name, t]));

interface InfoColumnRow extends RowDataPacket {
  TABLE_NAME: string;
  COLUMN_NAME: string;
  COLUMN_TYPE: string;
  IS_NULLABLE: 'YES' | 'NO';
  COLUMN_KEY: string;
  ORDINAL_POSITION: number;
}

interface InfoFkRow extends RowDataPacket {
  TABLE_NAME: string;
  COLUMN_NAME: string;
  REFERENCED_TABLE_NAME: string;
  REFERENCED_COLUMN_NAME: string;
}

interface TableCountRow extends RowDataPacket {
  cnt: number;
}

const previewQuerySchema = z.object({
  limit: z.preprocess(
    (v) => (v === undefined || v === null || v === '' ? undefined : Number(v)),
    z.number().int().min(1).max(50).default(20),
  ),
  offset: z.preprocess(
    (v) => (v === undefined || v === null || v === '' ? undefined : Number(v)),
    z.number().int().min(0).default(0),
  ),
});

router.get('/', async (_req, res) => {
  const [columnRows, fkRows] = await Promise.all([
    queryRows<InfoColumnRow[]>(
      `SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_KEY, ORDINAL_POSITION
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ?
       ORDER BY TABLE_NAME ASC, ORDINAL_POSITION ASC`,
      [env.DB_NAME],
    ),
    queryRows<InfoFkRow[]>(
      `SELECT TABLE_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
       FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
       WHERE TABLE_SCHEMA = ?
         AND REFERENCED_TABLE_NAME IS NOT NULL
       ORDER BY TABLE_NAME ASC, ORDINAL_POSITION ASC`,
      [env.DB_NAME],
    ),
  ]);

  const countEntries = await Promise.all(
    SCHEMA_TABLES.map(async (meta) => {
      try {
        const rows = await queryRows<TableCountRow[]>(`SELECT COUNT(*) AS cnt FROM \`${meta.name}\``);
        return [meta.name, Number(rows[0]?.cnt ?? 0)] as const;
      } catch {
        return [meta.name, 0] as const;
      }
    }),
  );
  const countMap = new Map(countEntries);

  const fkByTableCol = new Map<string, { referencedTable: string; referencedColumn: string }>();
  const relationships: Array<{
    fromTable: string;
    fromColumn: string;
    toTable: string;
    toColumn: string;
  }> = [];

  for (const fk of fkRows) {
    if (!TABLE_MAP.has(fk.TABLE_NAME) || !TABLE_MAP.has(fk.REFERENCED_TABLE_NAME)) continue;
    fkByTableCol.set(`${fk.TABLE_NAME}.${fk.COLUMN_NAME}`, {
      referencedTable: fk.REFERENCED_TABLE_NAME,
      referencedColumn: fk.REFERENCED_COLUMN_NAME,
    });
    relationships.push({
      fromTable: fk.TABLE_NAME,
      fromColumn: fk.COLUMN_NAME,
      toTable: fk.REFERENCED_TABLE_NAME,
      toColumn: fk.REFERENCED_COLUMN_NAME,
    });
  }

  const columnsByTable = new Map<
    string,
    Array<{
      name: string;
      dataType: string;
      nullable: boolean;
      isPrimaryKey: boolean;
      isForeignKey: boolean;
      referencesTable: string | null;
      referencesColumn: string | null;
    }>
  >();

  for (const col of columnRows) {
    if (!TABLE_MAP.has(col.TABLE_NAME)) continue;
    const fkTarget = fkByTableCol.get(`${col.TABLE_NAME}.${col.COLUMN_NAME}`);
    const list = columnsByTable.get(col.TABLE_NAME) ?? [];
    list.push({
      name: col.COLUMN_NAME,
      dataType: col.COLUMN_TYPE,
      nullable: col.IS_NULLABLE === 'YES',
      isPrimaryKey: col.COLUMN_KEY === 'PRI',
      isForeignKey: Boolean(fkTarget),
      referencesTable: fkTarget?.referencedTable ?? null,
      referencesColumn: fkTarget?.referencedColumn ?? null,
    });
    columnsByTable.set(col.TABLE_NAME, list);
  }

  const tables = SCHEMA_TABLES.map((meta) => ({
    ...meta,
    rowCount: countMap.get(meta.name) ?? 0,
    columns: columnsByTable.get(meta.name) ?? [],
  }));

  res.status(200).json({
    database: env.DB_NAME,
    summary: {
      core3nfCount: tables.filter((t) => t.group === 'core_3nf').length,
      appAuthCount: tables.filter((t) => t.group === 'app_auth').length,
      totalTables: tables.length,
    },
    tables,
    relationships,
  });
});

router.get('/:tableName/preview', async (req, res) => {
  const tableName = String(req.params.tableName ?? '').trim();
  const tableMeta = TABLE_MAP.get(tableName);
  if (!tableMeta) {
    throw new AppError(404, `Table '${tableName}' is not in schema viewer allowlist.`, 'TABLE_NOT_FOUND');
  }

  const { limit, offset } = previewQuerySchema.parse(req.query);

  const selectColumns =
    tableName === 'users'
      ? 'user_id, username, email, role, created_at, updated_at'
      : '*';

  const [countRows, rows] = await Promise.all([
    queryRows<TableCountRow[]>(`SELECT COUNT(*) AS cnt FROM \`${tableMeta.name}\``),
    queryRows<RowDataPacket[]>(
      `SELECT ${selectColumns} FROM \`${tableMeta.name}\` LIMIT ${limit} OFFSET ${offset}`,
    ),
  ]);

  const columns =
    rows.length > 0
      ? Object.keys(rows[0])
      : (
          await queryRows<InfoColumnRow[]>(
            `SELECT COLUMN_NAME
             FROM INFORMATION_SCHEMA.COLUMNS
             WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
             ORDER BY ORDINAL_POSITION ASC`,
            [env.DB_NAME, tableMeta.name],
          )
        )
          .map((c) => c.COLUMN_NAME)
          .filter((name) => !(tableName === 'users' && name === 'password_hash'));

  res.status(200).json({
    tableName: tableMeta.name,
    group: tableMeta.group,
    totalRows: Number(countRows[0]?.cnt ?? 0),
    limit,
    offset,
    columns,
    rows,
  });
});

export default router;
