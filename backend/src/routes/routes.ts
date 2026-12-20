import { Router, type Request, type Response } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { executeSql, queryRows, type SqlParam } from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import { buildUpdateSet, getParamString, nullableString } from '../utils/validation.js';

const router = Router();

interface RouteListRow extends RowDataPacket {
  route_id: string;
  route_title: string;
  carrier_id: string | null;
  primary_tariff_source_url: string | null;
  carrier_brand: string | null;
  shipment_count: number;
}

interface RouteDetailRow extends RouteListRow {
  carrier_legal_name: string | null;
  carrier_hq_location: string | null;
  carrier_website: string | null;
}

const listQuerySchema = z.object({
  carrier_id: z.string().trim().optional(),
  q: z.string().trim().optional(),
});

const createRouteSchema = z.object({
  route_id: z.string().trim().min(1).max(10),
  route_title: z.string().trim().min(1).max(255),
  carrier_id: nullableString(10),
  primary_tariff_source_url: nullableString(),
});

const updateRouteSchema = z
  .object({
    route_title: z.string().trim().min(1).max(255).optional(),
    carrier_id: nullableString(10),
    primary_tariff_source_url: nullableString(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update.',
  });

async function fetchRouteDetail(routeId: string) {
  const rows = await queryRows<RouteDetailRow[]>(
    `
      SELECT
        r.route_id,
        r.route_title,
        r.carrier_id,
        r.primary_tariff_source_url,
        c.carrier_brand,
        c.carrier_legal_name,
        c.carrier_hq_location,
        c.carrier_website,
        COUNT(sr.record_id) AS shipment_count
      FROM routes r
      LEFT JOIN carriers c ON c.carrier_id = r.carrier_id
      LEFT JOIN shipment_records sr ON sr.route_id = r.route_id
      WHERE r.route_id = ?
      GROUP BY
        r.route_id,
        r.route_title,
        r.carrier_id,
        r.primary_tariff_source_url,
        c.carrier_brand,
        c.carrier_legal_name,
        c.carrier_hq_location,
        c.carrier_website
      LIMIT 1
    `,
    [routeId],
  );

  const row = rows[0];
  if (!row) return null;

  return {
    route_id: row.route_id,
    route_title: row.route_title,
    carrier_id: row.carrier_id,
    primary_tariff_source_url: row.primary_tariff_source_url,
    carrier_brand: row.carrier_brand,
    shipment_count: Number(row.shipment_count ?? 0),
    carrier: row.carrier_id
      ? {
          carrier_id: row.carrier_id,
          carrier_brand: row.carrier_brand,
          carrier_legal_name: row.carrier_legal_name,
          carrier_hq_location: row.carrier_hq_location,
          carrier_website: row.carrier_website,
        }
      : null,
  };
}

router.get('/', async (req: Request, res: Response) => {
  const query = listQuerySchema.parse(req.query);
  const conditions: string[] = [];
  const params: SqlParam[] = [];

  if (query.carrier_id) {
    conditions.push('r.carrier_id = ?');
    params.push(query.carrier_id);
  }

  if (query.q) {
    const likeQ = `%${query.q}%`;
    conditions.push('(r.route_id LIKE ? OR r.route_title LIKE ? OR c.carrier_brand LIKE ?)');
    params.push(likeQ, likeQ, likeQ);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = await queryRows<RouteListRow[]>(
    `
      SELECT
        r.route_id,
        r.route_title,
        r.carrier_id,
        r.primary_tariff_source_url,
        c.carrier_brand,
        COUNT(sr.record_id) AS shipment_count
      FROM routes r
      LEFT JOIN carriers c ON c.carrier_id = r.carrier_id
      LEFT JOIN shipment_records sr ON sr.route_id = r.route_id
      ${whereClause}
      GROUP BY
        r.route_id,
        r.route_title,
        r.carrier_id,
        r.primary_tariff_source_url,
        c.carrier_brand
      ORDER BY r.route_id ASC
    `,
    params,
  );

  res.json({
    data: rows.map((row) => ({
      ...row,
      shipment_count: Number(row.shipment_count ?? 0),
    })),
  });
});

router.get('/:routeId', async (req: Request, res: Response) => {
  const routeId = getParamString(req.params.routeId);
  const route = await fetchRouteDetail(routeId);
  if (!route) {
    throw new AppError(404, `Route '${routeId}' not found.`, 'NOT_FOUND');
  }
  res.json({ data: route });
});

router.post('/', requireAdmin, async (req: Request, res: Response) => {
  const payload = createRouteSchema.parse(req.body);

  await executeSql(
    `
      INSERT INTO routes (
        route_id,
        route_title,
        carrier_id,
        primary_tariff_source_url
      ) VALUES (?, ?, ?, ?)
    `,
    [
      payload.route_id,
      payload.route_title,
      payload.carrier_id ?? null,
      payload.primary_tariff_source_url ?? null,
    ],
  );

  const created = await fetchRouteDetail(payload.route_id);
  res.status(201).json({ data: created });
});

router.put('/:routeId', requireAdmin, async (req: Request, res: Response) => {
  const routeId = getParamString(req.params.routeId);
  const payload = updateRouteSchema.parse(req.body);

  const existing = await fetchRouteDetail(routeId);
  if (!existing) {
    throw new AppError(404, `Route '${routeId}' not found.`, 'NOT_FOUND');
  }

  const { setSql, params } = buildUpdateSet(payload, [
    'route_title',
    'carrier_id',
    'primary_tariff_source_url',
  ]);

  await executeSql(`UPDATE routes SET ${setSql} WHERE route_id = ?`, [...params, routeId]);

  const updated = await fetchRouteDetail(routeId);
  res.status(200).json({ data: updated });
});

router.delete('/:routeId', requireAdmin, async (req: Request, res: Response) => {
  const routeId = getParamString(req.params.routeId);
  const result = await executeSql('DELETE FROM routes WHERE route_id = ?', [routeId]);

  if (result.affectedRows === 0) {
    throw new AppError(404, `Route '${routeId}' not found.`, 'NOT_FOUND');
  }

  res.status(200).json({ deleted: true, route_id: routeId });
});

export default router;
