import { Router, type Request, type Response, type NextFunction } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { queryRows, type SqlParam } from '../config/db.js';
import {
  parseCoordinates,
  haversineDistanceKm,
  type ParsedCoordinates,
} from '../utils/coordinates.js';
import { getQueryString } from '../utils/validation.js';

const router = Router();

interface HubMapRow extends RowDataPacket {
  hub_name: string;
  hub_operator: string | null;
  latitude: string | null;
  longitude: string | null;
  details: string | null;
  origin_unlocode: string | null;
  origin_city: string | null;
  destination_count: number | string;
  outgoing_shipment_count: number | string;
  incoming_shipment_count: number | string;
  berth_count: number | string;
  facility_count: number | string;
}

interface CorridorAggregateRow extends RowDataPacket {
  origin_unlocode: string;
  origin_city: string | null;
  origin_hub_name: string;
  origin_latitude: string | null;
  origin_longitude: string | null;
  destination_hub_name: string;
  destination_latitude: string | null;
  destination_longitude: string | null;
  destination_city_raw: string;
  transport_mode: string | null;
  carrier_brand: string | null;
  shipment_count: number | string;
  tariff_count: number | string;
  tariff_sum: number | string | null;
  min_tariff: number | string | null;
  max_tariff: number | string | null;
}

interface CorridorAccumulator {
  origin: {
    unlocode: string;
    city: string | null;
    hubName: string;
    coordinates: ParsedCoordinates;
  };
  destination: {
    hubName: string;
    cities: Set<string>;
    coordinates: ParsedCoordinates;
  };
  shipmentCount: number;
  tariffCount: number;
  tariffSum: number;
  minTariff: number | null;
  maxTariff: number | null;
  modes: Set<string>;
  carriers: Set<string>;
}

/**
 * GET /api/map/hubs
 * Returns all hubs with parsed coordinates, origin-hub flags, destination/shipment counts,
 * and berth/facility counts. Optional `?hasCoordinates=true` filter.
 */
router.get('/hubs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const hasCoordinatesParam = getQueryString(req.query.hasCoordinates).toLowerCase();

    const rows = await queryRows<HubMapRow[]>(
      `SELECT
         h.hub_name,
         h.hub_operator,
         h.latitude,
         h.longitude,
         h.details,
         oh.origin_unlocode,
         oh.origin_city,
         COALESCE(d_agg.destination_count, 0) AS destination_count,
         COALESCE(out_agg.outgoing_shipment_count, 0) AS outgoing_shipment_count,
         COALESCE(in_agg.incoming_shipment_count, 0) AS incoming_shipment_count,
         COALESCE(b_agg.berth_count, 0) AS berth_count,
         COALESCE(f_agg.facility_count, 0) AS facility_count
       FROM hubs h
       LEFT JOIN (
         SELECT
           hub_name,
           MIN(origin_unlocode) AS origin_unlocode,
           MIN(origin_city) AS origin_city
         FROM origin_hubs
         WHERE hub_name IS NOT NULL
         GROUP BY hub_name
       ) oh ON oh.hub_name = h.hub_name
       LEFT JOIN (
         SELECT hub_name, COUNT(*) AS destination_count
         FROM destinations
         WHERE hub_name IS NOT NULL
         GROUP BY hub_name
       ) d_agg ON d_agg.hub_name = h.hub_name
       LEFT JOIN (
         SELECT oh2.hub_name, COUNT(*) AS outgoing_shipment_count
         FROM shipment_records sr
         INNER JOIN origin_hubs oh2 ON oh2.origin_unlocode = sr.origin_unlocode
         WHERE oh2.hub_name IS NOT NULL
         GROUP BY oh2.hub_name
       ) out_agg ON out_agg.hub_name = h.hub_name
       LEFT JOIN (
         SELECT d.hub_name, COUNT(*) AS incoming_shipment_count
         FROM shipment_records sr
         INNER JOIN destinations d ON d.destination_city_raw = sr.destination_city_raw
         WHERE d.hub_name IS NOT NULL
         GROUP BY d.hub_name
       ) in_agg ON in_agg.hub_name = h.hub_name
       LEFT JOIN (
         SELECT oh3.hub_name, COUNT(*) AS berth_count
         FROM hub_berths hb
         INNER JOIN origin_hubs oh3 ON oh3.origin_unlocode = hb.origin_unlocode
         WHERE oh3.hub_name IS NOT NULL
         GROUP BY oh3.hub_name
       ) b_agg ON b_agg.hub_name = h.hub_name
       LEFT JOIN (
         SELECT oh4.hub_name, COUNT(*) AS facility_count
         FROM hub_facilities hf
         INNER JOIN origin_hubs oh4 ON oh4.origin_unlocode = hf.origin_unlocode
         WHERE oh4.hub_name IS NOT NULL
         GROUP BY oh4.hub_name
       ) f_agg ON f_agg.hub_name = h.hub_name
       ORDER BY (oh.origin_unlocode IS NULL) ASC, h.hub_name ASC`,
    );

    const allHubs = rows.map((row) => ({
      hub_name: row.hub_name,
      hub_operator: row.hub_operator,
      latitude: row.latitude,
      longitude: row.longitude,
      details: row.details,
      coordinates: parseCoordinates(row.latitude, row.longitude),
      isOriginHub: row.origin_unlocode !== null,
      originUnlocode: row.origin_unlocode,
      originCity: row.origin_city,
      destinationCount: Number(row.destination_count),
      outgoingShipmentCount: Number(row.outgoing_shipment_count),
      incomingShipmentCount: Number(row.incoming_shipment_count),
      berthCount: Number(row.berth_count),
      facilityCount: Number(row.facility_count),
    }));

    const withCoordinates = allHubs.filter((hub) => hub.coordinates !== null).length;

    let data = allHubs;
    if (hasCoordinatesParam === 'true') {
      data = allHubs.filter((hub) => hub.coordinates !== null);
    } else if (hasCoordinatesParam === 'false') {
      data = allHubs.filter((hub) => hub.coordinates === null);
    }

    res.json({
      total: allHubs.length,
      withCoordinates,
      data,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/map/corridors
 * Returns aggregated shipping corridors between origin hubs and destination hubs where
 * both endpoints have valid parsed coordinates. Optional `?origin=` and `?mode=` filters.
 */
router.get('/corridors', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const originFilter = getQueryString(req.query.origin);
    const modeFilter = getQueryString(req.query.mode);

    const conditions: string[] = [
      'oh.latitude IS NOT NULL',
      'oh.longitude IS NOT NULL',
      'dh.latitude IS NOT NULL',
      'dh.longitude IS NOT NULL',
    ];
    const params: SqlParam[] = [];

    if (originFilter) {
      conditions.push('sr.origin_unlocode = ?');
      params.push(originFilter);
    }

    if (modeFilter) {
      conditions.push('sr.transport_mode = ?');
      params.push(modeFilter);
    }

    const rows = await queryRows<CorridorAggregateRow[]>(
      `SELECT
         sr.origin_unlocode,
         oh_ref.origin_city,
         oh.hub_name AS origin_hub_name,
         oh.latitude AS origin_latitude,
         oh.longitude AS origin_longitude,
         dh.hub_name AS destination_hub_name,
         dh.latitude AS destination_latitude,
         dh.longitude AS destination_longitude,
         sr.destination_city_raw,
         sr.transport_mode,
         c.carrier_brand,
         COUNT(*) AS shipment_count,
         COUNT(sr.tariff_idr_parsed) AS tariff_count,
         SUM(sr.tariff_idr_parsed) AS tariff_sum,
         MIN(sr.tariff_idr_parsed) AS min_tariff,
         MAX(sr.tariff_idr_parsed) AS max_tariff
       FROM shipment_records sr
       INNER JOIN origin_hubs oh_ref ON oh_ref.origin_unlocode = sr.origin_unlocode
       INNER JOIN hubs oh ON oh.hub_name = oh_ref.hub_name
       INNER JOIN destinations d ON d.destination_city_raw = sr.destination_city_raw
       INNER JOIN hubs dh ON dh.hub_name = d.hub_name
       LEFT JOIN carriers c ON c.carrier_id = sr.carrier_id
       WHERE ${conditions.join(' AND ')}
       GROUP BY
         sr.origin_unlocode,
         oh_ref.origin_city,
         oh.hub_name,
         oh.latitude,
         oh.longitude,
         dh.hub_name,
         dh.latitude,
         dh.longitude,
         sr.destination_city_raw,
         sr.transport_mode,
         c.carrier_brand`,
      params,
    );

    const corridorsMap = new Map<string, CorridorAccumulator>();

    for (const row of rows) {
      const originCoords = parseCoordinates(row.origin_latitude, row.origin_longitude);
      const destCoords = parseCoordinates(row.destination_latitude, row.destination_longitude);
      if (!originCoords || !destCoords) continue;

      const key = `${row.origin_unlocode}||${row.origin_hub_name}||${row.destination_hub_name}`;
      let acc = corridorsMap.get(key);
      if (!acc) {
        acc = {
          origin: {
            unlocode: row.origin_unlocode,
            city: row.origin_city,
            hubName: row.origin_hub_name,
            coordinates: originCoords,
          },
          destination: {
            hubName: row.destination_hub_name,
            cities: new Set<string>(),
            coordinates: destCoords,
          },
          shipmentCount: 0,
          tariffCount: 0,
          tariffSum: 0,
          minTariff: null,
          maxTariff: null,
          modes: new Set<string>(),
          carriers: new Set<string>(),
        };
        corridorsMap.set(key, acc);
      }

      acc.destination.cities.add(row.destination_city_raw);
      if (row.transport_mode) acc.modes.add(row.transport_mode);
      if (row.carrier_brand) acc.carriers.add(row.carrier_brand);

      acc.shipmentCount += Number(row.shipment_count);

      const tariffCount = Number(row.tariff_count);
      if (tariffCount > 0) {
        const tariffSum = Number(row.tariff_sum ?? 0);
        const minTariff = Number(row.min_tariff);
        const maxTariff = Number(row.max_tariff);

        acc.tariffCount += tariffCount;
        acc.tariffSum += tariffSum;
        if (Number.isFinite(minTariff)) {
          acc.minTariff = acc.minTariff === null ? minTariff : Math.min(acc.minTariff, minTariff);
        }
        if (Number.isFinite(maxTariff)) {
          acc.maxTariff = acc.maxTariff === null ? maxTariff : Math.max(acc.maxTariff, maxTariff);
        }
      }
    }

    const data = Array.from(corridorsMap.values())
      .map((acc) => ({
        origin: acc.origin,
        destination: {
          hubName: acc.destination.hubName,
          cities: Array.from(acc.destination.cities).sort(),
          coordinates: acc.destination.coordinates,
        },
        distanceKm: haversineDistanceKm(acc.origin.coordinates, acc.destination.coordinates),
        shipmentCount: acc.shipmentCount,
        minTariffPerKg: acc.minTariff,
        maxTariffPerKg: acc.maxTariff,
        avgTariffPerKg:
          acc.tariffCount > 0 ? Number((acc.tariffSum / acc.tariffCount).toFixed(2)) : null,
        modes: Array.from(acc.modes).sort(),
        carriers: Array.from(acc.carriers).sort(),
      }))
      .sort((a, b) => {
        if (b.shipmentCount !== a.shipmentCount) return b.shipmentCount - a.shipmentCount;
        const originCmp = a.origin.unlocode.localeCompare(b.origin.unlocode);
        if (originCmp !== 0) return originCmp;
        return a.destination.hubName.localeCompare(b.destination.hubName);
      });

    res.json({
      total: data.length,
      data,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
