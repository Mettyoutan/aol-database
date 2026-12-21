import { Router } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { executeSql, queryRows } from '../config/db.js';
import { AppError } from '../utils/errors.js';

const router = Router();

interface SavedSearchRow extends RowDataPacket {
  search_id: number;
  user_id: number;
  label: string | null;
  origin_unlocode: string | null;
  destination_query: string;
  weight_kg: number;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  cargo_type: 'regular' | 'coldchain';
  commodity_id: string | null;
  transport_mode: string | null;
  carrier_id: string | null;
  created_at: Date;
}

interface CalculationHistoryRow extends RowDataPacket {
  history_id: number;
  user_id: number;
  origin_unlocode: string | null;
  destination_query: string;
  weight_kg: number;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  cargo_type: 'regular' | 'coldchain';
  commodity_id: string | null;
  selected_record_id: string | null;
  estimated_tariff_idr: number | null;
  billable_weight_kg: number | null;
  result_count: number;
  created_at: Date;
}

const savedSearchBodySchema = z
  .object({
    label: z.string().trim().max(120).nullable().optional(),
    originUnlocode: z.string().trim().max(10).nullable().optional(),
    destinationQuery: z.string().trim().min(1, 'Kota tujuan wajib diisi').max(150),
    weightKg: z.number().finite().min(50, 'Minimal berat untuk shipping adalah 50 kg'),
    lengthCm: z.number().finite().positive().nullable().optional(),
    widthCm: z.number().finite().positive().nullable().optional(),
    heightCm: z.number().finite().positive().nullable().optional(),
    cargoType: z.enum(['regular', 'coldchain']).default('regular'),
    commodityId: z.string().trim().max(10).nullable().optional(),
    transportMode: z.string().trim().max(100).nullable().optional(),
    carrierId: z.string().trim().max(10).nullable().optional(),
  })
  .refine(
    (data) => {
      const dims = [data.lengthCm, data.widthCm, data.heightCm].filter(
        (v) => v !== undefined && v !== null,
      );
      return dims.length === 0 || dims.length === 3;
    },
    {
      message: 'Lengkapi panjang, lebar, dan tinggi (cm) atau kosongkan ketiganya.',
      path: ['lengthCm'],
    },
  );

const historyBodySchema = z.object({
  originUnlocode: z.string().trim().max(10).nullable().optional(),
  destinationQuery: z.string().trim().min(1).max(150),
  weightKg: z.number().finite().min(50, 'Minimal berat untuk shipping adalah 50 kg'),
  lengthCm: z.number().finite().positive().nullable().optional(),
  widthCm: z.number().finite().positive().nullable().optional(),
  heightCm: z.number().finite().positive().nullable().optional(),
  cargoType: z.enum(['regular', 'coldchain']).default('regular'),
  commodityId: z.string().trim().max(10).nullable().optional(),
  selectedRecordId: z.string().trim().max(20).nullable().optional(),
  estimatedTariffIdr: z.number().finite().nonnegative().nullable().optional(),
  billableWeightKg: z.number().finite().positive().nullable().optional(),
  resultCount: z.number().int().min(0).default(0),
});

router.get('/saved-searches', async (req, res) => {
  const userId = req.user!.user_id;
  const rows = await queryRows<SavedSearchRow[]>(
    `SELECT search_id, user_id, label, origin_unlocode, destination_query, weight_kg,
            length_cm, width_cm, height_cm, cargo_type, commodity_id,
            transport_mode, carrier_id, created_at
     FROM saved_searches
     WHERE user_id = ?
     ORDER BY created_at DESC, search_id DESC`,
    [userId],
  );
  res.status(200).json({ data: rows });
});

router.post('/saved-searches', async (req, res) => {
  const userId = req.user!.user_id;
  const body = savedSearchBodySchema.parse(req.body);

  const result = await executeSql(
    `INSERT INTO saved_searches (
       user_id, label, origin_unlocode, destination_query, weight_kg,
       length_cm, width_cm, height_cm, cargo_type, commodity_id,
       transport_mode, carrier_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      body.label ?? null,
      body.originUnlocode ?? null,
      body.destinationQuery,
      body.weightKg,
      body.lengthCm ?? null,
      body.widthCm ?? null,
      body.heightCm ?? null,
      body.cargoType,
      body.commodityId ?? null,
      body.transportMode ?? null,
      body.carrierId ?? null,
    ],
  );

  const rows = await queryRows<SavedSearchRow[]>(
    `SELECT search_id, user_id, label, origin_unlocode, destination_query, weight_kg,
            length_cm, width_cm, height_cm, cargo_type, commodity_id,
            transport_mode, carrier_id, created_at
     FROM saved_searches
     WHERE search_id = ?
     LIMIT 1`,
    [result.insertId],
  );

  res.status(201).json({ data: rows[0] });
});

router.delete('/saved-searches/:searchId', async (req, res) => {
  const userId = req.user!.user_id;
  const searchId = Number(req.params.searchId);
  if (!Number.isInteger(searchId) || searchId <= 0) {
    throw new AppError(400, 'Invalid search ID.', 'VALIDATION_ERROR');
  }

  const result = await executeSql(
    'DELETE FROM saved_searches WHERE search_id = ? AND user_id = ?',
    [searchId, userId],
  );

  if (result.affectedRows === 0) {
    throw new AppError(404, 'Saved search not found.', 'NOT_FOUND');
  }

  res.status(200).json({ ok: true, deletedId: searchId });
});

router.get('/history', async (req, res) => {
  const userId = req.user!.user_id;
  const rows = await queryRows<CalculationHistoryRow[]>(
    `SELECT history_id, user_id, origin_unlocode, destination_query, weight_kg,
            length_cm, width_cm, height_cm, cargo_type, commodity_id,
            selected_record_id, estimated_tariff_idr, billable_weight_kg,
            result_count, created_at
     FROM calculation_history
     WHERE user_id = ?
     ORDER BY created_at DESC, history_id DESC
     LIMIT 20`,
    [userId],
  );
  res.status(200).json({ data: rows });
});

router.post('/history', async (req, res) => {
  const userId = req.user!.user_id;
  const body = historyBodySchema.parse(req.body);

  const result = await executeSql(
    `INSERT INTO calculation_history (
       user_id, origin_unlocode, destination_query, weight_kg,
       length_cm, width_cm, height_cm, cargo_type, commodity_id,
       selected_record_id, estimated_tariff_idr, billable_weight_kg, result_count
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      body.originUnlocode ?? null,
      body.destinationQuery,
      body.weightKg,
      body.lengthCm ?? null,
      body.widthCm ?? null,
      body.heightCm ?? null,
      body.cargoType,
      body.commodityId ?? null,
      body.selectedRecordId ?? null,
      body.estimatedTariffIdr ?? null,
      body.billableWeightKg ?? null,
      body.resultCount,
    ],
  );

  const rows = await queryRows<CalculationHistoryRow[]>(
    `SELECT history_id, user_id, origin_unlocode, destination_query, weight_kg,
            length_cm, width_cm, height_cm, cargo_type, commodity_id,
            selected_record_id, estimated_tariff_idr, billable_weight_kg,
            result_count, created_at
     FROM calculation_history
     WHERE history_id = ?
     LIMIT 1`,
    [result.insertId],
  );

  res.status(201).json({ data: rows[0] });
});

export default router;
