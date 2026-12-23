import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useStore } from '../store/useStore';
import { laptopRegistry } from '../objects/laptopRegistry';

// Exact visual tabletop surfaces (true topY, never collision AABB heights)
const TABLE_SURFACES = [
  // Lab Alpha
  { minX: 6.6, maxX: 9.4, minZ: 1.09, maxZ: 1.81, topY: 0.74, name: 'Teacher Desk' },
  { minX: 3.76, maxX: 5.24, minZ: 3.84, maxZ: 9.36, topY: 0.75, name: 'Conference Table' },
  { minX: 10.76, maxX: 12.24, minZ: 3.84, maxZ: 9.36, topY: 0.75, name: 'Conference Table' },
  { minX: 15.04, maxX: 15.80, minZ: 0.6, maxZ: 4.2, topY: 0.765, name: 'Workstation Desk' },
  { minX: 15.03, maxX: 15.81, minZ: 8.6, maxZ: 10.8, topY: 0.75, name: '3D Printer Table' },
  { minX: 0.12, maxX: 0.92, minZ: 2.2, maxZ: 6.2, topY: 0.85, name: 'Soldering Bench' },
  // Lab Beta
  { minX: 22.6, maxX: 25.4, minZ: 1.1, maxZ: 1.85, topY: 0.75, name: 'Teacher Desk' },
  { minX: 19.76, maxX: 21.24, minZ: 3.84, maxZ: 9.36, topY: 0.75, name: 'Conference Table' },
  { minX: 26.76, maxX: 28.24, minZ: 3.84, maxZ: 9.36, topY: 0.75, name: 'Conference Table' },
  { minX: 31.0, maxX: 31.85, minZ: 7.6, maxZ: 11.8, topY: 0.76, name: 'Workstation Desk' },
  // Lab Gamma
  { minX: 35.7, maxX: 44.3, minZ: 0.05, maxZ: 0.60, topY: 0.85, name: 'Credenza Counter' },
  { minX: 35.76, maxX: 37.24, minZ: 3.44, maxZ: 8.96, topY: 0.75, name: 'Conference Table' },
  { minX: 42.76, maxX: 44.24, minZ: 3.44, maxZ: 8.96, topY: 0.75, name: 'Conference Table' },
];

function getTableSurfaceAt(x, z) {
  // Keep 12cm margin from table edges so laptop sits cleanly on top
  const pad = 0.12;
  for (let i = 0; i < TABLE_SURFACES.length; i++) {
    const s = TABLE_SURFACES[i];
    if (x >= s.minX + pad && x <= s.maxX - pad && z >= s.minZ + pad && z <= s.maxZ - pad) {
      return s;
    }
  }
  return null;
}

export function LaptopController() {
  const { camera } = useThree();
  const ringRef = useRef();
  const timerRef = useRef(0);
  const stateRef = useRef({
    rotOffset: Math.PI,
    keys: { q: false, r: false },
    canPlace: false,
    surface: null,
  });

  const rayOrigin = useMemo(() => new THREE.Vector3(), []);
  const rayDir = useMemo(() => new THREE.Vector3(), []);
  const camForward = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const onKeyDown = (e) => {
      const store = useStore.getState();
      if (store.viewMode !== 'firstPerson' || store.activeInteraction) return;

      if (e.code === 'KeyQ') stateRef.current.keys.q = true;
      if (e.code === 'KeyR') stateRef.current.keys.r = true;

      if (e.code === 'KeyG') {
        const targetId = laptopRegistry.heldId || laptopRegistry.hoveredId;
        if (targetId) {
          const isOpen = laptopRegistry.toggleLid(targetId);
          store.setLaptopUIState(
            laptopRegistry.hoveredId,
            laptopRegistry.heldId,
            isOpen,
            stateRef.current.canPlace
          );
        }
      }

      if (e.code === 'KeyF') {
        if (laptopRegistry.heldId) {
          const l = laptopRegistry.laptops.get(laptopRegistry.heldId);
          const surface = l ? getTableSurfaceAt(l.x, l.z) : null;
          // Only allow placing on a valid table/desk surface (never in mid-air or floor)
          if (l && surface) {
            laptopRegistry.moveLaptop(l.id, l.x, surface.topY, l.z, l.rotY);
            laptopRegistry.heldId = null;
            stateRef.current.canPlace = false;
            store.setLaptopUIState(laptopRegistry.hoveredId, null, l.isOpen, false);
          }
        } else if (laptopRegistry.hoveredId) {
          const l = laptopRegistry.laptops.get(laptopRegistry.hoveredId);
          if (l) {
            camera.getWorldDirection(camForward);
            const camYaw = Math.atan2(camForward.x, camForward.z);
            stateRef.current.rotOffset = l.rotY - camYaw;
            laptopRegistry.heldId = l.id;
            const surface = getTableSurfaceAt(l.x, l.z);
            stateRef.current.canPlace = Boolean(surface);
            store.setLaptopUIState(l.id, l.id, l.isOpen, Boolean(surface));
          }
        }
      }

      // Esc returns laptop to its last valid table or original desk if not over a table
      if (e.code === 'Escape' && laptopRegistry.heldId) {
        const l = laptopRegistry.laptops.get(laptopRegistry.heldId);
        if (l) {
          const surface = getTableSurfaceAt(l.x, l.z);
          if (surface) {
            laptopRegistry.moveLaptop(l.id, l.x, surface.topY, l.z, l.rotY);
          } else {
            laptopRegistry.moveLaptop(l.id, l.origX, l.origY, l.origZ, l.origRotY);
          }
        }
        laptopRegistry.heldId = null;
        store.setLaptopUIState(laptopRegistry.hoveredId, null, true, false);
      }
    };

    const onKeyUp = (e) => {
      if (e.code === 'KeyQ') stateRef.current.keys.q = false;
      if (e.code === 'KeyR') stateRef.current.keys.r = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [camera]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // 1. Smoothly animate lid open/close on all laptops
    for (const l of laptopRegistry.laptops.values()) {
      const target = l.isOpen ? 1.0 : 0.0;
      if (Math.abs(l.lidProgress - target) > 0.001) {
        l.lidProgress = THREE.MathUtils.damp(l.lidProgress, target, 10, dt);
        if (Math.abs(l.lidProgress - target) <= 0.002) l.lidProgress = target;
        l.setLid(l.lidProgress);
      }
    }

    const store = useStore.getState();
    if (store.viewMode !== 'firstPerson' || store.activeInteraction) {
      if (ringRef.current) ringRef.current.visible = false;
      return;
    }

    const st = stateRef.current;

    // 2. If holding laptop: glide in front of player and snap preview indicator to table below
    if (laptopRegistry.heldId) {
      const l = laptopRegistry.laptops.get(laptopRegistry.heldId);
      if (!l) {
        laptopRegistry.heldId = null;
        store.setLaptopUIState(null, null, true, false);
        return;
      }

      if (st.keys.q) st.rotOffset += 2.2 * dt;
      if (st.keys.r) st.rotOffset -= 2.2 * dt;

      camera.getWorldDirection(camForward);
      camForward.y = 0;
      if (camForward.lengthSq() > 1e-5) camForward.normalize();

      const targetX = THREE.MathUtils.clamp(camera.position.x + camForward.x * 0.92, 0.4, 59.6);
      const targetZ = THREE.MathUtils.clamp(camera.position.z + camForward.z * 0.92, 0.4, 11.6);
      const surface = getTableSurfaceAt(targetX, targetZ);
      const canPlace = Boolean(surface);
      st.canPlace = canPlace;
      st.surface = surface;

      // When over a table, hover slightly above the tabletop (topY + 0.08); otherwise carry at waist/chest level
      const targetY = surface ? surface.topY + 0.06 : Math.max(0.92, camera.position.y - 0.38);
      const camYaw = Math.atan2(camForward.x, camForward.z);
      const targetRotY = camYaw + st.rotOffset;

      const nx = THREE.MathUtils.damp(l.x, targetX, 14, dt);
      const ny = THREE.MathUtils.damp(l.y, targetY, 14, dt);
      const nz = THREE.MathUtils.damp(l.z, targetZ, 14, dt);
      const nRotY = THREE.MathUtils.damp(l.rotY, targetRotY, 14, dt);

      laptopRegistry.moveLaptop(l.id, nx, ny, nz, nRotY);
      if (store.heldLaptopId !== l.id || store.laptopCanPlace !== canPlace || store.laptopIsOpen !== l.isOpen) {
        store.setLaptopUIState(l.id, l.id, l.isOpen, canPlace);
      }

      if (ringRef.current) {
        if (surface) {
          ringRef.current.visible = true;
          ringRef.current.position.set(nx, surface.topY + 0.004, nz);
          ringRef.current.material.color.set('#10B981');
        } else {
          ringRef.current.visible = false;
        }
      }
      return;
    }

    if (ringRef.current) ringRef.current.visible = false;

    // 3. 10Hz analytical ray-pick
    timerRef.current += dt;
    if (timerRef.current >= 0.1) {
      timerRef.current = 0;
      rayOrigin.copy(camera.position);
      camera.getWorldDirection(rayDir);
      const hitId = laptopRegistry.pickLaptop(rayOrigin, rayDir, 3.2);
      laptopRegistry.hoveredId = hitId;
      const l = hitId ? laptopRegistry.laptops.get(hitId) : null;
      store.setLaptopUIState(hitId, null, l ? l.isOpen : true, false);
    }
  });

  return (
    <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <ringGeometry args={[0.18, 0.22, 32]} />
      <meshBasicMaterial color="#10B981" transparent opacity={0.9} depthWrite={false} />
    </mesh>
  );
}
