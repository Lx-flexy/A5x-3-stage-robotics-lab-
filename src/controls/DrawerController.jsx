import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useStore } from '../store/useStore';
import { drawerRegistry } from '../objects/drawerRegistry';
import { toolRegistry } from '../objects/toolRegistry';

export function DrawerController() {
  const { camera } = useThree();
  const timerRef = useRef(0);
  const rayOrigin = useMemo(() => new THREE.Vector3(), []);
  const rayDir = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const onKeyDown = (e) => {
      const store = useStore.getState();
      if (store.viewMode !== 'firstPerson' || store.activeInteraction) return;
      if (toolRegistry.hoveredId || toolRegistry.heldId) return;

      if (e.code === 'KeyF' && drawerRegistry.hoveredId) {
        const isOpen = drawerRegistry.toggle(drawerRegistry.hoveredId);
        const d = drawerRegistry.drawers.get(drawerRegistry.hoveredId);
        store.setDrawerUIState(drawerRegistry.hoveredId, isOpen, d?.label || 'Storage Drawer');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // 1. Smoothly animate any drawer currently sliding open or closed
    for (const d of drawerRegistry.drawers.values()) {
      const target = d.isOpen ? 1.0 : 0.0;
      if (Math.abs(d.progress - target) > 0.001) {
        d.progress = THREE.MathUtils.damp(d.progress, target, 10, dt);
        if (Math.abs(d.progress - target) <= 0.002) d.progress = target;
        d.setSlide(d.progress);
      }
    }

    const store = useStore.getState();
    if (store.viewMode !== 'firstPerson' || store.activeInteraction) return;

    // 2. 10Hz analytical ray-pick
    timerRef.current += dt;
    if (timerRef.current >= 0.1) {
      timerRef.current = 0;
      rayOrigin.copy(camera.position);
      camera.getWorldDirection(rayDir);
      const hitId = drawerRegistry.pickDrawer(rayOrigin, rayDir, 3.2);
      drawerRegistry.hoveredId = hitId;
      const d = hitId ? drawerRegistry.drawers.get(hitId) : null;
      store.setDrawerUIState(hitId, d ? d.isOpen : false, d ? d.label : '');
    }
  });

  return null;
}
