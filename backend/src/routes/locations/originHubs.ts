import { Router, type Request, type Response } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { executeSql, queryRows, type SqlParam } from '../../config/db.js';
import { requireAdmin } from '../../middleware/auth.js';
import { parseCoordinates } from '../../utils/coordinates.js';
import { AppError } from '../../utils/errors.js';
import {
  buildUpdateSet,
  getParamString,
  getQueryString,
  nullableNumber,
  nullableString,
} from '../../utils/validation.js';

const router = Router();

interface OriginHubJoinedRow extends RowDataPacket {
  origin_unlocode: string;
  origin_city: string | null;
  hub_name: string | null;
  hub_operator: string | null;
  latitude: string | null;
  longitude: string | null;
  details: string | null;
}

interface HubBerthRow extends RowDataPacket {
  origin_unlocode: string;
  berth_seq: number;
  terminal_name: string | null;
  quantity_text: string | null;
  length_text: string | null;
  length_m: number | null;
  draft_text: string | null;
}

interface HubFacilityRow extends RowDataPacket {
  origin_unlocode: string;
  item_seq: number;
  facility_type: string | null;
  capacity_text: string | null;
}

interface WarehouseRow extends RowDataPacket {
  warehouse_id: string;
  facility_type: string | null;
  warehouse_name: string | null;
  owner: string | null;
  capacity: string | null;
  condition: string | null;
  permit_no: string | null;
  city: string | null;
  address: string | null;
}

interface NextSeqRow extends RowDataPacket {
  next_seq: number;
}

const originHubFieldsSchema = z.object({
  origin_city: nullableString(100),
  hub_name: nullableString(255),
});

const createOriginHubSchema = originHubFieldsSchema.extend({
  origin_unlocode: z.string().trim().min(1).max(10),
});

const updateOriginHubSchema = originHubFieldsSchema.refine(
  (data) => Object.values(data).some((v) => v !== undefined),
  { message: 'At least one field must be provided for update.' },
);

const ORIGIN_HUB_UPDATABLE_COLUMNS = ['origin_city', 'hub_name'] as const;

const createBerthSchema = z.object({
  berth_seq: z.coerce.number().int().min(1).optional(),
  terminal_name: nullableString(255),
  quantity_text: nullableString(150),
  length_text: nullableString(150),
  length_m: nullableNumber({ min: 0 }),
  draft_text: nullableString(150),
});

const createFacilitySchema = z.object({
  item_seq: z.coerce.number().int().min(1).optional(),
  facility_type: nullableString(255),
  capacity_text: nullableString(150),
});

function formatOriginHubJoined(row: OriginHubJoinedRow) {
  const coordinates = parseCoordinates(row.latitude, row.longitude);
  return {
    origin_unlocode: row.origin_unlocode,
    origin_city: row.origin_city,
    hub_name: row.hub_name,
    coordinates,
    hub: row.hub_name
      ? {
          hub_name: row.hub_name,
          hub_operator: row.hub_operator,
          latitude: row.latitude,
          longitude: row.longitude,
          details: row.details,
          coordinates,
        }
      : null,
  };
}

function parseSeqParam(raw: string, label: string): number {
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new AppError(400, `Invalid ${label}: '${raw}'. Expected a positive integer.`, 'VALIDATION_ERROR');
  }
  return parsed;
}

async function fetchOriginHubBase(originUnlocode: string) {
  const rows = await queryRows<OriginHubJoinedRow[]>(
    `
      SELECT
        oh.origin_unlocode,
        oh.origin_city,
        oh.hub_name,
        h.hub_operator,
        h.latitude,
        h.longitude,
        h.details
      FROM origin_hubs oh
      LEFT JOIN hubs h ON h.hub_name = oh.hub_name
      WHERE oh.origin_unlocode = ?
      LIMIT 1
    `,
    [originUnlocode],
  );
  return rows[0] ? formatOriginHubJoined(rows[0]) : null;
}

router.get('/origin-hubs', async (req: Request, res: Response) => {
  const q = getQueryString(req.query.q);
  const conditions: string[] = [];
  const params: SqlParam[] = [];

  if (q) {
    const likeQ = `%${q}%`;
    conditions.push('(oh.origin_unlocode LIKE ? OR oh.origin_city LIKE ? OR oh.hub_name LIKE ?)');
    params.push(likeQ, likeQ, likeQ);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await queryRows<OriginHubJoinedRow[]>(
    `
      SELECT
        oh.origin_unlocode,
        oh.origin_city,
        oh.hub_name,
        h.hub_operator,
        h.latitude,
        h.longitude,
        h.details
      FROM origin_hubs oh
      LEFT JOIN hubs h ON h.hub_name = oh.hub_name
      ${whereClause}
      ORDER BY oh.origin_unlocode ASC
    `,
    params,
  );

  res.json({ data: rows.map(formatOriginHubJoined) });
});

router.get('/origin-hubs/:originUnlocode', async (req: Request, res: Response) => {
  const originUnlocode = getParamString(req.params.originUnlocode);
  const originHub = await fetchOriginHubBase(originUnlocode);
  if (!originHub) {
    throw new AppError(404, `Origin hub '${originUnlocode}' not found.`, 'NOT_FOUND');
  }

  const [berths, facilities, warehouses] = await Promise.all([
    queryRows<HubBerthRow[]>(
      `
        SELECT
          origin_unlocode,
          berth_seq,
          terminal_name,
          quantity_text,
          length_text,
          length_m,
          draft_text
        FROM hub_berths
        WHERE origin_unlocode = ?
        ORDER BY berth_seq ASC
      `,
      [originUnlocode],
    ),
    queryRows<HubFacilityRow[]>(
      `
        SELECT
          origin_unlocode,
          item_seq,
          facility_type,
          capacity_text
        FROM hub_facilities
        WHERE origin_unlocode = ?
        ORDER BY item_seq ASC
      `,
      [originUnlocode],
    ),
    queryRows<WarehouseRow[]>(
      `
        SELECT
          w.warehouse_id,
          w.facility_type,
          w.warehouse_name,
          w.owner,
          w.capacity,
          w.\`condition\`,
          w.permit_no,
          w.city,
          w.address
        FROM origin_hub_warehouses ohw
        INNER JOIN warehouses w ON w.warehouse_id = ohw.warehouse_id
        WHERE ohw.origin_unlocode = ?
        ORDER BY w.warehouse_id ASC
      `,
      [originUnlocode],
    ),
  ]);

  res.json({
    data: {
      ...originHub,
      berths,
      facilities,
      warehouses,
    },
  });
});

router.post('/origin-hubs', requireAdmin, async (req: Request, res: Response) => {
  const payload = createOriginHubSchema.parse(req.body);

  await executeSql(
    `
      INSERT INTO origin_hubs (origin_unlocode, origin_city, hub_name)
      VALUES (?, ?, ?)
    `,
    [payload.origin_unlocode, payload.origin_city ?? null, payload.hub_name ?? null],
  );

  const created = await fetchOriginHubBase(payload.origin_unlocode);
  res.status(201).json({ data: created });
});

router.put('/origin-hubs/:originUnlocode', requireAdmin, async (req: Request, res: Response) => {
  const originUnlocode = getParamString(req.params.originUnlocode);
  const payload = updateOriginHubSchema.parse(req.body);

  const existing = await fetchOriginHubBase(originUnlocode);
  if (!existing) {
    throw new AppError(404, `Origin hub '${originUnlocode}' not found.`, 'NOT_FOUND');
  }

  const { setSql, params } = buildUpdateSet(payload, ORIGIN_HUB_UPDATABLE_COLUMNS);
  await executeSql(
    `UPDATE origin_hubs SET ${setSql} WHERE origin_unlocode = ?`,
    [...params, originUnlocode],
  );

  const updated = await fetchOriginHubBase(originUnlocode);
  res.status(200).json({ data: updated });
});

router.delete('/origin-hubs/:originUnlocode', requireAdmin, async (req: Request, res: Response) => {
  const originUnlocode = getParamString(req.params.originUnlocode);
  const result = await executeSql(
    'DELETE FROM origin_hubs WHERE origin_unlocode = ?',
    [originUnlocode],
  );

  if (result.affectedRows === 0) {
    throw new AppError(404, `Origin hub '${originUnlocode}' not found.`, 'NOT_FOUND');
  }

  res.status(200).json({ deleted: true, origin_unlocode: originUnlocode });
});

router.post(
  '/origin-hubs/:originUnlocode/berths',
  requireAdmin,
  async (req: Request, res: Response) => {
    const originUnlocode = getParamString(req.params.originUnlocode);
    const payload = createBerthSchema.parse(req.body);

    const originHub = await fetchOriginHubBase(originUnlocode);
    if (!originHub) {
      throw new AppError(404, `Origin hub '${originUnlocode}' not found.`, 'NOT_FOUND');
    }

    let berthSeq = payload.berth_seq;
    if (berthSeq === undefined) {
      const seqRows = await queryRows<NextSeqRow[]>(
        'SELECT COALESCE(MAX(berth_seq), 0) + 1 AS next_seq FROM hub_berths WHERE origin_unlocode = ?',
        [originUnlocode],
      );
      berthSeq = Number(seqRows[0]?.next_seq ?? 1);
    }

    await executeSql(
      `
        INSERT INTO hub_berths (
          origin_unlocode,
          berth_seq,
          terminal_name,
          quantity_text,
          length_text,
          length_m,
          draft_text
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `,
      [
        originUnlocode,
        berthSeq,
        payload.terminal_name ?? null,
        payload.quantity_text ?? null,
        payload.length_text ?? null,
        payload.length_m ?? null,
        payload.draft_text ?? null,
      ],
    );

    const rows = await queryRows<HubBerthRow[]>(
      `
        SELECT
          origin_unlocode,
          berth_seq,
          terminal_name,
          quantity_text,
          length_text,
          length_m,
          draft_text
        FROM hub_berths
        WHERE origin_unlocode = ? AND berth_seq = ?
        LIMIT 1
      `,
      [originUnlocode, berthSeq],
    );

    res.status(201).json({ data: rows[0] });
  },
);

router.delete(
  '/origin-hubs/:originUnlocode/berths/:berthSeq',
  requireAdmin,
  async (req: Request, res: Response) => {
    const originUnlocode = getParamString(req.params.originUnlocode);
    const berthSeq = parseSeqParam(getParamString(req.params.berthSeq), 'berth_seq');

    const result = await executeSql(
      'DELETE FROM hub_berths WHERE origin_unlocode = ? AND berth_seq = ?',
      [originUnlocode, berthSeq],
    );

    if (result.affectedRows === 0) {
      throw new AppError(
        404,
        `Berth #${berthSeq} for origin hub '${originUnlocode}' not found.`,
        'NOT_FOUND',
      );
    }

    res.status(200).json({
      deleted: true,
      origin_unlocode: originUnlocode,
      berth_seq: berthSeq,
    });
  },
);

router.post(
  '/origin-hubs/:originUnlocode/facilities',
  requireAdmin,
  async (req: Request, res: Response) => {
    const originUnlocode = getParamString(req.params.originUnlocode);
    const payload = createFacilitySchema.parse(req.body);

    const originHub = await fetchOriginHubBase(originUnlocode);
    if (!originHub) {
      throw new AppError(404, `Origin hub '${originUnlocode}' not found.`, 'NOT_FOUND');
    }

    let itemSeq = payload.item_seq;
    if (itemSeq === undefined) {
      const seqRows = await queryRows<NextSeqRow[]>(
        'SELECT COALESCE(MAX(item_seq), 0) + 1 AS next_seq FROM hub_facilities WHERE origin_unlocode = ?',
        [originUnlocode],
      );
      itemSeq = Number(seqRows[0]?.next_seq ?? 1);
    }

    await executeSql(
      `
        INSERT INTO hub_facilities (
          origin_unlocode,
          item_seq,
          facility_type,
          capacity_text
        ) VALUES (?, ?, ?, ?)
      `,
      [
        originUnlocode,
        itemSeq,
        payload.facility_type ?? null,
        payload.capacity_text ?? null,
      ],
    );

    const rows = await queryRows<HubFacilityRow[]>(
      `
        SELECT
          origin_unlocode,
          item_seq,
          facility_type,
          capacity_text
        FROM hub_facilities
        WHERE origin_unlocode = ? AND item_seq = ?
        LIMIT 1
      `,
      [originUnlocode, itemSeq],
    );

    res.status(201).json({ data: rows[0] });
  },
);

router.delete(
  '/origin-hubs/:originUnlocode/facilities/:itemSeq',
  requireAdmin,
  async (req: Request, res: Response) => {
    const originUnlocode = getParamString(req.params.originUnlocode);
    const itemSeq = parseSeqParam(getParamString(req.params.itemSeq), 'item_seq');

    const result = await executeSql(
      'DELETE FROM hub_facilities WHERE origin_unlocode = ? AND item_seq = ?',
      [originUnlocode, itemSeq],
    );

    if (result.affectedRows === 0) {
      throw new AppError(
        404,
        `Facility #${itemSeq} for origin hub '${originUnlocode}' not found.`,
        'NOT_FOUND',
      );
    }

    res.status(200).json({
      deleted: true,
      origin_unlocode: originUnlocode,
      item_seq: itemSeq,
    });
  },
);

export default router;
