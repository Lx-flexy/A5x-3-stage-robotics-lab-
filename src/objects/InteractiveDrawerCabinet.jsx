import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { drawerRegistry } from './drawerRegistry';

const DEFAULT_DRAWER_SPECS = [
  { label: 'RESISTORS', color: '#3B82F6' },
  { label: 'CAPACITORS', color: '#F59E0B' },
  { label: 'LEDs', color: '#EF4444' },
  { label: 'ICs', color: '#10B981' },
  { label: 'TRANSISTORS', color: '#8B5CF6' },
  { label: 'DIODES', color: '#06B6D4' },
];

const labelTexCache = new Map();
function getDrawerLabelTexture(text) {
  if (labelTexCache.has(text)) return labelTexCache.get(text);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 26px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  labelTexCache.set(text, tex);
  return tex;
}

function SlidingTray({ id, label, accentColor, localPos, drawerW, drawerH, drawerD, cabinetRef }) {
  const trayRef = useRef();
  const labelTex = useMemo(() => getDrawerLabelTexture(label), [label]);

  useEffect(() => {
    const grp = trayRef.current;
    if (!grp) return;
    if (cabinetRef.current) cabinetRef.current.updateMatrixWorld(true);
    grp.updateWorldMatrix(true, false);

    const worldPos = new THREE.Vector3();
    grp.getWorldPosition(worldPos);

    drawerRegistry.register(id, {
      label: `${label} Drawer`,
      worldPos,
      radius: 0.20,
      setSlide: (progress) => {
        if (trayRef.current) {
          trayRef.current.position.z = localPos[2] + progress * (drawerD * 0.65);
        }
      },
    });

    return () => drawerRegistry.unregister(id);
  }, [id, label, localPos, drawerD, cabinetRef]);

  return (
    <group ref={trayRef} position={localPos}>
      {/* Drawer Tray Body */}
      <mesh position={[0, 0, -drawerD / 2 + 0.01]} castShadow>
        <boxGeometry args={[drawerW, drawerH, drawerD]} />
        <meshStandardMaterial color="#64748B" roughness={0.55} />
      </mesh>
      {/* Front Faceplate */}
      <mesh position={[0, 0, 0.012]}>
        <boxGeometry args={[drawerW + 0.008, drawerH + 0.006, 0.014]} />
        <meshStandardMaterial color="#94A3B8" roughness={0.45} metalness={0.2} />
      </mesh>
      {/* Crisp Label */}
      <mesh position={[0, 0.006, 0.021]}>
        <planeGeometry args={[drawerW * 0.72, drawerH * 0.52]} />
        <meshBasicMaterial map={labelTex} toneMapped={false} />
      </mesh>
      {/* Pull Handle */}
      <mesh position={[0, -drawerH * 0.30, 0.024]}>
        <boxGeometry args={[drawerW * 0.32, 0.012, 0.014]} />
        <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* Colorful Electronic Parts Inside */}
      <mesh position={[-drawerW * 0.22, 0.005, -drawerD * 0.45]}>
        <boxGeometry args={[drawerW * 0.35, drawerH * 0.45, drawerD * 0.5]} />
        <meshStandardMaterial color={accentColor} roughness={0.5} />
      </mesh>
      <mesh position={[drawerW * 0.22, 0.005, -drawerD * 0.45]}>
        <boxGeometry args={[drawerW * 0.32, drawerH * 0.45, drawerD * 0.5]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.5} roughness={0.35} />
      </mesh>
    </group>
  );
}

/**
 * Interactive 6-Drawer Labelled Component Cabinet (Beta & Gamma).
 * Each drawer slides open/closed smoothly when aimed at and pressed with 'F'.
 */
export function InteractiveDrawerCabinet({
  idPrefix = 'cab',
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  width = 0.88,
  height = 0.38,
  depth = 0.36,
}) {
  const cabinetRef = useRef();
  const cols = 2;
  const rows = 3;
  const drawerW = (width - 0.06) / cols;
  const drawerH = (height - 0.06) / rows;
  const drawerD = depth - 0.04;

  const trays = useMemo(() => {
    const list = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const spec = DEFAULT_DRAWER_SPECS[idx % DEFAULT_DRAWER_SPECS.length];
        const x = (c - 0.5) * (drawerW + 0.015);
        const y = (1 - r) * (drawerH + 0.012);
        const z = depth / 2 - 0.01;
        list.push({
          id: `${idPrefix}-drawer-${idx}`,
          label: spec.label,
          accentColor: spec.color,
          localPos: [x, y, z],
        });
      }
    }
    return list;
  }, [idPrefix, drawerW, drawerH, depth]);

  return (
    <group ref={cabinetRef} position={position} rotation={rotation}>
      {/* Outer Steel Housing */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.35} />
      </mesh>

      {trays.map((t) => (
        <SlidingTray
          key={t.id}
          id={t.id}
          label={t.label}
          accentColor={t.accentColor}
          localPos={t.localPos}
          drawerW={drawerW}
          drawerH={drawerH}
          drawerD={drawerD}
          cabinetRef={cabinetRef}
        />
      ))}
    </group>
  );
}
