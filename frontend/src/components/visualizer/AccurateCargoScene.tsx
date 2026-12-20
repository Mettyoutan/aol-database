'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { EquipmentSpec, PlacedCargoUnit } from '@/lib/cargoData';

export type ShellViewMode = 'cutaway' | 'xray' | 'solid';
export type CameraAnglePreset = 'iso' | 'side' | 'top' | 'rear';

interface AccurateCargoSceneProps {
  equipment: EquipmentSpec;
  placedUnits: PlacedCargoUnit[];
  shellMode: ShellViewMode;
  cameraPreset: CameraAnglePreset;
  presetTrigger: number;
  doorsOpen: boolean;
}

// Build realistic 3D mesh group per cargo item type (in exact meters)
function buildCargoUnitMesh(unit: PlacedCargoUnit): THREE.Group {
  const { template } = unit;
  const { lengthM: L, widthM: W, heightM: H, kind } = template;
  const g = new THREE.Group();

  if (kind === 'pallet') {
    // Wooden Euro pallet base (0.14m high): 3 runners + 5 top deck slats
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xc2955d, roughness: 0.85 });
    const runnerGeo = new THREE.BoxGeometry(L, 0.09, 0.09);
    for (const zOff of [-W / 2 + 0.05, 0, W / 2 - 0.05]) {
      const runner = new THREE.Mesh(runnerGeo, woodMat);
      runner.position.set(0, -H / 2 + 0.045, zOff);
      runner.castShadow = true;
      g.add(runner);
    }
    const slatGeo = new THREE.BoxGeometry(0.16, 0.03, W);
    for (let i = 0; i < 5; i++) {
      const slat = new THREE.Mesh(slatGeo, woodMat);
      slat.position.set(-L / 2 + 0.1 + (i * (L - 0.2)) / 4, -H / 2 + 0.105, 0);
      g.add(slat);
    }

    // Stacked shrink-wrapped cargo block resting on the pallet
    const cargoH = H - 0.13;
    const cargoGeo = new THREE.BoxGeometry(L * 0.94, cargoH, W * 0.92);
    const cargoMat = new THREE.MeshStandardMaterial({
      color: 0xd6b184,
      roughness: 0.55,
      metalness: 0.05,
    });
    const cargoMesh = new THREE.Mesh(cargoGeo, cargoMat);
    cargoMesh.position.set(0, -H / 2 + 0.13 + cargoH / 2, 0);
    cargoMesh.castShadow = true;
    cargoMesh.receiveShadow = true;
    cargoMesh.userData = { unit };
    g.add(cargoMesh);

    // Subtle tension straps around the wrapped load
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x183153, roughness: 0.5 });
    const strapGeo = new THREE.BoxGeometry(0.03, cargoH + 0.01, W * 0.935);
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
    // Realistic 200L steel industrial drum with rolling hoops & bung caps
    const radius = Math.min(L, W) * 0.47;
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
    const hoopGeo = new THREE.TorusGeometry(radius + 0.008, 0.014, 8, 20);
    for (const yOff of [-H * 0.44, -H * 0.14, H * 0.14, H * 0.44]) {
      const hoop = new THREE.Mesh(hoopGeo, hoopMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = yOff;
      g.add(hoop);
    }

    // Center white hazard/spec stripe
    const bandGeo = new THREE.CylinderGeometry(radius + 0.004, radius + 0.004, H * 0.22, 20, 1, true);
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.6 });
    g.add(new THREE.Mesh(bandGeo, bandMat));
    return g;
  }

  if (kind === 'crate') {
    // Heavy wooden machinery crate with exposed outer timber battens
    const innerGeo = new THREE.BoxGeometry(L * 0.94, H * 0.94, W * 0.94);
    const innerMat = new THREE.MeshStandardMaterial({ color: 0xb68b52, roughness: 0.85 });
    const inner = new THREE.Mesh(innerGeo, innerMat);
    inner.castShadow = true;
    inner.receiveShadow = true;
    inner.userData = { unit };
    g.add(inner);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x8a6230, roughness: 0.9 });
    // Horizontal top & bottom perimeter rails
    const hRailL = new THREE.BoxGeometry(L, 0.08, 0.06);
    for (const yOff of [-H / 2 + 0.04, 0, H / 2 - 0.04]) {
      for (const zOff of [-W / 2 + 0.03, W / 2 - 0.03]) {
        const rail = new THREE.Mesh(hRailL, frameMat);
        rail.position.set(0, yOff, zOff);
        g.add(rail);
      }
    }
    // Vertical corner posts
    const vPost = new THREE.BoxGeometry(0.08, H, 0.08);
    for (const xOff of [-L / 2 + 0.04, L / 2 - 0.04]) {
      for (const zOff of [-W / 2 + 0.04, W / 2 - 0.04]) {
        const post = new THREE.Mesh(vPost, frameMat);
        post.position.set(xOff, 0, zOff);
        g.add(post);
      }
    }
    return g;
  }

  if (kind === 'coldbox') {
    // Insulated arctic-white thermal chest with sea-teal lid seam & clasps
    const boxGeo = new THREE.BoxGeometry(L, H * 0.82, W);
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf2f7f9, roughness: 0.35, metalness: 0.08 });
    const body = new THREE.Mesh(boxGeo, whiteMat);
    body.position.y = -H * 0.09;
    body.castShadow = true;
    body.receiveShadow = true;
    body.userData = { unit };
    g.add(body);

    const lidGeo = new THREE.BoxGeometry(L + 0.015, H * 0.18, W + 0.015);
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

  // Default: 'carton' — Export corrugated carton with top tape seam & white shipping label
  const cartonGeo = new THREE.BoxGeometry(L, H, W);
  const cartonMat = new THREE.MeshStandardMaterial({ color: 0xcf9f6e, roughness: 0.82 });
  const carton = new THREE.Mesh(cartonGeo, cartonMat);
  carton.castShadow = true;
  carton.receiveShadow = true;
  carton.userData = { unit };
  g.add(carton);

  // Top center packing tape
  const tapeGeo = new THREE.BoxGeometry(L * 0.99, 0.008, 0.055);
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xe6cfa8, roughness: 0.4 });
  const tape = new THREE.Mesh(tapeGeo, tapeMat);
  tape.position.y = H / 2 + 0.004;
  g.add(tape);

  // Crisp shipping label on front face
  const labelGeo = new THREE.PlaneGeometry(L * 0.32, H * 0.32);
  const labelMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const label = new THREE.Mesh(labelGeo, labelMat);
  label.position.set(-L * 0.2, H * 0.12, W / 2 + 0.004);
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
}: AccurateCargoSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rootGroupRef = useRef<THREE.Group | null>(null);
  const clickableMeshesRef = useRef<THREE.Object3D[]>([]);
  const [hoveredUnit, setHoveredUnit] = useState<{
    unit: PlacedCargoUnit;
    x: number;
    y: number;
  } | null>(null);

  const targetSphericalRef = useRef({ theta: 0.62, phi: 1.12, radius: 11.4 });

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
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const onDown = (e: PointerEvent) => {
      dragging = true;
      prev = { x: e.clientX, y: e.clientY };
      renderer.domElement.style.cursor = 'grabbing';
    };

    const onMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (dragging) {
        targetSphericalRef.current.theta -= (e.clientX - prev.x) * 0.0075;
        targetSphericalRef.current.phi = Math.max(
          0.18,
          Math.min(1.48, targetSphericalRef.current.phi - (e.clientY - prev.y) * 0.0075),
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
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      currentSpherical.theta += (targetSphericalRef.current.theta - currentSpherical.theta) * 0.1;
      currentSpherical.phi += (targetSphericalRef.current.phi - currentSpherical.phi) * 0.1;
      currentSpherical.radius += (targetSphericalRef.current.radius - currentSpherical.radius) * 0.1;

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
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
  }, []);

  // Adjust camera distance automatically when switching equipment size or preset
  useEffect(() => {
    const baseDist = Math.max(5.2, equipment.lengthM * 1.32 + 3.4);
    if (cameraPreset === 'iso') {
      targetSphericalRef.current = { theta: 0.62, phi: 1.1, radius: baseDist };
    } else if (cameraPreset === 'side') {
      targetSphericalRef.current = { theta: 0.02, phi: 1.44, radius: baseDist * 0.96 };
    } else if (cameraPreset === 'top') {
      targetSphericalRef.current = { theta: 0.01, phi: 0.22, radius: baseDist * 1.08 };
    } else if (cameraPreset === 'rear') {
      targetSphericalRef.current = { theta: Math.PI / 2 - 0.18, phi: 1.28, radius: baseDist * 0.88 };
    }
  }, [equipment.lengthM, cameraPreset, presetTrigger]);

  // Rebuild Container / Air ULD + Accurately Packed 3D Cargo Units
  useEffect(() => {
    const root = rootGroupRef.current;
    if (!root) return;

    while (root.children.length > 0) {
      root.remove(root.children[0]);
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
    const floorMat = new THREE.MeshStandardMaterial({
      color: isAir ? 0x8b98a5 : 0x9c7b52,
      roughness: isAir ? 0.45 : 0.85,
      metalness: isAir ? 0.55 : 0.05,
    });
    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(L + 0.08, 0.08, W + 0.08), floorMat);
    floorMesh.position.y = -H / 2 - 0.04;
    floorMesh.receiveShadow = true;
    containerGroup.add(floorMesh);

    // Steel chassis perimeter beam
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x183153,
      roughness: 0.5,
      metalness: 0.45,
    });
    const chassisEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(L + 0.08, 0.08, W + 0.08)),
      new THREE.LineBasicMaterial({ color: 0x183153 }),
    );
    chassisEdges.position.y = floorMesh.position.y;
    containerGroup.add(chassisEdges);

    // 2. Shell Walls (Contoured Air ULD vs Corrugated Sea Container)
    const wallColor = isAir ? 0x9ba7b4 : 0xc44d29;
    const wallMatSolid = new THREE.MeshStandardMaterial({
      color: wallColor,
      roughness: isAir ? 0.35 : 0.62,
      metalness: isAir ? 0.65 : 0.25,
      side: THREE.DoubleSide,
    });
    const wallMatXray = new THREE.MeshStandardMaterial({
      color: wallColor,
      transparent: true,
      opacity: 0.14,
      roughness: 0.4,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    if (isAir) {
      // Authentic contoured aircraft-belly ULD silhouette (chamfered lower-right corner)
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
        shellMode === 'solid'
          ? new THREE.MeshStandardMaterial({
              color: 0xa5b1bd,
              roughness: 0.35,
              metalness: 0.65,
              transparent: true,
              opacity: 0.88,
            })
          : wallMatXray;
      containerGroup.add(new THREE.Mesh(uldGeo, uldShellMat));
      containerGroup.add(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(uldGeo, 20),
          new THREE.LineBasicMaterial({ color: 0x183153, transparent: true, opacity: 0.75 }),
        ),
      );
    } else {
      const activeMat = shellMode === 'xray' ? wallMatXray : wallMatSolid;
      const wallThick = 0.05;

      // Back far wall (-Z) — always visible
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(L, H, wallThick), activeMat);
      backWall.position.set(0, 0, -W / 2 - wallThick / 2);
      backWall.receiveShadow = true;
      containerGroup.add(backWall);

      // Front bulkhead (-X) — always visible
      const frontWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, H, W), activeMat);
      frontWall.position.set(-L / 2 - wallThick / 2, 0, 0);
      containerGroup.add(frontWall);

      // Corrugation ribs on back wall for authentic steel container feel
      const ribCount = Math.max(10, Math.round(L * 3));
      const ribGeo = new THREE.BoxGeometry(0.06, H * 0.94, 0.03);
      for (let i = 1; i < ribCount; i++) {
        const rib = new THREE.Mesh(ribGeo, activeMat);
        rib.position.set(-L / 2 + (L * i) / ribCount, 0, -W / 2 - wallThick);
        containerGroup.add(rib);
      }

      // Near wall (+Z) and Roof (+Y): hidden in 'cutaway', translucent in 'xray', solid in 'solid'
      if (shellMode !== 'cutaway') {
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
      const openAngle = doorsOpen ? 1.75 : 0;

      // Left rear door pivot (-Z corner)
      const leftDoorPivot = new THREE.Group();
      leftDoorPivot.position.set(L / 2, 0, -W / 2);
      const leftDoorMesh = new THREE.Mesh(doorGeo, shellMode === 'xray' ? wallMatXray : wallMatSolid);
      leftDoorMesh.position.set(0, 0, doorW / 2);
      leftDoorPivot.add(leftDoorMesh);
      leftDoorPivot.rotation.y = openAngle;
      containerGroup.add(leftDoorPivot);

      // Right rear door pivot (+Z corner)
      const rightDoorPivot = new THREE.Group();
      rightDoorPivot.position.set(L / 2, 0, W / 2);
      const rightDoorMesh = new THREE.Mesh(doorGeo, shellMode === 'xray' ? wallMatXray : wallMatSolid);
      rightDoorMesh.position.set(0, 0, -doorW / 2);
      rightDoorPivot.add(rightDoorMesh);
      rightDoorPivot.rotation.y = -openAngle;
      containerGroup.add(rightDoorPivot);

      // ISO structural corner posts & wireframe envelope
      const envelope = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(L, H, W)),
        new THREE.LineBasicMaterial({ color: 0x183153, transparent: true, opacity: 0.7 }),
      );
      containerGroup.add(envelope);

      // Corner casting blocks (8 ISO steel corners)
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
    const tickMat = new THREE.LineBasicMaterial({ color: 0x4e5d6c, transparent: true, opacity: 0.7 });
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
  }, [equipment, placedUnits, shellMode, doorsOpen]);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-[#f3f0e8]">
      {hoveredUnit && (
        <div
          className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-full rounded-lg border border-[#183153] bg-[#183153] px-3 py-2 text-xs text-white shadow-lg"
          style={{ left: hoveredUnit.x, top: Math.max(52, hoveredUnit.y - 12) }}
        >
          <div className="font-bold">{hoveredUnit.unit.template.name}</div>
          <div className="mt-0.5 font-mono text-[11px] text-[#cbd8e6]">
            {hoveredUnit.unit.template.lengthM.toFixed(2)} ×{' '}
            {hoveredUnit.unit.template.widthM.toFixed(2)} ×{' '}
            {hoveredUnit.unit.template.heightM.toFixed(2)} m · {hoveredUnit.unit.template.weightKg}{' '}
            kg
          </div>
          <div className="text-[10px] text-[#f4b084]">Lapisan tumpuk #{hoveredUnit.unit.layerIndex}</div>
        </div>
      )}

      {/* Subtle Bottom Controls Hint */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-2 rounded-md border border-[#dcd5c7] bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[#4e5d6c] shadow-xs">
        <span>Seret untuk putar 3D</span>
        <span>·</span>
        <span>Gulir untuk zoom</span>
        <span>·</span>
        <span>Arahkan kursor ke muatan untuk detail dimensi</span>
      </div>
    </div>
  );
}
