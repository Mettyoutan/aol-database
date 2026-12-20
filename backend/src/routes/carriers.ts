import { Router, type Request, type Response } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { executeSql, queryRows, type SqlParam } from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import { buildUpdateSet, getParamString, nullableString } from '../utils/validation.js';

const router = Router();

interface CarrierRow extends RowDataPacket {
  carrier_id: string;
  carrier_brand: string;
  carrier_legal_name: string | null;
  carrier_hq_location: string | null;
  carrier_website: string | null;
  route_count: number;
  shipment_count: number;
  partner_count: number;
}

interface AlliancePartnerRow extends RowDataPacket {
  partner_id: string;
  partner_name: string | null;
  country: string | null;
  teu: number | null;
  ships: number | null;
}

interface CarrierRouteRow extends RowDataPacket {
  route_id: string;
  route_title: string;
  carrier_id: string | null;
  primary_tariff_source_url: string | null;
  shipment_count: number;
}

const listQuerySchema = z.object({
  q: z.string().trim().optional(),
});

const createCarrierSchema = z.object({
  carrier_id: z.string().trim().min(1).max(10),
  carrier_brand: z.string().trim().min(1).max(150),
  carrier_legal_name: nullableString(200),
  carrier_hq_location: nullableString(200),
  carrier_website: nullableString(255),
});

const updateCarrierSchema = z
  .object({
    carrier_brand: z.string().trim().min(1).max(150).optional(),
    carrier_legal_name: nullableString(200),
    carrier_hq_location: nullableString(200),
    carrier_website: nullableString(255),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update.',
  });

const linkPartnerSchema = z.object({
  partner_id: z.string().trim().min(1).max(10),
});

const CARRIER_SUMMARY_SELECT = `
  SELECT
    c.carrier_id,
    c.carrier_brand,
    c.carrier_legal_name,
    c.carrier_hq_location,
    c.carrier_website,
    (SELECT COUNT(*) FROM routes r WHERE r.carrier_id = c.carrier_id) AS route_count,
    (SELECT COUNT(*) FROM shipment_records sr WHERE sr.carrier_id = c.carrier_id) AS shipment_count,
    (SELECT COUNT(*) FROM carrier_alliance_partners cap WHERE cap.carrier_id = c.carrier_id) AS partner_count
  FROM carriers c
`;

function formatCarrierSummary(row: CarrierRow) {
  return {
    ...row,
    route_count: Number(row.route_count ?? 0),
    shipment_count: Number(row.shipment_count ?? 0),
    partner_count: Number(row.partner_count ?? 0),
  };
}

async function fetchCarrierSummary(carrierId: string) {
  const rows = await queryRows<CarrierRow[]>(
    `${CARRIER_SUMMARY_SELECT} WHERE c.carrier_id = ? LIMIT 1`,
    [carrierId],
  );
  return rows[0] ? formatCarrierSummary(rows[0]) : null;
}

router.get('/', async (req: Request, res: Response) => {
  const query = listQuerySchema.parse(req.query);
  const conditions: string[] = [];
  const params: SqlParam[] = [];

  if (query.q) {
    const likeQ = `%${query.q}%`;
    conditions.push(
      '(c.carrier_id LIKE ? OR c.carrier_brand LIKE ? OR c.carrier_legal_name LIKE ? OR c.carrier_hq_location LIKE ?)',
    );
    params.push(likeQ, likeQ, likeQ, likeQ);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = await queryRows<CarrierRow[]>(
    `
      ${CARRIER_SUMMARY_SELECT}
      ${whereClause}
      ORDER BY c.carrier_id ASC
    `,
    params,
  );

  res.json({
    data: rows.map(formatCarrierSummary),
  });
});

router.get('/:carrierId', async (req: Request, res: Response) => {
  const carrierId = getParamString(req.params.carrierId);
  const carrier = await fetchCarrierSummary(carrierId);
  if (!carrier) {
    throw new AppError(404, `Carrier '${carrierId}' not found.`, 'NOT_FOUND');
  }

  const [alliancePartners, routes] = await Promise.all([
    queryRows<AlliancePartnerRow[]>(
      `
        SELECT
          ap.partner_id,
          ap.partner_name,
          ap.country,
          ap.teu,
          ap.ships
        FROM carrier_alliance_partners cap
        INNER JOIN alliance_partners ap ON ap.partner_id = cap.partner_id
        WHERE cap.carrier_id = ?
        ORDER BY ap.partner_id ASC
      `,
      [carrierId],
    ),
    queryRows<CarrierRouteRow[]>(
      `
        SELECT
          r.route_id,
          r.route_title,
          r.carrier_id,
          r.primary_tariff_source_url,
          COUNT(sr.record_id) AS shipment_count
        FROM routes r
        LEFT JOIN shipment_records sr ON sr.route_id = r.route_id
        WHERE r.carrier_id = ?
        GROUP BY r.route_id, r.route_title, r.carrier_id, r.primary_tariff_source_url
        ORDER BY r.route_id ASC
      `,
      [carrierId],
    ),
  ]);

  res.json({
    data: {
      ...carrier,
      alliancePartners,
      routes: routes.map((r) => ({
        ...r,
        shipment_count: Number(r.shipment_count ?? 0),
      })),
    },
  });
});

router.post('/', requireAdmin, async (req: Request, res: Response) => {
  const payload = createCarrierSchema.parse(req.body);

  await executeSql(
    `
      INSERT INTO carriers (
        carrier_id,
        carrier_brand,
        carrier_legal_name,
        carrier_hq_location,
        carrier_website
      ) VALUES (?, ?, ?, ?, ?)
    `,
    [
      payload.carrier_id,
      payload.carrier_brand,
      payload.carrier_legal_name ?? null,
      payload.carrier_hq_location ?? null,
      payload.carrier_website ?? null,
    ],
  );

  const created = await fetchCarrierSummary(payload.carrier_id);
  res.status(201).json({ data: created });
});

router.put('/:carrierId', requireAdmin, async (req: Request, res: Response) => {
  const carrierId = getParamString(req.params.carrierId);
  const payload = updateCarrierSchema.parse(req.body);

  const existing = await fetchCarrierSummary(carrierId);
  if (!existing) {
    throw new AppError(404, `Carrier '${carrierId}' not found.`, 'NOT_FOUND');
  }

  const { setSql, params } = buildUpdateSet(payload, [
    'carrier_brand',
    'carrier_legal_name',
    'carrier_hq_location',
    'carrier_website',
  ]);

  await executeSql(`UPDATE carriers SET ${setSql} WHERE carrier_id = ?`, [...params, carrierId]);

  const updated = await fetchCarrierSummary(carrierId);
  res.status(200).json({ data: updated });
});

router.delete('/:carrierId', requireAdmin, async (req: Request, res: Response) => {
  const carrierId = getParamString(req.params.carrierId);
  const result = await executeSql('DELETE FROM carriers WHERE carrier_id = ?', [carrierId]);

  if (result.affectedRows === 0) {
    throw new AppError(404, `Carrier '${carrierId}' not found.`, 'NOT_FOUND');
  }

  res.status(200).json({ deleted: true, carrier_id: carrierId });
});

router.post('/:carrierId/partners', requireAdmin, async (req: Request, res: Response) => {
  const carrierId = getParamString(req.params.carrierId);
  const { partner_id } = linkPartnerSchema.parse(req.body);

  const existing = await fetchCarrierSummary(carrierId);
  if (!existing) {
    throw new AppError(404, `Carrier '${carrierId}' not found.`, 'NOT_FOUND');
  }

  await executeSql(
    'INSERT INTO carrier_alliance_partners (carrier_id, partner_id) VALUES (?, ?)',
    [carrierId, partner_id],
  );

  res.status(201).json({
    data: {
      carrier_id: carrierId,
      partner_id,
    },
  });
});

router.delete('/:carrierId/partners/:partnerId', requireAdmin, async (req: Request, res: Response) => {
  const carrierId = getParamString(req.params.carrierId);
  const partnerId = getParamString(req.params.partnerId);
  const result = await executeSql(
    'DELETE FROM carrier_alliance_partners WHERE carrier_id = ? AND partner_id = ?',
    [carrierId, partnerId],
  );

  if (result.affectedRows === 0) {
    throw new AppError(
      404,
      `Alliance partner link '${carrierId}' -> '${partnerId}' not found.`,
      'NOT_FOUND',
    );
  }

  res.status(200).json({ deleted: true, carrier_id: carrierId, partner_id: partnerId });
});

export default router;
