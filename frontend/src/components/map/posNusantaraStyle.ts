import type { StyleSpecification } from 'maplibre-gl';
import nusantaraGeo from '@/data/nusantaraGeo.json';
import { HUB_NODES, ORIGIN_HUBS, SHIPMENT_RECORDS } from '@/lib/cargoData';
import { buildNetworkArcsGeoJson } from '@/lib/routeGeometry';

function buildGraticuleGeoJson(): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  const features: GeoJSON.Feature<GeoJSON.LineString>[] = [];

  // Longitude meridians every 5 degrees (90°E to 145°E)
  for (let lng = 90; lng <= 145; lng += 5) {
    features.push({
      type: 'Feature',
      properties: { kind: 'meridian', isEquator: false },
      geometry: {
        type: 'LineString',
        coordinates: [
          [lng, -16],
          [lng, 12],
        ],
      },
    });
  }

  // Latitude parallels every 5 degrees (-15° to 10°), highlighting Equator 0°
  for (let lat = -15; lat <= 10; lat += 5) {
    features.push({
      type: 'Feature',
      properties: { kind: 'parallel', isEquator: lat === 0 },
      geometry: {
        type: 'LineString',
        coordinates: [
          [88, lat],
          [148, lat],
        ],
      },
    });
  }

  return { type: 'FeatureCollection', features };
}

const SEA_LABELS_GEOJSON: GeoJSON.FeatureCollection<GeoJSON.Point> = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { name: 'LAUT JAWA', rank: 1 }, geometry: { type: 'Point', coordinates: [110.8, -5.2] } },
    { type: 'Feature', properties: { name: 'SELAT MAKASSAR', rank: 1 }, geometry: { type: 'Point', coordinates: [118.2, -2.5] } },
    { type: 'Feature', properties: { name: 'LAUT BANDA', rank: 1 }, geometry: { type: 'Point', coordinates: [126.5, -5.4] } },
    { type: 'Feature', properties: { name: 'LAUT FLORES', rank: 2 }, geometry: { type: 'Point', coordinates: [119.8, -7.3] } },
    { type: 'Feature', properties: { name: 'SELAT MALAKA', rank: 2 }, geometry: { type: 'Point', coordinates: [100.4, 3.4] } },
    { type: 'Feature', properties: { name: 'LAUT NATUNA', rank: 2 }, geometry: { type: 'Point', coordinates: [107.0, 2.2] } },
    { type: 'Feature', properties: { name: 'LAUT SULAWESI', rank: 2 }, geometry: { type: 'Point', coordinates: [121.6, 3.3] } },
    { type: 'Feature', properties: { name: 'LAUT MALUKU', rank: 2 }, geometry: { type: 'Point', coordinates: [126.3, 0.2] } },
    { type: 'Feature', properties: { name: 'SAMUDRA HINDIA', rank: 1 }, geometry: { type: 'Point', coordinates: [103.5, -9.8] } },
    { type: 'Feature', properties: { name: 'LAUT ARAFURU', rank: 2 }, geometry: { type: 'Point', coordinates: [135.2, -7.6] } },
    { type: 'Feature', properties: { name: '0° KHATULISTIWA', rank: 3 }, geometry: { type: 'Point', coordinates: [105.6, 0.25] } },
  ],
};

function buildHubLabelsGeoJson(): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: HUB_NODES.map((hub) => ({
      type: 'Feature',
      properties: {
        id: hub.id,
        city: hub.city,
        kind: hub.kind,
        code: hub.originUnlocode ?? hub.id.replace('HUB-', ''),
        sortKey: hub.kind === 'origin' ? 1 : hub.kind === 'port' ? 2 : 3,
      },
      geometry: {
        type: 'Point',
        coordinates: [hub.lng, hub.lat],
      },
    })),
  };
}

export const EMPTY_LINE_COLLECTION: GeoJSON.FeatureCollection<GeoJSON.LineString> = {
  type: 'FeatureCollection',
  features: [],
};

export function createPosNusantaraStyle(
  initialActiveRoute?: GeoJSON.FeatureCollection<GeoJSON.LineString>,
): StyleSpecification {
  const graticule = buildGraticuleGeoJson();
  const hubLabels = buildHubLabelsGeoJson();
  const networkRoutes = buildNetworkArcsGeoJson(ORIGIN_HUBS, HUB_NODES, SHIPMENT_RECORDS);

  return {
    version: 8,
    name: 'Pos Nusantara Daylight Chart',
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      'nusantara-land': {
        type: 'geojson',
        data: nusantaraGeo as unknown as GeoJSON.FeatureCollection,
      },
      'nautical-graticule': {
        type: 'geojson',
        data: graticule,
      },
      'sea-labels': {
        type: 'geojson',
        data: SEA_LABELS_GEOJSON,
      },
      'hub-labels': {
        type: 'geojson',
        data: hubLabels,
      },
      'network-routes': {
        type: 'geojson',
        data: networkRoutes,
      },
      'active-route': {
        type: 'geojson',
        data: initialActiveRoute ?? EMPTY_LINE_COLLECTION,
      },
      'gps-feeder': {
        type: 'geojson',
        data: EMPTY_LINE_COLLECTION,
      },
    },
    layers: [
      // 1. Calm Pos Nusantara Ocean Ground
      {
        id: 'ocean-background',
        type: 'background',
        paint: {
          'background-color': '#dce8ee',
        },
      },

      // 2. Nautical Graticule (5° grid + subtle Equator)
      {
        id: 'graticule-grid',
        type: 'line',
        source: 'nautical-graticule',
        filter: ['==', ['get', 'isEquator'], false],
        paint: {
          'line-color': '#c7dae3',
          'line-width': 0.8,
          'line-opacity': 0.65,
        },
      },
      {
        id: 'graticule-equator',
        type: 'line',
        source: 'nautical-graticule',
        filter: ['==', ['get', 'isEquator'], true],
        paint: {
          'line-color': '#a6c0ce',
          'line-width': 1.1,
          'line-dasharray': [6, 5],
          'line-opacity': 0.85,
        },
      },

      // 3. Soft Bathymetric Coastal Shelf Halo around Indonesia
      {
        id: 'indonesia-bathymetry-halo',
        type: 'line',
        source: 'nusantara-land',
        filter: ['==', ['get', 'isIndonesia'], true],
        paint: {
          'line-color': '#bfd5e0',
          'line-width': ['interpolate', ['linear'], ['zoom'], 4, 5, 8, 12],
          'line-blur': 4,
          'line-opacity': 0.75,
        },
      },

      // 4. Muted Neighboring Nations (Zero clutter)
      {
        id: 'neighbors-fill',
        type: 'fill',
        source: 'nusantara-land',
        filter: ['==', ['get', 'isIndonesia'], false],
        paint: {
          'fill-color': '#e9e5dc',
        },
      },
      {
        id: 'neighbors-outline',
        type: 'line',
        source: 'nusantara-land',
        filter: ['==', ['get', 'isIndonesia'], false],
        paint: {
          'line-color': '#d4cec1',
          'line-width': 0.85,
        },
      },

      // 5. Indonesian Archipelago — Warm Sunlit Parchment
      {
        id: 'indonesia-fill',
        type: 'fill',
        source: 'nusantara-land',
        filter: ['==', ['get', 'isIndonesia'], true],
        paint: {
          'fill-color': '#f4f0e6',
        },
      },

      // 7. Crisp Indonesian Coastline Stroke
      {
        id: 'indonesia-coastline',
        type: 'line',
        source: 'nusantara-land',
        filter: ['==', ['get', 'isIndonesia'], true],
        paint: {
          'line-color': '#b8ae9c',
          'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.15, 8, 1.8],
        },
      },

      // 8. Delicate Indonesian Maritime Sea Labels
      {
        id: 'sea-name-labels',
        type: 'symbol',
        source: 'sea-labels',
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Italic'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 4, 9.5, 7, 12],
          'text-letter-spacing': 0.22,
          'text-allow-overlap': false,
          'text-padding': 16,
        },
        paint: {
          'text-color': '#627e8f',
          'text-halo-color': 'rgba(220, 232, 238, 0.85)',
          'text-halo-width': 1.2,
          'text-opacity': ['interpolate', ['linear'], ['zoom'], 4, 0.82, 8.5, 0.35],
        },
      },

      // 9. Optional Network Backbone Corridors (toggled via "Jaringan Rute")
      {
        id: 'network-routes-line',
        type: 'line',
        source: 'network-routes',
        layout: {
          visibility: 'none',
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': [
            'match',
            ['get', 'category'],
            'air',
            '#925c08',
            'land',
            '#1f7a4c',
            'multimodal',
            '#6d28d9',
            '#0e7490',
          ],
          'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.2, 8, 2.0],
          'line-opacity': 0.32,
          'line-dasharray': [2, 2],
        },
      },

      // 10. User GPS Feeder Dashed Line
      {
        id: 'gps-feeder-line',
        type: 'line',
        source: 'gps-feeder',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': '#183153',
          'line-width': 2.2,
          'line-dasharray': [2, 2],
          'line-opacity': 0.78,
        },
      },

      // 11. Active Route Surface Casing / Ground Shadow
      {
        id: 'active-route-casing',
        type: 'line',
        source: 'active-route',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': ['coalesce', ['get', 'casingColor'], '#ffffff'],
          'line-width': ['coalesce', ['get', 'casingWidth'], 8],
          'line-blur': ['coalesce', ['get', 'casingBlur'], 0.5],
          'line-opacity': ['coalesce', ['get', 'casingOpacity'], 0.9],
        },
      },

      // 12. Active Route Base Stroke (mode-colored)
      {
        id: 'active-route-base',
        type: 'line',
        source: 'active-route',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], '#0e7490'],
          'line-width': ['coalesce', ['get', 'baseWidth'], 4],
          'line-opacity': ['coalesce', ['get', 'baseOpacity'], 0.42],
        },
      },

      // 13. Active Route Animated Directional Flow Overlay
      {
        id: 'active-route-flow',
        type: 'line',
        source: 'active-route',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], '#0e7490'],
          'line-width': ['coalesce', ['get', 'flowWidth'], 3.2],
          'line-dasharray': [0, 4, 3],
          'line-opacity': ['coalesce', ['get', 'flowOpacity'], 0.95],
        },
      },

      // 14. Collision-Managed Native Vector Labels for Indonesian Hub Cities
      {
        id: 'hub-city-labels',
        type: 'symbol',
        source: 'hub-labels',
        layout: {
          'text-field': ['get', 'city'],
          'text-font': ['case', ['==', ['get', 'kind'], 'origin'], ['literal', ['Noto Sans Bold']], ['literal', ['Noto Sans Regular']]],
          'text-size': [
            'interpolate',
            ['linear'],
            ['zoom'],
            4,
            ['case', ['==', ['get', 'kind'], 'origin'], 11, 9.5],
            7,
            ['case', ['==', ['get', 'kind'], 'origin'], 13, 11.5],
          ],
          'text-variable-anchor': ['bottom', 'top', 'right', 'left'],
          'text-radial-offset': ['case', ['==', ['get', 'kind'], 'origin'], 1.55, 1.25],
          'symbol-sort-key': ['get', 'sortKey'],
          'text-allow-overlap': false,
          'text-padding': 8,
        },
        paint: {
          'text-color': ['case', ['==', ['get', 'kind'], 'origin'], '#183153', '#2d3f50'],
          'text-halo-color': 'rgba(248, 246, 241, 0.92)',
          'text-halo-width': 1.8,
          'text-halo-blur': 0.4,
        },
      },
    ],
  };
}

/**
 * Progressively attaches OpenFreeMap inland vector details (provincial borders, rivers, major highways)
 * AFTER the local Pos Nusantara GeoJSON chart has already rendered on Frame 1.
 * Fails silently offline so the map never blanks out or delays initial load.
 */
export function attachProgressiveVectorDetail(map: import('maplibre-gl').Map) {
  try {
    if (map.getSource('openmaptiles')) return;
    map.addSource('openmaptiles', {
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet',
    });

    const beforeLayer = map.getLayer('indonesia-coastline') ? 'indonesia-coastline' : undefined;

    map.addLayer(
      {
        id: 'inland-waterways',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'waterway',
        minzoom: 6.5,
        paint: {
          'line-color': '#c3dbe5',
          'line-width': ['interpolate', ['linear'], ['zoom'], 6.5, 0.5, 11, 1.8],
          'line-opacity': 0.75,
        },
      },
      beforeLayer,
    );

    map.addLayer(
      {
        id: 'inland-provincial-borders',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'boundary',
        minzoom: 4.5,
        filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]],
        paint: {
          'line-color': '#cfc7b7',
          'line-width': ['interpolate', ['linear'], ['zoom'], 4.5, 0.7, 9, 1.3],
          'line-dasharray': [4, 3],
          'line-opacity': 0.72,
        },
      },
      beforeLayer,
    );

    map.addLayer(
      {
        id: 'inland-highways',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        minzoom: 6.5,
        filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]],
        paint: {
          'line-color': '#ddd4c4',
          'line-width': ['interpolate', ['linear'], ['zoom'], 6.5, 0.65, 10, 2.0],
          'line-opacity': 0.8,
        },
      },
      beforeLayer,
    );
  } catch {
    // Offline or blocked CDN — local Natural Earth 50m GeoJSON Pos Nusantara chart remains 100% intact
  }
}
