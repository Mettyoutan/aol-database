import { Router, type Request, type Response, type NextFunction } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { queryRows } from '../config/db.js';
import { parseCoordinates } from '../utils/coordinates.js';
import { parseLeadTime } from '../utils/leadTime.js';
import { toNullableNumber } from '../utils/validation.js';

const router = Router();

interface KpiCountsRow extends RowDataPacket {
  total_shipments: number | string;
  total_routes: number | string;
  total_carriers: number | string;
  total_origin_hubs: number | string;
  total_destinations: number | string;
  total_hubs: number | string;
  total_warehouses: number | string;
  total_transport_modes: number | string;
}

interface HubCoordRow extends RowDataPacket {
  latitude: string | null;
  longitude: string | null;
}

interface TariffByModeRow extends RowDataPacket {
  transport_mode: string;
  shipment_count: number | string;
  avg_tariff_idr: number | string | null;
  min_tariff_idr: number | string | null;
  max_tariff_idr: number | string | null;
}

interface TariffByCarrierRow extends RowDataPacket {
  carrier_id: string;
  carrier_brand: string;
  shipment_count: number | string;
  route_count: number | string;
  avg_tariff_idr: number | string | null;
  min_tariff_idr: number | string | null;
  max_tariff_idr: number | string | null;
}

interface OriginHubStatRow extends RowDataPacket {
  origin_unlocode: string;
  origin_city: string | null;
  hub_name: string | null;
  shipment_count: number | string;
  unique_destinations: number | string;
  avg_tariff_idr: number | string | null;
  warehouse_count: number | string;
  berth_count: number | string;
  facility_count: number | string;
}

interface ShipmentRankingRow extends RowDataPacket {
  record_id: string;
  origin_city: string | null;
  destination_city_raw: string | null;
  carrier_brand: string | null;
  transport_mode: string | null;
  tariff_idr_parsed: number | string | null;
  min_weight_kg: number | string | null;
  lead_time_raw: string | null;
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

function fetchRankedShipments(direction: 'ASC' | 'DESC') {
  return queryRows<ShipmentRankingRow[]>(
    `SELECT
       sr.record_id,
       oh.origin_city,
       sr.destination_city_raw,
       c.carrier_brand,
       sr.transport_mode,
       sr.tariff_idr_parsed,
       sr.min_weight_kg,
       sr.lead_time_raw
     FROM shipment_records sr
     LEFT JOIN origin_hubs oh ON oh.origin_unlocode = sr.origin_unlocode
     LEFT JOIN carriers c ON c.carrier_id = sr.carrier_id
     WHERE sr.tariff_idr_parsed IS NOT NULL AND sr.tariff_idr_parsed > 0
     ORDER BY sr.tariff_idr_parsed ${direction}, sr.record_id ASC
     LIMIT 10`,
  );
}

function formatShipmentRanking(row: ShipmentRankingRow) {
  return {
    record_id: row.record_id,
    origin_city: row.origin_city,
    destination_city_raw: row.destination_city_raw,
    carrier_brand: row.carrier_brand,
    transport_mode: row.transport_mode,
    tariff_idr_parsed: toNullableNumber(row.tariff_idr_parsed),
    min_weight_kg: toNullableNumber(row.min_weight_kg),
    lead_time_raw: row.lead_time_raw,
    leadTime: parseLeadTime(row.lead_time_raw),
  };
}

/**
 * GET /api/analytics/overview
 * Executes SQL aggregation queries across logistics_db for dashboard KPIs, tariff breakdowns,
 * origin hub stats, top cheapest/expensive shipment records, and country LPI metrics.
 */
router.get('/overview', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [
      kpiRows,
      hubCoordRows,
      tariffByModeRows,
      tariffByCarrierRows,
      originHubStatRows,
      cheapestRows,
      expensiveRows,
      countryLpiRows,
    ] = await Promise.all([
      queryRows<KpiCountsRow[]>(
        `SELECT
           (SELECT COUNT(*) FROM shipment_records) AS total_shipments,
           (SELECT COUNT(*) FROM routes) AS total_routes,
           (SELECT COUNT(*) FROM carriers) AS total_carriers,
           (SELECT COUNT(*) FROM origin_hubs) AS total_origin_hubs,
           (SELECT COUNT(*) FROM destinations) AS total_destinations,
           (SELECT COUNT(*) FROM hubs) AS total_hubs,
           (SELECT COUNT(*) FROM warehouses) AS total_warehouses,
           (SELECT COUNT(*) FROM transport_modes) AS total_transport_modes`,
      ),
      queryRows<HubCoordRow[]>(`SELECT latitude, longitude FROM hubs`),
      queryRows<TariffByModeRow[]>(
        `SELECT
           tm.transport_mode,
           COUNT(sr.record_id) AS shipment_count,
           ROUND(AVG(sr.tariff_idr_parsed), 2) AS avg_tariff_idr,
           MIN(sr.tariff_idr_parsed) AS min_tariff_idr,
           MAX(sr.tariff_idr_parsed) AS max_tariff_idr
         FROM transport_modes tm
         LEFT JOIN shipment_records sr ON sr.transport_mode = tm.transport_mode
         GROUP BY tm.transport_mode
         ORDER BY shipment_count DESC, tm.transport_mode ASC`,
      ),
      queryRows<TariffByCarrierRow[]>(
        `SELECT
           c.carrier_id,
           c.carrier_brand,
           COALESCE(s.shipment_count, 0) AS shipment_count,
           COALESCE(r.route_count, 0) AS route_count,
           s.avg_tariff_idr,
           s.min_tariff_idr,
           s.max_tariff_idr
         FROM carriers c
         LEFT JOIN (
           SELECT
             carrier_id,
             COUNT(*) AS shipment_count,
             ROUND(AVG(tariff_idr_parsed), 2) AS avg_tariff_idr,
             MIN(tariff_idr_parsed) AS min_tariff_idr,
             MAX(tariff_idr_parsed) AS max_tariff_idr
           FROM shipment_records
           GROUP BY carrier_id
         ) s ON s.carrier_id = c.carrier_id
         LEFT JOIN (
           SELECT carrier_id, COUNT(*) AS route_count
           FROM routes
           GROUP BY carrier_id
         ) r ON r.carrier_id = c.carrier_id
         ORDER BY shipment_count DESC, c.carrier_id ASC`,
      ),
      queryRows<OriginHubStatRow[]>(
        `SELECT
           oh.origin_unlocode,
           oh.origin_city,
           oh.hub_name,
           COALESCE(s.shipment_count, 0) AS shipment_count,
           COALESCE(s.unique_destinations, 0) AS unique_destinations,
           s.avg_tariff_idr,
           COALESCE(w.warehouse_count, 0) AS warehouse_count,
           COALESCE(b.berth_count, 0) AS berth_count,
           COALESCE(f.facility_count, 0) AS facility_count
         FROM origin_hubs oh
         LEFT JOIN (
           SELECT
             origin_unlocode,
             COUNT(*) AS shipment_count,
             COUNT(DISTINCT destination_city_raw) AS unique_destinations,
             ROUND(AVG(tariff_idr_parsed), 2) AS avg_tariff_idr
           FROM shipment_records
           GROUP BY origin_unlocode
         ) s ON s.origin_unlocode = oh.origin_unlocode
         LEFT JOIN (
           SELECT origin_unlocode, COUNT(*) AS warehouse_count
           FROM origin_hub_warehouses
           GROUP BY origin_unlocode
         ) w ON w.origin_unlocode = oh.origin_unlocode
         LEFT JOIN (
           SELECT origin_unlocode, COUNT(*) AS berth_count
           FROM hub_berths
           GROUP BY origin_unlocode
         ) b ON b.origin_unlocode = oh.origin_unlocode
         LEFT JOIN (
           SELECT origin_unlocode, COUNT(*) AS facility_count
           FROM hub_facilities
           GROUP BY origin_unlocode
         ) f ON f.origin_unlocode = oh.origin_unlocode
         ORDER BY shipment_count DESC, oh.origin_unlocode ASC`,
      ),
      fetchRankedShipments('ASC'),
      fetchRankedShipments('DESC'),
      queryRows<CountryLpiRow[]>(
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
         ORDER BY country ASC`,
      ),
    ]);

    const counts = kpiRows[0];
    const hubsWithCoordinates = hubCoordRows.filter(
      (h) => parseCoordinates(h.latitude, h.longitude) !== null,
    ).length;

    const kpis = {
      totalShipments: Number(counts?.total_shipments ?? 0),
      totalRoutes: Number(counts?.total_routes ?? 0),
      totalCarriers: Number(counts?.total_carriers ?? 0),
      totalOriginHubs: Number(counts?.total_origin_hubs ?? 0),
      totalDestinations: Number(counts?.total_destinations ?? 0),
      totalHubs: Number(counts?.total_hubs ?? 0),
      hubsWithCoordinates,
      totalWarehouses: Number(counts?.total_warehouses ?? 0),
      totalTransportModes: Number(counts?.total_transport_modes ?? 0),
    };

    const tariffByMode = tariffByModeRows.map((row) => ({
      transport_mode: row.transport_mode,
      shipment_count: Number(row.shipment_count),
      avg_tariff_idr: toNullableNumber(row.avg_tariff_idr),
      min_tariff_idr: toNullableNumber(row.min_tariff_idr),
      max_tariff_idr: toNullableNumber(row.max_tariff_idr),
    }));

    const tariffByCarrier = tariffByCarrierRows.map((row) => ({
      carrier_id: row.carrier_id,
      carrier_brand: row.carrier_brand,
      shipment_count: Number(row.shipment_count),
      route_count: Number(row.route_count),
      avg_tariff_idr: toNullableNumber(row.avg_tariff_idr),
      min_tariff_idr: toNullableNumber(row.min_tariff_idr),
      max_tariff_idr: toNullableNumber(row.max_tariff_idr),
    }));

    const originHubStats = originHubStatRows.map((row) => ({
      origin_unlocode: row.origin_unlocode,
      origin_city: row.origin_city,
      hub_name: row.hub_name,
      shipment_count: Number(row.shipment_count),
      unique_destinations: Number(row.unique_destinations),
      avg_tariff_idr: toNullableNumber(row.avg_tariff_idr),
      warehouse_count: Number(row.warehouse_count),
      berth_count: Number(row.berth_count),
      facility_count: Number(row.facility_count),
    }));

    const topCheapestShipments = cheapestRows.map(formatShipmentRanking);
    const topExpensiveShipments = expensiveRows.map(formatShipmentRanking);

    const countryLpi = countryLpiRows.map((row) => ({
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

    res.json({
      kpis,
      tariffByMode,
      tariffByCarrier,
      originHubStats,
      topCheapestShipments,
      topExpensiveShipments,
      countryLpi,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
