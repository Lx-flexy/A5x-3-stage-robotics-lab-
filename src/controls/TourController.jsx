import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useStore } from '../store/useStore';
import { CAMPUS_CONFIG } from '../data/config';
import { toolRegistry } from '../objects/toolRegistry';
import { drawerRegistry } from '../objects/drawerRegistry';
import { laptopRegistry } from '../objects/laptopRegistry';

/**
 * Guided Automated Simulation Tour across Entrance, Alpha, Beta, Gamma & Arena.
 * - Smoothly glides camera (PC) or XR rig (VR) from zone to zone (2.5-3s per table/station).
 * - Picks up 2 pegboard items in Lab Alpha and holds each for 5s, opens/closes storage drawers,
 *   and interacts with the MacBook Pro lid.
 */
const TOUR_STEPS = [
  // Entrance -> Alpha
  { pos: [8.0, 1.65, 14.2], look: [8.0, 1.55, 6.0], dwell: 4.0, caption: 'A5X Campus · Main Entrance Plaza' },
  { pos: [8.0, 1.65, 9.6], look: [8.0, 1.45, 2.0], dwell: 4.0, caption: 'Lab Alpha · Foundation Lab Overview' },
  { pos: [5.2, 1.65, 8.2], look: [4.2, 1.0, 6.0], dwell: 4.0, caption: 'Lab Alpha · Student Tables & Seating' },

  // Alpha Pegboard: pick up 2 items and hold for 5s each
  { pos: [2.2, 1.55, 4.2], look: [0.45, 1.35, 4.2], dwell: 5.0, action: 'pickup-tool-1', caption: 'Lab Alpha · Inspecting Pegboard Tool 1 (5s)' },
  { pos: [2.2, 1.55, 4.2], look: [0.45, 1.35, 4.2], dwell: 5.0, action: 'pickup-tool-2', caption: 'Lab Alpha · Inspecting Pegboard Tool 2 (5s)' },

  // Alpha Drawers
  { pos: [2.1, 1.50, 9.7], look: [0.45, 0.90, 9.7], dwell: 4.0, action: 'toggle-drawer-alpha', caption: 'Lab Alpha · Component Storage Drawers' },

  // Alpha MacBook Pro & Teaching Desk
  { pos: [8.0, 1.55, 3.2], look: [8.0, 0.95, 1.5], dwell: 4.0, action: 'toggle-laptop', caption: 'Lab Alpha · MacBook Pro Workstation' },

  // Alpha 3D Printer & Coding Wall
  { pos: [13.5, 1.60, 2.6], look: [15.4, 1.15, 2.4], dwell: 4.0, caption: 'Lab Alpha · 3D Printing & Coding Stations' },

  // Alpha -> Beta Door
  { pos: [14.5, 1.65, 6.0], look: [20.0, 1.50, 6.0], dwell: 0.4, caption: 'Entering Lab Beta · Development Lab' },
  { pos: [24.0, 1.65, 8.6], look: [24.0, 1.10, 5.5], dwell: 4.0, caption: 'Lab Beta · Student Tables & Collaboration' },
  { pos: [18.5, 1.55, 9.5], look: [16.4, 1.05, 9.7], dwell: 4.0, action: 'toggle-drawer-beta', caption: 'Lab Beta · Soldering & Electronics Workbench' },
  { pos: [24.0, 1.65, 3.6], look: [24.0, 1.55, 0.2], dwell: 4.0, caption: 'Lab Beta · Interactive Teaching Wall' },
  { pos: [29.6, 1.60, 2.4], look: [31.7, 1.25, 2.3], dwell: 4.0, caption: 'Lab Beta · 3D Printing & Filament Rack' },

  // Beta -> Gamma Door
  { pos: [30.5, 1.65, 6.0], look: [36.0, 1.50, 6.0], dwell: 0.4, caption: 'Entering Lab Gamma · Advanced Innovation Lab' },
  { pos: [40.0, 1.65, 8.6], look: [40.0, 1.10, 5.5], dwell: 4.0, caption: 'Lab Gamma · Student Tables & Seating' },
  { pos: [40.0, 1.65, 4.4], look: [40.0, 1.75, 0.2], dwell: 4.0, caption: 'Lab Gamma · Hex Display & Teaching Wall' },
  { pos: [45.2, 1.60, 3.2], look: [47.4, 1.20, 2.0], dwell: 4.0, caption: 'Lab Gamma · Design & Enclosed 3D Printing' },
  { pos: [45.0, 1.60, 8.6], look: [47.4, 1.25, 10.0], dwell: 4.0, caption: 'Lab Gamma · AR / VR Immersive Zone' },

  // Gamma -> Robotics Arena
  { pos: [46.8, 1.65, 6.0], look: [54.0, 1.30, 6.0], dwell: 0.4, caption: 'Entering Robotics Testing Arena' },
  { pos: [52.8, 1.75, 6.0], look: [54.2, 0.70, 5.5], dwell: 4.5, caption: 'Robotics Arena · Robo Soccer, Race & Line Follower' },
];

function getLabForX(x, z) {
  if (z > 12.0) return 'exterior';
  if (x < 16.0) return 'alpha';
  if (x < 32.0) return 'beta';
  if (x < 48.0) return 'gamma';
  return 'gamma-arena';
}

export function TourController() {
  const { camera } = useThree();
  const isTourActive = useStore((s) => s.isTourActive);

  const curPos = useMemo(() => new THREE.Vector3(), []);
  const curLook = useMemo(() => new THREE.Vector3(), []);
  const targetPos = useMemo(() => new THREE.Vector3(), []);
  const targetLook = useMemo(() => new THREE.Vector3(), []);
  const lookMat = useMemo(() => new THREE.Matrix4(), []);
  const targetQuat = useMemo(() => new THREE.Quaternion(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  const stateRef = useRef({
    stepIdx: 0,
    dwellTimer: 0,
    arrived: false,
    actionFired: false,
    openedDrawerId: null,
  });

  const cleanupTourInteractions = () => {
    const store = useStore.getState();
    if (toolRegistry.heldId) {
      toolRegistry.setHeld(null);
      store.setToolUIState(null, null, '', '', '');
    }
    const dId = stateRef.current.openedDrawerId;
    if (dId) {
      const d = drawerRegistry.drawers.get(dId);
      if (d && d.isOpen) drawerRegistry.toggle(dId);
      stateRef.current.openedDrawerId = null;
    }
  };

  useEffect(() => {
    if (!isTourActive) {
      cleanupTourInteractions();
      return;
    }
    const st = stateRef.current;
    st.stepIdx = 0;
    st.dwellTimer = 0;
    st.arrived = false;
    st.actionFired = false;
    st.openedDrawerId = null;

    curPos.copy(camera.position);
    camera.getWorldDirection(curLook);
    curLook.multiplyScalar(3).add(curPos);

    useStore.getState().setTourCaption(TOUR_STEPS[0].caption);
    return () => cleanupTourInteractions();
  }, [isTourActive, camera, curPos, curLook]);

  useFrame((_, delta) => {
    const store = useStore.getState();
    if (!store.isTourActive) return;

    const dt = Math.min(delta, 0.05);
    const st = stateRef.current;
    const step = TOUR_STEPS[st.stepIdx];
    if (!step) {
      cleanupTourInteractions();
      store.stopTour();
      return;
    }

    targetPos.set(step.pos[0], step.pos[1], step.pos[2]);
    targetLook.set(step.look[0], step.look[1], step.look[2]);

    // Smooth camera / rig glide (paced so full campus tour finishes within ~60s)
    const moveLambda = 3.8;
    curPos.x = THREE.MathUtils.damp(curPos.x, targetPos.x, moveLambda, dt);
    curPos.y = THREE.MathUtils.damp(curPos.y, targetPos.y, moveLambda, dt);
    curPos.z = THREE.MathUtils.damp(curPos.z, targetPos.z, moveLambda, dt);

    curLook.x = THREE.MathUtils.damp(curLook.x, targetLook.x, 4.5, dt);
    curLook.y = THREE.MathUtils.damp(curLook.y, targetLook.y, 4.5, dt);
    curLook.z = THREE.MathUtils.damp(curLook.z, targetLook.z, 4.5, dt);

    const vrYaw = Math.atan2(-(curLook.x - curPos.x), -(curLook.z - curPos.z));
    if (store.isVRMode) {
      store.setTourRigPos(curPos.x, curPos.z, vrYaw);
    } else {
      camera.position.copy(curPos);
      lookMat.lookAt(curPos, curLook, upVec);
      targetQuat.setFromRotationMatrix(lookMat);
      camera.quaternion.slerp(targetQuat, 1 - Math.exp(-5.0 * dt));
    }

    // Keep minimap, lab badge, room culling & auto-doors in sync
    const yaw = Math.atan2(curLook.x - curPos.x, curLook.z - curPos.z);
    store.syncPlayerPose(curPos.x, curPos.y, curPos.z, yaw);
    const nextLab = getLabForX(curPos.x, curPos.z);
    if (store.activeLabId !== nextLab) store.setActiveLabId(nextLab);

    for (let i = 0; i < CAMPUS_CONFIG.doors.length; i++) {
      const door = CAMPUS_CONFIG.doors[i];
      const dx = curPos.x - door.position[0];
      const dz = curPos.z - door.position[2];
      const open = dx * dx + dz * dz < 17.64;
      if (store.doorStates[door.id] !== open) {
        store.setDoorOpen(door.id, open);
      }
    }

    // Trigger arrival & dwell timer
    const distSq = curPos.distanceToSquared(targetPos);
    if (!st.arrived && distSq < 0.25) {
      st.arrived = true;
      st.dwellTimer = 0;
    }

    if (st.arrived) {
      if (!st.actionFired) {
        st.actionFired = true;
        if (step.action === 'pickup-tool-1' || step.action === 'pickup-tool-2') {
          const allTools = Array.from(toolRegistry.tools.values()).filter(
            (t) => t.toolKind !== 'marker' && t.toolKind !== 'eraser'
          );
          if (allTools.length > 0) {
            const drill = allTools.find((t) => t.label.toLowerCase().includes('drill')) || allTools[0];
            const second = allTools.find((t) => t.id !== drill.id && t.label.toLowerCase().includes('plier'))
              || allTools.find((t) => t.id !== drill.id)
              || drill;
            const chosen = step.action === 'pickup-tool-1' ? drill : second;
            toolRegistry.setHeld(chosen.id);
            store.setToolUIState(chosen.id, chosen.id, chosen.label, chosen.label, chosen.toolKind || 'tool');
          }
        } else if (step.action === 'toggle-drawer-alpha' || step.action === 'toggle-drawer-beta') {
          const prefix = step.action === 'toggle-drawer-alpha' ? 'alpha-drawer-' : 'beta-elec-drawer-';
          const drawer = Array.from(drawerRegistry.drawers.values()).find((d) => d.id.startsWith(prefix))
            || Array.from(drawerRegistry.drawers.values())[0];
          if (drawer) {
            drawerRegistry.toggle(drawer.id);
            st.openedDrawerId = drawer.id;
          }
        } else if (step.action === 'toggle-laptop') {
          const lap = Array.from(laptopRegistry.laptops.values())[0];
          if (lap) {
            const isOpen = laptopRegistry.toggleLid(lap.id);
            store.setLaptopUIState(lap.id, null, isOpen, false);
          }
        }
      }

      st.dwellTimer += dt;
      if (st.dwellTimer >= step.dwell) {
        cleanupTourInteractions();
        st.stepIdx++;
        st.arrived = false;
        st.actionFired = false;
        st.dwellTimer = 0;
        if (st.stepIdx < TOUR_STEPS.length) {
          store.setTourCaption(TOUR_STEPS[st.stepIdx].caption);
        } else {
          store.stopTour();
        }
      }
    }
  });

  return null;
}

export function TourCaptionHUD() {
  const isTourActive = useStore((s) => s.isTourActive);
  const tourCaption = useStore((s) => s.tourCaption);
  const stopTour = useStore((s) => s.stopTour);

  if (!isTourActive) return null;

  return (
    <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 flex items-center space-x-3 pointer-events-auto">
      <div className="neu-panel px-4 py-2 rounded-full flex items-center space-x-3 shadow-neu-raised-sm bg-white/90 backdrop-blur-md">
        <span className="w-2.5 h-2.5 rounded-full bg-[#1677FF] animate-pulse" />
        <span className="text-xs font-semibold text-[#071B3A] tracking-wide">
          {tourCaption || 'Guided Campus Simulation Tour'}
        </span>
        <button
          onClick={stopTour}
          className="ml-2 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EF4444]/10 text-[#DC2626] hover:bg-[#EF4444]/20 transition-colors"
        >
          Stop Tour
        </button>
      </div>
    </div>
  );
}
