import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { executeSql, queryRows, type SqlParam } from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import { parseLeadTime } from '../utils/leadTime.js';
import {
  buildUpdateSet,
  getParamString,
  nullableNumber,
  nullableString,
} from '../utils/validation.js';

const router = Router();

interface ShipmentRow extends RowDataPacket {
  record_id: string;
  carrier_id: string | null;
  route_id: string | null;
  origin_unlocode: string | null;
  destination_city_raw: string | null;
  transport_mode: string | null;
  service_tier: string | null;
  tariff_per_kg_raw: string | null;
  tariff_idr_parsed: number | null;
  min_weight_raw: string | null;
  min_weight_kg: number | null;
  lead_time_raw: string | null;
  route_notes: string | null;
  lpi_country: string | null;
  scraped_at: string | null;
  carrier_brand: string | null;
  route_title: string | null;
  origin_city: string | null;
}

interface CountRow extends RowDataPacket {
  total: number;
}

const shipmentFieldsSchema = z.object({
  carrier_id: nullableString(10),
  route_id: nullableString(10),
  origin_unlocode: nullableString(10),
  destination_city_raw: nullableString(150),
  transport_mode: nullableString(100),
  service_tier: nullableString(150),
  tariff_per_kg_raw: nullableString(100),
  tariff_idr_parsed: nullableNumber({ min: 0 }),
  min_weight_raw: nullableString(100),
  min_weight_kg: nullableNumber({ min: 0 }),
  lead_time_raw: nullableString(100),
  route_notes: nullableString(),
  lpi_country: nullableString(100),
  scraped_at: nullableString(50),
});

const createShipmentSchema = shipmentFieldsSchema.extend({
  record_id: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    z.string().trim().min(1).max(20).optional(),
  ),
});

const updateShipmentSchema = shipmentFieldsSchema.refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be provided for update.' },
);

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  origin: z.string().trim().optional(),
  destination: z.string().trim().optional(),
  carrier_id: z.string().trim().optional(),
  route_id: z.string().trim().optional(),
  mode: z.string().trim().optional(),
  q: z.string().trim().optional(),
});

const BASE_SELECT = `
  SELECT
    sr.record_id,
    sr.carrier_id,
    sr.route_id,
    sr.origin_unlocode,
    sr.destination_city_raw,
    sr.transport_mode,
    sr.service_tier,
    sr.tariff_per_kg_raw,
    sr.tariff_idr_parsed,
    sr.min_weight_raw,
    sr.min_weight_kg,
    sr.lead_time_raw,
    sr.route_notes,
    sr.lpi_country,
    sr.scraped_at,
    c.carrier_brand,
    r.route_title,
    oh.origin_city
  FROM shipment_records sr
  LEFT JOIN carriers c ON c.carrier_id = sr.carrier_id
  LEFT JOIN routes r ON r.route_id = sr.route_id
  LEFT JOIN origin_hubs oh ON oh.origin_unlocode = sr.origin_unlocode
`;

function formatShipment(row: ShipmentRow) {
  return {
    ...row,
    leadTime: parseLeadTime(row.lead_time_raw),
  };
}

function generateRecordId(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SR-${ts}${rand}`.slice(0, 20);
}

async function fetchShipmentById(recordId: string) {
  const rows = await queryRows<ShipmentRow[]>(
    `${BASE_SELECT} WHERE sr.record_id = ? LIMIT 1`,
    [recordId],
  );
  return rows[0] ? formatShipment(rows[0]) : null;
}

router.get('/', async (req: Request, res: Response) => {
  const query = listQuerySchema.parse(req.query);
  const conditions: string[] = [];
  const params: SqlParam[] = [];

  if (query.origin) {
    conditions.push('(sr.origin_unlocode = ? OR oh.origin_city LIKE ?)');
    params.push(query.origin, `%${query.origin}%`);
  }

  if (query.destination) {
    conditions.push('sr.destination_city_raw COLLATE utf8mb4_unicode_ci LIKE ?');
    params.push(`%${query.destination}%`);
  }

  if (query.carrier_id) {
    conditions.push('sr.carrier_id = ?');
    params.push(query.carrier_id);
  }

  if (query.route_id) {
    conditions.push('sr.route_id = ?');
    params.push(query.route_id);
  }

  if (query.mode) {
    conditions.push('sr.transport_mode = ?');
    params.push(query.mode);
  }

  if (query.q) {
    const likeQ = `%${query.q}%`;
    conditions.push(
      '(sr.record_id LIKE ? OR sr.destination_city_raw COLLATE utf8mb4_unicode_ci LIKE ? OR sr.route_notes LIKE ?)',
    );
    params.push(likeQ, likeQ, likeQ);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (query.page - 1) * query.limit;

  const countRows = await queryRows<CountRow[]>(
    `
      SELECT COUNT(*) AS total
      FROM shipment_records sr
      LEFT JOIN origin_hubs oh ON oh.origin_unlocode = sr.origin_unlocode
      ${whereClause}
    `,
    params,
  );
  const total = Number(countRows[0]?.total ?? 0);

  const rows = await queryRows<ShipmentRow[]>(
    `
      ${BASE_SELECT}
      ${whereClause}
      ORDER BY sr.record_id ASC
      LIMIT ? OFFSET ?
    `,
    [...params, query.limit, offset],
  );

  res.json({
    data: rows.map(formatShipment),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  });
});

router.get('/:recordId', async (req: Request, res: Response) => {
  const recordId = getParamString(req.params.recordId);
  const record = await fetchShipmentById(recordId);
  if (!record) {
    throw new AppError(404, `Shipment record '${recordId}' not found.`, 'NOT_FOUND');
  }
  res.json({ data: record });
});

router.post('/', requireAdmin, async (req: Request, res: Response) => {
  const payload = createShipmentSchema.parse(req.body);
  const recordId = payload.record_id ?? generateRecordId();

  await executeSql(
    `
      INSERT INTO shipment_records (
        record_id,
        carrier_id,
        route_id,
        origin_unlocode,
        destination_city_raw,
        transport_mode,
        service_tier,
        tariff_per_kg_raw,
        tariff_idr_parsed,
        min_weight_raw,
        min_weight_kg,
        lead_time_raw,
        route_notes,
        lpi_country,
        scraped_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      recordId,
      payload.carrier_id ?? null,
      payload.route_id ?? null,
      payload.origin_unlocode ?? null,
      payload.destination_city_raw ?? null,
      payload.transport_mode ?? null,
      payload.service_tier ?? null,
      payload.tariff_per_kg_raw ?? null,
      payload.tariff_idr_parsed ?? null,
      payload.min_weight_raw ?? null,
      payload.min_weight_kg ?? null,
      payload.lead_time_raw ?? null,
      payload.route_notes ?? null,
      payload.lpi_country ?? null,
      payload.scraped_at ?? null,
    ],
  );

  const created = await fetchShipmentById(recordId);
  res.status(201).json({ data: created });
});

router.put('/:recordId', requireAdmin, async (req: Request, res: Response) => {
  const recordId = getParamString(req.params.recordId);
  const payload = updateShipmentSchema.parse(req.body);

  const existing = await fetchShipmentById(recordId);
  if (!existing) {
    throw new AppError(404, `Shipment record '${recordId}' not found.`, 'NOT_FOUND');
  }

  const { setSql, params } = buildUpdateSet(payload, [
    'carrier_id',
    'route_id',
    'origin_unlocode',
    'destination_city_raw',
    'transport_mode',
    'service_tier',
    'tariff_per_kg_raw',
    'tariff_idr_parsed',
    'min_weight_raw',
    'min_weight_kg',
    'lead_time_raw',
    'route_notes',
    'lpi_country',
    'scraped_at',
  ]);

  await executeSql(
    `UPDATE shipment_records SET ${setSql} WHERE record_id = ?`,
    [...params, recordId],
  );

  const updated = await fetchShipmentById(recordId);
  res.status(200).json({ data: updated });
});

router.delete('/:recordId', requireAdmin, async (req: Request, res: Response) => {
  const recordId = getParamString(req.params.recordId);
  const result = await executeSql(
    'DELETE FROM shipment_records WHERE record_id = ?',
    [recordId],
  );

  if (result.affectedRows === 0) {
    throw new AppError(404, `Shipment record '${recordId}' not found.`, 'NOT_FOUND');
  }

  res.status(200).json({ deleted: true, record_id: recordId });
});

export default router;
