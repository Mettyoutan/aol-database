'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { DoorOpen, Eye } from 'lucide-react';
import type { EquipmentSpec, PlacedCargoUnit } from '@/lib/cargoData';

export type ShellViewMode = 'cutaway' | 'xray' | 'solid';
export type CameraAnglePreset = 'iso' | 'side' | 'top' | 'rear';

export interface AccurateCargoSceneProps {
  equipment: EquipmentSpec;
  placedUnits: PlacedCargoUnit[];
  shellMode?: ShellViewMode;
  cameraPreset?: CameraAnglePreset;
  presetTrigger?: number;
  doorsOpen?: boolean;
  onSelectCameraPreset?: (preset: CameraAnglePreset) => void;
  onShellModeChange?: (mode: ShellViewMode) => void;
  onToggleDoors?: (nextOpen: boolean) => void;
}

const CAMERA_PRESET_OPTIONS: readonly [CameraAnglePreset, string][] = [
  ['iso', 'Isometrik'],
  ['side', 'Samping'],
  ['top', 'Atas'],
  ['rear', 'Pintu'],
];

const SHELL_MODE_OPTIONS: readonly [ShellViewMode, string][] = [
  ['cutaway', 'Cutaway'],
  ['xray', 'X-Ray'],
  ['solid', 'Tertutup'],
];

function disposeObject3D(obj: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  obj.traverse((child) => {
    const disposable = child as THREE.Object3D & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    if (disposable.geometry) {
      geometries.add(disposable.geometry);
    }
    if (disposable.material) {
      if (Array.isArray(disposable.material)) {
        for (const mat of disposable.material) {
          materials.add(mat);
        }
      } else {
        materials.add(disposable.material);
      }
    }
  });

  for (const geo of geometries) {
    geo.dispose();
  }
  for (const mat of materials) {
    mat.dispose();
  }
}

// Build realistic 3D mesh group per cargo item type (in exact meters)
function buildCargoUnitMesh(unit: PlacedCargoUnit): THREE.Group {
  const { template } = unit;
  const { lengthM: L, widthM: W, heightM: H, kind } = template;
  const g = new THREE.Group();

  if (kind === 'pallet') {
    // Wooden Euro pallet base: proportional runners + top deck slats (guarded for short custom pallets)
    const baseH = Math.min(0.13, H * 0.28);
    const runnerH = Math.min(0.09, baseH * 0.7);
    const slatH = Math.max(0.008, baseH - runnerH);
    const runnerW = Math.min(0.09, W * 0.2);
    const slatL = Math.min(0.16, L * 0.16);
    const zInset = Math.min(0.05, Math.max(0, W / 2 - runnerW / 2));

    const woodMat = new THREE.MeshStandardMaterial({ color: 0xc2955d, roughness: 0.85 });
    const runnerGeo = new THREE.BoxGeometry(L, runnerH, runnerW);
    for (const zOff of [-W / 2 + zInset, 0, W / 2 - zInset]) {
      const runner = new THREE.Mesh(runnerGeo, woodMat);
      runner.position.set(0, -H / 2 + runnerH / 2, zOff);
      runner.castShadow = true;
      g.add(runner);
    }
    const slatGeo = new THREE.BoxGeometry(slatL, slatH, W);
    const slatSpan = Math.max(0, L - slatL);
    for (let i = 0; i < 5; i++) {
      const slat = new THREE.Mesh(slatGeo, woodMat);
      slat.position.set(-slatSpan / 2 + (i * slatSpan) / 4, -H / 2 + runnerH + slatH / 2, 0);
      g.add(slat);
    }

    // Stacked shrink-wrapped cargo block resting cleanly on the pallet base
    const cargoH = Math.max(0.02, H - baseH);
    const cargoGeo = new THREE.BoxGeometry(L * 0.94, cargoH, W * 0.92);
    const cargoMat = new THREE.MeshStandardMaterial({
      color: 0xd6b184,
      roughness: 0.55,
      metalness: 0.05,
    });
    const cargoMesh = new THREE.Mesh(cargoGeo, cargoMat);
    cargoMesh.position.set(0, -H / 2 + baseH + cargoH / 2, 0);
    cargoMesh.castShadow = true;
    cargoMesh.receiveShadow = true;
    cargoMesh.userData = { unit };
    g.add(cargoMesh);

    // Subtle tension straps around the wrapped load
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x183153, roughness: 0.5 });
    const strapW = Math.min(0.03, L * 0.04);
    const strapGeo = new THREE.BoxGeometry(strapW, cargoH + Math.min(0.01, cargoH * 0.1), W * 0.935);
    for (const xOff of [-L * 0.26, L * 0.26]) {
      const strap = new THREE.Mesh(strapGeo, strapMat);
      strap.position.set(xOff, cargoMesh.position.y, 0);
      g.add(strap);
    }
    g.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(cargoGeo),
        new THREE.LineBasicMaterial({ color: 0x7c5832, transparent: true, opacity: 0.45 }),
      ).translateY(cargoMesh.position.y),
    );
    return g;
  }

  if (kind === 'drum') {
    // Realistic 200L steel industrial drum with proportional rolling hoops
    const radius = Math.max(0.03, Math.min(L, W) * 0.47);
    const bodyGeo = new THREE.CylinderGeometry(radius, radius, H * 0.96, 20);
    const drumMat = new THREE.MeshStandardMaterial({
      color: 0x1d5b8c,
      roughness: 0.38,
      metalness: 0.48,
    });
    const body = new THREE.Mesh(bodyGeo, drumMat);
    body.castShadow = true;
    body.receiveShadow = true;
    body.userData = { unit };
    g.add(body);

    // Top, middle, and bottom raised steel rolling rings
    const hoopMat = new THREE.MeshStandardMaterial({
      color: 0x133c5e,
      roughness: 0.35,
      metalness: 0.65,
    });
    const hoopTube = Math.min(0.014, Math.min(radius, H) * 0.08);
    const hoopOffset = Math.min(0.008, radius * 0.06);
    const hoopGeo = new THREE.TorusGeometry(radius + hoopOffset, hoopTube, 8, 20);
    for (const yOff of [-H * 0.44, -H * 0.14, H * 0.14, H * 0.44]) {
      const hoop = new THREE.Mesh(hoopGeo, hoopMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = yOff;
      g.add(hoop);
    }

    // Center white hazard/spec stripe
    const bandOffset = Math.min(0.004, radius * 0.03);
    const bandGeo = new THREE.CylinderGeometry(
      radius + bandOffset,
      radius + bandOffset,
      H * 0.22,
      20,
      1,
      true,
    );
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.6 });
    g.add(new THREE.Mesh(bandGeo, bandMat));
    return g;
  }

  if (kind === 'crate') {
    // Heavy wooden machinery crate with proportional outer timber battens
    const rail = Math.min(0.08, Math.min(L, W, H) * 0.14);
    const railDepth = Math.min(0.06, Math.min(L, W, H) * 0.11);
    const innerGeo = new THREE.BoxGeometry(
      Math.max(0.02, L * 0.94),
      Math.max(0.02, H * 0.94),
      Math.max(0.02, W * 0.94),
    );
    const innerMat = new THREE.MeshStandardMaterial({ color: 0xb68b52, roughness: 0.85 });
    const inner = new THREE.Mesh(innerGeo, innerMat);
    inner.castShadow = true;
    inner.receiveShadow = true;
    inner.userData = { unit };
    g.add(inner);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x8a6230, roughness: 0.9 });
    const hRailL = new THREE.BoxGeometry(L, rail, railDepth);
    for (const yOff of [-H / 2 + rail / 2, 0, H / 2 - rail / 2]) {
      for (const zOff of [-W / 2 + railDepth / 2, W / 2 - railDepth / 2]) {
        const railMesh = new THREE.Mesh(hRailL, frameMat);
        railMesh.position.set(0, yOff, zOff);
        g.add(railMesh);
      }
    }
    const vPost = new THREE.BoxGeometry(rail, H, rail);
    for (const xOff of [-L / 2 + rail / 2, L / 2 - rail / 2]) {
      for (const zOff of [-W / 2 + rail / 2, W / 2 - rail / 2]) {
        const post = new THREE.Mesh(vPost, frameMat);
        post.position.set(xOff, 0, zOff);
        g.add(post);
      }
    }
    return g;
  }

  if (kind === 'coldbox') {
    // Insulated arctic-white thermal chest with sea-teal lid seam (proportional overhang)
    const lidOverhang = Math.min(0.015, Math.min(L, W) * 0.06);
    const boxGeo = new THREE.BoxGeometry(L, H * 0.82, W);
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xf2f7f9,
      roughness: 0.35,
      metalness: 0.08,
    });
    const body = new THREE.Mesh(boxGeo, whiteMat);
    body.position.y = -H * 0.09;
    body.castShadow = true;
    body.receiveShadow = true;
    body.userData = { unit };
    g.add(body);

    const lidGeo = new THREE.BoxGeometry(L + lidOverhang, H * 0.18, W + lidOverhang);
    const lidMat = new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.4 });
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.position.y = H * 0.41;
    lid.userData = { unit };
    g.add(lid);

    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(boxGeo),
      new THREE.LineBasicMaterial({ color: 0x9fb8c2, transparent: true, opacity: 0.6 }),
    );
    edges.position.y = body.position.y;
    g.add(edges);
    return g;
  }

  // Default: 'carton' — Export corrugated carton with proportional tape seam & shipping label
  const cartonGeo = new THREE.BoxGeometry(L, H, W);
  const cartonMat = new THREE.MeshStandardMaterial({ color: 0xcf9f6e, roughness: 0.82 });
  const carton = new THREE.Mesh(cartonGeo, cartonMat);
  carton.castShadow = true;
  carton.receiveShadow = true;
  carton.userData = { unit };
  g.add(carton);

  const tapeH = Math.min(0.008, Math.max(0.002, H * 0.025));
  const tapeW = Math.min(0.055, W * 0.22);
  const tapeGeo = new THREE.BoxGeometry(L * 0.99, tapeH, tapeW);
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xe6cfa8, roughness: 0.4 });
  const tape = new THREE.Mesh(tapeGeo, tapeMat);
  tape.position.y = H / 2 + tapeH / 2;
  g.add(tape);

  const labelGeo = new THREE.PlaneGeometry(L * 0.32, H * 0.32);
  const labelMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const label = new THREE.Mesh(labelGeo, labelMat);
  label.position.set(-L * 0.2, H * 0.12, W / 2 + Math.min(0.004, W * 0.015));
  g.add(label);

  g.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(cartonGeo),
      new THREE.LineBasicMaterial({ color: 0x805a33, transparent: true, opacity: 0.45 }),
    ),
  );
  return g;
}

export default function AccurateCargoScene({
  equipment,
  placedUnits,
  shellMode,
  cameraPreset,
  presetTrigger,
  doorsOpen,
  onSelectCameraPreset,
  onShellModeChange,
  onToggleDoors,
}: AccurateCargoSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rootGroupRef = useRef<THREE.Group | null>(null);
  const clickableMeshesRef = useRef<THREE.Object3D[]>([]);
  const [hoveredUnit, setHoveredUnit] = useState<{
    unit: PlacedCargoUnit;
    x: number;
    y: number;
  } | null>(null);

  // Internal uncontrolled state fallback when parent does not control view controls
  const [internalShellMode, setInternalShellMode] = useState<ShellViewMode>('cutaway');
  const [internalCameraPreset, setInternalCameraPreset] = useState<CameraAnglePreset>('iso');
  const [internalTrigger, setInternalTrigger] = useState<number>(0);
  const [internalDoorsOpen, setInternalDoorsOpen] = useState<boolean>(true);
  const [hasInteracted, setHasInteracted] = useState<boolean>(false);

  const activeShellMode = shellMode ?? internalShellMode;
  const activeCameraPreset = cameraPreset ?? internalCameraPreset;
  const activeDoorsOpen = doorsOpen ?? internalDoorsOpen;
  const effectivePresetTrigger = (presetTrigger ?? 0) + internalTrigger;

  const targetSphericalRef = useRef({ theta: 0.62, phi: 1.12, radius: 11.4 });

  const handleSelectCameraPreset = (preset: CameraAnglePreset) => {
    setInternalCameraPreset(preset);
    setInternalTrigger((n) => n + 1);
    onSelectCameraPreset?.(preset);
  };

  const handleShellModeChange = (mode: ShellViewMode) => {
    setInternalShellMode(mode);
    onShellModeChange?.(mode);
  };

  const handleToggleDoors = () => {
    const nextOpen = !activeDoorsOpen;
    setInternalDoorsOpen(nextOpen);
    onToggleDoors?.(nextOpen);
  };

  // Setup Three.js bright architectural studio scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf3f0e8);

    const camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      120,
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.appendChild(renderer.domElement);

    // Bright daylight studio lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0xd8d0c1, 1.1);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffaf0, 1.35);
    sun.position.set(10, 16, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 45;
    sun.shadow.camera.left = -12;
    sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 12;
    sun.shadow.camera.bottom = -12;
    scene.add(sun);

    const fill = new THREE.DirectionalLight(0xdceef5, 0.55);
    fill.position.set(-10, 6, -8);
    scene.add(fill);

    // Subtle studio floor shadow plane + architectural meter grid
    const floorPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.ShadowMaterial({ opacity: 0.14 }),
    );
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.position.y = -0.005;
    floorPlane.receiveShadow = true;
    scene.add(floorPlane);

    const floorGrid = new THREE.GridHelper(28, 28, 0xcac2b2, 0xe2dcd0);
    floorGrid.position.y = -0.01;
    scene.add(floorGrid);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);
    rootGroupRef.current = rootGroup;

    // Orbit + Zoom + Hover Raycast controls
    const currentSpherical = { ...targetSphericalRef.current };
    let dragging = false;
    let prev = { x: 0, y: 0 };
    let dragDistance = 0;
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      prev = { x: e.clientX, y: e.clientY };
      dragDistance = 0;
      renderer.domElement.style.cursor = 'grabbing';
    };

    const onMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (dragging) {
        const dx = e.clientX - prev.x;
        const dy = e.clientY - prev.y;
        dragDistance += Math.hypot(dx, dy);
        if (dragDistance > 3) {
          setHasInteracted(true);
        }
        targetSphericalRef.current.theta -= dx * 0.0075;
        targetSphericalRef.current.phi = Math.max(
          0.18,
          Math.min(1.48, targetSphericalRef.current.phi - dy * 0.0075),
        );
        prev = { x: e.clientX, y: e.clientY };
        setHoveredUnit(null);
        return;
      }

      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(clickableMeshesRef.current, false);
      if (hits.length > 0 && hits[0].object.userData.unit) {
        const unit = hits[0].object.userData.unit as PlacedCargoUnit;
        renderer.domElement.style.cursor = 'pointer';
        setHoveredUnit({ unit, x: e.clientX - rect.left, y: e.clientY - rect.top });
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredUnit(null);
      }
    };

    const onUp = () => {
      dragging = false;
      renderer.domElement.style.cursor = 'grab';
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setHasInteracted(true);
      targetSphericalRef.current.radius = Math.max(
        3.2,
        Math.min(26, targetSphericalRef.current.radius + e.deltaY * 0.01),
      );
    };

    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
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
    const lerpFactor = prefersReducedMotion ? 1 : 0.1;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      currentSpherical.theta += (targetSphericalRef.current.theta - currentSpherical.theta) * lerpFactor;
      currentSpherical.phi += (targetSphericalRef.current.phi - currentSpherical.phi) * lerpFactor;
      currentSpherical.radius += (targetSphericalRef.current.radius - currentSpherical.radius) * lerpFactor;

      const lookY = 1.05;
      const sinPhi = Math.sin(currentSpherical.phi);
      camera.position.set(
        currentSpherical.radius * sinPhi * Math.sin(currentSpherical.theta),
        lookY + currentSpherical.radius * Math.cos(currentSpherical.phi),
        currentSpherical.radius * sinPhi * Math.cos(currentSpherical.theta),
      );
      camera.lookAt(0, lookY, 0);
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
      disposeObject3D(rootGroup);
      disposeObject3D(floorPlane);
      disposeObject3D(floorGrid);
      rootGroupRef.current = null;
      clickableMeshesRef.current = [];
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
  }, []);

  // Adjust camera distance automatically when switching equipment size or preset
  useEffect(() => {
    const baseDist = Math.max(5.2, equipment.lengthM * 1.32 + 3.4);
    if (activeCameraPreset === 'iso') {
      targetSphericalRef.current = { theta: 0.62, phi: 1.1, radius: baseDist };
    } else if (activeCameraPreset === 'side') {
      targetSphericalRef.current = { theta: 0.02, phi: 1.44, radius: baseDist * 0.96 };
    } else if (activeCameraPreset === 'top') {
      targetSphericalRef.current = { theta: 0.01, phi: 0.22, radius: baseDist * 1.08 };
    } else if (activeCameraPreset === 'rear') {
      targetSphericalRef.current = { theta: Math.PI / 2 - 0.18, phi: 1.28, radius: baseDist * 0.88 };
    }
  }, [equipment.lengthM, activeCameraPreset, effectivePresetTrigger]);

  // Rebuild Container / Air ULD + Accurately Packed 3D Cargo Units
  useEffect(() => {
    const root = rootGroupRef.current;
    if (!root) return;

    while (root.children.length > 0) {
      const child = root.children[0];
      disposeObject3D(child);
      root.remove(child);
    }
    clickableMeshesRef.current = [];

    const L = equipment.lengthM;
    const W = equipment.widthM;
    const H = equipment.heightM;
    const isAir = equipment.category === 'Air ULD';

    // Container group sits resting right on Y = 0
    const containerGroup = new THREE.Group();
    containerGroup.position.y = H / 2 + 0.08;
    root.add(containerGroup);

    // 1. Container Floor Deck
    const floorGeo = new THREE.BoxGeometry(L + 0.08, 0.08, W + 0.08);
    const floorMat = new THREE.MeshStandardMaterial({
      color: isAir ? 0x8b98a5 : 0x9c7b52,
      roughness: isAir ? 0.45 : 0.85,
      metalness: isAir ? 0.55 : 0.05,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -H / 2 - 0.04;
    floorMesh.receiveShadow = true;
    containerGroup.add(floorMesh);

    const chassisEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(floorGeo),
      new THREE.LineBasicMaterial({ color: 0x183153 }),
    );
    chassisEdges.position.y = floorMesh.position.y;
    containerGroup.add(chassisEdges);

    // 2. Shell Walls (Contoured Air ULD vs Corrugated Sea Container)
    if (isAir) {
      const shape = new THREE.Shape();
      const chamfer = Math.min(0.45, W * 0.28);
      shape.moveTo(-W / 2, -H / 2);
      shape.lineTo(W / 2 - chamfer, -H / 2);
      shape.lineTo(W / 2, -H / 2 + chamfer);
      shape.lineTo(W / 2, H / 2);
      shape.lineTo(-W / 2, H / 2);
      shape.closePath();

      const uldGeo = new THREE.ExtrudeGeometry(shape, { depth: L, bevelEnabled: false });
      uldGeo.rotateY(Math.PI / 2);
      uldGeo.translate(-L / 2, 0, 0);

      const uldShellMat =
        activeShellMode === 'solid'
          ? new THREE.MeshStandardMaterial({
              color: 0xa5b1bd,
              roughness: 0.35,
              metalness: 0.65,
              transparent: true,
              opacity: 0.88,
            })
          : new THREE.MeshStandardMaterial({
              color: 0x9ba7b4,
              transparent: true,
              opacity: 0.14,
              roughness: 0.4,
              depthWrite: false,
              side: THREE.DoubleSide,
            });
      containerGroup.add(new THREE.Mesh(uldGeo, uldShellMat));
      containerGroup.add(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(uldGeo, 20),
          new THREE.LineBasicMaterial({ color: 0x183153, transparent: true, opacity: 0.75 }),
        ),
      );
    } else {
      const activeMat =
        activeShellMode === 'xray'
          ? new THREE.MeshStandardMaterial({
              color: 0xc44d29,
              transparent: true,
              opacity: 0.14,
              roughness: 0.4,
              depthWrite: false,
              side: THREE.DoubleSide,
            })
          : new THREE.MeshStandardMaterial({
              color: 0xc44d29,
              roughness: 0.62,
              metalness: 0.25,
              side: THREE.DoubleSide,
            });
      const wallThick = 0.05;

      const backWall = new THREE.Mesh(new THREE.BoxGeometry(L, H, wallThick), activeMat);
      backWall.position.set(0, 0, -W / 2 - wallThick / 2);
      backWall.receiveShadow = true;
      containerGroup.add(backWall);

      const frontWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, H, W), activeMat);
      frontWall.position.set(-L / 2 - wallThick / 2, 0, 0);
      containerGroup.add(frontWall);

      const ribCount = Math.max(10, Math.round(L * 3));
      const ribGeo = new THREE.BoxGeometry(0.06, H * 0.94, 0.03);
      for (let i = 1; i < ribCount; i++) {
        const rib = new THREE.Mesh(ribGeo, activeMat);
        rib.position.set(-L / 2 + (L * i) / ribCount, 0, -W / 2 - wallThick);
        containerGroup.add(rib);
      }

      if (activeShellMode !== 'cutaway') {
        const nearWall = new THREE.Mesh(new THREE.BoxGeometry(L, H, wallThick), activeMat);
        nearWall.position.set(0, 0, W / 2 + wallThick / 2);
        containerGroup.add(nearWall);

        const roof = new THREE.Mesh(new THREE.BoxGeometry(L, wallThick, W), activeMat);
        roof.position.set(0, H / 2 + wallThick / 2, 0);
        containerGroup.add(roof);
      }

      // Rear Double Swing Doors (+X)
      const doorW = W / 2 - 0.02;
      const doorGeo = new THREE.BoxGeometry(0.05, H - 0.04, doorW);
      const openAngle = activeDoorsOpen ? 1.75 : 0;

      const leftDoorPivot = new THREE.Group();
      leftDoorPivot.position.set(L / 2, 0, -W / 2);
      const leftDoorMesh = new THREE.Mesh(doorGeo, activeMat);
      leftDoorMesh.position.set(0, 0, doorW / 2);
      leftDoorPivot.add(leftDoorMesh);
      leftDoorPivot.rotation.y = openAngle;
      containerGroup.add(leftDoorPivot);

      const rightDoorPivot = new THREE.Group();
      rightDoorPivot.position.set(L / 2, 0, W / 2);
      const rightDoorMesh = new THREE.Mesh(doorGeo, activeMat);
      rightDoorMesh.position.set(0, 0, -doorW / 2);
      rightDoorPivot.add(rightDoorMesh);
      rightDoorPivot.rotation.y = -openAngle;
      containerGroup.add(rightDoorPivot);

      const envelopeBoxGeo = new THREE.BoxGeometry(L, H, W);
      const envelope = new THREE.LineSegments(
        new THREE.EdgesGeometry(envelopeBoxGeo),
        new THREE.LineBasicMaterial({ color: 0x183153, transparent: true, opacity: 0.7 }),
      );
      envelopeBoxGeo.dispose();
      containerGroup.add(envelope);

      const steelMat = new THREE.MeshStandardMaterial({
        color: 0x183153,
        roughness: 0.5,
        metalness: 0.45,
      });
      const cornerGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const corner = new THREE.Mesh(cornerGeo, steelMat);
            corner.position.set((sx * L) / 2, (sy * H) / 2, (sz * W) / 2);
            containerGroup.add(corner);
          }
        }
      }
    }

    // 3. Physical Meter Ruler Ticks along floor front edge (+Z)
    const tickMat = new THREE.LineBasicMaterial({
      color: 0x4e5d6c,
      transparent: true,
      opacity: 0.7,
    });
    const rulerPts = [
      new THREE.Vector3(-L / 2, -H / 2 - 0.06, W / 2 + 0.35),
      new THREE.Vector3(L / 2, -H / 2 - 0.06, W / 2 + 0.35),
    ];
    containerGroup.add(
      new THREE.Line(new THREE.BufferGeometry().setFromPoints(rulerPts), tickMat),
    );
    const meters = Math.floor(L);
    for (let m = 0; m <= meters; m++) {
      const x = -L / 2 + m;
      const tickGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x, -H / 2 - 0.06, W / 2 + 0.25),
        new THREE.Vector3(x, -H / 2 - 0.06, W / 2 + 0.45),
      ]);
      containerGroup.add(new THREE.Line(tickGeo, tickMat));
    }

    // 4. Add Every Packed 3D Cargo Unit at Its Exact Physical Meter Position
    for (const unit of placedUnits) {
      const unitGroup = buildCargoUnitMesh(unit);
      unitGroup.position.set(unit.x, unit.y, unit.z);
      containerGroup.add(unitGroup);

      unitGroup.traverse((child) => {
        if ((child as THREE.Mesh).isMesh && child.userData.unit) {
          clickableMeshesRef.current.push(child);
        }
      });
    }
  }, [equipment, placedUnits, activeShellMode, activeDoorsOpen]);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-[#f3f0e8]">
      {/* Unit Hover Tooltip (reflects custom item name, weight, and dimensions) */}
      {hoveredUnit && (
        <div
          className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-full rounded-lg border border-[#183153] bg-[#183153] px-3 py-2 text-xs text-white shadow-lg"
          style={{ left: hoveredUnit.x, top: Math.max(60, hoveredUnit.y - 12) }}
        >
          <div className="flex items-center gap-1.5 font-semibold">
            <span>{hoveredUnit.unit.item.name}</span>
            {hoveredUnit.unit.item.isCustom && (
              <span className="rounded bg-white/15 px-1.5 py-0.5 text-[11px] font-medium text-[#e2e8f0]">
                Custom
              </span>
            )}
          </div>
          <div className="mt-0.5 font-mono text-xs text-[#cbd8e6] tabular-nums">
            {hoveredUnit.unit.item.lengthM.toFixed(2)} ×{' '}
            {hoveredUnit.unit.item.widthM.toFixed(2)} ×{' '}
            {hoveredUnit.unit.item.heightM.toFixed(2)} m ·{' '}
            {hoveredUnit.unit.item.weightKg.toLocaleString('id-ID')} kg
          </div>
          <div className="mt-0.5 font-mono text-xs text-[#f4b084] tabular-nums">
            {Math.round(hoveredUnit.unit.item.lengthM * 100)}×
            {Math.round(hoveredUnit.unit.item.widthM * 100)}×
            {Math.round(hoveredUnit.unit.item.heightM * 100)} cm · Lapisan #
            {hoveredUnit.unit.layerIndex}
          </div>
        </div>
      )}

      {/* Subtle Pointer Hint: top-left on compact viewports, bottom-left on desktop >= 1280px (fades after first drag or zoom) */}
      <div
        data-testid="canvas-pointer-hint"
        aria-hidden={hasInteracted}
        className={`pointer-events-none absolute top-3 left-3 z-10 rounded-lg border border-slate-200/80 bg-white/85 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-[#526071] shadow-xs backdrop-blur-sm transition-opacity duration-300 motion-reduce:transition-none xl:top-auto xl:bottom-3 ${
          hasInteracted ? 'opacity-0' : 'opacity-100'
        }`}
      >
        Seret untuk putar · Gulir untuk zoom
      </div>

      {/* Floating Glass Control Bar (single compact row; horizontally scrollable on narrow mobile screens) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className="pointer-events-auto absolute right-3 bottom-3 z-20 flex max-w-[calc(100%-1.5rem)] flex-nowrap items-center gap-1 overflow-x-auto rounded-xl border border-slate-200/80 bg-white/90 p-1 shadow-xs backdrop-blur-sm"
      >
        {/* Camera Presets */}
        <div
          role="group"
          aria-label="Sudut kamera 3D"
          className="inline-flex shrink-0 items-center rounded-lg bg-slate-100/90 p-0.5 text-xs"
        >
          {CAMERA_PRESET_OPTIONS.map(([key, label]) => {
            const isActive = activeCameraPreset === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleSelectCameraPreset(key)}
                className={`rounded-md px-1.5 py-1 text-xs whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#183153] xl:px-2 ${
                  isActive
                    ? 'bg-white font-semibold text-[#183153] shadow-xs'
                    : 'font-medium text-[#526071] hover:text-[#183153]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Shell View Modes */}
        <div
          role="group"
          aria-label="Tampilan dinding kontainer"
          className="inline-flex shrink-0 items-center rounded-lg bg-slate-100/90 p-0.5 text-xs"
        >
          {SHELL_MODE_OPTIONS.map(([mode, label]) => {
            const isActive = activeShellMode === mode;
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleShellModeChange(mode)}
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#183153] xl:px-2 ${
                  isActive
                    ? 'bg-white font-semibold text-[#183153] shadow-xs'
                    : 'font-medium text-[#526071] hover:text-[#183153]'
                }`}
              >
                {mode === 'xray' && <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                {label}
              </button>
            );
          })}
        </div>

        {/* Sea Container Door Toggle */}
        {equipment.category === 'Sea Container' && (
          <button
            type="button"
            onClick={handleToggleDoors}
            aria-pressed={activeDoorsOpen}
            aria-label={activeDoorsOpen ? 'Tutup pintu kontainer' : 'Buka pintu kontainer'}
            title={
              activeDoorsOpen
                ? 'Pintu kontainer terbuka — klik untuk tutup'
                : 'Pintu kontainer tertutup — klik untuk buka'
            }
            className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-xs whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#183153] ${
              activeDoorsOpen
                ? 'border-slate-300 bg-slate-100 font-semibold text-[#183153]'
                : 'border-slate-200 bg-white font-medium text-[#526071] hover:border-slate-300 hover:text-[#183153]'
            }`}
          >
            <DoorOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Pintu
          </button>
        )}
      </div>
    </div>
  );
}
