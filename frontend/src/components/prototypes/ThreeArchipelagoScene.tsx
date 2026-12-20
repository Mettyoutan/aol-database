'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  HUB_NODES,
  ORIGIN_HUBS,
  getHubById,
  getModeColor,
  getOriginHubByCode,
  type HubNode,
  type ShipmentRecord,
} from '@/data/prototypeData';

interface ThreeArchipelagoSceneProps {
  shipments: ShipmentRecord[];
  selectedRecord: ShipmentRecord | null;
  onSelectHub: (hub: HubNode) => void;
  autoOrbit: boolean;
  cameraPreset: 'overview' | 'focus' | 'java';
  presetTrigger: number;
}

// Project Indonesia lat/lng (~95E..141E, ~6N..11S) into Three.js XZ plane
function geoToVec3(lat: number, lng: number, y = 0): THREE.Vector3 {
  const centerLng = 117.5;
  const centerLat = -2.2;
  const scale = 0.72;
  const x = (lng - centerLng) * scale;
  const z = -(lat - centerLat) * scale;
  return new THREE.Vector3(x, y, z);
}

// Simplified stylized polygon outlines [lng, lat] for major Indonesian islands
const ISLAND_POLYGONS: Array<{ name: string; color: number; height: number; coords: [number, number][] }> = [
  {
    name: 'Sumatra',
    color: 0x13384d,
    height: 0.42,
    coords: [
      [95.3, 5.5], [98.2, 4.1], [99.8, 2.7], [102.2, 1.3], [103.6, 0.2],
      [104.7, -1.7], [105.9, -3.5], [105.7, -5.8], [104.2, -5.6], [102.2, -3.9],
      [100.3, -1.2], [98.7, 1.4], [96.5, 3.6],
    ],
  },
  {
    name: 'Java',
    color: 0x184863,
    height: 0.52,
    coords: [
      [105.3, -6.4], [107.1, -6.0], [109.5, -6.7], [111.5, -6.7], [113.0, -7.2],
      [114.4, -7.8], [114.2, -8.6], [111.5, -8.3], [108.5, -7.8], [106.0, -7.0],
    ],
  },
  {
    name: 'Bali & Nusa Tenggara',
    color: 0x143e56,
    height: 0.34,
    coords: [
      [114.5, -8.2], [115.6, -8.3], [116.6, -8.5], [118.8, -8.6], [120.5, -8.7],
      [123.7, -10.1], [123.0, -10.4], [119.5, -9.5], [116.0, -8.9], [114.6, -8.7],
    ],
  },
  {
    name: 'Kalimantan',
    color: 0x123a4f,
    height: 0.45,
    coords: [
      [108.9, 1.2], [111.8, 1.4], [115.0, 2.8], [117.7, 4.1], [118.4, 1.2],
      [117.2, -1.2], [116.1, -3.6], [113.8, -3.4], [111.0, -3.0], [109.2, -1.1],
    ],
  },
  {
    name: 'Sulawesi',
    color: 0x16445c,
    height: 0.48,
    coords: [
      [119.3, -5.5], [120.4, -4.6], [121.8, -4.8], [122.9, -4.1], [121.6, -1.5],
      [123.5, 0.4], [125.2, 1.5], [124.2, 1.2], [121.4, 0.8], [119.8, 0.2],
      [119.6, -1.5], [118.8, -3.1],
    ],
  },
  {
    name: 'Maluku',
    color: 0x143d54,
    height: 0.32,
    coords: [
      [127.4, 1.5], [128.6, 0.6], [128.4, -1.2], [129.8, -3.2], [128.0, -3.8], [126.9, -2.5],
    ],
  },
  {
    name: 'Papua',
    color: 0x133c52,
    height: 0.56,
    coords: [
      [130.9, -0.8], [133.5, -1.2], [136.0, -2.3], [138.8, -2.2], [140.9, -2.6],
      [140.9, -8.5], [138.5, -7.8], [136.2, -5.2], [133.2, -3.5], [131.5, -2.1],
    ],
  },
];

export default function ThreeArchipelagoScene({
  shipments,
  selectedRecord,
  onSelectHub,
  autoOrbit,
  cameraPreset,
  presetTrigger,
}: ThreeArchipelagoSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoveredHub, setHoveredHub] = useState<{ hub: HubNode; x: number; y: number } | null>(null);

  // Refs for mutable scene state without re-creating WebGLRenderer
  const arcsGroupRef = useRef<THREE.Group | null>(null);
  const animatedPulsesRef = useRef<
    Array<{ mesh: THREE.Mesh; curve: THREE.QuadraticBezierCurve3; speed: number; t: number; isSelected: boolean }>
  >([]);
  const targetLookAtRef = useRef(new THREE.Vector3(0, 0, 0));
  const targetSphericalRef = useRef({ theta: 0.12, phi: 0.92, radius: 27 });
  const autoOrbitRef = useRef(autoOrbit);
  const onSelectHubRef = useRef(onSelectHub);

  autoOrbitRef.current = autoOrbit;
  onSelectHubRef.current = onSelectHub;

  // Initialize Three.js scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040b16);
    scene.fog = new THREE.FogExp2(0x040b16, 0.016);

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      200,
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // Lighting
    const ambient = new THREE.AmbientLight(0x7dd3fc, 0.75);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xe0f2fe, 1.3);
    dirLight.position.set(14, 24, 16);
    scene.add(dirLight);

    const rimLight = new THREE.PointLight(0x06b6d4, 2.2, 65);
    rimLight.position.set(-14, 10, -10);
    scene.add(rimLight);

    // Oceanic bathymetry grid
    const grid = new THREE.GridHelper(64, 48, 0x0e7490, 0x0b2239);
    grid.position.y = -0.05;
    const gridMat = grid.material as THREE.Material;
    gridMat.transparent = true;
    gridMat.opacity = 0.45;
    scene.add(grid);

    // Subtle glowing ocean plane
    const oceanGeo = new THREE.PlaneGeometry(90, 60);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x051224,
      roughness: 0.75,
      metalness: 0.25,
    });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -0.08;
    scene.add(ocean);

    // Build 3D extruded Indonesian islands
    const islandsGroup = new THREE.Group();
    for (const island of ISLAND_POLYGONS) {
      const shape = new THREE.Shape();
      island.coords.forEach(([lng, lat], idx) => {
        const v = geoToVec3(lat, lng, 0);
        // Shape lives in XY, rotated -PI/2 around X -> Y becomes -Z
        if (idx === 0) shape.moveTo(v.x, -v.z);
        else shape.lineTo(v.x, -v.z);
      });
      shape.closePath();

      const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
        depth: island.height,
        bevelEnabled: true,
        bevelThickness: 0.08,
        bevelSize: 0.08,
        bevelSegments: 2,
      });
      extrudeGeo.rotateX(-Math.PI / 2);

      const islandMat = new THREE.MeshStandardMaterial({
        color: island.color,
        roughness: 0.55,
        metalness: 0.3,
        emissive: new THREE.Color(0x072638),
        emissiveIntensity: 0.55,
      });
      const mesh = new THREE.Mesh(extrudeGeo, islandMat);
      islandsGroup.add(mesh);

      // Glowing coastline edge
      const edges = new THREE.EdgesGeometry(extrudeGeo, 25);
      const lineMat = new THREE.LineBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.35,
      });
      islandsGroup.add(new THREE.LineSegments(edges, lineMat));
    }
    scene.add(islandsGroup);

    // Ambient starfield / data dust particles
    const starCount = 320;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 65;
      starPositions[i * 3 + 1] = 1.5 + Math.random() * 16;
      starPositions[i * 3 + 2] = (Math.random() - 0.5) * 45;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.12,
      transparent: true,
      opacity: 0.45,
    });
    scene.add(new THREE.Points(starGeo, starMat));

    // Build 3D Hub Beacons & Interactive Nodes
    const clickableMeshes: THREE.Mesh[] = [];
    const pulseRings: THREE.Mesh[] = [];

    for (const hub of HUB_NODES) {
      const pos = geoToVec3(hub.lat, hub.lng, 0.56);
      const isOrigin = hub.kind === 'origin';

      if (isOrigin) {
        // Tall glowing origin beacon pillar
        const pillarGeo = new THREE.CylinderGeometry(0.11, 0.22, 1.35, 16);
        const pillarMat = new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 1.3,
          roughness: 0.2,
        });
        const pillar = new THREE.Mesh(pillarGeo, pillarMat);
        pillar.position.set(pos.x, pos.y + 0.65, pos.z);
        pillar.userData = { hub };
        scene.add(pillar);
        clickableMeshes.push(pillar);

        // Orbital ring
        const ringGeo = new THREE.RingGeometry(0.32, 0.44, 32);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(pos.x, pos.y + 0.05, pos.z);
        scene.add(ring);
        pulseRings.push(ring);
      } else {
        // Destination port/airport crystal sphere
        const nodeGeo = new THREE.SphereGeometry(0.2, 16, 16);
        const nodeColor = hub.kind === 'airport' ? 0xf59e0b : 0x34d399;
        const nodeMat = new THREE.MeshStandardMaterial({
          color: nodeColor,
          emissive: nodeColor,
          emissiveIntensity: 0.75,
          roughness: 0.3,
        });
        const nodeMesh = new THREE.Mesh(nodeGeo, nodeMat);
        nodeMesh.position.copy(pos);
        nodeMesh.userData = { hub };
        scene.add(nodeMesh);
        clickableMeshes.push(nodeMesh);
      }
    }

    // Arcs group (rebuilt when shipments / selectedRecord changes)
    const arcsGroup = new THREE.Group();
    scene.add(arcsGroup);
    arcsGroupRef.current = arcsGroup;

    // Orbit / Zoom / Raycast pointer state
    const currentSpherical = { ...targetSphericalRef.current };
    const currentLookAt = targetLookAtRef.current.clone();
    let isDragging = false;
    let pointerDownPos = { x: 0, y: 0 };
    let lastPointer = { x: 0, y: 0 };
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      lastPointer = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (isDragging) {
        const dx = e.clientX - lastPointer.x;
        const dy = e.clientY - lastPointer.y;
        targetSphericalRef.current.theta -= dx * 0.006;
        targetSphericalRef.current.phi = Math.max(
          0.32,
          Math.min(1.38, targetSphericalRef.current.phi - dy * 0.006),
        );
        lastPointer = { x: e.clientX, y: e.clientY };
        setHoveredHub(null);
        return;
      }

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hub = hits[0].object.userData.hub as HubNode;
        renderer.domElement.style.cursor = 'pointer';
        setHoveredHub({ hub, x: e.clientX - rect.left, y: e.clientY - rect.top });
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredHub(null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      isDragging = false;
      if (dist < 6) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        if (hits.length > 0) {
          const hub = hits[0].object.userData.hub as HubNode;
          onSelectHubRef.current(hub);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetSphericalRef.current.radius = Math.max(
        10,
        Math.min(44, targetSphericalRef.current.radius + e.deltaY * 0.015),
      );
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(container.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      if (autoOrbitRef.current && !isDragging) {
        targetSphericalRef.current.theta += dt * 0.14;
      }

      // Smoothly damp camera spherical coordinates and lookAt
      currentSpherical.theta += (targetSphericalRef.current.theta - currentSpherical.theta) * 0.07;
      currentSpherical.phi += (targetSphericalRef.current.phi - currentSpherical.phi) * 0.07;
      currentSpherical.radius += (targetSphericalRef.current.radius - currentSpherical.radius) * 0.07;
      currentLookAt.lerp(targetLookAtRef.current, 0.07);

      const sinPhi = Math.sin(currentSpherical.phi);
      camera.position.set(
        currentLookAt.x + currentSpherical.radius * sinPhi * Math.sin(currentSpherical.theta),
        currentLookAt.y + currentSpherical.radius * Math.cos(currentSpherical.phi),
        currentLookAt.z + currentSpherical.radius * sinPhi * Math.cos(currentSpherical.theta),
      );
      camera.lookAt(currentLookAt);

      // Pulse origin hub rings
      pulseRings.forEach((ring, idx) => {
        const s = 1 + 0.35 * Math.sin(elapsed * 2.4 + idx * 1.1);
        ring.scale.set(s, s, 1);
        (ring.material as THREE.MeshBasicMaterial).opacity = 0.85 - (s - 1) * 1.1;
      });

      // Move cargo pulses along 3D arcs
      for (const pulse of animatedPulsesRef.current) {
        pulse.t = (pulse.t + dt * pulse.speed) % 1;
        const pt = pulse.curve.getPoint(pulse.t);
        pulse.mesh.position.copy(pt);
        if (pulse.isSelected) {
          const s = 1 + 0.25 * Math.sin(elapsed * 7);
          pulse.mesh.scale.setScalar(s);
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  // Rebuild 3D cargo arcs whenever shipments or selectedRecord change
  useEffect(() => {
    const group = arcsGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
    }
    animatedPulsesRef.current = [];

    // Deduplicate corridor arcs for non-selected routes to keep visual clarity crisp
    const seenCorridors = new Set<string>();

    shipments.forEach((rec, idx) => {
      const isSelected = selectedRecord?.recordId === rec.recordId;
      const corridorKey = `${rec.originUnlocode}->${rec.destinationHubId}`;
      if (!isSelected && seenCorridors.has(corridorKey)) return;
      seenCorridors.add(corridorKey);

      const origin = getOriginHubByCode(rec.originUnlocode);
      const dest = getHubById(rec.destinationHubId);
      if (!origin || !dest) return;

      const start = geoToVec3(origin.lat, origin.lng, 0.72);
      const end = geoToVec3(dest.lat, dest.lng, 0.62);
      const dist = start.distanceTo(end);
      const mid = start.clone().lerp(end, 0.5);
      mid.y += Math.max(1.4, dist * (rec.transportMode === 'Udara' ? 0.36 : 0.22));

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const colorHex = getModeColor(rec.transportMode);

      if (isSelected) {
        // Thick glowing tube for selected Shipment Record
        const tubeGeo = new THREE.TubeGeometry(curve, 48, 0.085, 8, false);
        const tubeMat = new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.95,
        });
        group.add(new THREE.Mesh(tubeGeo, tubeMat));

        // Glowing target beacon ring at destination
        const targetRingGeo = new THREE.RingGeometry(0.35, 0.58, 32);
        const targetRingMat = new THREE.MeshBasicMaterial({
          color: colorHex,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        });
        const targetRing = new THREE.Mesh(targetRingGeo, targetRingMat);
        targetRing.rotation.x = -Math.PI / 2;
        targetRing.position.set(end.x, end.y + 0.04, end.z);
        group.add(targetRing);
      } else {
        const pts = curve.getPoints(32);
        const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const lineMat = new THREE.LineBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.32,
        });
        group.add(new THREE.Line(lineGeo, lineMat));
      }

      // Flying glowing cargo packet along the arc
      const pulseGeo = new THREE.SphereGeometry(isSelected ? 0.22 : 0.1, 12, 12);
      const pulseMat = new THREE.MeshBasicMaterial({ color: isSelected ? 0xffffff : colorHex });
      const pulseMesh = new THREE.Mesh(pulseGeo, pulseMat);
      group.add(pulseMesh);

      animatedPulsesRef.current.push({
        mesh: pulseMesh,
        curve,
        speed: isSelected ? 0.38 : 0.16 + (idx % 5) * 0.03,
        t: (idx * 0.19) % 1,
        isSelected,
      });
    });
  }, [shipments, selectedRecord]);

  // Camera presets
  useEffect(() => {
    if (cameraPreset === 'overview') {
      targetLookAtRef.current.set(0, 0, 0);
      targetSphericalRef.current = { theta: 0.12, phi: 0.92, radius: 27 };
    } else if (cameraPreset === 'java') {
      const javaCenter = geoToVec3(-7.0, 109.8, 0.4);
      targetLookAtRef.current.copy(javaCenter);
      targetSphericalRef.current = { theta: 0.25, phi: 0.78, radius: 13.5 };
    } else if (cameraPreset === 'focus' && selectedRecord) {
      const origin = getOriginHubByCode(selectedRecord.originUnlocode);
      const dest = getHubById(selectedRecord.destinationHubId);
      if (origin && dest) {
        const s = geoToVec3(origin.lat, origin.lng, 0.5);
        const e = geoToVec3(dest.lat, dest.lng, 0.5);
        const mid = s.clone().lerp(e, 0.5);
        const dist = s.distanceTo(e);
        targetLookAtRef.current.copy(mid);
        targetSphericalRef.current = {
          theta: 0.22,
          phi: 0.82,
          radius: Math.max(12, Math.min(26, dist * 1.45 + 7)),
        };
      }
    }
  }, [cameraPreset, presetTrigger, selectedRecord]);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-[#040b16]">
      {hoveredHub && (
        <div
          className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-full rounded-lg border border-cyan-400/40 bg-slate-950/90 px-3 py-2 text-xs text-slate-100 shadow-xl backdrop-blur-md"
          style={{ left: hoveredHub.x, top: Math.max(48, hoveredHub.y - 12) }}
        >
          <div className="flex items-center gap-2 font-semibold text-cyan-300">
            <span>{hoveredHub.hub.city}</span>
            {hoveredHub.hub.originUnlocode && (
              <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200">
                {hoveredHub.hub.originUnlocode}
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-300">{hoveredHub.hub.hubName}</div>
          <div className="mt-0.5 text-[10px] text-slate-400">
            {hoveredHub.hub.island} · Click to filter
          </div>
        </div>
      )}

      {/* Subtle bottom-left 3D controls hint */}
      <div className="pointer-events-none absolute bottom-20 left-5 z-10 hidden items-center gap-3 rounded-full border border-slate-700/60 bg-slate-950/70 px-3.5 py-1.5 text-[11px] text-slate-400 backdrop-blur-md lg:flex">
        <span>Drag: Orbit 3D</span>
        <span>·</span>
        <span>Scroll: Zoom</span>
        <span>·</span>
        <span>Click Beacon: Filter Hub</span>
        <span>·</span>
        <span className="text-cyan-400">● Origin Hubs ({ORIGIN_HUBS.length})</span>
        <span className="text-emerald-400">● Ports</span>
        <span className="text-amber-400">● Airports</span>
      </div>
    </div>
  );
}
