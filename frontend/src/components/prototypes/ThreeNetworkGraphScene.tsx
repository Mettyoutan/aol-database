'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ALLIANCE_PARTNERS,
  CARRIERS,
  ORIGIN_HUBS,
  getModeColor,
  type ShipmentRecord,
} from '@/data/prototypeData';

interface ThreeNetworkGraphSceneProps {
  shipments: ShipmentRecord[];
  selectedRecord: ShipmentRecord | null;
  onSelectOrigin: (unlocode: string) => void;
  onSelectCarrier: (carrierId: string) => void;
  onSelectDestination: (city: string) => void;
  highlightMode: 'all' | 'selected';
}

interface GraphNodeMeta {
  kind: 'origin' | 'carrier' | 'alliance' | 'destination';
  id: string;
  label: string;
  sublabel: string;
}

export default function ThreeNetworkGraphScene({
  shipments,
  selectedRecord,
  onSelectOrigin,
  onSelectCarrier,
  onSelectDestination,
  highlightMode,
}: ThreeNetworkGraphSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState<{ meta: GraphNodeMeta; x: number; y: number } | null>(null);

  const dynamicGroupRef = useRef<THREE.Group | null>(null);
  const clickableRef = useRef<THREE.Mesh[]>([]);
  const pulsesRef = useRef<
    Array<{ mesh: THREE.Mesh; curve: THREE.QuadraticBezierCurve3; t: number; speed: number }>
  >([]);
  const spinMeshesRef = useRef<THREE.Object3D[]>([]);

  const callbacksRef = useRef({ onSelectOrigin, onSelectCarrier, onSelectDestination });
  callbacksRef.current = { onSelectOrigin, onSelectCarrier, onSelectDestination };

  // Setup Three.js WebGL stage once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x09090b);

    const camera = new THREE.PerspectiveCamera(
      46,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      200,
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    // Crisp architectural lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const key = new THREE.DirectionalLight(0xe4e4e7, 1.4);
    key.position.set(12, 20, 14);
    scene.add(key);

    const limeRim = new THREE.PointLight(0x84cc16, 2.2, 50);
    limeRim.position.set(-12, 8, -8);
    scene.add(limeRim);

    const blueRim = new THREE.PointLight(0x3b82f6, 2.0, 50);
    blueRim.position.set(12, -6, 10);
    scene.add(blueRim);

    // Architectural orbital guide rings
    const ringRadii = [3.6, 7.2, 11.4];
    ringRadii.forEach((r, idx) => {
      const geo = new THREE.RingGeometry(r - 0.025, r + 0.025, 96);
      const mat = new THREE.MeshBasicMaterial({
        color: idx === 0 ? 0x84cc16 : idx === 1 ? 0x3b82f6 : 0x3f3f46,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: idx === 2 ? 0.35 : 0.45,
      });
      const ring = new THREE.Mesh(geo, mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = idx === 0 ? 1.4 : idx === 1 ? 0 : -1.2;
      scene.add(ring);
    });

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);
    dynamicGroupRef.current = dynamicGroup;

    // Camera orbit controls
    const spherical = { theta: 0.45, phi: 1.02, radius: 22 };
    const targetSpherical = { ...spherical };
    let dragging = false;
    let downPos = { x: 0, y: 0 };
    let prevPos = { x: 0, y: 0 };

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const onDown = (e: PointerEvent) => {
      dragging = true;
      downPos = { x: e.clientX, y: e.clientY };
      prevPos = { x: e.clientX, y: e.clientY };
    };

    const onMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (dragging) {
        targetSpherical.theta -= (e.clientX - prevPos.x) * 0.0065;
        targetSpherical.phi = Math.max(
          0.28,
          Math.min(1.42, targetSpherical.phi - (e.clientY - prevPos.y) * 0.0065),
        );
        prevPos = { x: e.clientX, y: e.clientY };
        setHovered(null);
        return;
      }

      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(clickableRef.current, false);
      if (hits.length > 0) {
        const meta = hits[0].object.userData.meta as GraphNodeMeta;
        renderer.domElement.style.cursor = 'pointer';
        setHovered({ meta, x: e.clientX - rect.left, y: e.clientY - rect.top });
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHovered(null);
      }
    };

    const onUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      dragging = false;
      if (moved < 6) {
        const rect = renderer.domElement.getBoundingClientRect();
        ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(clickableRef.current, false);
        if (hits.length > 0) {
          const meta = hits[0].object.userData.meta as GraphNodeMeta;
          if (meta.kind === 'origin') callbacksRef.current.onSelectOrigin(meta.id);
          else if (meta.kind === 'carrier') callbacksRef.current.onSelectCarrier(meta.id);
          else if (meta.kind === 'destination') callbacksRef.current.onSelectDestination(meta.id);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetSpherical.radius = Math.max(11, Math.min(36, targetSpherical.radius + e.deltaY * 0.015));
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(container.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);

      if (!dragging) {
        targetSpherical.theta += dt * 0.1;
      }

      spherical.theta += (targetSpherical.theta - spherical.theta) * 0.08;
      spherical.phi += (targetSpherical.phi - spherical.phi) * 0.08;
      spherical.radius += (targetSpherical.radius - spherical.radius) * 0.08;

      const sinPhi = Math.sin(spherical.phi);
      camera.position.set(
        spherical.radius * sinPhi * Math.sin(spherical.theta),
        spherical.radius * Math.cos(spherical.phi),
        spherical.radius * sinPhi * Math.cos(spherical.theta),
      );
      camera.lookAt(0, 0, 0);

      for (const m of spinMeshesRef.current) {
        m.rotation.y += dt * 0.7;
        m.rotation.x += dt * 0.35;
      }

      for (const p of pulsesRef.current) {
        p.t = (p.t + dt * p.speed) % 1;
        p.mesh.position.copy(p.curve.getPoint(p.t));
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
  }, []);

  // Rebuild 3D Relational Topology (Origin Hubs -> Carriers -> Destinations + Alliance Satellites)
  useEffect(() => {
    const group = dynamicGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
    clickableRef.current = [];
    pulsesRef.current = [];
    spinMeshesRef.current = [];

    const originPos = new Map<string, THREE.Vector3>();
    const carrierPos = new Map<string, THREE.Vector3>();
    const destPos = new Map<string, THREE.Vector3>();

    // Tier 1 (Top Inner Ring): 4 Origin Hubs
    ORIGIN_HUBS.forEach((oh, i) => {
      const angle = (i / ORIGIN_HUBS.length) * Math.PI * 2 + Math.PI / 4;
      const pos = new THREE.Vector3(Math.cos(angle) * 3.6, 1.4, Math.sin(angle) * 3.6);
      originPos.set(oh.originUnlocode, pos);

      const isActive = selectedRecord?.originUnlocode === oh.originUnlocode;
      const geo = new THREE.OctahedronGeometry(isActive ? 0.62 : 0.48, 0);
      const mat = new THREE.MeshStandardMaterial({
        color: isActive ? 0xa3e635 : 0x84cc16,
        emissive: 0x4d7c0f,
        emissiveIntensity: isActive ? 1.4 : 0.65,
        roughness: 0.25,
        metalness: 0.4,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      mesh.userData = {
        meta: {
          kind: 'origin',
          id: oh.originUnlocode,
          label: `${oh.originCity} (${oh.originUnlocode})`,
          sublabel: `${oh.hubName} · Click to filter`,
        } satisfies GraphNodeMeta,
      };
      group.add(mesh);
      clickableRef.current.push(mesh);
      spinMeshesRef.current.push(mesh);

      // Wireframe cage around active origin hub
      if (isActive) {
        const cage = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.88, 0)),
          new THREE.LineBasicMaterial({ color: 0xbef264 }),
        );
        cage.position.copy(pos);
        group.add(cage);
        spinMeshesRef.current.push(cage);
      }
    });

    // Tier 2 (Middle Ring): 5 Carriers + Alliance Partner satellites above
    CARRIERS.forEach((c, i) => {
      const angle = (i / CARRIERS.length) * Math.PI * 2;
      const pos = new THREE.Vector3(Math.cos(angle) * 7.2, 0, Math.sin(angle) * 7.2);
      carrierPos.set(c.carrierId, pos);

      const isActive = selectedRecord?.carrierId === c.carrierId;
      const geo = new THREE.BoxGeometry(isActive ? 0.78 : 0.6, isActive ? 0.78 : 0.6, isActive ? 0.78 : 0.6);
      const mat = new THREE.MeshStandardMaterial({
        color: isActive ? 0x60a5fa : 0x2563eb,
        emissive: 0x1d4ed8,
        emissiveIntensity: isActive ? 1.2 : 0.55,
        roughness: 0.3,
        metalness: 0.5,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      mesh.userData = {
        meta: {
          kind: 'carrier',
          id: c.carrierId,
          label: c.carrierBrand,
          sublabel: `${c.carrierHqLocation} · Click to filter`,
        } satisfies GraphNodeMeta,
      };
      group.add(mesh);
      clickableRef.current.push(mesh);
      spinMeshesRef.current.push(mesh);
    });

    // Tier 0 (Apex Halo): 3 Global Alliance Partners
    ALLIANCE_PARTNERS.forEach((ap, i) => {
      const angle = (i / ALLIANCE_PARTNERS.length) * Math.PI * 2;
      const pos = new THREE.Vector3(Math.cos(angle) * 2.2, 4.4, Math.sin(angle) * 2.2);
      const geo = new THREE.IcosahedronGeometry(0.32, 0);
      const mat = new THREE.MeshStandardMaterial({
        color: 0xf4f4f5,
        emissive: 0x71717a,
        emissiveIntensity: 0.5,
        metalness: 0.8,
        roughness: 0.2,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      mesh.userData = {
        meta: {
          kind: 'alliance',
          id: ap.partnerId,
          label: ap.partnerName,
          sublabel: `${(ap.teu / 1_000_000).toFixed(1)}M TEU · ${ap.ships} ships`,
        } satisfies GraphNodeMeta,
      };
      group.add(mesh);
      clickableRef.current.push(mesh);

      // Subtle dashed-feel link to Carriers in this alliance
      CARRIERS.forEach((c) => {
        if (!c.alliancePartnerIds.includes(ap.partnerId)) return;
        const cPos = carrierPos.get(c.carrierId);
        if (!cPos) return;
        const isRel = selectedRecord?.carrierId === c.carrierId;
        const lineGeo = new THREE.BufferGeometry().setFromPoints([pos, cPos]);
        const lineMat = new THREE.LineBasicMaterial({
          color: isRel ? 0xf4f4f5 : 0x52525b,
          transparent: true,
          opacity: isRel ? 0.65 : 0.16,
        });
        group.add(new THREE.Line(lineGeo, lineMat));
      });
    });

    // Tier 3 (Outer Ring): Unique Destinations in current filtered shipments
    const uniqueDests = Array.from(new Set(shipments.map((s) => s.destinationCityRaw)));
    uniqueDests.forEach((city, i) => {
      const angle = (i / Math.max(uniqueDests.length, 1)) * Math.PI * 2;
      const radius = 11.4 + (i % 2 === 0 ? 0.45 : -0.45);
      const pos = new THREE.Vector3(Math.cos(angle) * radius, -1.2, Math.sin(angle) * radius);
      destPos.set(city, pos);

      const isActive = selectedRecord?.destinationCityRaw === city;
      const geo = new THREE.SphereGeometry(isActive ? 0.44 : 0.26, 16, 16);
      const mat = new THREE.MeshStandardMaterial({
        color: isActive ? 0xfacc15 : 0xe4e4e7,
        emissive: isActive ? 0xeab308 : 0x27272a,
        emissiveIntensity: isActive ? 1.2 : 0.4,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      mesh.userData = {
        meta: {
          kind: 'destination',
          id: city,
          label: city,
          sublabel: 'Destination City · Click to filter',
        } satisfies GraphNodeMeta,
      };
      group.add(mesh);
      clickableRef.current.push(mesh);
    });

    // Connect Origin -> Carrier -> Destination splines for shipments
    shipments.forEach((rec, idx) => {
      const isSelected = selectedRecord?.recordId === rec.recordId;
      if (highlightMode === 'selected' && !isSelected) return;

      const oPos = originPos.get(rec.originUnlocode);
      const cPos = carrierPos.get(rec.carrierId);
      const dPos = destPos.get(rec.destinationCityRaw);
      if (!oPos || !cPos || !dPos) return;

      const colorHex = getModeColor(rec.transportMode);

      const mid1 = oPos.clone().lerp(cPos, 0.5).add(new THREE.Vector3(0, 0.9, 0));
      const curve1 = new THREE.QuadraticBezierCurve3(oPos, mid1, cPos);

      const mid2 = cPos.clone().lerp(dPos, 0.5).add(new THREE.Vector3(0, 0.7, 0));
      const curve2 = new THREE.QuadraticBezierCurve3(cPos, mid2, dPos);

      if (isSelected) {
        [curve1, curve2].forEach((curve, segIdx) => {
          const tube = new THREE.Mesh(
            new THREE.TubeGeometry(curve, 32, 0.065, 8, false),
            new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 }),
          );
          group.add(tube);

          const pulse = new THREE.Mesh(
            new THREE.SphereGeometry(0.18, 12, 12),
            new THREE.MeshBasicMaterial({ color: 0xffffff }),
          );
          group.add(pulse);
          pulsesRef.current.push({ mesh: pulse, curve, t: segIdx * 0.5, speed: 0.55 });
        });
      } else {
        [curve1, curve2].forEach((curve) => {
          const line = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(curve.getPoints(20)),
            new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.24 }),
          );
          group.add(line);
        });

        if (idx % 3 === 0) {
          const pulse = new THREE.Mesh(
            new THREE.SphereGeometry(0.08, 8, 8),
            new THREE.MeshBasicMaterial({ color: colorHex }),
          );
          group.add(pulse);
          pulsesRef.current.push({
            mesh: pulse,
            curve: curve2,
            t: (idx * 0.23) % 1,
            speed: 0.22,
          });
        }
      }
    });
  }, [shipments, selectedRecord, highlightMode]);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-[#09090b]">
      {hovered && (
        <div
          className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-full border border-lime-400/60 bg-zinc-950/95 px-3 py-2 text-xs text-zinc-100 shadow-2xl"
          style={{ left: hovered.x, top: Math.max(44, hovered.y - 10) }}
        >
          <div className="font-mono text-[10px] uppercase tracking-wider text-lime-400">
            {hovered.meta.kind}
          </div>
          <div className="font-bold text-white">{hovered.meta.label}</div>
          <div className="text-[11px] text-zinc-400">{hovered.meta.sublabel}</div>
        </div>
      )}

      {/* Legend overlay */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-3 border border-zinc-800 bg-zinc-950/85 px-3 py-1.5 font-mono text-[10px] text-zinc-300">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rotate-45 bg-lime-400" />
          ORIGIN HUBS (4)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 bg-blue-500" />
          CARRIERS (5)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-zinc-200" />
          DESTINATIONS
        </span>
        <span className="flex items-center gap-1.5 text-zinc-400">
          DRAG ORBIT · CLICK NODE TO FILTER
        </span>
      </div>
    </div>
  );
}
