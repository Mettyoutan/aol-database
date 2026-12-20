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
  nullableString,
} from '../../utils/validation.js';

const router = Router();

interface DestinationJoinedRow extends RowDataPacket {
  destination_city_raw: string;
  destination_unlocode: string | null;
  hub_name: string | null;
  hub_operator: string | null;
  latitude: string | null;
  longitude: string | null;
  details: string | null;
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

interface CountRow extends RowDataPacket {
  total: number;
}

const destinationListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

const destinationFieldsSchema = z.object({
  destination_unlocode: nullableString(10),
  hub_name: nullableString(255),
});

const createDestinationSchema = destinationFieldsSchema.extend({
  destination_city_raw: z.string().min(1).max(150),
});

const updateDestinationSchema = destinationFieldsSchema.refine(
  (data) => Object.values(data).some((v) => v !== undefined),
  { message: 'At least one field must be provided for update.' },
);

const DESTINATION_UPDATABLE_COLUMNS = ['destination_unlocode', 'hub_name'] as const;

function formatDestinationJoined(row: DestinationJoinedRow) {
  const coordinates = parseCoordinates(row.latitude, row.longitude);
  return {
    destination_city_raw: row.destination_city_raw,
    destination_unlocode: row.destination_unlocode,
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

async function fetchDestinationBase(destinationCityRaw: string) {
  const rows = await queryRows<DestinationJoinedRow[]>(
    `
      SELECT
        d.destination_city_raw,
        d.destination_unlocode,
        d.hub_name,
        h.hub_operator,
        h.latitude,
        h.longitude,
        h.details
      FROM destinations d
      LEFT JOIN hubs h ON h.hub_name = d.hub_name
      WHERE d.destination_city_raw = ?
      LIMIT 1
    `,
    [destinationCityRaw],
  );
  return rows[0] ? formatDestinationJoined(rows[0]) : null;
}

router.get('/destinations', async (req: Request, res: Response) => {
  const query = destinationListQuerySchema.parse(req.query);
  const q = getQueryString(req.query.q);
  const conditions: string[] = [];
  const params: SqlParam[] = [];

  if (q) {
    const likeQ = `%${q}%`;
    conditions.push(
      '(d.destination_city_raw COLLATE utf8mb4_unicode_ci LIKE ? OR d.destination_unlocode LIKE ? OR d.hub_name LIKE ?)',
    );
    params.push(likeQ, likeQ, likeQ);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (query.page - 1) * query.limit;

  const countRows = await queryRows<CountRow[]>(
    `SELECT COUNT(*) AS total FROM destinations d ${whereClause}`,
    params,
  );
  const total = Number(countRows[0]?.total ?? 0);

  const rows = await queryRows<DestinationJoinedRow[]>(
    `
      SELECT
        d.destination_city_raw,
        d.destination_unlocode,
        d.hub_name,
        h.hub_operator,
        h.latitude,
        h.longitude,
        h.details
      FROM destinations d
      LEFT JOIN hubs h ON h.hub_name = d.hub_name
      ${whereClause}
      ORDER BY d.destination_city_raw ASC
      LIMIT ? OFFSET ?
    `,
    [...params, query.limit, offset],
  );

  res.json({
    data: rows.map(formatDestinationJoined),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  });
});

router.get('/destinations/:destinationCityRaw', async (req: Request, res: Response) => {
  const destinationCityRaw = getParamString(req.params.destinationCityRaw);
  const destination = await fetchDestinationBase(destinationCityRaw);
  if (!destination) {
    throw new AppError(404, `Destination '${destinationCityRaw}' not found.`, 'NOT_FOUND');
  }

  const warehouses = await queryRows<WarehouseRow[]>(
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
      FROM destination_city_warehouses dcw
      INNER JOIN warehouses w ON w.warehouse_id = dcw.warehouse_id
      WHERE dcw.destination_city_raw = ?
      ORDER BY w.warehouse_id ASC
    `,
    [destinationCityRaw],
  );

  res.json({
    data: {
      ...destination,
      warehouses,
    },
  });
});

router.post('/destinations', requireAdmin, async (req: Request, res: Response) => {
  const payload = createDestinationSchema.parse(req.body);

  await executeSql(
    `
      INSERT INTO destinations (destination_city_raw, destination_unlocode, hub_name)
      VALUES (?, ?, ?)
    `,
    [
      payload.destination_city_raw,
      payload.destination_unlocode ?? null,
      payload.hub_name ?? null,
    ],
  );

  const created = await fetchDestinationBase(payload.destination_city_raw);
  res.status(201).json({ data: created });
});

router.put('/destinations/:destinationCityRaw', requireAdmin, async (req: Request, res: Response) => {
  const destinationCityRaw = getParamString(req.params.destinationCityRaw);
  const payload = updateDestinationSchema.parse(req.body);

  const existing = await fetchDestinationBase(destinationCityRaw);
  if (!existing) {
    throw new AppError(404, `Destination '${destinationCityRaw}' not found.`, 'NOT_FOUND');
  }

  const { setSql, params } = buildUpdateSet(payload, DESTINATION_UPDATABLE_COLUMNS);
  await executeSql(
    `UPDATE destinations SET ${setSql} WHERE destination_city_raw = ?`,
    [...params, destinationCityRaw],
  );

  const updated = await fetchDestinationBase(destinationCityRaw);
  res.status(200).json({ data: updated });
});

router.delete(
  '/destinations/:destinationCityRaw',
  requireAdmin,
  async (req: Request, res: Response) => {
    const destinationCityRaw = getParamString(req.params.destinationCityRaw);
    const result = await executeSql(
      'DELETE FROM destinations WHERE destination_city_raw = ?',
      [destinationCityRaw],
    );

    if (result.affectedRows === 0) {
      throw new AppError(404, `Destination '${destinationCityRaw}' not found.`, 'NOT_FOUND');
    }

    res.status(200).json({ deleted: true, destination_city_raw: destinationCityRaw });
  },
);

export default router;
