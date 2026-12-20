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

interface HubRow extends RowDataPacket {
  hub_name: string;
  hub_operator: string | null;
  latitude: string | null;
  longitude: string | null;
  details: string | null;
}

const hubFieldsSchema = z.object({
  hub_operator: nullableString(),
  latitude: nullableString(100),
  longitude: nullableString(100),
  details: nullableString(),
});

const createHubSchema = hubFieldsSchema.extend({
  hub_name: z.string().trim().min(1).max(255),
});

const updateHubSchema = hubFieldsSchema.refine(
  (data) => Object.values(data).some((v) => v !== undefined),
  { message: 'At least one field must be provided for update.' },
);

const HUB_UPDATABLE_COLUMNS = ['hub_operator', 'latitude', 'longitude', 'details'] as const;

function formatHub(row: HubRow) {
  return {
    ...row,
    coordinates: parseCoordinates(row.latitude, row.longitude),
  };
}

async function fetchHubByName(hubName: string) {
  const rows = await queryRows<HubRow[]>(
    'SELECT hub_name, hub_operator, latitude, longitude, details FROM hubs WHERE hub_name = ? LIMIT 1',
    [hubName],
  );
  return rows[0] ? formatHub(rows[0]) : null;
}

router.get('/hubs', async (req: Request, res: Response) => {
  const q = getQueryString(req.query.q);
  const conditions: string[] = [];
  const params: SqlParam[] = [];

  if (q) {
    const likeQ = `%${q}%`;
    conditions.push('(hub_name LIKE ? OR hub_operator LIKE ? OR details LIKE ?)');
    params.push(likeQ, likeQ, likeQ);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await queryRows<HubRow[]>(
    `
      SELECT hub_name, hub_operator, latitude, longitude, details
      FROM hubs
      ${whereClause}
      ORDER BY hub_name ASC
    `,
    params,
  );

  res.json({ data: rows.map(formatHub) });
});

router.get('/hubs/:hubName', async (req: Request, res: Response) => {
  const hubName = getParamString(req.params.hubName);
  const hub = await fetchHubByName(hubName);
  if (!hub) {
    throw new AppError(404, `Hub '${hubName}' not found.`, 'NOT_FOUND');
  }
  res.json({ data: hub });
});

router.post('/hubs', requireAdmin, async (req: Request, res: Response) => {
  const payload = createHubSchema.parse(req.body);

  await executeSql(
    `
      INSERT INTO hubs (hub_name, hub_operator, latitude, longitude, details)
      VALUES (?, ?, ?, ?, ?)
    `,
    [
      payload.hub_name,
      payload.hub_operator ?? null,
      payload.latitude ?? null,
      payload.longitude ?? null,
      payload.details ?? null,
    ],
  );

  const created = await fetchHubByName(payload.hub_name);
  res.status(201).json({ data: created });
});

router.put('/hubs/:hubName', requireAdmin, async (req: Request, res: Response) => {
  const hubName = getParamString(req.params.hubName);
  const payload = updateHubSchema.parse(req.body);

  const existing = await fetchHubByName(hubName);
  if (!existing) {
    throw new AppError(404, `Hub '${hubName}' not found.`, 'NOT_FOUND');
  }

  const { setSql, params } = buildUpdateSet(payload, HUB_UPDATABLE_COLUMNS);
  await executeSql(`UPDATE hubs SET ${setSql} WHERE hub_name = ?`, [...params, hubName]);

  const updated = await fetchHubByName(hubName);
  res.status(200).json({ data: updated });
});

router.delete('/hubs/:hubName', requireAdmin, async (req: Request, res: Response) => {
  const hubName = getParamString(req.params.hubName);
  const result = await executeSql('DELETE FROM hubs WHERE hub_name = ?', [hubName]);

  if (result.affectedRows === 0) {
    throw new AppError(404, `Hub '${hubName}' not found.`, 'NOT_FOUND');
  }

  res.status(200).json({ deleted: true, hub_name: hubName });
});

export default router;
