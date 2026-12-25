import React, { useMemo } from 'react';
import * as THREE from 'three';
import { EQUIPMENT_CATALOG } from '../data/equipment';
import { useStore } from '../store/useStore';

const buttonTexCache = new Map();
function getButtonTexture(label, sublabel, bg = '#0B2A5B', border = '#1677FF', textCol = '#FFFFFF') {
  const key = `${label}|${sublabel}|${bg}|${border}|${textCol}`;
  if (buttonTexCache.has(key)) return buttonTexCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(4, 4, 504, 136, 24);
  ctx.fill();

  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = textCol;
  ctx.font = 'bold 34px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, sublabel ? 54 : 74);

  if (sublabel) {
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 22px Inter, system-ui, sans-serif';
    ctx.fillText(sublabel, 256, 102);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  buttonTexCache.set(key, tex);
  return tex;
}

function getHeaderTexture() {
  const key = '__vr_header_v1__';
  if (buttonTexCache.has(key)) return buttonTexCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#071B3A';
  ctx.beginPath();
  ctx.roundRect(4, 4, 1016, 152, 24);
  ctx.fill();

  ctx.strokeStyle = '#1677FF';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 42px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('A5X INNOVATION LAB · VR WORKSPACE', 512, 68);

  ctx.fillStyle = '#93C5FD';
  ctx.font = '500 21px Inter, system-ui, sans-serif';
  ctx.fillText('L-Stick: Walk · R-Stick: Turn · Trigger: Grab/Draw/Drawer · A/X: Sit/Laptop Lid · B/Y: Menu', 512, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  buttonTexCache.set(key, tex);
  return tex;
}

function buildEquipmentPanelTexture(item) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#081834';
  ctx.beginPath();
  ctx.roundRect(6, 6, 1012, 628, 28);
  ctx.fill();

  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Header badge
  ctx.fillStyle = '#1677FF';
  ctx.beginPath();
  ctx.roundRect(36, 32, 300, 42, 12);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 20px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText((item.category || 'EQUIPMENT').toUpperCase(), 186, 59);

  // Title & Lab
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 38px Inter, system-ui, sans-serif';
  ctx.fillText(item.name || 'Lab Equipment', 36, 116);

  ctx.fillStyle = '#93C5FD';
  ctx.font = '600 22px Inter, system-ui, sans-serif';
  ctx.fillText(`${item.lab || ''}  ·  ${item.status || 'Online'}`, 36, 152);

  // Description (word wrap)
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '400 22px Inter, system-ui, sans-serif';
  const words = (item.description || '').split(' ');
  let line = '';
  let y = 204;
  for (const w of words) {
    const test = line + w + ' ';
    if (ctx.measureText(test).width > 940) {
      ctx.fillText(line.trim(), 36, y);
      line = w + ' ';
      y += 30;
      if (y > 300) break;
    } else {
      line = test;
    }
  }
  if (line.trim() && y <= 300) ctx.fillText(line.trim(), 36, y);

  // Specs
  const specs = Object.entries(item.specs || {}).slice(0, 5);
  let sy = 345;
  for (const [k, v] of specs) {
    ctx.fillStyle = '#0F294D';
    ctx.beginPath();
    ctx.roundRect(36, sy - 26, 952, 42, 10);
    ctx.fill();

    ctx.fillStyle = '#60A5FA';
    ctx.font = 'bold 20px Inter, system-ui, sans-serif';
    ctx.fillText(k, 52, sy);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '500 20px Inter, system-ui, sans-serif';
    ctx.fillText(String(v).slice(0, 56), 340, sy);
    sy += 52;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function SpatialButton({ position, size = [0.44, 0.125], label, sublabel, bg, border, vrAction, hoveredAction }) {
  const tex = useMemo(
    () => getButtonTexture(label, sublabel, bg, border),
    [label, sublabel, bg, border]
  );
  const isHovered = hoveredAction === vrAction;

  return (
    <mesh
      position={position}
      scale={isHovered ? 1.06 : 1.0}
      userData={{ vrInteractable: true, vrAction }}
    >
      <planeGeometry args={size} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  );
}

const VR_HOTSPOTS = [
  { id: 'bambu-mini', pos: [15.42, 1.38, 9.7] },
  { id: 'bambu-a1-ams', pos: [31.5, 1.35, 2.35] },
  { id: 'beta-smart-display', pos: [24.0, 1.65, 0.55] },
  { id: 'gamma-digital-wall', pos: [40.0, 1.65, 0.55] },
  { id: 'gamma-vr-headset', pos: [46.5, 1.3, 9.8] },
  { id: 'gamma-race-arena', pos: [51.9, 1.1, 8.2] },
  { id: 'gamma-soccer-arena', pos: [54.7, 1.1, 2.9] },
];

export function VRSpatialUI({ menuPos, menuYaw, hoveredAction }) {
  const vrMenuOpen = useStore((s) => s.vrMenuOpen);
  const vrEquipmentId = useStore((s) => s.vrEquipmentId);
  const isTourActive = useStore((s) => s.isTourActive);

  const headerTex = useMemo(() => getHeaderTexture(), []);
  const equipItem = vrEquipmentId ? EQUIPMENT_CATALOG[vrEquipmentId] : null;
  const equipTex = useMemo(
    () => (equipItem ? buildEquipmentPanelTexture(equipItem) : null),
    [equipItem]
  );

  return (
    <group name="vr-spatial-ui-root">
      {/* 1. Floating Equipment Inspection Beacons (trigger to open 3D spec panel) */}
      {VR_HOTSPOTS.map((hs) => {
        const action = `inspect:${hs.id}`;
        const isHov = hoveredAction === action;
        return (
          <mesh
            key={hs.id}
            position={hs.pos}
            scale={isHov ? 1.35 : 1.0}
            userData={{ vrInteractable: true, vrAction: action }}
          >
            <sphereGeometry args={[0.11, 14, 14]} />
            <meshBasicMaterial
              color={isHov ? '#34D399' : '#38BDF8'}
              transparent
              opacity={0.78}
            />
          </mesh>
        );
      })}

      {/* 2. Floating Spatial Control Deck + EXIT VR Button */}
      {vrMenuOpen && (
        <group position={menuPos} rotation={[0, menuYaw, 0]}>
          {/* Backdrop Card */}
          <mesh position={[0, -0.04, -0.02]}>
            <planeGeometry args={[1.64, 1.06]} />
            <meshBasicMaterial color="#061229" transparent opacity={0.92} />
          </mesh>

          {/* Header */}
          <mesh position={[0, 0.34, 0]}>
            <planeGeometry args={[1.54, 0.22]} />
            <meshBasicMaterial map={headerTex} toneMapped={false} />
          </mesh>

          {/* Row 1: Quick Lab Teleport */}
          <SpatialButton
            position={[-0.54, 0.12, 0.01]}
            size={[0.34, 0.11]}
            label="Plaza"
            sublabel="Entrance"
            vrAction="teleport:exterior"
            hoveredAction={hoveredAction}
          />
          <SpatialButton
            position={[-0.18, 0.12, 0.01]}
            size={[0.34, 0.11]}
            label="Lab Alpha"
            sublabel="Foundation"
            vrAction="teleport:alpha"
            hoveredAction={hoveredAction}
          />
          <SpatialButton
            position={[0.18, 0.12, 0.01]}
            size={[0.34, 0.11]}
            label="Lab Beta"
            sublabel="Development"
            vrAction="teleport:beta"
            hoveredAction={hoveredAction}
          />
          <SpatialButton
            position={[0.54, 0.12, 0.01]}
            size={[0.34, 0.11]}
            label="Lab Gamma"
            sublabel="Innovation"
            vrAction="teleport:gamma"
            hoveredAction={hoveredAction}
          />

          {/* Row 2: Arena + Workspace Actions */}
          <SpatialButton
            position={[-0.48, -0.04, 0.01]}
            size={[0.46, 0.11]}
            label="Robotics Arena"
            sublabel="Autonomy Bay"
            vrAction="teleport:gamma-arena"
            hoveredAction={hoveredAction}
          />
          <SpatialButton
            position={[0.0, -0.04, 0.01]}
            size={[0.46, 0.11]}
            label="Reset Chairs"
            sublabel="Restore Layout"
            bg="#0F294D"
            border="#38BDF8"
            vrAction="action:reset-chairs"
            hoveredAction={hoveredAction}
          />
          <SpatialButton
            position={[0.48, -0.04, 0.01]}
            size={[0.46, 0.11]}
            label="Clear Board"
            sublabel="Whiteboard"
            bg="#0F294D"
            border="#38BDF8"
            vrAction="action:clear-board"
            hoveredAction={hoveredAction}
          />

          {/* Row 3: Guided Automated Tour Button */}
          <SpatialButton
            position={[0.0, -0.19, 0.01]}
            size={[0.96, 0.11]}
            label={isTourActive ? 'STOP TOUR' : 'START TOUR'}
            sublabel={isTourActive ? 'Resume Free Walk' : 'Auto Campus Simulation'}
            bg={isTourActive ? '#7C2D12' : '#0D3B66'}
            border={isTourActive ? '#FB923C' : '#38BDF8'}
            vrAction="action:toggle-tour"
            hoveredAction={hoveredAction}
          />

          {/* Row 4: Hide Menu & Dedicated EXIT VR Button */}
          <SpatialButton
            position={[-0.36, -0.35, 0.01]}
            size={[0.62, 0.13]}
            label="HIDE MENU"
            sublabel="Press B / Y to Reopen"
            bg="#1E293B"
            border="#64748B"
            vrAction="action:hide-menu"
            hoveredAction={hoveredAction}
          />
          <SpatialButton
            position={[0.36, -0.35, 0.01]}
            size={[0.62, 0.13]}
            label="EXIT VR"
            sublabel="Return to Website"
            bg="#991B1B"
            border="#F87171"
            vrAction="action:exit-vr"
            hoveredAction={hoveredAction}
          />
        </group>
      )}

      {/* 3. Spatial Equipment Info Panel (when an item is inspected in VR) */}
      {equipTex && (
        <group position={[menuPos[0], menuPos[1] + 0.62, menuPos[2]]} rotation={[0, menuYaw, 0]}>
          <mesh position={[0, 0, 0]}>
            <planeGeometry args={[1.6, 1.0]} />
            <meshBasicMaterial map={equipTex} toneMapped={false} />
          </mesh>
          <SpatialButton
            position={[0.56, -0.40, 0.02]}
            size={[0.36, 0.11]}
            label="CLOSE"
            bg="#7F1D1D"
            border="#F87171"
            vrAction="action:close-equip"
            hoveredAction={hoveredAction}
          />
        </group>
      )}
    </group>
  );
}
