'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import {
  HUB_NODES,
  ORIGIN_HUBS,
  buildCurvedRoutePoints,
  getHubById,
  getModePalette,
  getOriginHubByCode,
  haversineKm,
  type HubNode,
  type ShipmentRecord,
} from '@/lib/cargoData';

interface NusantaraLeafletMapProps {
  selectedOriginCode: string;
  selectedDestinationCity: string;
  selectedRecord: ShipmentRecord | null;
  userLocation: { lat: number; lng: number; label: string } | null;
  onPickOriginHub: (originUnlocode: string) => void;
  onPickDestinationCity: (city: string) => void;
}

export default function NusantaraLeafletMap({
  selectedOriginCode,
  selectedDestinationCity,
  selectedRecord,
  userLocation,
  onPickOriginHub,
  onPickDestinationCity,
}: NusantaraLeafletMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const hubLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);

  const callbacksRef = useRef({ onPickOriginHub, onPickDestinationCity });
  callbacksRef.current = { onPickOriginHub, onPickDestinationCity };

  // Initialize Leaflet map once
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
    const map = L.map(container, {
      center: isMobile ? [1.2, 114.8] : [-2.6, 115.0],
      zoom: isMobile ? 4 : 5,
      minZoom: 4,
      maxZoom: 14,
      zoomControl: false,
      preferCanvas: false,
    });

    // OpenStreetMap standard tiles (free, no API key required, per ADR-0001)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    // Put zoom control bottom-right so it stays clear of left search panel
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const hubLayer = L.layerGroup().addTo(map);
    const routeLayer = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    hubLayerRef.current = hubLayer;
    routeLayerRef.current = routeLayer;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      hubLayerRef.current = null;
      routeLayerRef.current = null;
    };
  }, []);

  // Render clickable Origin & Destination Hub markers
  useEffect(() => {
    const layer = hubLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const hub of HUB_NODES) {
      const isOrigin = hub.kind === 'origin';
      const isSelectedOrigin = Boolean(
        hub.originUnlocode && hub.originUnlocode === selectedOriginCode,
      );
      const isSelectedDest =
        !isOrigin &&
        selectedDestinationCity.trim().toLowerCase() === hub.city.toLowerCase();

      if (isOrigin) {
        const size = isSelectedOrigin ? 22 : 16;
        const icon = L.divIcon({
          className: 'nc-origin-pin',
          html: `<div style="
            width:${size}px;height:${size}px;border-radius:9999px;
            background:${isSelectedOrigin ? '#c44d29' : '#183153'};
            border:3px solid #ffffff;
            box-shadow:0 3px 10px rgba(24,49,83,0.38);
            transition:transform 160ms ease;
          "></div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        const marker = L.marker([hub.lat, hub.lng], { icon, zIndexOffset: isSelectedOrigin ? 600 : 300 });
        marker.bindTooltip(
          `<div style="font-weight:700">${hub.city} <span style="opacity:0.8;font-family:monospace">${hub.originUnlocode}</span></div><div style="font-size:11px;opacity:0.85">${hub.hubName}</div>`,
          { direction: 'top', offset: [0, -10], className: 'nc-map-tooltip' },
        );
        marker.on('click', () => {
          if (hub.originUnlocode) callbacksRef.current.onPickOriginHub(hub.originUnlocode);
        });
        marker.addTo(layer);
      } else {
        const size = isSelectedDest ? 20 : 11;
        const fill = isSelectedDest
          ? '#c44d29'
          : hub.kind === 'airport'
            ? '#c88a1b'
            : '#0e7490';

        const icon = L.divIcon({
          className: 'nc-dest-pin',
          html: `<div style="
            width:${size}px;height:${size}px;border-radius:9999px;
            background:${fill};
            border:${isSelectedDest ? '3px' : '2px'} solid #ffffff;
            box-shadow:0 2px 7px rgba(24,49,83,0.28);
          "></div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        const marker = L.marker([hub.lat, hub.lng], { icon, zIndexOffset: isSelectedDest ? 600 : 120 });
        marker.bindTooltip(
          `<div style="font-weight:700">${hub.city}</div><div style="font-size:11px;opacity:0.85">${hub.hubName} · Klik untuk tujuan</div>`,
          { direction: 'top', offset: [0, -8], className: 'nc-map-tooltip' },
        );
        marker.on('click', () => {
          callbacksRef.current.onPickDestinationCity(hub.city);
        });
        marker.addTo(layer);
      }
    }
  }, [selectedOriginCode, selectedDestinationCity]);

  // Draw active route corridor, user GPS feeder, corridor stamp badge, and fit map smoothly
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const originHub = selectedRecord
      ? getOriginHubByCode(selectedRecord.originUnlocode)
      : selectedOriginCode
        ? getOriginHubByCode(selectedOriginCode)
        : null;

    const destHub: HubNode | null = selectedRecord
      ? (getHubById(selectedRecord.destinationHubId) ?? null)
      : selectedDestinationCity
        ? (HUB_NODES.find(
            (h) => h.city.toLowerCase() === selectedDestinationCity.trim().toLowerCase(),
          ) ?? null)
        : null;

    const fitPoints: [number, number][] = [];

    // User GPS Location marker + dashed feeder to nearest Origin Hub
    if (userLocation) {
      const gpsIcon = L.divIcon({
        className: 'nc-user-gps',
        html: `<div style="position:relative;width:18px;height:18px;display:flex;align-items:center;justify-content:center;">
          <span style="position:absolute;width:28px;height:28px;border-radius:9999px;background:rgba(24,49,83,0.18);border:1.5px solid rgba(24,49,83,0.45);"></span>
          <span style="position:relative;width:11px;height:11px;border-radius:9999px;background:#183153;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.25);"></span>
        </div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      L.marker([userLocation.lat, userLocation.lng], { icon: gpsIcon, zIndexOffset: 700 })
        .bindTooltip(`<strong>Lokasi Anda</strong><br/>${userLocation.label}`, {
          direction: 'top',
          offset: [0, -10],
          className: 'nc-map-tooltip',
        })
        .addTo(layer);

      fitPoints.push([userLocation.lat, userLocation.lng]);

      if (originHub) {
        L.polyline(
          [
            [userLocation.lat, userLocation.lng],
            [originHub.lat, originHub.lng],
          ],
          {
            color: '#183153',
            weight: 2,
            dashArray: '5 6',
            opacity: 0.7,
          },
        ).addTo(layer);
      }
    }

    // Active Route Corridor between Origin Hub and Destination Hub
    if (originHub && destHub) {
      const modeStyle = selectedRecord
        ? getModePalette(selectedRecord.transportMode)
        : { color: '#c44d29', labelShort: 'Koridor' };

      const curvePts = buildCurvedRoutePoints(
        [originHub.lat, originHub.lng],
        [destHub.lat, destHub.lng],
        40,
      );

      // Soft light casing beneath polyline for crisp readability over ocean & land tiles
      L.polyline(curvePts, {
        color: '#ffffff',
        weight: 8,
        opacity: 0.85,
        lineCap: 'round',
      }).addTo(layer);

      // Solid base corridor line
      L.polyline(curvePts, {
        color: modeStyle.color,
        weight: 4,
        opacity: 0.35,
        lineCap: 'round',
      }).addTo(layer);

      // Animated directional flow overlay
      L.polyline(curvePts, {
        color: modeStyle.color,
        weight: 3.5,
        dashArray: '10 14',
        opacity: 0.95,
        lineCap: 'round',
        className: 'nc-animated-route',
      }).addTo(layer);

      // Stamped corridor ribbon at route midpoint
      const midPt = curvePts[Math.floor(curvePts.length / 2)];
      const distKm = Math.round(haversineKm(originHub.lat, originHub.lng, destHub.lat, destHub.lng));
      const destCode = destHub.id.replace('HUB-', '');

      const stampIcon = L.divIcon({
        className: 'nc-corridor-stamp',
        html: `<div style="
          display:inline-flex;align-items:center;gap:6px;white-space:nowrap;
          background:#ffffff;color:#183153;
          border:1.5px solid #183153;border-radius:8px;
          padding:5px 10px;
          box-shadow:0 6px 18px rgba(24,49,83,0.18);
          font-family:var(--font-mono),monospace;font-size:11px;font-weight:700;
        ">
          <span style="color:#c44d29">${originHub.originUnlocode}</span>
          <span style="color:#6c7a89">→</span>
          <span>${destCode}</span>
          <span style="width:1px;height:12px;background:#dcd5c7;"></span>
          <span style="color:${modeStyle.color}">${distKm.toLocaleString('id-ID')} km</span>
        </div>`,
        iconSize: [0, 0],
        iconAnchor: [72, 16],
      });
      L.marker(midPt, { icon: stampIcon, interactive: false, zIndexOffset: 800 }).addTo(layer);

      // Permanent endpoint city pill tags
      const originTag = L.divIcon({
        className: 'nc-city-tag',
        html: `<div style="
          display:inline-flex;align-items:center;gap:5px;white-space:nowrap;
          background:#183153;color:#ffffff;border-radius:6px;padding:3px 8px;
          font-size:11px;font-weight:600;box-shadow:0 4px 12px rgba(24,49,83,0.28);
        ">Asal: ${originHub.originCity}</div>`,
        iconSize: [0, 0],
        iconAnchor: [48, -14],
      });
      L.marker([originHub.lat, originHub.lng], { icon: originTag, interactive: false, zIndexOffset: 750 }).addTo(layer);

      const destTag = L.divIcon({
        className: 'nc-city-tag',
        html: `<div style="
          display:inline-flex;align-items:center;gap:5px;white-space:nowrap;
          background:#c44d29;color:#ffffff;border-radius:6px;padding:3px 8px;
          font-size:11px;font-weight:600;box-shadow:0 4px 12px rgba(196,77,41,0.32);
        ">Tujuan: ${destHub.city}</div>`,
        iconSize: [0, 0],
        iconAnchor: [52, -14],
      });
      L.marker([destHub.lat, destHub.lng], { icon: destTag, interactive: false, zIndexOffset: 750 }).addTo(layer);

      fitPoints.push([originHub.lat, originHub.lng], [destHub.lat, destHub.lng], midPt);
    } else if (originHub) {
      fitPoints.push([originHub.lat, originHub.lng]);
    } else if (destHub) {
      fitPoints.push([destHub.lat, destHub.lng]);
    }

    // Frame route neatly in visible area right of the floating route card
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 1024;
    if (fitPoints.length >= 2) {
      const bounds = L.latLngBounds(fitPoints);
      map.flyToBounds(bounds, {
        paddingTopLeft: isDesktop ? [450, 72] : [36, 160],
        paddingBottomRight: isDesktop ? [72, 72] : [36, 72],
        maxZoom: 8,
        duration: 0.75,
      });
    } else if (fitPoints.length === 1 && !selectedDestinationCity) {
      map.flyTo(fitPoints[0], 6, { duration: 0.65 });
    } else if (!originHub && !destHub) {
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
      map.flyTo(isMobile ? [1.2, 114.8] : [-2.6, 115.0], isMobile ? 4 : 5, { duration: 0.65 });
    }
  }, [selectedOriginCode, selectedDestinationCity, selectedRecord, userLocation]);

  return (
    <div className="relative h-full w-full">
      <div ref={mapContainerRef} className="h-full w-full" aria-label="Peta interaktif jaringan kargo Indonesia" />

      {/* Subtle Map Legend Bottom-Left (visible when desktop has room on right) */}
      <div className="pointer-events-none absolute bottom-4 right-14 z-[400] hidden items-center gap-3 rounded-lg border border-[#dcd5c7] bg-white/95 px-3 py-1.5 text-[11px] font-medium text-[#4e5d6c] shadow-sm sm:flex">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#183153] ring-2 ring-[#183153]/20" />
          Hub Asal ({ORIGIN_HUBS.length})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#0e7490]" />
          Pelabuhan
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#c88a1b]" />
          Bandara
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#c44d29]" />
          Rute Aktif
        </span>
      </div>
    </div>
  );
}
