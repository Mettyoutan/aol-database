import { Router, type Request, type Response } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { executeSql, queryRows, type SqlParam } from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import { buildUpdateSet, getParamString, nullableString } from '../utils/validation.js';

const router = Router();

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

interface OriginHubRow extends RowDataPacket {
  origin_unlocode: string;
  origin_city: string | null;
  hub_name: string | null;
}

interface DestinationRow extends RowDataPacket {
  destination_city_raw: string;
  destination_unlocode: string | null;
  hub_name: string | null;
}

interface CountRow extends RowDataPacket {
  total: number;
}

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  city: z.string().trim().optional(),
  facility_type: z.string().trim().optional(),
  q: z.string().trim().optional(),
});

const warehouseFieldsSchema = z.object({
  facility_type: nullableString(150),
  warehouse_name: nullableString(255),
  owner: nullableString(255),
  capacity: nullableString(150),
  condition: nullableString(150),
  permit_no: nullableString(100),
  city: nullableString(150),
  address: nullableString(),
});

const createWarehouseSchema = warehouseFieldsSchema.extend({
  warehouse_id: z.string().trim().min(1).max(10),
});

const updateWarehouseSchema = warehouseFieldsSchema.refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be provided for update.' },
);

const linkOriginHubSchema = z.object({
  origin_unlocode: z.string().trim().min(1).max(10),
});

const linkDestinationSchema = z.object({
  destination_city_raw: z.string().min(1).max(150),
});

const WAREHOUSE_SELECT = `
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
  FROM warehouses w
`;

async function fetchWarehouseById(warehouseId: string) {
  const rows = await queryRows<WarehouseRow[]>(
    `${WAREHOUSE_SELECT} WHERE w.warehouse_id = ? LIMIT 1`,
    [warehouseId],
  );
  return rows[0] ?? null;
}

router.get('/', async (req: Request, res: Response) => {
  const query = listQuerySchema.parse(req.query);
  const conditions: string[] = [];
  const params: SqlParam[] = [];

  if (query.city) {
    conditions.push('w.city LIKE ?');
    params.push(`%${query.city}%`);
  }

  if (query.facility_type) {
    conditions.push('w.facility_type LIKE ?');
    params.push(`%${query.facility_type}%`);
  }

  if (query.q) {
    const likeQ = `%${query.q}%`;
    conditions.push(
      '(w.warehouse_id LIKE ? OR w.warehouse_name LIKE ? OR w.owner LIKE ? OR w.city LIKE ? OR w.address LIKE ?)',
    );
    params.push(likeQ, likeQ, likeQ, likeQ, likeQ);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (query.page - 1) * query.limit;

  const countRows = await queryRows<CountRow[]>(
    `SELECT COUNT(*) AS total FROM warehouses w ${whereClause}`,
    params,
  );
  const total = Number(countRows[0]?.total ?? 0);

  const rows = await queryRows<WarehouseRow[]>(
    `
      ${WAREHOUSE_SELECT}
      ${whereClause}
      ORDER BY w.warehouse_id ASC
      LIMIT ? OFFSET ?
    `,
    [...params, query.limit, offset],
  );

  res.json({
    data: rows,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  });
});

router.get('/:warehouseId', async (req: Request, res: Response) => {
  const warehouseId = getParamString(req.params.warehouseId);
  const warehouse = await fetchWarehouseById(warehouseId);
  if (!warehouse) {
    throw new AppError(404, `Warehouse '${warehouseId}' not found.`, 'NOT_FOUND');
  }

  const [originHubs, destinations] = await Promise.all([
    queryRows<OriginHubRow[]>(
      `
        SELECT
          oh.origin_unlocode,
          oh.origin_city,
          oh.hub_name
        FROM origin_hub_warehouses ohw
        INNER JOIN origin_hubs oh ON oh.origin_unlocode = ohw.origin_unlocode
        WHERE ohw.warehouse_id = ?
        ORDER BY oh.origin_unlocode ASC
      `,
      [warehouseId],
    ),
    queryRows<DestinationRow[]>(
      `
        SELECT
          d.destination_city_raw,
          d.destination_unlocode,
          d.hub_name
        FROM destination_city_warehouses dcw
        INNER JOIN destinations d ON d.destination_city_raw = dcw.destination_city_raw
        WHERE dcw.warehouse_id = ?
        ORDER BY d.destination_city_raw ASC
      `,
      [warehouseId],
    ),
  ]);

  res.json({
    data: {
      ...warehouse,
      originHubs,
      destinations,
    },
  });
});

router.post('/', requireAdmin, async (req: Request, res: Response) => {
  const payload = createWarehouseSchema.parse(req.body);

  await executeSql(
    `
      INSERT INTO warehouses (
        warehouse_id,
        facility_type,
        warehouse_name,
        owner,
        capacity,
        \`condition\`,
        permit_no,
        city,
        address
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      payload.warehouse_id,
      payload.facility_type ?? null,
      payload.warehouse_name ?? null,
      payload.owner ?? null,
      payload.capacity ?? null,
      payload.condition ?? null,
      payload.permit_no ?? null,
      payload.city ?? null,
      payload.address ?? null,
    ],
  );

  const created = await fetchWarehouseById(payload.warehouse_id);
  res.status(201).json({ data: created });
});

router.put('/:warehouseId', requireAdmin, async (req: Request, res: Response) => {
  const warehouseId = getParamString(req.params.warehouseId);
  const payload = updateWarehouseSchema.parse(req.body);

  const existing = await fetchWarehouseById(warehouseId);
  if (!existing) {
    throw new AppError(404, `Warehouse '${warehouseId}' not found.`, 'NOT_FOUND');
  }

  const { setSql, params } = buildUpdateSet(payload, [
    'facility_type',
    'warehouse_name',
    'owner',
    'capacity',
    'condition',
    'permit_no',
    'city',
    'address',
  ]);

  await executeSql(
    `UPDATE warehouses SET ${setSql} WHERE warehouse_id = ?`,
    [...params, warehouseId],
  );

  const updated = await fetchWarehouseById(warehouseId);
  res.status(200).json({ data: updated });
});

router.delete('/:warehouseId', requireAdmin, async (req: Request, res: Response) => {
  const warehouseId = getParamString(req.params.warehouseId);
  const result = await executeSql('DELETE FROM warehouses WHERE warehouse_id = ?', [warehouseId]);

  if (result.affectedRows === 0) {
    throw new AppError(404, `Warehouse '${warehouseId}' not found.`, 'NOT_FOUND');
  }

  res.status(200).json({ deleted: true, warehouse_id: warehouseId });
});

router.post('/:warehouseId/origin-hubs', requireAdmin, async (req: Request, res: Response) => {
  const warehouseId = getParamString(req.params.warehouseId);
  const { origin_unlocode } = linkOriginHubSchema.parse(req.body);

  const existing = await fetchWarehouseById(warehouseId);
  if (!existing) {
    throw new AppError(404, `Warehouse '${warehouseId}' not found.`, 'NOT_FOUND');
  }

  await executeSql(
    'INSERT INTO origin_hub_warehouses (origin_unlocode, warehouse_id) VALUES (?, ?)',
    [origin_unlocode, warehouseId],
  );

  res.status(201).json({
    data: {
      warehouse_id: warehouseId,
      origin_unlocode,
    },
  });
});

router.delete(
  '/:warehouseId/origin-hubs/:originUnlocode',
  requireAdmin,
  async (req: Request, res: Response) => {
    const warehouseId = getParamString(req.params.warehouseId);
    const originUnlocode = getParamString(req.params.originUnlocode);
    const result = await executeSql(
      'DELETE FROM origin_hub_warehouses WHERE warehouse_id = ? AND origin_unlocode = ?',
      [warehouseId, originUnlocode],
    );

    if (result.affectedRows === 0) {
      throw new AppError(
        404,
        `Origin hub link '${warehouseId}' -> '${originUnlocode}' not found.`,
        'NOT_FOUND',
      );
    }

    res.status(200).json({
      deleted: true,
      warehouse_id: warehouseId,
      origin_unlocode: originUnlocode,
    });
  },
);

router.post('/:warehouseId/destinations', requireAdmin, async (req: Request, res: Response) => {
  const warehouseId = getParamString(req.params.warehouseId);
  const { destination_city_raw } = linkDestinationSchema.parse(req.body);

  const existing = await fetchWarehouseById(warehouseId);
  if (!existing) {
    throw new AppError(404, `Warehouse '${warehouseId}' not found.`, 'NOT_FOUND');
  }

  await executeSql(
    'INSERT INTO destination_city_warehouses (destination_city_raw, warehouse_id) VALUES (?, ?)',
    [destination_city_raw, warehouseId],
  );

  res.status(201).json({
    data: {
      warehouse_id: warehouseId,
      destination_city_raw,
    },
  });
});

router.delete(
  '/:warehouseId/destinations/:destinationCityRaw',
  requireAdmin,
  async (req: Request, res: Response) => {
    const warehouseId = getParamString(req.params.warehouseId);
    const destinationCityRaw = getParamString(req.params.destinationCityRaw);
    const result = await executeSql(
      'DELETE FROM destination_city_warehouses WHERE warehouse_id = ? AND destination_city_raw = ?',
      [warehouseId, destinationCityRaw],
    );

    if (result.affectedRows === 0) {
      throw new AppError(
        404,
        `Destination link '${warehouseId}' -> '${destinationCityRaw}' not found.`,
        'NOT_FOUND',
      );
    }

    res.status(200).json({
      deleted: true,
      warehouse_id: warehouseId,
      destination_city_raw: destinationCityRaw,
    });
  },
);

export default router;
