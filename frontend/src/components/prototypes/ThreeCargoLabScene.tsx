'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { EquipmentSpec } from '@/data/prototypeData';

interface ThreeCargoLabSceneProps {
  equipment: EquipmentSpec;
  weightKg: number;
  xrayMode: boolean;
}

export default function ThreeCargoLabScene({
  equipment,
  weightKg,
  xrayMode,
}: ThreeCargoLabSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigGroupRef = useRef<THREE.Group | null>(null);
  const userRotRef = useRef({ y: -0.55, x: 0.28 });

  // Setup Three.js studio scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xefeae0);

    const camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      100,
    );
    camera.position.set(0, 2.4, 9.2);
    camera.lookAt(0, 0.2, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    // Studio lighting
    const hemi = new THREE.HemisphereLight(0xfffdf7, 0xb8afa0, 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
    keyLight.position.set(6, 10, 7);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd1fae5, 0.55);
    fillLight.position.set(-7, 4, -5);
    scene.add(fillLight);

    // Subtle architectural floor grid
    const floorGrid = new THREE.GridHelper(16, 16, 0xc7bfb0, 0xded8cc);
    floorGrid.position.y = -1.35;
    scene.add(floorGrid);

    const rigGroup = new THREE.Group();
    scene.add(rigGroup);
    rigGroupRef.current = rigGroup;

    // Interactive drag to rotate
    let dragging = false;
    let prev = { x: 0, y: 0 };

    const onDown = (e: PointerEvent) => {
      dragging = true;
      prev = { x: e.clientX, y: e.clientY };
      renderer.domElement.style.cursor = 'grabbing';
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      userRotRef.current.y += (e.clientX - prev.x) * 0.008;
      userRotRef.current.x = Math.max(
        -0.25,
        Math.min(0.85, userRotRef.current.x + (e.clientY - prev.y) * 0.006),
      );
      prev = { x: e.clientX, y: e.clientY };
    };
    const onUp = () => {
      dragging = false;
      renderer.domElement.style.cursor = 'grab';
    };

    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(container.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      if (!dragging) {
        userRotRef.current.y += 0.0035;
      }
      if (rigGroupRef.current) {
        rigGroupRef.current.rotation.y += (userRotRef.current.y - rigGroupRef.current.rotation.y) * 0.1;
        rigGroupRef.current.rotation.x += (userRotRef.current.x - rigGroupRef.current.rotation.x) * 0.1;
      }
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
  }, []);

  // Rebuild container & stacked cargo crates when equipment, weight, or xrayMode changes
  useEffect(() => {
    const rig = rigGroupRef.current;
    if (!rig) return;

    while (rig.children.length > 0) {
      rig.remove(rig.children[0]);
    }

    // Normalize container dimensions to fit comfortably in view
    const maxDim = Math.max(equipment.lengthM, equipment.widthM, equipment.heightM);
    const scale = 5.4 / maxDim;
    const L = Math.max(2.2, equipment.lengthM * scale);
    const W = Math.max(1.6, equipment.widthM * scale);
    const H = Math.max(1.5, equipment.heightM * scale);

    const isAir = equipment.category === 'Air ULD';
    const shellColor = isAir ? 0x334155 : 0xc85a28; // Slate aluminum for Air ULD, maritime rust-orange for Sea Container

    // Floor base plate
    const baseGeo = new THREE.BoxGeometry(L + 0.08, 0.12, W + 0.08);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.6,
      metalness: 0.4,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -H / 2 - 0.06;
    rig.add(baseMesh);

    // Container hull
    const hullGeo = new THREE.BoxGeometry(L, H, W);
    const hullMat = new THREE.MeshStandardMaterial({
      color: shellColor,
      transparent: true,
      opacity: xrayMode ? 0.18 : 0.72,
      roughness: isAir ? 0.35 : 0.65,
      metalness: isAir ? 0.6 : 0.25,
      depthWrite: !xrayMode,
    });
    const hullMesh = new THREE.Mesh(hullGeo, hullMat);
    rig.add(hullMesh);

    // Crisp structural frame edges
    const edges = new THREE.EdgesGeometry(hullGeo);
    const edgeMat = new THREE.LineBasicMaterial({ color: isAir ? 0x0f172a : 0x7c2d12 });
    rig.add(new THREE.LineSegments(edges, edgeMat));

    // Corrugated ribs along the length for visual authenticity
    const ribCount = isAir ? 4 : Math.max(6, Math.round(L * 2.5));
    const ribGeo = new THREE.BoxGeometry(0.04, H * 0.94, W + 0.04);
    const ribMat = new THREE.MeshStandardMaterial({
      color: shellColor,
      transparent: true,
      opacity: xrayMode ? 0.28 : 0.55,
      roughness: 0.5,
    });
    for (let i = 1; i < ribCount; i++) {
      const rib = new THREE.Mesh(ribGeo, ribMat);
      rib.position.x = -L / 2 + (L * i) / ribCount;
      rig.add(rib);
    }

    // Dynamic 3D Cargo Crates stacked inside based on weightKg / payloadKg
    const ratio = Math.min(1, Math.max(0.04, weightKg / Math.max(equipment.payloadKg, 1)));
    const cols = Math.max(2, Math.round(L * 1.4));
    const rows = 2;
    const layers = 2;
    const totalSlots = cols * rows * layers;
    const cratesToRender = Math.max(1, Math.round(ratio * totalSlots));

    const pad = 0.14;
    const crateL = (L - pad * 2) / cols - 0.06;
    const crateH = (H - pad * 2) / layers - 0.06;
    const crateW = (W - pad * 2) / rows - 0.06;

    const crateGeo = new THREE.BoxGeometry(crateL, crateH, crateW);
    const cratePalette = [0xd4a373, 0xbc8a5f, 0xe6ccb2, 0x0f766e];

    let placed = 0;
    for (let y = 0; y < layers && placed < cratesToRender; y++) {
      for (let x = 0; x < cols && placed < cratesToRender; x++) {
        for (let z = 0; z < rows && placed < cratesToRender; z++) {
          const mat = new THREE.MeshStandardMaterial({
            color: cratePalette[(placed * 3 + y) % cratePalette.length],
            roughness: 0.7,
          });
          const crate = new THREE.Mesh(crateGeo, mat);
          crate.position.set(
            -L / 2 + pad + crateL / 2 + x * (crateL + 0.06),
            -H / 2 + pad + crateH / 2 + y * (crateH + 0.06),
            -W / 2 + pad + crateW / 2 + z * (crateW + 0.06),
          );
          rig.add(crate);

          const cEdges = new THREE.EdgesGeometry(crateGeo);
          const cLine = new THREE.LineSegments(
            cEdges,
            new THREE.LineBasicMaterial({ color: 0x451a03, transparent: true, opacity: 0.35 }),
          );
          cLine.position.copy(crate.position);
          rig.add(cLine);
          placed++;
        }
      }
    }
  }, [equipment, weightKg, xrayMode]);

  return <div ref={mountRef} className="h-full w-full" />;
}
