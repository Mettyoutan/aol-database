import { Router } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { queryRows, type SqlParam } from '../config/db.js';
import {
  haversineDistanceKm,
  parseCoordinates,
  type ParsedCoordinates,
} from '../utils/coordinates.js';
import { AppError } from '../utils/errors.js';
import { parseLeadTime, type ParsedLeadTime } from '../utils/leadTime.js';
import {
  evaluateColdChainShelfLife,
  formatUpdatedAt,
  recommendEquipment,
  type ColdChainShelfLifeEvaluation,
  type EquipmentRecommendationResult,
  type EquipmentSpecCandidate,
  type UpdatedAtInfo,
} from '../utils/recommendations.js';
import { computeTariffEstimate, type CargoDimensionsCm, type TariffEstimateResult } from '../utils/tariff.js';

const router = Router();

// --- Row Interfaces ---

interface OriginHubJoinRow extends RowDataPacket {
  origin_unlocode: string;
  origin_city: string | null;
  hub_name: string | null;
  hub_operator: string | null;
  latitude: string | null;
  longitude: string | null;
  details: string | null;
}

interface TransportModeRow extends RowDataPacket {
  transport_mode: string;
}

interface CarrierFilterRow extends RowDataPacket {
  carrier_id: string;
  carrier_brand: string;
}

interface DestinationFilterRow extends RowDataPacket {
  destination_city_raw: string;
  destination_unlocode: string | null;
  hub_name: string | null;
}

interface RouteSearchRow extends RowDataPacket {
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
  carrier_legal_name: string | null;
  carrier_website: string | null;
  route_title: string | null;
  primary_tariff_source_url: string | null;
  origin_city: string | null;
  origin_hub_name: string | null;
  origin_hub_operator: string | null;
  origin_latitude: string | null;
  origin_longitude: string | null;
  destination_unlocode: string | null;
  destination_hub_name: string | null;
  destination_hub_operator: string | null;
  destination_latitude: string | null;
  destination_longitude: string | null;
}

interface ShipmentRecordRow extends RowDataPacket {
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
}

interface CarrierDetailRow extends RowDataPacket {
  carrier_id: string;
  carrier_brand: string;
  carrier_legal_name: string | null;
  carrier_hq_location: string | null;
  carrier_website: string | null;
}

interface AlliancePartnerRow extends RowDataPacket {
  partner_id: string;
  partner_name: string | null;
  country: string | null;
  teu: number | null;
  ships: number | null;
}

interface RouteDetailRow extends RowDataPacket {
  route_id: string;
  route_title: string;
  carrier_id: string | null;
  primary_tariff_source_url: string | null;
}

interface DestinationDetailRow extends RowDataPacket {
  destination_city_raw: string;
  destination_unlocode: string | null;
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

interface EquipmentSpecRow extends RowDataPacket {
  spec_id: string;
  equipment_type: string | null;
  tare_kg: number | null;
  payload_kg: number | null;
  capacity_m3: number | null;
  dimensions: string | null;
}

interface IncotermRow extends RowDataPacket {
  incoterm_code: string;
  export_responsibility: string | null;
  main_carriage_responsibility: string | null;
  insurance_responsibility: string | null;
  import_responsibility: string | null;
}

interface ColdchainCommodityRow extends RowDataPacket {
  commodity_id: string;
  commodity_name: string | null;
  temp_range: string | null;
  humidity: string | null;
  shelf_life: string | null;
}

interface CountryLpiRow extends RowDataPacket {
  country: string;
  year: number | null;
  overall: number | null;
  customs: number | null;
  infrastructure: number | null;
  international_shipments: number | null;
  competence: number | null;
  tracking: number | null;
  timeliness: number | null;
}

// --- Validation Schemas ---

const requiredFiniteNumber = (min: number, max: number) =>
  z.preprocess(
    (val) => {
      if (val === undefined || val === null || val === '') return undefined;
      return Number(val);
    },
    z.number().finite().min(min).max(max),
  );

const optionalPositiveWeight = z.preprocess(
  (val) => (val === undefined || val === null || val === '' ? undefined : Number(val)),
  z
    .number()
    .finite()
    .min(50, 'Minimal berat untuk shipping adalah 50 kg')
    .default(50),
);

const optionalDimensionCm = z.preprocess(
  (val) => (val === undefined || val === null || val === '' ? undefined : Number(val)),
  z.number().finite().positive().optional(),
);

const nearestOriginQuerySchema = z.object({
  lat: requiredFiniteNumber(-90, 90),
  lng: requiredFiniteNumber(-180, 180),
});

const routesQuerySchema = z
  .object({
    origin: z.string().trim().optional(),
    destination: z.string().trim().optional(),
    mode: z.string().trim().optional(),
    carrier: z.string().trim().optional(),
    weight: optionalPositiveWeight,
    lengthCm: optionalDimensionCm,
    widthCm: optionalDimensionCm,
    heightCm: optionalDimensionCm,
    cargoType: z.preprocess(
      (val) => (val === undefined || val === null || val === '' ? undefined : val),
      z.enum(['regular', 'coldchain']).default('regular'),
    ),
    commodityId: z.string().trim().optional(),
    sort: z.preprocess(
      (val) => (val === undefined || val === null || val === '' ? undefined : val),
      z.enum(['cheapest', 'fastest', 'tariff_per_kg']).default('cheapest'),
    ),
    page: z.preprocess(
      (val) => (val === undefined || val === null || val === '' ? undefined : Number(val)),
      z.number().int().positive().default(1),
    ),
    limit: z.preprocess(
      (val) => (val === undefined || val === null || val === '' ? undefined : Number(val)),
      z.number().int().min(1).max(100).default(25),
    ),
  })
  .refine(
    (data) => {
      const provided = [data.lengthCm, data.widthCm, data.heightCm].filter((v) => v !== undefined);
      return provided.length === 0 || provided.length === 3;
    },
    {
      message: 'Lengkapi panjang, lebar, dan tinggi (cm) atau kosongkan ketiganya.',
      path: ['lengthCm'],
    },
  );

const routeDetailQuerySchema = z
  .object({
    weight: optionalPositiveWeight,
    lengthCm: optionalDimensionCm,
    widthCm: optionalDimensionCm,
    heightCm: optionalDimensionCm,
  })
  .refine(
    (data) => {
      const provided = [data.lengthCm, data.widthCm, data.heightCm].filter((v) => v !== undefined);
      return provided.length === 0 || provided.length === 3;
    },
    {
      message: 'Lengkapi panjang, lebar, dan tinggi (cm) atau kosongkan ketiganya.',
      path: ['lengthCm'],
    },
  );

// --- Helpers ---

function compareNullableAsc(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}

function isActiveFilter(value: string | undefined): value is string {
  return Boolean(value && value.trim() !== '' && value.trim().toLowerCase() !== 'all');
}

interface ModeEquipmentJoinRow extends RowDataPacket, EquipmentSpecCandidate {
  transport_mode: string;
}

interface EnrichedRouteItem extends RouteSearchRow {
  tariffEstimate: TariffEstimateResult;
  leadTime: ParsedLeadTime | null;
  leadTimeDisplay: string;
  updatedAt: UpdatedAtInfo;
  equipmentRecommendation: EquipmentRecommendationResult;
  coldChainContext: {
    commodityId: string;
    commodityName: string | null;
    tempRange: string | null;
    humidity: string | null;
    shelfLife: string | null;
    shelfLifeEvaluation: ColdChainShelfLifeEvaluation;
    disclaimer: string;
  } | null;
  originCoordinates: ParsedCoordinates | null;
  destinationCoordinates: ParsedCoordinates | null;
}

// --- Endpoints ---

router.get('/filters', async (_req, res) => {
  const [originHubRows, transportModeRows, carrierRows, destinationRows] = await Promise.all([
    queryRows<OriginHubJoinRow[]>(
      `SELECT oh.origin_unlocode, oh.origin_city, oh.hub_name,
              h.hub_operator, h.latitude, h.longitude, h.details
       FROM origin_hubs oh
       LEFT JOIN hubs h ON oh.hub_name = h.hub_name
       ORDER BY oh.origin_city ASC, oh.origin_unlocode ASC`,
    ),
    queryRows<TransportModeRow[]>(
      `SELECT transport_mode
       FROM transport_modes
       ORDER BY transport_mode ASC`,
    ),
    queryRows<CarrierFilterRow[]>(
      `SELECT carrier_id, carrier_brand
       FROM carriers
       ORDER BY carrier_brand ASC`,
    ),
    queryRows<DestinationFilterRow[]>(
      `SELECT destination_city_raw, destination_unlocode, hub_name
       FROM destinations
       ORDER BY LOWER(destination_city_raw) ASC, destination_city_raw ASC`,
    ),
  ]);

  const originHubs = originHubRows.map((row) => ({
    origin_unlocode: row.origin_unlocode,
    origin_city: row.origin_city,
    hub_name: row.hub_name,
    hub_operator: row.hub_operator,
    latitude: row.latitude,
    longitude: row.longitude,
    details: row.details,
    coordinates: parseCoordinates(row.latitude, row.longitude),
  }));

  res.status(200).json({
    originHubs,
    transportModes: transportModeRows.map((row) => row.transport_mode),
    carriers: carrierRows.map((row) => ({
      carrier_id: row.carrier_id,
      carrier_brand: row.carrier_brand,
    })),
    destinations: destinationRows.map((row) => ({
      destination_city_raw: row.destination_city_raw,
      destination_unlocode: row.destination_unlocode,
      hub_name: row.hub_name,
    })),
  });
});

router.get('/nearest-origin', async (req, res) => {
  const { lat, lng } = nearestOriginQuerySchema.parse(req.query);
  const queryPoint: ParsedCoordinates = { lat, lng };

  const rows = await queryRows<OriginHubJoinRow[]>(
    `SELECT oh.origin_unlocode, oh.origin_city, oh.hub_name,
            h.hub_operator, h.latitude, h.longitude, h.details
     FROM origin_hubs oh
     LEFT JOIN hubs h ON oh.hub_name = h.hub_name`,
  );

  const originHubs = rows
    .map((row) => {
      const coordinates = parseCoordinates(row.latitude, row.longitude);
      const distanceKm = coordinates ? haversineDistanceKm(queryPoint, coordinates) : null;
      return {
        origin_unlocode: row.origin_unlocode,
        origin_city: row.origin_city,
        hub_name: row.hub_name,
        hub_operator: row.hub_operator,
        latitude: row.latitude,
        longitude: row.longitude,
        details: row.details,
        coordinates,
        distanceKm,
      };
    })
    .sort((a, b) => {
      const distCmp = compareNullableAsc(a.distanceKm, b.distanceKm);
      if (distCmp !== 0) return distCmp;
      return a.origin_unlocode.localeCompare(b.origin_unlocode);
    });

  const nearest = originHubs.find((hub) => hub.distanceKm !== null) ?? null;

  res.status(200).json({
    query: queryPoint,
    nearest,
    originHubs,
  });
});

router.get('/routes', async (req, res) => {
  const {
    origin,
    destination,
    mode,
    carrier,
    weight,
    lengthCm,
    widthCm,
    heightCm,
    cargoType,
    commodityId,
    sort,
    page,
    limit,
  } = routesQuerySchema.parse(req.query);

  const dimensions: CargoDimensionsCm | null =
    lengthCm !== undefined && widthCm !== undefined && heightCm !== undefined
      ? { lengthCm, widthCm, heightCm }
      : null;

  const whereClauses: string[] = [];
  const params: SqlParam[] = [];

  if (isActiveFilter(origin)) {
    whereClauses.push('sr.origin_unlocode = ?');
    params.push(origin.trim());
  }

  if (destination && destination.trim() !== '') {
    whereClauses.push('LOWER(sr.destination_city_raw) LIKE LOWER(?)');
    params.push(`%${destination.trim()}%`);
  }

  if (isActiveFilter(mode)) {
    whereClauses.push('sr.transport_mode = ?');
    params.push(mode.trim());
  }

  if (isActiveFilter(carrier)) {
    whereClauses.push('sr.carrier_id = ?');
    params.push(carrier.trim());
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

  const [rows, modeEquipmentRows, coldChainRows] = await Promise.all([
    queryRows<RouteSearchRow[]>(
      `SELECT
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
         c.carrier_legal_name,
         c.carrier_website,
         r.route_title,
         r.primary_tariff_source_url,
         oh_ref.origin_city,
         oh_ref.hub_name AS origin_hub_name,
         oh.hub_operator AS origin_hub_operator,
         oh.latitude AS origin_latitude,
         oh.longitude AS origin_longitude,
         d.destination_unlocode,
         d.hub_name AS destination_hub_name,
         dh.hub_operator AS destination_hub_operator,
         dh.latitude AS destination_latitude,
         dh.longitude AS destination_longitude
       FROM shipment_records sr
       LEFT JOIN carriers c ON sr.carrier_id = c.carrier_id
       LEFT JOIN routes r ON sr.route_id = r.route_id
       LEFT JOIN origin_hubs oh_ref ON sr.origin_unlocode = oh_ref.origin_unlocode
       LEFT JOIN hubs oh ON oh_ref.hub_name = oh.hub_name
       LEFT JOIN destinations d ON sr.destination_city_raw = d.destination_city_raw
       LEFT JOIN hubs dh ON d.hub_name = dh.hub_name
       ${whereSql}`,
      params,
    ),
    queryRows<ModeEquipmentJoinRow[]>(
      `SELECT tme.transport_mode, es.spec_id, es.equipment_type, es.tare_kg, es.payload_kg, es.capacity_m3, es.dimensions
       FROM transport_mode_equipment tme
       INNER JOIN equipment_specs es ON tme.spec_id = es.spec_id
       ORDER BY es.capacity_m3 ASC, es.spec_id ASC`,
    ),
    cargoType === 'coldchain'
      ? queryRows<ColdchainCommodityRow[]>(
          commodityId
            ? `SELECT commodity_id, commodity_name, temp_range, humidity, shelf_life
               FROM coldchain_commodities
               WHERE commodity_id = ?
               LIMIT 1`
            : `SELECT commodity_id, commodity_name, temp_range, humidity, shelf_life
               FROM coldchain_commodities
               ORDER BY commodity_id ASC
               LIMIT 1`,
          commodityId ? [commodityId] : [],
        )
      : Promise.resolve<ColdchainCommodityRow[]>([]),
  ]);

  const equipmentByMode = new Map<string, EquipmentSpecCandidate[]>();
  for (const eq of modeEquipmentRows) {
    const list = equipmentByMode.get(eq.transport_mode) ?? [];
    list.push(eq);
    equipmentByMode.set(eq.transport_mode, list);
  }
  const activeColdChain = coldChainRows[0] ?? null;

  const enriched: EnrichedRouteItem[] = rows.map((row) => {
    const tariffEstimate = computeTariffEstimate(
      row.tariff_idr_parsed,
      row.min_weight_kg,
      weight,
      dimensions,
      row.transport_mode,
    );
    const leadTime = parseLeadTime(row.lead_time_raw);
    const leadTimeDisplay = leadTime && row.lead_time_raw ? row.lead_time_raw.trim() : 'Data tidak tersedia';
    const updatedAt = formatUpdatedAt(row.scraped_at);
    const modeSpecs = row.transport_mode ? equipmentByMode.get(row.transport_mode) ?? [] : [];
    const equipmentRecommendation = recommendEquipment(
      modeSpecs,
      weight,
      tariffEstimate.volumeM3,
      row.transport_mode,
    );
    const coldChainContext =
      cargoType === 'coldchain' && activeColdChain
        ? {
            commodityId: activeColdChain.commodity_id,
            commodityName: activeColdChain.commodity_name,
            tempRange: activeColdChain.temp_range,
            humidity: activeColdChain.humidity,
            shelfLife: activeColdChain.shelf_life,
            shelfLifeEvaluation: evaluateColdChainShelfLife(activeColdChain.shelf_life, leadTime),
            disclaimer: 'Estimasi tarif merupakan tarif dasar dan belum termasuk biaya tambahan reefer/cold-chain.',
          }
        : null;

    return {
      ...row,
      tariffEstimate,
      leadTime,
      leadTimeDisplay,
      updatedAt,
      equipmentRecommendation,
      coldChainContext,
      originCoordinates: parseCoordinates(row.origin_latitude, row.origin_longitude),
      destinationCoordinates: parseCoordinates(row.destination_latitude, row.destination_longitude),
    };
  });

  enriched.sort((a, b) => {
    if (sort === 'cheapest') {
      const estCmp = compareNullableAsc(
        a.tariffEstimate.estimatedTariffIdr,
        b.tariffEstimate.estimatedTariffIdr,
      );
      if (estCmp !== 0) return estCmp;
      const perKgCmp = compareNullableAsc(a.tariff_idr_parsed, b.tariff_idr_parsed);
      if (perKgCmp !== 0) return perKgCmp;
      return a.record_id.localeCompare(b.record_id);
    }

    if (sort === 'fastest') {
      const minCmp = compareNullableAsc(a.leadTime?.minDays ?? null, b.leadTime?.minDays ?? null);
      if (minCmp !== 0) return minCmp;
      const maxCmp = compareNullableAsc(a.leadTime?.maxDays ?? null, b.leadTime?.maxDays ?? null);
      if (maxCmp !== 0) return maxCmp;
      const estCmp = compareNullableAsc(
        a.tariffEstimate.estimatedTariffIdr,
        b.tariffEstimate.estimatedTariffIdr,
      );
      if (estCmp !== 0) return estCmp;
      return a.record_id.localeCompare(b.record_id);
    }

    // tariff_per_kg
    const perKgCmp = compareNullableAsc(a.tariff_idr_parsed, b.tariff_idr_parsed);
    if (perKgCmp !== 0) return perKgCmp;
    const estCmp = compareNullableAsc(
      a.tariffEstimate.estimatedTariffIdr,
      b.tariffEstimate.estimatedTariffIdr,
    );
    if (estCmp !== 0) return estCmp;
    return a.record_id.localeCompare(b.record_id);
  });

  const total = enriched.length;
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  const offset = (page - 1) * limit;
  const data = enriched.slice(offset, offset + limit);

  res.status(200).json({
    meta: {
      total,
      page,
      limit,
      totalPages,
      weightKg: weight,
      sort,
    },
    data,
  });
});

router.get('/routes/:recordId', async (req, res) => {
  const rawRecordId = req.params.recordId;
  const recordId = Array.isArray(rawRecordId) ? rawRecordId[0] : rawRecordId;
  const { weight, lengthCm, widthCm, heightCm } = routeDetailQuerySchema.parse(req.query);
  const dimensions: CargoDimensionsCm | null =
    lengthCm !== undefined && widthCm !== undefined && heightCm !== undefined
      ? { lengthCm, widthCm, heightCm }
      : null;

  const shipmentRows = await queryRows<ShipmentRecordRow[]>(
    `SELECT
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
     FROM shipment_records
     WHERE record_id = ?
     LIMIT 1`,
    [recordId],
  );

  const shipmentRow = shipmentRows[0];
  if (!shipmentRow) {
    throw new AppError(404, `Shipment record '${recordId}' not found.`, 'RECORD_NOT_FOUND');
  }

  const [
    carrierRows,
    alliancePartnerRows,
    routeRows,
    originHubRows,
    originBerths,
    originFacilities,
    originWarehouses,
    destinationRows,
    destinationWarehouses,
    equipmentSpecs,
    incoterms,
    coldchainCommodities,
    countryLpiRows,
  ] = await Promise.all([
    shipmentRow.carrier_id
      ? queryRows<CarrierDetailRow[]>(
          `SELECT carrier_id, carrier_brand, carrier_legal_name, carrier_hq_location, carrier_website
           FROM carriers
           WHERE carrier_id = ?
           LIMIT 1`,
          [shipmentRow.carrier_id],
        )
      : Promise.resolve<CarrierDetailRow[]>([]),
    shipmentRow.carrier_id
      ? queryRows<AlliancePartnerRow[]>(
          `SELECT ap.partner_id, ap.partner_name, ap.country, ap.teu, ap.ships
           FROM carrier_alliance_partners cap
           INNER JOIN alliance_partners ap ON cap.partner_id = ap.partner_id
           WHERE cap.carrier_id = ?
           ORDER BY ap.partner_name ASC`,
          [shipmentRow.carrier_id],
        )
      : Promise.resolve<AlliancePartnerRow[]>([]),
    shipmentRow.route_id
      ? queryRows<RouteDetailRow[]>(
          `SELECT route_id, route_title, carrier_id, primary_tariff_source_url
           FROM routes
           WHERE route_id = ?
           LIMIT 1`,
          [shipmentRow.route_id],
        )
      : Promise.resolve<RouteDetailRow[]>([]),
    shipmentRow.origin_unlocode
      ? queryRows<OriginHubJoinRow[]>(
          `SELECT oh.origin_unlocode, oh.origin_city, oh.hub_name,
                  h.hub_operator, h.latitude, h.longitude, h.details
           FROM origin_hubs oh
           LEFT JOIN hubs h ON oh.hub_name = h.hub_name
           WHERE oh.origin_unlocode = ?
           LIMIT 1`,
          [shipmentRow.origin_unlocode],
        )
      : Promise.resolve<OriginHubJoinRow[]>([]),
    shipmentRow.origin_unlocode
      ? queryRows<HubBerthRow[]>(
          `SELECT origin_unlocode, berth_seq, terminal_name, quantity_text, length_text, length_m, draft_text
           FROM hub_berths
           WHERE origin_unlocode = ?
           ORDER BY berth_seq ASC`,
          [shipmentRow.origin_unlocode],
        )
      : Promise.resolve<HubBerthRow[]>([]),
    shipmentRow.origin_unlocode
      ? queryRows<HubFacilityRow[]>(
          `SELECT origin_unlocode, item_seq, facility_type, capacity_text
           FROM hub_facilities
           WHERE origin_unlocode = ?
           ORDER BY item_seq ASC`,
          [shipmentRow.origin_unlocode],
        )
      : Promise.resolve<HubFacilityRow[]>([]),
    shipmentRow.origin_unlocode
      ? queryRows<WarehouseRow[]>(
          `SELECT w.warehouse_id, w.facility_type, w.warehouse_name, w.owner, w.capacity,
                  w.\`condition\`, w.permit_no, w.city, w.address
           FROM origin_hub_warehouses ohw
           INNER JOIN warehouses w ON ohw.warehouse_id = w.warehouse_id
           WHERE ohw.origin_unlocode = ?
           ORDER BY w.warehouse_name ASC`,
          [shipmentRow.origin_unlocode],
        )
      : Promise.resolve<WarehouseRow[]>([]),
    shipmentRow.destination_city_raw
      ? queryRows<DestinationDetailRow[]>(
          `SELECT d.destination_city_raw, d.destination_unlocode, d.hub_name,
                  h.hub_operator, h.latitude, h.longitude, h.details
           FROM destinations d
           LEFT JOIN hubs h ON d.hub_name = h.hub_name
           WHERE d.destination_city_raw = ?
           LIMIT 1`,
          [shipmentRow.destination_city_raw],
        )
      : Promise.resolve<DestinationDetailRow[]>([]),
    shipmentRow.destination_city_raw
      ? queryRows<WarehouseRow[]>(
          `SELECT w.warehouse_id, w.facility_type, w.warehouse_name, w.owner, w.capacity,
                  w.\`condition\`, w.permit_no, w.city, w.address
           FROM destination_city_warehouses dcw
           INNER JOIN warehouses w ON dcw.warehouse_id = w.warehouse_id
           WHERE dcw.destination_city_raw = ?
           ORDER BY w.warehouse_name ASC`,
          [shipmentRow.destination_city_raw],
        )
      : Promise.resolve<WarehouseRow[]>([]),
    shipmentRow.transport_mode
      ? queryRows<EquipmentSpecRow[]>(
          `SELECT es.spec_id, es.equipment_type, es.tare_kg, es.payload_kg, es.capacity_m3, es.dimensions
           FROM transport_mode_equipment tme
           INNER JOIN equipment_specs es ON tme.spec_id = es.spec_id
           WHERE tme.transport_mode = ?
           ORDER BY es.spec_id ASC`,
          [shipmentRow.transport_mode],
        )
      : Promise.resolve<EquipmentSpecRow[]>([]),
    shipmentRow.transport_mode
      ? queryRows<IncotermRow[]>(
          `SELECT i.incoterm_code, i.export_responsibility, i.main_carriage_responsibility,
                  i.insurance_responsibility, i.import_responsibility
           FROM transport_mode_incoterms tmi
           INNER JOIN incoterms i ON tmi.incoterm_code = i.incoterm_code
           WHERE tmi.transport_mode = ?
           ORDER BY i.incoterm_code ASC`,
          [shipmentRow.transport_mode],
        )
      : Promise.resolve<IncotermRow[]>([]),
    shipmentRow.transport_mode
      ? queryRows<ColdchainCommodityRow[]>(
          `SELECT cc.commodity_id, cc.commodity_name, cc.temp_range, cc.humidity, cc.shelf_life
           FROM transport_mode_commodities tmc
           INNER JOIN coldchain_commodities cc ON tmc.commodity_id = cc.commodity_id
           WHERE tmc.transport_mode = ?
           ORDER BY cc.commodity_id ASC`,
          [shipmentRow.transport_mode],
        )
      : Promise.resolve<ColdchainCommodityRow[]>([]),
    shipmentRow.lpi_country
      ? queryRows<CountryLpiRow[]>(
          `SELECT country, year, overall, customs, infrastructure,
                  international_shipments, competence, tracking, timeliness
           FROM country_lpi
           WHERE country = ?
           LIMIT 1`,
          [shipmentRow.lpi_country],
        )
      : Promise.resolve<CountryLpiRow[]>([]),
  ]);

  const carrierRow = carrierRows[0] ?? null;
  const routeRow = routeRows[0] ?? null;
  const originHubRow = originHubRows[0] ?? null;
  const destinationRow = destinationRows[0] ?? null;
  const countryLpi = countryLpiRows[0] ?? null;

  const detailEstimate = computeTariffEstimate(
    shipmentRow.tariff_idr_parsed,
    shipmentRow.min_weight_kg,
    weight,
    dimensions,
    shipmentRow.transport_mode,
  );
  const detailLeadTime = parseLeadTime(shipmentRow.lead_time_raw);

  res.status(200).json({
    shipment: {
      ...shipmentRow,
      tariffEstimate: detailEstimate,
      leadTime: detailLeadTime,
      leadTimeDisplay:
        detailLeadTime && shipmentRow.lead_time_raw
          ? shipmentRow.lead_time_raw.trim()
          : 'Data tidak tersedia',
      updatedAt: formatUpdatedAt(shipmentRow.scraped_at),
      equipmentRecommendation: recommendEquipment(
        equipmentSpecs,
        weight,
        detailEstimate.volumeM3,
        shipmentRow.transport_mode,
      ),
    },
    carrier: carrierRow
      ? {
          ...carrierRow,
          alliancePartners: alliancePartnerRows,
        }
      : null,
    route: routeRow,
    originHub: originHubRow
      ? {
          origin_unlocode: originHubRow.origin_unlocode,
          origin_city: originHubRow.origin_city,
          hub_name: originHubRow.hub_name,
          hub: originHubRow.hub_name
            ? {
                hub_name: originHubRow.hub_name,
                hub_operator: originHubRow.hub_operator,
                latitude: originHubRow.latitude,
                longitude: originHubRow.longitude,
                details: originHubRow.details,
                coordinates: parseCoordinates(originHubRow.latitude, originHubRow.longitude),
              }
            : null,
          berths: originBerths,
          facilities: originFacilities,
          warehouses: originWarehouses,
        }
      : null,
    destination: destinationRow
      ? {
          destination_city_raw: destinationRow.destination_city_raw,
          destination_unlocode: destinationRow.destination_unlocode,
          hub_name: destinationRow.hub_name,
          hub: destinationRow.hub_name
            ? {
                hub_name: destinationRow.hub_name,
                hub_operator: destinationRow.hub_operator,
                latitude: destinationRow.latitude,
                longitude: destinationRow.longitude,
                details: destinationRow.details,
                coordinates: parseCoordinates(destinationRow.latitude, destinationRow.longitude),
              }
            : null,
          warehouses: destinationWarehouses,
        }
      : null,
    transportModeGuide: {
      transportMode: shipmentRow.transport_mode,
      equipmentSpecs,
      incoterms,
      coldchainCommodities,
    },
    countryLpi,
  });
});

export default router;
