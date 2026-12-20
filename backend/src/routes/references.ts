import { Router, type Request, type Response, type NextFunction } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { executeSql, queryRows, type SqlParam } from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import { getParamString, getQueryString, toNullableNumber } from '../utils/validation.js';

const router = Router();

const CORE_TABLES = [
  'country_lpi',
  'transport_modes',
  'carriers',
  'hubs',
  'origin_hubs',
  'destinations',
  'routes',
  'equipment_specs',
  'transport_mode_equipment',
  'coldchain_commodities',
  'transport_mode_commodities',
  'incoterms',
  'transport_mode_incoterms',
  'alliance_partners',
  'carrier_alliance_partners',
  'warehouses',
  'origin_hub_warehouses',
  'destination_city_warehouses',
  'hub_berths',
  'hub_facilities',
  'shipment_records',
] as const;

interface TableCountRow extends RowDataPacket {
  table_name: string;
  row_count: number | string;
}

interface TransportModeRow extends RowDataPacket {
  transport_mode: string;
}

interface EquipmentSpecRow extends RowDataPacket {
  spec_id: string;
  equipment_type: string | null;
  tare_kg: number | string | null;
  payload_kg: number | string | null;
  capacity_m3: number | string | null;
  dimensions: string | null;
}

interface TransportModeEquipmentJoinRow extends EquipmentSpecRow {
  transport_mode: string;
}

interface ModeSpecLinkRow extends RowDataPacket {
  transport_mode: string;
  spec_id: string;
}

interface IncotermRow extends RowDataPacket {
  incoterm_code: string;
  export_responsibility: string | null;
  main_carriage_responsibility: string | null;
  insurance_responsibility: string | null;
  import_responsibility: string | null;
}

interface TransportModeIncotermJoinRow extends IncotermRow {
  transport_mode: string;
}

interface ModeIncotermLinkRow extends RowDataPacket {
  transport_mode: string;
  incoterm_code: string;
}

interface ColdchainCommodityRow extends RowDataPacket {
  commodity_id: string;
  commodity_name: string | null;
  temp_range: string | null;
  humidity: string | null;
  shelf_life: string | null;
}

interface TransportModeCommodityJoinRow extends ColdchainCommodityRow {
  transport_mode: string;
}

interface ModeCommodityLinkRow extends RowDataPacket {
  transport_mode: string;
  commodity_id: string;
}

interface AlliancePartnerRow extends RowDataPacket {
  partner_id: string;
  partner_name: string | null;
  country: string | null;
  teu: number | string | null;
  ships: number | string | null;
}

interface PartnerCarrierJoinRow extends RowDataPacket {
  partner_id: string;
  carrier_id: string;
  carrier_brand: string;
}

interface CountryLpiRow extends RowDataPacket {
  country: string;
  year: number | string | null;
  overall: number | string | null;
  customs: number | string | null;
  infrastructure: number | string | null;
  international_shipments: number | string | null;
  competence: number | string | null;
  tracking: number | string | null;
  timeliness: number | string | null;
}

interface HubBerthRow extends RowDataPacket {
  origin_unlocode: string;
  origin_city: string | null;
  berth_seq: number | string;
  terminal_name: string | null;
  quantity_text: string | null;
  length_text: string | null;
  length_m: number | string | null;
  draft_text: string | null;
}

interface HubFacilityRow extends RowDataPacket {
  origin_unlocode: string;
  origin_city: string | null;
  item_seq: number | string;
  facility_type: string | null;
  capacity_text: string | null;
}

const linkEquipmentSchema = z.object({ spec_id: z.string().trim().min(1).max(10) });
const linkIncotermSchema = z.object({ incoterm_code: z.string().trim().min(1).max(10) });
const linkCommoditySchema = z.object({ commodity_id: z.string().trim().min(1).max(10) });

function formatEquipmentSpec(row: EquipmentSpecRow) {
  return {
    spec_id: row.spec_id,
    equipment_type: row.equipment_type,
    tare_kg: toNullableNumber(row.tare_kg),
    payload_kg: toNullableNumber(row.payload_kg),
    capacity_m3: toNullableNumber(row.capacity_m3),
    dimensions: row.dimensions,
  };
}

function formatIncoterm(row: IncotermRow) {
  return {
    incoterm_code: row.incoterm_code,
    export_responsibility: row.export_responsibility,
    main_carriage_responsibility: row.main_carriage_responsibility,
    insurance_responsibility: row.insurance_responsibility,
    import_responsibility: row.import_responsibility,
  };
}

function formatColdchainCommodity(row: ColdchainCommodityRow) {
  return {
    commodity_id: row.commodity_id,
    commodity_name: row.commodity_name,
    temp_range: row.temp_range,
    humidity: row.humidity,
    shelf_life: row.shelf_life,
  };
}

async function fetchTransportModesWithRelations(modeFilter?: string) {
  const modeWhere = modeFilter ? 'WHERE transport_mode = ?' : '';
  const joinWhere = modeFilter ? 'WHERE link.transport_mode = ?' : '';
  const params: SqlParam[] = modeFilter ? [modeFilter] : [];

  const [modes, equipmentRows, incotermRows, commodityRows] = await Promise.all([
    queryRows<TransportModeRow[]>(
      `SELECT transport_mode
       FROM transport_modes
       ${modeWhere}
       ORDER BY transport_mode ASC`,
      params,
    ),
    queryRows<TransportModeEquipmentJoinRow[]>(
      `SELECT
         link.transport_mode,
         es.spec_id,
         es.equipment_type,
         es.tare_kg,
         es.payload_kg,
         es.capacity_m3,
         es.dimensions
       FROM transport_mode_equipment link
       INNER JOIN equipment_specs es ON es.spec_id = link.spec_id
       ${joinWhere}
       ORDER BY link.transport_mode ASC, es.spec_id ASC`,
      params,
    ),
    queryRows<TransportModeIncotermJoinRow[]>(
      `SELECT
         link.transport_mode,
         i.incoterm_code,
         i.export_responsibility,
         i.main_carriage_responsibility,
         i.insurance_responsibility,
         i.import_responsibility
       FROM transport_mode_incoterms link
       INNER JOIN incoterms i ON i.incoterm_code = link.incoterm_code
       ${joinWhere}
       ORDER BY link.transport_mode ASC, i.incoterm_code ASC`,
      params,
    ),
    queryRows<TransportModeCommodityJoinRow[]>(
      `SELECT
         link.transport_mode,
         cc.commodity_id,
         cc.commodity_name,
         cc.temp_range,
         cc.humidity,
         cc.shelf_life
       FROM transport_mode_commodities link
       INNER JOIN coldchain_commodities cc ON cc.commodity_id = link.commodity_id
       ${joinWhere}
       ORDER BY link.transport_mode ASC, cc.commodity_id ASC`,
      params,
    ),
  ]);

  const equipmentByMode = new Map<string, ReturnType<typeof formatEquipmentSpec>[]>();
  for (const row of equipmentRows) {
    const list = equipmentByMode.get(row.transport_mode) ?? [];
    list.push(formatEquipmentSpec(row));
    equipmentByMode.set(row.transport_mode, list);
  }

  const incotermsByMode = new Map<string, ReturnType<typeof formatIncoterm>[]>();
  for (const row of incotermRows) {
    const list = incotermsByMode.get(row.transport_mode) ?? [];
    list.push(formatIncoterm(row));
    incotermsByMode.set(row.transport_mode, list);
  }

  const commoditiesByMode = new Map<string, ReturnType<typeof formatColdchainCommodity>[]>();
  for (const row of commodityRows) {
    const list = commoditiesByMode.get(row.transport_mode) ?? [];
    list.push(formatColdchainCommodity(row));
    commoditiesByMode.set(row.transport_mode, list);
  }

  return modes.map((m) => ({
    transport_mode: m.transport_mode,
    equipmentSpecs: equipmentByMode.get(m.transport_mode) ?? [],
    incoterms: incotermsByMode.get(m.transport_mode) ?? [],
    coldchainCommodities: commoditiesByMode.get(m.transport_mode) ?? [],
  }));
}

/**
 * GET /api/references/tables
 * Live COUNT(*) for all 21 core 3NF logistics tables.
 */
router.get('/tables', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const coreCountSql = CORE_TABLES.map(
      (tableName) => `SELECT '${tableName}' AS table_name, COUNT(*) AS row_count FROM \`${tableName}\``,
    ).join('\nUNION ALL\n');

    const coreRows = await queryRows<TableCountRow[]>(coreCountSql);
    const coreCountMap = new Map<string, number>();
    for (const row of coreRows) {
      coreCountMap.set(row.table_name, Number(row.row_count));
    }

    const coreTables = CORE_TABLES.map((table) => ({
      table,
      rowCount: coreCountMap.get(table) ?? 0,
    }));

    res.json({
      coreTableCount: coreTables.length,
      totalCoreRows: coreTables.reduce((sum, item) => sum + item.rowCount, 0),
      coreTables,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/references/transport-modes
 */
router.get('/transport-modes', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await fetchTransportModesWithRelations();
    res.json({ total: data.length, data });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/references/transport-modes/:mode
 */
router.get('/transport-modes/:mode', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const mode = getParamString(req.params.mode);
    if (!mode) {
      throw new AppError(400, 'Transport mode parameter is required.', 'INVALID_PARAMETER');
    }

    const results = await fetchTransportModesWithRelations(mode);
    if (results.length === 0) {
      throw new AppError(404, `Transport mode '${mode}' not found.`, 'NOT_FOUND');
    }

    res.json({ data: results[0] });
  } catch (err) {
    next(err);
  }
});

/**
 * Admin junction management for transport_mode_equipment
 */
router.post('/transport-modes/:mode/equipment', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const mode = getParamString(req.params.mode);
    const { spec_id } = linkEquipmentSchema.parse(req.body);
    await executeSql(
      'INSERT INTO transport_mode_equipment (transport_mode, spec_id) VALUES (?, ?)',
      [mode, spec_id],
    );
    res.status(201).json({ data: { transport_mode: mode, spec_id } });
  } catch (err) {
    next(err);
  }
});

router.delete('/transport-modes/:mode/equipment/:specId', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const mode = getParamString(req.params.mode);
    const specId = getParamString(req.params.specId);
    const result = await executeSql(
      'DELETE FROM transport_mode_equipment WHERE transport_mode = ? AND spec_id = ?',
      [mode, specId],
    );
    if (result.affectedRows === 0) {
      throw new AppError(404, `Link (${mode}, ${specId}) not found.`, 'NOT_FOUND');
    }
    res.json({ deleted: true, transport_mode: mode, spec_id: specId });
  } catch (err) {
    next(err);
  }
});

/**
 * Admin junction management for transport_mode_incoterms
 */
router.post('/transport-modes/:mode/incoterms', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const mode = getParamString(req.params.mode);
    const { incoterm_code } = linkIncotermSchema.parse(req.body);
    await executeSql(
      'INSERT INTO transport_mode_incoterms (transport_mode, incoterm_code) VALUES (?, ?)',
      [mode, incoterm_code],
    );
    res.status(201).json({ data: { transport_mode: mode, incoterm_code } });
  } catch (err) {
    next(err);
  }
});

router.delete('/transport-modes/:mode/incoterms/:incotermCode', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const mode = getParamString(req.params.mode);
    const incotermCode = getParamString(req.params.incotermCode);
    const result = await executeSql(
      'DELETE FROM transport_mode_incoterms WHERE transport_mode = ? AND incoterm_code = ?',
      [mode, incotermCode],
    );
    if (result.affectedRows === 0) {
      throw new AppError(404, `Link (${mode}, ${incotermCode}) not found.`, 'NOT_FOUND');
    }
    res.json({ deleted: true, transport_mode: mode, incoterm_code: incotermCode });
  } catch (err) {
    next(err);
  }
});

/**
 * Admin junction management for transport_mode_commodities
 */
router.post('/transport-modes/:mode/commodities', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const mode = getParamString(req.params.mode);
    const { commodity_id } = linkCommoditySchema.parse(req.body);
    await executeSql(
      'INSERT INTO transport_mode_commodities (transport_mode, commodity_id) VALUES (?, ?)',
      [mode, commodity_id],
    );
    res.status(201).json({ data: { transport_mode: mode, commodity_id } });
  } catch (err) {
    next(err);
  }
});

router.delete('/transport-modes/:mode/commodities/:commodityId', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const mode = getParamString(req.params.mode);
    const commodityId = getParamString(req.params.commodityId);
    const result = await executeSql(
      'DELETE FROM transport_mode_commodities WHERE transport_mode = ? AND commodity_id = ?',
      [mode, commodityId],
    );
    if (result.affectedRows === 0) {
      throw new AppError(404, `Link (${mode}, ${commodityId}) not found.`, 'NOT_FOUND');
    }
    res.json({ deleted: true, transport_mode: mode, commodity_id: commodityId });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/references/equipment-specs?mode=&q=
 */
router.get('/equipment-specs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const modeFilter = getQueryString(req.query.mode);
    const q = getQueryString(req.query.q);

    const conditions: string[] = [];
    const params: SqlParam[] = [];
    if (q) {
      const pattern = `%${q}%`;
      conditions.push('(LOWER(spec_id) LIKE LOWER(?) OR LOWER(equipment_type) LIKE LOWER(?) OR LOWER(dimensions) LIKE LOWER(?))');
      params.push(pattern, pattern, pattern);
    }
    if (modeFilter) {
      conditions.push('EXISTS (SELECT 1 FROM transport_mode_equipment tme WHERE tme.spec_id = equipment_specs.spec_id AND tme.transport_mode = ?)');
      params.push(modeFilter);
    }
    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [specs, links] = await Promise.all([
      queryRows<EquipmentSpecRow[]>(
        `SELECT spec_id, equipment_type, tare_kg, payload_kg, capacity_m3, dimensions
         FROM equipment_specs
         ${whereSql}
         ORDER BY spec_id ASC`,
        params,
      ),
      queryRows<ModeSpecLinkRow[]>(
        `SELECT transport_mode, spec_id
         FROM transport_mode_equipment
         ORDER BY spec_id ASC, transport_mode ASC`,
      ),
    ]);

    const modesBySpec = new Map<string, string[]>();
    for (const link of links) {
      const list = modesBySpec.get(link.spec_id) ?? [];
      list.push(link.transport_mode);
      modesBySpec.set(link.spec_id, list);
    }

    const data = specs.map((spec) => ({
      ...formatEquipmentSpec(spec),
      transportModes: modesBySpec.get(spec.spec_id) ?? [],
    }));

    res.json({ total: data.length, data });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/references/incoterms?mode=&q=
 */
router.get('/incoterms', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const modeFilter = getQueryString(req.query.mode);
    const q = getQueryString(req.query.q);

    const conditions: string[] = [];
    const params: SqlParam[] = [];
    if (q) {
      const pattern = `%${q}%`;
      conditions.push('(LOWER(incoterm_code) LIKE LOWER(?) OR LOWER(export_responsibility) LIKE LOWER(?) OR LOWER(main_carriage_responsibility) LIKE LOWER(?) OR LOWER(insurance_responsibility) LIKE LOWER(?) OR LOWER(import_responsibility) LIKE LOWER(?))');
      params.push(pattern, pattern, pattern, pattern, pattern);
    }
    if (modeFilter) {
      conditions.push('EXISTS (SELECT 1 FROM transport_mode_incoterms tmi WHERE tmi.incoterm_code = incoterms.incoterm_code AND tmi.transport_mode = ?)');
      params.push(modeFilter);
    }
    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [incoterms, links] = await Promise.all([
      queryRows<IncotermRow[]>(
        `SELECT
           incoterm_code,
           export_responsibility,
           main_carriage_responsibility,
           insurance_responsibility,
           import_responsibility
         FROM incoterms
         ${whereSql}
         ORDER BY incoterm_code ASC`,
        params,
      ),
      queryRows<ModeIncotermLinkRow[]>(
        `SELECT transport_mode, incoterm_code
         FROM transport_mode_incoterms
         ORDER BY incoterm_code ASC, transport_mode ASC`,
      ),
    ]);

    const modesByIncoterm = new Map<string, string[]>();
    for (const link of links) {
      const list = modesByIncoterm.get(link.incoterm_code) ?? [];
      list.push(link.transport_mode);
      modesByIncoterm.set(link.incoterm_code, list);
    }

    const data = incoterms.map((item) => ({
      ...formatIncoterm(item),
      transportModes: modesByIncoterm.get(item.incoterm_code) ?? [],
    }));

    res.json({ total: data.length, data });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/references/coldchain-commodities?mode=&q=
 */
router.get('/coldchain-commodities', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const modeFilter = getQueryString(req.query.mode);
    const q = getQueryString(req.query.q);

    const conditions: string[] = [];
    const params: SqlParam[] = [];
    if (q) {
      const pattern = `%${q}%`;
      conditions.push('(LOWER(commodity_id) LIKE LOWER(?) OR LOWER(commodity_name) LIKE LOWER(?))');
      params.push(pattern, pattern);
    }
    if (modeFilter) {
      conditions.push('EXISTS (SELECT 1 FROM transport_mode_commodities tmc WHERE tmc.commodity_id = coldchain_commodities.commodity_id AND tmc.transport_mode = ?)');
      params.push(modeFilter);
    }
    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [commodities, links] = await Promise.all([
      queryRows<ColdchainCommodityRow[]>(
        `SELECT commodity_id, commodity_name, temp_range, humidity, shelf_life
         FROM coldchain_commodities
         ${whereSql}
         ORDER BY commodity_id ASC`,
        params,
      ),
      queryRows<ModeCommodityLinkRow[]>(
        `SELECT transport_mode, commodity_id
         FROM transport_mode_commodities
         ORDER BY commodity_id ASC, transport_mode ASC`,
      ),
    ]);

    const modesByCommodity = new Map<string, string[]>();
    for (const link of links) {
      const list = modesByCommodity.get(link.commodity_id) ?? [];
      list.push(link.transport_mode);
      modesByCommodity.set(link.commodity_id, list);
    }

    const data = commodities.map((item) => ({
      ...formatColdchainCommodity(item),
      transportModes: modesByCommodity.get(item.commodity_id) ?? [],
    }));

    res.json({ total: data.length, data });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/references/alliance-partners?country=&carrier_id=&q=
 */
router.get('/alliance-partners', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const country = getQueryString(req.query.country);
    const carrierId = getQueryString(req.query.carrier_id);
    const q = getQueryString(req.query.q);

    const conditions: string[] = [];
    const params: SqlParam[] = [];
    if (country) {
      conditions.push('LOWER(country) LIKE LOWER(?)');
      params.push(`%${country}%`);
    }
    if (carrierId) {
      conditions.push('EXISTS (SELECT 1 FROM carrier_alliance_partners cap WHERE cap.partner_id = alliance_partners.partner_id AND cap.carrier_id = ?)');
      params.push(carrierId);
    }
    if (q) {
      const pattern = `%${q}%`;
      conditions.push('(LOWER(partner_id) LIKE LOWER(?) OR LOWER(partner_name) LIKE LOWER(?))');
      params.push(pattern, pattern);
    }
    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [partners, links] = await Promise.all([
      queryRows<AlliancePartnerRow[]>(
        `SELECT partner_id, partner_name, country, teu, ships
         FROM alliance_partners
         ${whereSql}
         ORDER BY partner_id ASC`,
        params,
      ),
      queryRows<PartnerCarrierJoinRow[]>(
        `SELECT cap.partner_id, c.carrier_id, c.carrier_brand
         FROM carrier_alliance_partners cap
         INNER JOIN carriers c ON c.carrier_id = cap.carrier_id
         ORDER BY cap.partner_id ASC, c.carrier_id ASC`,
      ),
    ]);

    const carriersByPartner = new Map<string, Array<{ carrier_id: string; carrier_brand: string }>>();
    for (const link of links) {
      const list = carriersByPartner.get(link.partner_id) ?? [];
      list.push({
        carrier_id: link.carrier_id,
        carrier_brand: link.carrier_brand,
      });
      carriersByPartner.set(link.partner_id, list);
    }

    const data = partners.map((partner) => ({
      partner_id: partner.partner_id,
      partner_name: partner.partner_name,
      country: partner.country,
      teu: toNullableNumber(partner.teu),
      ships: toNullableNumber(partner.ships),
      carriers: carriersByPartner.get(partner.partner_id) ?? [],
    }));

    res.json({ total: data.length, data });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/references/country-lpi?country=&year=
 */
router.get('/country-lpi', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const country = getQueryString(req.query.country);
    const yearRaw = getQueryString(req.query.year);
    const conditions: string[] = [];
    const params: SqlParam[] = [];

    if (country) {
      conditions.push('LOWER(country) LIKE LOWER(?)');
      params.push(`%${country}%`);
    }
    if (yearRaw) {
      const yearNum = Number(yearRaw);
      if (!Number.isInteger(yearNum)) {
        throw new AppError(400, 'year must be an integer.', 'VALIDATION_ERROR');
      }
      conditions.push('year = ?');
      params.push(yearNum);
    }
    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const rows = await queryRows<CountryLpiRow[]>(
      `SELECT
         country,
         year,
         overall,
         customs,
         infrastructure,
         international_shipments,
         competence,
         tracking,
         timeliness
       FROM country_lpi
       ${whereSql}
       ORDER BY country ASC`,
      params,
    );

    const data = rows.map((row) => ({
      country: row.country,
      year: toNullableNumber(row.year),
      overall: toNullableNumber(row.overall),
      customs: toNullableNumber(row.customs),
      infrastructure: toNullableNumber(row.infrastructure),
      international_shipments: toNullableNumber(row.international_shipments),
      competence: toNullableNumber(row.competence),
      tracking: toNullableNumber(row.tracking),
      timeliness: toNullableNumber(row.timeliness),
    }));

    res.json({ total: data.length, data });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/references/hub-berths
 */
router.get('/hub-berths', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const originUnlocode = getQueryString(req.query.origin_unlocode);
    const params: SqlParam[] = [];
    const whereClause = originUnlocode ? 'WHERE hb.origin_unlocode = ?' : '';
    if (originUnlocode) params.push(originUnlocode);

    const rows = await queryRows<HubBerthRow[]>(
      `SELECT
         hb.origin_unlocode,
         oh.origin_city,
         hb.berth_seq,
         hb.terminal_name,
         hb.quantity_text,
         hb.length_text,
         hb.length_m,
         hb.draft_text
       FROM hub_berths hb
       LEFT JOIN origin_hubs oh ON oh.origin_unlocode = hb.origin_unlocode
       ${whereClause}
       ORDER BY hb.origin_unlocode ASC, hb.berth_seq ASC`,
      params,
    );

    const data = rows.map((row) => ({
      origin_unlocode: row.origin_unlocode,
      origin_city: row.origin_city,
      berth_seq: Number(row.berth_seq),
      terminal_name: row.terminal_name,
      quantity_text: row.quantity_text,
      length_text: row.length_text,
      length_m: toNullableNumber(row.length_m),
      draft_text: row.draft_text,
    }));

    res.json({ total: data.length, data });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/references/hub-facilities
 */
router.get('/hub-facilities', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const originUnlocode = getQueryString(req.query.origin_unlocode);
    const params: SqlParam[] = [];
    const whereClause = originUnlocode ? 'WHERE hf.origin_unlocode = ?' : '';
    if (originUnlocode) params.push(originUnlocode);

    const rows = await queryRows<HubFacilityRow[]>(
      `SELECT
         hf.origin_unlocode,
         oh.origin_city,
         hf.item_seq,
         hf.facility_type,
         hf.capacity_text
       FROM hub_facilities hf
       LEFT JOIN origin_hubs oh ON oh.origin_unlocode = hf.origin_unlocode
       ${whereClause}
       ORDER BY hf.origin_unlocode ASC, hf.item_seq ASC`,
      params,
    );

    const data = rows.map((row) => ({
      origin_unlocode: row.origin_unlocode,
      origin_city: row.origin_city,
      item_seq: Number(row.item_seq),
      facility_type: row.facility_type,
      capacity_text: row.capacity_text,
    }));

    res.json({ total: data.length, data });
  } catch (err) {
    next(err);
  }
});

export default router;
