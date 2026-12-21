'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import {
  Compass,
  Maximize2,
  Minus,
  Plus,
  Route as RouteIcon,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  HUB_NODES,
  ORIGIN_HUBS,
  getHubById,
  getModePalette,
  getOriginHubByCode,
  type HubNode,
  type ShipmentRecord,
} from '@/lib/cargoData';
import { buildModeAwareRoute, type RoutePathResult } from '@/lib/routeGeometry';
import { AirArcWebGLLayer } from '@/components/map/AirArcWebGLLayer';
import {
  attachProgressiveVectorDetail,
  createPosNusantaraStyle,
  EMPTY_LINE_COLLECTION,
} from '@/components/map/posNusantaraStyle';

export interface NusantaraVectorMapProps {
  selectedOriginCode: string;
  selectedDestinationCity: string;
  selectedRecord: ShipmentRecord | null;
  userLocation: { lat: number; lng: number; label: string } | null;
  drawerOpen?: boolean;
  mobileSheetExpanded?: boolean;
  onPickOriginHub: (originUnlocode: string) => void;
  onPickDestinationCity: (city: string) => void;
}

const INDONESIA_BOUNDS: [[number, number], [number, number]] = [
  [94.6, -11.3],
  [141.3, 6.3],
];

interface MarkerEntry {
  marker: maplibregl.Marker;
  button: HTMLButtonElement;
  hub: HubNode;
}

interface ProjectedOverlay {
  originPt: { x: number; y: number };
  destPt: { x: number; y: number };
  midPt: { x: number; y: number };
  originOffset: { x: number; y: number };
  destOffset: { x: number; y: number };
  showMidStamp: boolean;
  originCity: string;
  destCity: string;
  originCode: string;
  destCode: string;
  distanceKm: number;
  modeColor: string;
  modeLabel: string;
}

interface HoverTipState {
  x: number;
  y: number;
  title: string;
  code?: string;
  subtitle: string;
}

function getResponsivePadding(
  drawerOpen: boolean,
  mobileSheetExpanded: boolean,
  forActiveRoute = false,
) {
  if (typeof window === 'undefined') {
    return forActiveRoute
      ? { left: 520, top: 88, right: 120, bottom: 92 }
      : { left: 452, top: 44, right: 36, bottom: 52 };
  }
  const w = window.innerWidth;
  if (w >= 1024) {
    return {
      left: forActiveRoute ? 520 : 452,
      top: forActiveRoute ? 92 : 48,
      right: drawerOpen ? (forActiveRoute ? 430 : 392) : forActiveRoute ? 124 : 44,
      bottom: forActiveRoute ? 96 : 56,
    };
  }
  if (w >= 640) {
    return {
      left: forActiveRoute ? 488 : 440,
      top: forActiveRoute ? 84 : 48,
      right: forActiveRoute ? 88 : 28,
      bottom: forActiveRoute ? 88 : 56,
    };
  }
  return {
    left: forActiveRoute ? 56 : 20,
    top: forActiveRoute ? 120 : 84,
    right: forActiveRoute ? 56 : 20,
    bottom: mobileSheetExpanded ? 260 : forActiveRoute ? 168 : 148,
  };
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function renderMarkerInnerHtml(
  hub: HubNode,
  isSelectedOrigin: boolean,
  isSelectedDest: boolean,
): string {
  if (hub.kind === 'origin') {
    const active = isSelectedOrigin;
    const ringBg = active ? 'rgba(196,77,41,0.22)' : 'rgba(24,49,83,0.16)';
    const coreBg = active ? '#c44d29' : '#183153';
    const size = active ? 20 : 16;
    return `
      <span style="position:relative;display:flex;align-items:center;justify-content:center;width:36px;height:36px;">
        <span style="position:absolute;width:${size + 10}px;height:${size + 10}px;border-radius:9999px;background:${ringBg};border:1.5px solid ${active ? '#c44d29' : 'rgba(24,49,83,0.42)'};"></span>
        <span style="position:relative;display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:${coreBg};border:2.5px solid #ffffff;box-shadow:0 3px 10px rgba(24,49,83,0.36);">
          <span style="width:5px;height:5px;border-radius:9999px;background:#ffffff;"></span>
        </span>
      </span>
    `;
  }

  if (hub.kind === 'airport') {
    const bg = isSelectedDest ? '#c44d29' : '#9e670b';
    const size = isSelectedDest ? 20 : 15;
    return `
      <span style="position:relative;display:flex;align-items:center;justify-content:center;width:34px;height:34px;">
        <span style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:2px solid #ffffff;box-shadow:0 0 0 1px rgba(24,49,83,0.38), 0 2px 7px rgba(24,49,83,0.28);">
          <svg viewBox="0 0 16 16" width="${isSelectedDest ? 11 : 9}" height="${isSelectedDest ? 11 : 9}" fill="#ffffff" aria-hidden="true">
            <path d="M8 1.5l1.5 4.8 4.5 1.4v1.5L9.5 8.3 9 12.2l1.8 1.1v1.2L8 13.7l-2.8.8v-1.2L7 12.2l-.5-3.9L2 9.2V7.7l4.5-1.4L8 1.5z"/>
          </svg>
        </span>
      </span>
    `;
  }

  // Seaport — rotated diamond cartographic beacon
  const bg = isSelectedDest ? '#c44d29' : '#0e7490';
  const size = isSelectedDest ? 16 : 12;
  return `
    <span style="position:relative;display:flex;align-items:center;justify-content:center;width:34px;height:34px;">
      <span style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;transform:rotate(45deg);border-radius:3px;background:${bg};border:2px solid #ffffff;box-shadow:0 2px 7px rgba(24,49,83,0.3);">
        ${isSelectedDest ? '<span style="width:4px;height:4px;border-radius:9999px;background:#ffffff;"></span>' : ''}
      </span>
    </span>
  `;
}

export default function NusantaraVectorMap({
  selectedOriginCode,
  selectedDestinationCity,
  selectedRecord,
  userLocation,
  drawerOpen = false,
  mobileSheetExpanded = false,
  onPickOriginHub,
  onPickDestinationCity,
}: NusantaraVectorMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const airLayerRef = useRef<AirArcWebGLLayer | null>(null);
  const markersRef = useRef<Map<string, MarkerEntry>>(new Map());
  const markerOrderRef = useRef<HTMLButtonElement[]>([]);
  const activeMarkerIdxRef = useRef<number>(0);
  const gpsMarkerRef = useRef<maplibregl.Marker | null>(null);
  const mobileControlsRef = useRef<HTMLDivElement | null>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null);
  const hasSyncedInitialRouteRef = useRef(false);
  const lastGeoRouteKeyRef = useRef<string>('');
  const activeRouteRef = useRef<{
    route: RoutePathResult;
    originCity: string;
    destCity: string;
    originCode: string;
    destCode: string;
    modeColor: string;
    modeLabel: string;
  } | null>(null);

  const [is3D, setIs3D] = useState(true);
  const [showNetwork, setShowNetwork] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const [hoverTip, setHoverTip] = useState<HoverTipState | null>(null);
  const [overlay, setOverlay] = useState<ProjectedOverlay | null>(null);

  const closeMobileControls = useCallback((restoreFocus: boolean) => {
    setMobileControlsOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => {
        mobileTriggerRef.current?.focus();
      });
    }
  }, []);

  useEffect(() => {
    if (!mobileControlsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMobileControls(true);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (
        mobileControlsRef.current &&
        !mobileControlsRef.current.contains(e.target as Node)
      ) {
        closeMobileControls(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [mobileControlsOpen, closeMobileControls]);

  const callbacksRef = useRef({ onPickOriginHub, onPickDestinationCity });
  callbacksRef.current = { onPickOriginHub, onPickDestinationCity };

  const layoutStateRef = useRef({ drawerOpen, mobileSheetExpanded });
  layoutStateRef.current = { drawerOpen, mobileSheetExpanded };

  const updateProjectedOverlay = useCallback(() => {
    const map = mapRef.current;
    const active = activeRouteRef.current;
    if (!map || !active) {
      setOverlay(null);
      return;
    }

    const coords = active.route.coordinates;
    if (coords.length < 2) {
      setOverlay(null);
      return;
    }

    const startLngLat = coords[0];
    const endLngLat = coords[coords.length - 1];
    const midLngLat = active.route.midpoint;

    const originPt = map.project(startLngLat);
    const destPt = map.project(endLngLat);
    const midProj = map.project(midLngLat);

    const dx = destPt.x - originPt.x;
    const dy = destPt.y - originPt.y;
    const screenDist = Math.hypot(dx, dy);

    // Smart clearance placement so endpoint pills never collide with their own or nearby hub pins
    const isSmPlus = typeof window !== 'undefined' && window.innerWidth >= 640;
    const vw = map.getCanvas().clientWidth || 1440;
    const vh = map.getCanvas().clientHeight || 900;
    const safeMinX = isSmPlus ? 448 + 64 : 68;
    const safeMaxX = vw - (layoutStateRef.current.drawerOpen && vw >= 1024 ? 412 + 64 : 74);
    const safeMinY = isSmPlus ? 24 : 96;
    const safeMaxY = vh - (isSmPlus ? 64 : 158);

    const clamp = (v: number, lo: number, hi: number) =>
      hi > lo ? Math.max(lo, Math.min(hi, v)) : v;

    const projectedPins = HUB_NODES.map((h) => map.project([h.lng, h.lat]));

    const pickClearOffset = (
      anchor: { x: number; y: number },
      preferAbove: boolean,
      pillHalfW: number,
      pillHalfH: number,
    ) => {
      const distY = isSmPlus ? 32 : 38;
      const distX = isSmPlus ? 22 : 30;
      const candidates = preferAbove
        ? [
            { x: 0, y: -distY },
            { x: -distX, y: -distY },
            { x: distX, y: -distY },
            { x: 0, y: distY },
            { x: -distX, y: distY },
            { x: distX, y: distY },
            { x: 0, y: -(distY + 18) },
            { x: 0, y: distY + 18 },
          ]
        : [
            { x: 0, y: distY },
            { x: distX, y: distY },
            { x: -distX, y: distY },
            { x: 0, y: -distY },
            { x: distX, y: -distY },
            { x: -distX, y: -distY },
            { x: 0, y: distY + 18 },
            { x: 0, y: -(distY + 18) },
          ];

      let bestOffset = { x: 0, y: preferAbove ? -distY : distY };
      let bestScore = -Infinity;

      for (const cand of candidates) {
        const cx = clamp(anchor.x + cand.x, safeMinX, safeMaxX);
        const cy = clamp(anchor.y + cand.y, safeMinY, safeMaxY);
        let minClearance = Infinity;
        let overlapCount = 0;

        for (const pin of projectedPins) {
          const pinRadius = 11;
          const dxBox = Math.max(0, Math.abs(pin.x - cx) - pillHalfW);
          const dyBox = Math.max(0, Math.abs(pin.y - cy) - pillHalfH);
          const edgeDist = Math.hypot(dxBox, dyBox) - pinRadius;
          if (edgeDist < 0) overlapCount += 1;
          if (edgeDist < minClearance) minClearance = edgeDist;
        }

        const driftPenalty = Math.hypot(cx - (anchor.x + cand.x), cy - (anchor.y + cand.y)) * 0.25;
        const score = minClearance - overlapCount * 40 - driftPenalty;
        if (score > bestScore) {
          bestScore = score;
          bestOffset = { x: cx - anchor.x, y: cy - anchor.y };
        }
      }
      return bestOffset;
    };

    const originAbove = dy >= 0;
    const originOffset = pickClearOffset(originPt, originAbove, 56, 14);
    const destOffset = pickClearOffset(destPt, !originAbove, 62, 14);

    // Elevate air midpoint pill vertically when pitched in 2.5D/3D so it sits cleanly near arc apex
    const pitchRad = (map.getPitch() * Math.PI) / 180;
    const apexLiftPx =
      active.route.category === 'air'
        ? Math.min(54, Math.max(12, Math.sin(pitchRad) * (screenDist * 0.16)))
        : 0;

    setOverlay({
      originPt: { x: originPt.x, y: originPt.y },
      destPt: { x: destPt.x, y: destPt.y },
      midPt: { x: midProj.x, y: midProj.y - apexLiftPx },
      originOffset,
      destOffset,
      showMidStamp: isSmPlus && screenDist >= 155,
      originCity: active.originCity,
      destCity: active.destCity,
      originCode: active.originCode,
      destCode: active.destCode,
      distanceKm: active.route.distanceKm,
      modeColor: active.modeColor,
      modeLabel: active.modeLabel,
    });
  }, []);

  const fitNusantara = useCallback(
    (animate = true) => {
      const map = mapRef.current;
      if (!map) return;
      const reduced = prefersReducedMotion();
      const pad = getResponsivePadding(
        layoutStateRef.current.drawerOpen,
        layoutStateRef.current.mobileSheetExpanded,
      );
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
      map.fitBounds(INDONESIA_BOUNDS, {
        padding: pad,
        pitch: is3D ? (isMobile ? 22 : 36) : 0,
        bearing: is3D ? (isMobile ? 0 : -3) : 0,
        duration: animate && !reduced ? 700 : 0,
        maxZoom: 5.8,
      });
    },
    [is3D],
  );

  const initialPropsRef = useRef({
    selectedOriginCode,
    selectedDestinationCity,
    selectedRecord,
  });

  // 1. Initialize MapLibre GL JS once with Pos Nusantara Daylight Vector Style + 3D Air Arc Layer
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;

    // Pre-compute initial active route & camera bounds so Frame 0 renders complete on deep links too
    const initOrigin = initialPropsRef.current.selectedRecord
      ? getOriginHubByCode(initialPropsRef.current.selectedRecord.originUnlocode)
      : initialPropsRef.current.selectedOriginCode
        ? getOriginHubByCode(initialPropsRef.current.selectedOriginCode)
        : null;
    const initDest = initialPropsRef.current.selectedRecord
      ? (getHubById(initialPropsRef.current.selectedRecord.destinationHubId) ?? null)
      : initialPropsRef.current.selectedDestinationCity
        ? (HUB_NODES.find(
            (h) =>
              h.city.toLowerCase() ===
              initialPropsRef.current.selectedDestinationCity.trim().toLowerCase(),
          ) ?? null)
        : null;

    const hasInitRoute = Boolean(initOrigin && initDest);
    const initPad = getResponsivePadding(
      layoutStateRef.current.drawerOpen,
      layoutStateRef.current.mobileSheetExpanded,
      hasInitRoute,
    );

    let initialRouteGeo: GeoJSON.FeatureCollection<GeoJSON.LineString> | undefined;
    let initialBounds: maplibregl.LngLatBoundsLike = INDONESIA_BOUNDS;
    let initialPitch = isMobile ? 22 : 36;
    let initialMaxZoom = 5.8;

    if (initOrigin && initDest) {
      const rec = initialPropsRef.current.selectedRecord;
      const modeStyle = rec
        ? getModePalette(rec.transportMode)
        : { color: '#0e7490', labelShort: 'Koridor' };
      const initRoute = buildModeAwareRoute(initOrigin, initDest, rec?.transportMode ?? null);
      const isAir = initRoute.category === 'air';
      initialPitch = isAir ? (isMobile ? 32 : 44) : isMobile ? 24 : 36;
      initialMaxZoom = 7.1;
      lastGeoRouteKeyRef.current = `${initOrigin.originUnlocode}|${initDest.id}|${rec?.transportMode ?? 'none'}`;

      const b = new maplibregl.LngLatBounds();
      for (const pt of initRoute.coordinates) b.extend(pt);
      initialBounds = b;

      initialRouteGeo = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: isAir
              ? {
                  color: '#183153',
                  casingColor: 'rgba(24, 49, 83, 0.16)',
                  casingWidth: 6,
                  casingBlur: 4,
                  casingOpacity: 0.7,
                  baseWidth: 2,
                  baseOpacity: 0.22,
                  flowWidth: 0,
                  flowOpacity: 0,
                }
              : {
                  color: modeStyle.color,
                  casingColor: '#ffffff',
                  casingWidth: 8.5,
                  casingBlur: 0.6,
                  casingOpacity: 0.92,
                  baseWidth: 4.2,
                  baseOpacity: 0.42,
                  flowWidth: 3.4,
                  flowOpacity: 0.96,
                },
            geometry: {
              type: 'LineString',
              coordinates: initRoute.coordinates,
            },
          },
        ],
      };
    }

    const style = createPosNusantaraStyle(initialRouteGeo);

    const map = new maplibregl.Map({
      container,
      style,
      bounds: initialBounds,
      fitBoundsOptions: {
        padding: initPad,
        maxZoom: initialMaxZoom,
      },
      minZoom: 3.3,
      maxZoom: 13.5,
      pitch: initialPitch,
      bearing: isMobile ? 0 : -3,
      maxPitch: 55,
      attributionControl: false,
      canvasContextAttributes: {
        antialias: true,
        preserveDrawingBuffer: true,
        failIfMajorPerformanceCaveat: false,
      },
    });

    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: 'Pos Nusantara Chart · Natural Earth · OpenFreeMap',
      }),
      'bottom-right',
    );

    const airLayer = new AirArcWebGLLayer();
    airLayerRef.current = airLayer;

    // Mount all 27 accessible hub markers immediately with roving tabindex (1 tab stop for all pins)
    const markerMap = new Map<string, MarkerEntry>();
    const orderedButtons: HTMLButtonElement[] = [];
    const initDestLower = initialPropsRef.current.selectedDestinationCity.trim().toLowerCase();

    const setRovingActive = (nextIndex: number, shouldFocus: boolean) => {
      const total = orderedButtons.length;
      if (total === 0) return;
      const wrapped = ((nextIndex % total) + total) % total;
      orderedButtons.forEach((b, idx) => {
        b.tabIndex = idx === wrapped ? 0 : -1;
      });
      activeMarkerIdxRef.current = wrapped;
      if (shouldFocus) {
        orderedButtons[wrapped]?.focus();
      }
    };

    HUB_NODES.forEach((hub, hubIndex) => {
      const isSelectedOrigin = Boolean(
        hub.kind === 'origin' &&
          hub.originUnlocode &&
          hub.originUnlocode === initialPropsRef.current.selectedOriginCode,
      );
      const isSelectedDest =
        hub.kind !== 'origin' && initDestLower !== '' && hub.city.toLowerCase() === initDestLower;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nc-vector-marker';
      btn.tabIndex = hubIndex === 0 ? 0 : -1;
      btn.style.cssText =
        'display:flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;margin:0;border:none;background:transparent;cursor:pointer;outline-offset:2px;';
      btn.style.zIndex =
        isSelectedOrigin || isSelectedDest ? '12' : hub.kind === 'origin' ? '6' : '2';

      const kindText =
        hub.kind === 'origin'
          ? `Hub Asal ${hub.originUnlocode}`
          : hub.kind === 'airport'
            ? 'Bandara Tujuan'
            : 'Pelabuhan Tujuan';
      btn.setAttribute('aria-label', `Pilih ${kindText}: ${hub.city} — ${hub.hubName}`);
      btn.setAttribute('aria-pressed', isSelectedOrigin || isSelectedDest ? 'true' : 'false');
      btn.innerHTML = renderMarkerInnerHtml(hub, isSelectedOrigin, isSelectedDest);

      const showTip = () => {
        const pt = map.project([hub.lng, hub.lat]);
        setHoverTip({
          x: pt.x,
          y: pt.y,
          title: hub.city,
          code: hub.originUnlocode ?? hub.id.replace('HUB-', ''),
          subtitle:
            hub.kind === 'origin'
              ? `${hub.hubName} · Hub Asal`
              : `${hub.hubName} · Klik untuk tujuan`,
        });
      };
      const hideTip = () => setHoverTip(null);

      btn.addEventListener('mouseenter', showTip);
      btn.addEventListener('focus', () => {
        setRovingActive(hubIndex, false);
        showTip();
      });
      btn.addEventListener('mouseleave', hideTip);
      btn.addEventListener('blur', hideTip);
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          setRovingActive(hubIndex + 1, true);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          setRovingActive(hubIndex - 1, true);
        } else if (e.key === 'Home') {
          e.preventDefault();
          setRovingActive(0, true);
        } else if (e.key === 'End') {
          e.preventDefault();
          setRovingActive(orderedButtons.length - 1, true);
        }
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        setRovingActive(hubIndex, false);
        if (hub.kind === 'origin' && hub.originUnlocode) {
          callbacksRef.current.onPickOriginHub(hub.originUnlocode);
        } else {
          callbacksRef.current.onPickDestinationCity(hub.city);
        }
      });

      const marker = new maplibregl.Marker({
        element: btn,
        anchor: 'center',
      })
        .setLngLat([hub.lng, hub.lat])
        .addTo(map);

      // Re-apply accessible name & roving tabIndex after MapLibre Marker.addTo() (which sets generic "Map marker")
      btn.setAttribute('aria-label', `Pilih ${kindText}: ${hub.city} — ${hub.hubName}`);
      btn.tabIndex = hubIndex === 0 ? 0 : -1;

      orderedButtons.push(btn);
      markerMap.set(hub.id, { marker, button: btn, hub });
    });
    markersRef.current = markerMap;
    markerOrderRef.current = orderedButtons;
    activeMarkerIdxRef.current = 0;

    const onStyleReady = () => {
      if (!map.getLayer(airLayer.id)) {
        map.addLayer(airLayer, 'hub-city-labels');
      }
      setMapReady(true);
    };

    map.on('style.load', onStyleReady);
    map.on('load', () => {
      onStyleReady();
      // Progressively enrich zoomed-in views with OpenFreeMap inland vector details (non-blocking)
      attachProgressiveVectorDetail(map);
    });

    map.on('move', updateProjectedOverlay);
    map.on('zoom', updateProjectedOverlay);
    map.on('pitch', updateProjectedOverlay);
    map.on('rotate', updateProjectedOverlay);

    mapRef.current = map;

    return () => {
      for (const entry of markersRef.current.values()) {
        entry.marker.remove();
      }
      markersRef.current.clear();
      markerOrderRef.current = [];
      gpsMarkerRef.current?.remove();
      gpsMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
      airLayerRef.current = null;
      hasSyncedInitialRouteRef.current = false;
      lastGeoRouteKeyRef.current = '';
      setMapReady(false);
    };
  }, [updateProjectedOverlay]);

  // 2. Update 27 hub markers IN PLACE when selection changes (zero DOM teardown)
  useEffect(() => {
    if (!mapReady) return;
    const destLower = selectedDestinationCity.trim().toLowerCase();

    for (const { button, hub } of markersRef.current.values()) {
      const isSelectedOrigin = Boolean(
        hub.kind === 'origin' && hub.originUnlocode && hub.originUnlocode === selectedOriginCode,
      );
      const isSelectedDest =
        hub.kind !== 'origin' && destLower !== '' && hub.city.toLowerCase() === destLower;

      const active = isSelectedOrigin || isSelectedDest;
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
      button.style.zIndex = active ? '12' : hub.kind === 'origin' ? '6' : '2';
      button.innerHTML = renderMarkerInnerHtml(hub, isSelectedOrigin, isSelectedDest);
    }
  }, [mapReady, selectedOriginCode, selectedDestinationCity]);

  // 3. Toggle background Freight Network backbone layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (map.getLayer('network-routes-line')) {
      map.setLayoutProperty('network-routes-line', 'visibility', showNetwork ? 'visible' : 'none');
    }
  }, [mapReady, showNetwork]);

  // 4. Sync 2D / 3D Perspective Pitch toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const reduced = prefersReducedMotion();
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
    map.easeTo({
      pitch: is3D ? (isMobile ? 24 : 38) : 0,
      bearing: is3D ? (isMobile ? 0 : -3) : 0,
      duration: reduced ? 0 : 520,
    });
  }, [mapReady, is3D]);

  // 5. Render Active Route Corridor (Sea/Land/Multimodal surface OR 3D WebGL Air Arc), GPS feeder & camera framing
  useEffect(() => {
    const map = mapRef.current;
    const airLayer = airLayerRef.current;
    if (!map || !mapReady) return;

    const routeSource = map.getSource('active-route') as GeoJSONSource | undefined;
    const gpsSource = map.getSource('gps-feeder') as GeoJSONSource | undefined;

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

    // Manage User GPS marker + dashed feeder
    gpsMarkerRef.current?.remove();
    gpsMarkerRef.current = null;

    const bounds = new maplibregl.LngLatBounds();
    let pointCount = 0;

    if (userLocation) {
      const gpsEl = document.createElement('div');
      gpsEl.setAttribute('aria-label', `Lokasi GPS Anda: ${userLocation.label}`);
      gpsEl.innerHTML = `
        <div style="position:relative;width:24px;height:24px;display:flex;align-items:center;justify-content:center;">
          <span style="position:absolute;width:24px;height:24px;border-radius:9999px;background:rgba(24,49,83,0.18);border:1.5px solid rgba(24,49,83,0.5);"></span>
          <span style="position:relative;width:10px;height:10px;border-radius:9999px;background:#183153;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.25);"></span>
        </div>
      `;
      gpsMarkerRef.current = new maplibregl.Marker({ element: gpsEl, anchor: 'center' })
        .setLngLat([userLocation.lng, userLocation.lat])
        .addTo(map);
      bounds.extend([userLocation.lng, userLocation.lat]);
      pointCount++;

      if (originHub && gpsSource) {
        gpsSource.setData({
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              properties: {},
              geometry: {
                type: 'LineString',
                coordinates: [
                  [userLocation.lng, userLocation.lat],
                  [originHub.lng, originHub.lat],
                ],
              },
            },
          ],
        });
      }
    } else if (gpsSource) {
      gpsSource.setData(EMPTY_LINE_COLLECTION);
    }

    const reduced = prefersReducedMotion();

    if (originHub && destHub && routeSource) {
      const modeStyle = selectedRecord
        ? getModePalette(selectedRecord.transportMode)
        : { color: '#0e7490', labelShort: 'Koridor' };

      const route = buildModeAwareRoute(
        originHub,
        destHub,
        selectedRecord?.transportMode ?? null,
      );

      const routeKey = `${originHub.originUnlocode}|${destHub.id}|${selectedRecord?.transportMode ?? 'none'}`;
      const needsSourceUpdate = lastGeoRouteKeyRef.current !== routeKey;
      lastGeoRouteKeyRef.current = routeKey;

      if (route.category === 'air') {
        if (needsSourceUpdate) {
          // Surface layer becomes a soft dark ground shadow directly beneath the 3D elevated flight arc
          routeSource.setData({
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                properties: {
                  color: '#183153',
                  casingColor: 'rgba(24, 49, 83, 0.16)',
                  casingWidth: 6,
                  casingBlur: 4,
                  casingOpacity: 0.7,
                  baseWidth: 2,
                  baseOpacity: 0.22,
                  flowWidth: 0,
                  flowOpacity: 0,
                },
                geometry: {
                  type: 'LineString',
                  coordinates: route.coordinates,
                },
              },
            ],
          });
        }

        // Elevate true 3D WebGL parabolic flight arc in Z-space
        airLayer?.setArc({
          points: route.elevatedPoints,
          colorRgb: [0.573, 0.361, 0.031], // #925c08 Amber Ochre
          highlightRgb: [0.855, 0.62, 0.165], // #da9e2a sunlit apex
          widthPx: 6.4,
          reducedMotion: reduced,
        });
      } else {
        // Render sea/land/multimodal surface corridor via GPU WebGL ribbon for Frame-0 instant crispness & smooth pulse
        const surfaceRgb: [number, number, number] =
          route.category === 'land'
            ? [0.122, 0.478, 0.298] // #1f7a4c Highland Pine
            : route.category === 'multimodal'
              ? [0.427, 0.157, 0.851] // #6d28d9 Strait Violet
              : [0.055, 0.455, 0.565]; // #0e7490 Java Sea Teal
        const highlightRgb: [number, number, number] =
          route.category === 'land'
            ? [0.22, 0.64, 0.42]
            : route.category === 'multimodal'
              ? [0.58, 0.35, 0.94]
              : [0.12, 0.62, 0.74];

        airLayer?.setArc({
          points: route.coordinates.map(([lng, lat]) => [lng, lat, 0] as [number, number, number]),
          colorRgb: surfaceRgb,
          highlightRgb,
          widthPx: 6.8,
          reducedMotion: reduced,
        });

        if (needsSourceUpdate) {
          routeSource.setData(EMPTY_LINE_COLLECTION);
        }
      }

      for (const pt of route.coordinates) {
        bounds.extend(pt);
        pointCount++;
      }

      activeRouteRef.current = {
        route,
        originCity: originHub.originCity,
        destCity: destHub.city,
        originCode: originHub.originUnlocode,
        destCode: destHub.id.replace('HUB-', ''),
        modeColor: modeStyle.color,
        modeLabel: modeStyle.labelShort,
      };

      const pad = getResponsivePadding(
        layoutStateRef.current.drawerOpen,
        layoutStateRef.current.mobileSheetExpanded,
        true,
      );
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;

      // Tilt slightly steeper when showing 3D air arc so the parabolic altitude reads immediately
      const targetPitch = is3D
        ? route.category === 'air'
          ? isMobile
            ? 32
            : 44
          : isMobile
            ? 24
            : 36
        : 0;

      // First mount already framed via constructor bounds — skip redundant camera jump so tiles don't flash
      const isInitialCameraSync = !hasSyncedInitialRouteRef.current;
      hasSyncedInitialRouteRef.current = true;

      if (!isInitialCameraSync) {
        map.fitBounds(bounds, {
          padding: pad,
          pitch: targetPitch,
          bearing: is3D ? (isMobile ? 0 : -3) : 0,
          maxZoom: 7.1,
          duration: reduced ? 0 : 720,
        });
      }

      // Sync projected pills immediately
      updateProjectedOverlay();
      requestAnimationFrame(updateProjectedOverlay);
    } else {
      airLayer?.setArc(null);
      if (lastGeoRouteKeyRef.current !== '') {
        routeSource?.setData(EMPTY_LINE_COLLECTION);
        lastGeoRouteKeyRef.current = '';
      }
      activeRouteRef.current = null;
      setOverlay(null);

      const isInitialCameraSync = !hasSyncedInitialRouteRef.current;
      hasSyncedInitialRouteRef.current = true;

      if (originHub) {
        bounds.extend([originHub.lng, originHub.lat]);
        pointCount++;
      } else if (destHub) {
        bounds.extend([destHub.lng, destHub.lat]);
        pointCount++;
      }

      if (pointCount === 1 && !selectedDestinationCity && originHub) {
        map.flyTo({
          center: [originHub.lng, originHub.lat],
          zoom: 5.8,
          duration: isInitialCameraSync || reduced ? 0 : 620,
        });
      } else if (!originHub && !destHub && !isInitialCameraSync) {
        fitNusantara(true);
      }
    }
  }, [
    mapReady,
    selectedOriginCode,
    selectedDestinationCity,
    selectedRecord,
    userLocation,
    is3D,
    fitNusantara,
    updateProjectedOverlay,
  ]);

  // Surface & 3D routes animate directly inside the GPU shader (AirArcWebGLLayer), respecting prefers-reduced-motion.

  const handleZoomIn = () => {
    mapRef.current?.zoomIn({ duration: prefersReducedMotion() ? 0 : 240 });
  };

  const handleZoomOut = () => {
    mapRef.current?.zoomOut({ duration: prefersReducedMotion() ? 0 : 240 });
  };

  const toolbarRightClass = useMemo(
    () => (drawerOpen ? 'right-3 lg:right-[412px]' : 'right-3 sm:right-4'),
    [drawerOpen],
  );

  return (
    <div
      id="interactive-map-region"
      className="relative isolate z-0 h-full w-full overflow-hidden bg-[#dce8ee]"
    >
      {/* MapLibre WebGL Canvas */}
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label="Peta vektor interaktif jaringan kargo Indonesia"
      />

      {/* Lightweight WebGL Map Loading Cue (F17) */}
      {!mapReady && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute left-1/2 top-20 z-20 -translate-x-1/2 rounded-full border border-slate-200 bg-white/95 px-3.5 py-1.5 text-xs font-medium text-[#183153] shadow-sm backdrop-blur-sm sm:top-6"
        >
          Memuat peta...
        </div>
      )}

      {/* Projected Route Overlay: Bearing-Aware Endpoint Pills & Smart Midpoint Corridor Stamp */}
      {overlay && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden="true">
          {/* Origin Pill (CSS centered + bearing-aware offset) */}
          <div
            data-testid="map-origin-pill"
            style={{
              left: `${overlay.originPt.x + overlay.originOffset.x}px`,
              top: `${overlay.originPt.y + overlay.originOffset.y}px`,
              transform: 'translate(-50%, -50%)',
            }}
            className="absolute inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#183153] px-2 py-1 text-xs font-semibold text-white shadow-[0_4px_14px_rgba(24,49,83,0.28)]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#f4b084]" />
            <span>Asal: {overlay.originCity}</span>
          </div>

          {/* Destination Pill (CSS centered + opposite bearing-aware offset) */}
          <div
            data-testid="map-dest-pill"
            style={{
              left: `${overlay.destPt.x + overlay.destOffset.x}px`,
              top: `${overlay.destPt.y + overlay.destOffset.y}px`,
              transform: 'translate(-50%, -50%)',
            }}
            className="absolute inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#c44d29] px-2 py-1 text-xs font-semibold text-white shadow-[0_4px_14px_rgba(196,77,41,0.3)]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            <span>Tujuan: {overlay.destCity}</span>
          </div>

          {/* Midpoint Corridor Stamp (hidden on mobile < 640px & short routes to prevent pin collisions) */}
          {overlay.showMidStamp && (
            <div
              data-testid="map-midpoint-stamp"
              style={{
                left: `${overlay.midPt.x}px`,
                top: `${overlay.midPt.y}px`,
                transform: 'translate(-50%, -50%)',
              }}
              className="hidden sm:inline-flex absolute items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white/95 px-2.5 py-1.5 font-mono text-xs font-bold text-[#183153] shadow-[0_6px_18px_rgba(15,23,42,0.14)] backdrop-blur-sm"
            >
              <span className="text-[#b34220]">{overlay.originCode}</span>
              <span className="text-slate-500">→</span>
              <span>{overlay.destCode}</span>
              <span className="h-3 w-px bg-slate-200" />
              <span style={{ color: overlay.modeColor }} className="tabular-nums">
                {overlay.distanceKm.toLocaleString('id-ID')} km
              </span>
            </div>
          )}
        </div>
      )}

      {/* Hover / Focus Tooltip for Hub Markers */}
      {hoverTip && (
        <div
          role="tooltip"
          style={{
            left: `${hoverTip.x}px`,
            top: `${Math.max(12, hoverTip.y - 24)}px`,
            transform: 'translate(-50%, -100%)',
          }}
          className="pointer-events-none absolute z-20 max-w-[240px] rounded-lg border border-slate-200 bg-white/98 px-2.5 py-1.5 text-[#182534] shadow-[0_8px_20px_rgba(15,23,42,0.16)] backdrop-blur-sm"
        >
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#183153]">
            <span>{hoverTip.title}</span>
            {hoverTip.code && (
              <span className="font-mono text-xs font-semibold text-[#b34220]">
                {hoverTip.code}
              </span>
            )}
          </div>
          <div className="mt-0.5 text-xs leading-snug text-slate-600">{hoverTip.subtitle}</div>
        </div>
      )}

      {/* DESKTOP / TABLET (sm+) Floating Light SaaS Map Toolbar */}
      <div
        role="toolbar"
        aria-label="Kontrol tampilan peta"
        className={`hidden sm:flex absolute top-4 z-20 flex-col gap-2 transition-[right] duration-200 ${toolbarRightClass}`}
      >
        <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white/95 shadow-[0_4px_16px_rgba(15,23,42,0.1)] backdrop-blur-md">
          <button
            type="button"
            onClick={() => setIs3D((v) => !v)}
            aria-pressed={is3D}
            aria-label={is3D ? 'Ubah ke tampilan peta 2D datar' : 'Aktifkan perspektif 2.5D / 3D'}
            title={is3D ? 'Perspektif 2.5D Aktif (klik untuk 2D)' : 'Tampilan 2D (klik untuk 2.5D)'}
            className={`flex h-9 items-center justify-center gap-1.5 border-b border-slate-100 px-3 text-xs font-semibold transition ${
              is3D
                ? 'bg-[#183153]/10 text-[#183153]'
                : 'bg-transparent text-slate-600 hover:bg-slate-50 hover:text-[#183153]'
            }`}
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-mono">{is3D ? '3D' : '2D'}</span>
            {is3D && <span className="h-1.5 w-1.5 rounded-full bg-[#c44d29]" aria-hidden="true" />}
          </button>

          <button
            type="button"
            onClick={() => setShowNetwork((v) => !v)}
            aria-pressed={showNetwork}
            aria-label={
              showNetwork
                ? 'Sembunyikan jaringan rute nasional'
                : 'Tampilkan jaringan rute nasional'
            }
            title="Tampilkan / sembunyikan jaringan rute nasional"
            className={`flex h-9 items-center justify-center gap-1.5 border-b border-slate-100 px-3 text-xs font-semibold transition ${
              showNetwork
                ? 'bg-[#183153]/10 text-[#183153]'
                : 'bg-transparent text-slate-600 hover:bg-slate-50 hover:text-[#183153]'
            }`}
          >
            <RouteIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Jaringan</span>
          </button>

          <button
            type="button"
            onClick={() => fitNusantara(true)}
            aria-label="Tampilkan seluruh wilayah Indonesia"
            title="Fit Nusantara (Reset kamera)"
            className="flex h-9 items-center justify-center gap-1.5 bg-transparent px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-[#183153]"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Nusantara</span>
          </button>
        </div>

        {/* Zoom Stack */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white/95 shadow-[0_4px_16px_rgba(15,23,42,0.1)] backdrop-blur-md">
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Perbesar peta"
            title="Perbesar (+)"
            className="flex h-9 w-full min-w-[36px] items-center justify-center border-b border-slate-100 text-[#183153] transition hover:bg-slate-50 hover:text-[#b34220]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Perkecil peta"
            title="Perkecil (−)"
            className="flex h-9 w-full min-w-[36px] items-center justify-center text-[#183153] transition hover:bg-slate-50 hover:text-[#b34220]"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* MOBILE (< 640px) Single Labeled "Tampilan" Popover + 44x44px Zoom Controls (F9) */}
      <div
        ref={mobileControlsRef}
        className="absolute right-3 top-[78px] z-20 flex flex-col items-end gap-2 sm:hidden"
      >
        <button
          ref={mobileTriggerRef}
          type="button"
          onClick={() => setMobileControlsOpen((o) => !o)}
          aria-expanded={mobileControlsOpen}
          aria-haspopup="dialog"
          aria-label="Tampilan peta"
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold shadow-[0_4px_14px_rgba(15,23,42,0.12)] backdrop-blur-md transition ${
            mobileControlsOpen
              ? 'border-[#183153] bg-[#183153] text-white'
              : 'border-slate-200 bg-white/95 text-[#183153]'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span>Tampilan</span>
        </button>

        {mobileControlsOpen && (
          <div
            role="dialog"
            aria-label="Pengaturan tampilan peta"
            className="w-60 rounded-xl border border-slate-200 bg-white/98 p-3 text-xs text-[#182534] shadow-[0_12px_28px_rgba(15,23,42,0.16)] backdrop-blur-md"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="font-bold text-[#183153]">Tampilan Peta</span>
              <button
                type="button"
                onClick={() => closeMobileControls(true)}
                aria-label="Tutup pengaturan tampilan peta"
                className="flex h-11 w-11 -mr-2 -my-2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#182534]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-2 space-y-1.5">
              <button
                type="button"
                onClick={() => setIs3D((v) => !v)}
                aria-pressed={is3D}
                className={`flex min-h-[44px] w-full items-center justify-between rounded-lg border px-3 font-semibold transition ${
                  is3D
                    ? 'border-[#183153]/25 bg-[#183153]/8 text-[#183153]'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  Mode Perspektif
                </span>
                <span className="font-mono">{is3D ? '3D' : '2D'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowNetwork((v) => !v)}
                aria-pressed={showNetwork}
                className={`flex min-h-[44px] w-full items-center justify-between rounded-lg border px-3 font-semibold transition ${
                  showNetwork
                    ? 'border-[#183153]/25 bg-[#183153]/8 text-[#183153]'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <RouteIcon className="h-4 w-4" aria-hidden="true" />
                  Jaringan Rute
                </span>
                <span>{showNetwork ? 'Aktif' : 'Nonaktif'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  fitNusantara(true);
                  closeMobileControls(true);
                }}
                className="flex min-h-[44px] w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 font-semibold text-[#183153] hover:bg-slate-50"
              >
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
                Reset Nusantara
              </button>
            </div>

            <div className="mt-3 border-t border-slate-100 pt-2.5">
              <div className="mb-1.5 font-semibold text-[#183153]">Legenda Peta</div>
              <div className="grid grid-cols-2 gap-1.5 text-xs text-slate-600">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#183153] ring-2 ring-[#183153]/25" />
                  Hub Asal ({ORIGIN_HUBS.length})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rotate-45 rounded-[2px] bg-[#0e7490]" />
                  Pelabuhan
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#9e670b]" />
                  Bandara
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#c44d29]" />
                  Rute Aktif
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Mobile Zoom Stack (>= 44x44px tap targets) */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white/95 shadow-[0_4px_14px_rgba(15,23,42,0.12)] backdrop-blur-md">
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Perbesar peta"
            className="flex h-11 w-11 items-center justify-center border-b border-slate-100 text-[#183153] active:bg-slate-100"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Perkecil peta"
            className="flex h-11 w-11 items-center justify-center text-[#183153] active:bg-slate-100"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Desktop Legend (Bottom-Right, >= 1024px) */}
      <div
        className={`pointer-events-none absolute bottom-8 z-20 hidden items-center gap-3 rounded-lg border border-slate-200/90 bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-600 shadow-xs backdrop-blur-md transition-[right] duration-200 lg:flex ${toolbarRightClass}`}
      >
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#183153] ring-2 ring-[#183153]/25" />
          Hub Asal ({ORIGIN_HUBS.length})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rotate-45 rounded-[2px] bg-[#0e7490]" />
          Pelabuhan
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#9e670b] ring-1 ring-[#183153]/30" />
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
