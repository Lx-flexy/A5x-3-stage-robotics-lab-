import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useStore } from '../store/useStore';
import { chairRegistry } from '../objects/chairRegistry';
import { toolRegistry } from '../objects/toolRegistry';
import { drawerRegistry } from '../objects/drawerRegistry';
import { laptopRegistry } from '../objects/laptopRegistry';

export function ChairController() {
  const { camera } = useThree();
  const ringRef = useRef();

  const stateRef = useRef({
    checkTimer: 0,
    rotOffset: 0,
    holdDist: 1.35,
    keys: { q: false, r: false },
  });

  // Pre-allocated vectors (zero per-frame GC)
  const rayOrigin = useMemo(() => new THREE.Vector3(), []);
  const rayDir = useMemo(() => new THREE.Vector3(), []);
  const camForward = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (useStore.getState().viewMode !== 'firstPerson') return;
      if (useStore.getState().activeInteraction) return;

      if (e.code === 'KeyQ') stateRef.current.keys.q = true;
      if (e.code === 'KeyR') {
        if (e.shiftKey) {
          chairRegistry.resetAll();
          useStore.getState().setChairUIState(chairRegistry.hoveredId, null, 0);
          return;
        }
        stateRef.current.keys.r = true;
      }

      if (e.code === 'KeyG') {
        if (laptopRegistry.heldId || laptopRegistry.hoveredId) return;
        const store = useStore.getState();
        if (store.seatedChairId) {
          store.setSeatedChairId(null);
        } else if (!chairRegistry.heldId && chairRegistry.hoveredId) {
          store.setSeatedChairId(chairRegistry.hoveredId);
        }
      }

      if (e.code === 'Space' && useStore.getState().seatedChairId) {
        useStore.getState().setSeatedChairId(null);
      }

      if (e.code === 'KeyF') {
        if (useStore.getState().seatedChairId) return;
        if (toolRegistry.hoveredId || toolRegistry.heldId) return;
        if (drawerRegistry.hoveredId) return;
        if (laptopRegistry.hoveredId || laptopRegistry.heldId) return;
        if (chairRegistry.heldId) {
          chairRegistry.heldId = null;
          useStore
            .getState()
            .setChairUIState(chairRegistry.hoveredId, null, chairRegistry.movedIds.size);
        } else if (chairRegistry.hoveredId) {
          const c = chairRegistry.chairs.get(chairRegistry.hoveredId);
          if (c) {
            camera.getWorldDirection(camForward);
            const camYaw = Math.atan2(camForward.x, camForward.z);
            stateRef.current.rotOffset = c.rotY - camYaw;
            const dx = c.x - camera.position.x;
            const dz = c.z - camera.position.z;
            stateRef.current.holdDist = THREE.MathUtils.clamp(Math.hypot(dx, dz), 1.05, 1.85);
            chairRegistry.heldId = c.id;
            useStore
              .getState()
              .setChairUIState(c.id, c.id, chairRegistry.movedIds.size);
          }
        }
      }

      if (e.code === 'Escape') {
        if (useStore.getState().seatedChairId) {
          useStore.getState().setSeatedChairId(null);
        }
        if (chairRegistry.heldId) {
          chairRegistry.heldId = null;
          useStore
            .getState()
            .setChairUIState(chairRegistry.hoveredId, null, chairRegistry.movedIds.size);
        }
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
    const store = useStore.getState();

    if (store.viewMode !== 'firstPerson' || store.activeInteraction || store.seatedChairId) {
      if (ringRef.current) ringRef.current.visible = false;
      return;
    }

    const st = stateRef.current;

    // 1. If holding a chair: glide it smoothly on the floor in front of the player
    if (chairRegistry.heldId) {
      const c = chairRegistry.chairs.get(chairRegistry.heldId);
      if (!c) {
        chairRegistry.heldId = null;
        store.setChairUIState(null, null, chairRegistry.movedIds.size);
        return;
      }

      if (st.keys.q) st.rotOffset += 2.2 * dt;
      if (st.keys.r) st.rotOffset -= 2.2 * dt;

      camera.getWorldDirection(camForward);
      camForward.y = 0;
      if (camForward.lengthSq() > 1e-5) camForward.normalize();

      const targetX = THREE.MathUtils.clamp(
        camera.position.x + camForward.x * st.holdDist,
        0.55,
        59.45
      );
      const targetZ = THREE.MathUtils.clamp(
        camera.position.z + camForward.z * st.holdDist,
        0.55,
        11.45
      );
      const camYaw = Math.atan2(camForward.x, camForward.z);
      const targetRotY = camYaw + st.rotOffset;

      const nx = THREE.MathUtils.damp(c.x, targetX, 14, dt);
      const nz = THREE.MathUtils.damp(c.z, targetZ, 14, dt);
      const nRotY = THREE.MathUtils.damp(c.rotY, targetRotY, 14, dt);

      chairRegistry.moveChair(c.id, nx, 0, nz, nRotY);
      store.setChairUIState(c.id, c.id, chairRegistry.movedIds.size);

      if (ringRef.current) {
        ringRef.current.visible = true;
        ringRef.current.position.set(nx, 0.012, nz);
      }
      return;
    }

    // 2. Otherwise: 10Hz analytical ray-cylinder check for hovered chair
    st.checkTimer += dt;
    if (st.checkTimer >= 0.1) {
      st.checkTimer = 0;
      rayOrigin.copy(camera.position);
      camera.getWorldDirection(rayDir);

      const hitId = chairRegistry.pickChair(rayOrigin, rayDir, 3.6);
      chairRegistry.hoveredId = hitId;
      store.setChairUIState(hitId, null, chairRegistry.movedIds.size);
    }

    // Update highlight ring under hovered chair
    if (ringRef.current) {
      const hovered = chairRegistry.hoveredId
        ? chairRegistry.chairs.get(chairRegistry.hoveredId)
        : null;
      if (hovered) {
        ringRef.current.visible = true;
        ringRef.current.position.set(hovered.x, 0.012, hovered.z);
      } else {
        ringRef.current.visible = false;
      }
    }
  });

  return (
    <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <ringGeometry args={[0.31, 0.37, 32]} />
      <meshBasicMaterial color="#1677FF" transparent opacity={0.85} depthWrite={false} />
    </mesh>
  );
}
