import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { XRControllerModelFactory } from 'three/examples/jsm/webxr/XRControllerModelFactory.js';
import { XRHandModelFactory } from 'three/examples/jsm/webxr/XRHandModelFactory.js';
import { useStore } from '../store/useStore';
import { collisionSystem } from '../controls/Collision';
import { CAMPUS_CONFIG } from '../data/config';
import { chairRegistry } from '../objects/chairRegistry';
import { toolRegistry } from '../objects/toolRegistry';
import { drawerRegistry } from '../objects/drawerRegistry';
import { laptopRegistry } from '../objects/laptopRegistry';
import { whiteboardRegistry } from '../objects/whiteboardRegistry';
import { exitVRSession, registerXRRenderer } from './webxrManager';
import { VRSpatialUI } from './VRSpatialUI';

const LAB_TELEPORT_SPOTS = {
  exterior: [8.0, 0, 17.5],
  alpha: [8.0, 0, 9.5],
  beta: [24.0, 0, 9.5],
  gamma: [40.0, 0, 9.5],
  'gamma-arena': [54.0, 0, 5.5],
};

const TABLE_SURFACES = [
  { minX: 6.6, maxX: 9.4, minZ: 1.09, maxZ: 1.81, topY: 0.74 },
  { minX: 3.76, maxX: 5.24, minZ: 3.84, maxZ: 9.36, topY: 0.75 },
  { minX: 10.76, maxX: 12.24, minZ: 3.84, maxZ: 9.36, topY: 0.75 },
  { minX: 15.04, maxX: 15.80, minZ: 0.6, maxZ: 4.2, topY: 0.765 },
  { minX: 15.03, maxX: 15.81, minZ: 8.6, maxZ: 10.8, topY: 0.75 },
  { minX: 0.12, maxX: 0.92, minZ: 2.2, maxZ: 6.2, topY: 0.85 },
  { minX: 22.6, maxX: 25.4, minZ: 1.1, maxZ: 1.85, topY: 0.75 },
  { minX: 19.76, maxX: 21.24, minZ: 3.84, maxZ: 9.36, topY: 0.75 },
  { minX: 26.76, maxX: 28.24, minZ: 3.84, maxZ: 9.36, topY: 0.75 },
  { minX: 31.0, maxX: 31.85, minZ: 7.6, maxZ: 11.8, topY: 0.76 },
  { minX: 35.7, maxX: 44.3, minZ: 0.05, maxZ: 0.60, topY: 0.85 },
  { minX: 35.76, maxX: 37.24, minZ: 3.44, maxZ: 8.96, topY: 0.75 },
  { minX: 42.76, maxX: 44.24, minZ: 3.44, maxZ: 8.96, topY: 0.75 },
];

function getTableSurfaceAt(x, z) {
  const pad = 0.12;
  for (let i = 0; i < TABLE_SURFACES.length; i++) {
    const s = TABLE_SURFACES[i];
    if (x >= s.minX + pad && x <= s.maxX - pad && z >= s.minZ + pad && z <= s.maxZ - pad) {
      return s;
    }
  }
  return null;
}

/**
 * Full Meta Quest WebXR Session Rig:
 * - Stereoscopic local-floor rig + Quest Touch controllers & Hand Tracking
 * - Smooth thumbstick locomotion (with collision & auto-doors) + snap-turn
 * - Full lab interactions in VR:
 *   * Trigger: Spatial UI, Equip Inspection, Pick Up/Drop Tools/Markers/Duster,
 *              Write/Erase Whiteboard, Open/Close Drawers, Move Chairs, Move MacBook
 *   * A / X button: Sit/Stand in Chairs, Open/Close MacBook Lid
 *   * Grip / Squeeze: Drop held Chair / Tool / MacBook, or Stand Up
 *   * B / Y button: Toggle 3D Spatial Menu
 */
export function VRSessionRig() {
  const { gl, scene, camera } = useThree();
  const isVRMode = useStore((s) => s.isVRMode);
  const heldToolId = useStore((s) => s.heldToolId);

  const xrRigRef = useRef();
  const reticleRef = useRef();
  const vrHandToolRef = useRef();
  const [hoveredAction, setHoveredAction] = useState(null);
  const [menuAnchor, setMenuAnchor] = useState({ pos: [8, 1.35, 15.6], yaw: 0 });

  const hoveredActionRef = useRef(null);
  const snapCooldownRef = useRef(0);
  const menuBtnCooldownRef = useRef(0);
  const axBtnCooldownRef = useRef(0);
  const syncTimerRef = useRef(0);
  const activeRayCtrlRef = useRef(1); // Default right hand controller
  const triggerDownRef = useRef(false);
  const lastDrawPtRef = useRef(null);
  const preSitRigPosRef = useRef(null);

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const tempMatrix = useMemo(() => new THREE.Matrix4(), []);
  const rayOrigin = useMemo(() => new THREE.Vector3(), []);
  const rayDir = useMemo(() => new THREE.Vector3(), []);
  const headDir = useMemo(() => new THREE.Vector3(), []);
  const rightDir = useMemo(() => new THREE.Vector3(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const tmpQuat = useMemo(() => new THREE.Quaternion(), []);
  const tmpPos = useMemo(() => new THREE.Vector3(), []);

  const heldTool = useMemo(() => {
    if (!heldToolId) return null;
    return toolRegistry.tools.get(heldToolId) || null;
  }, [heldToolId]);

  useEffect(() => {
    registerXRRenderer(gl);
  }, [gl]);

  // Attach/detach camera + XR controllers + XR hands when entering/exiting VR
  useEffect(() => {
    const rig = xrRigRef.current;
    if (!rig) return;

    if (!isVRMode) {
      if (camera.parent === rig) {
        scene.add(camera);
        camera.position.set(rig.position.x, 1.65, rig.position.z);
        useStore.getState().teleportPlayer([rig.position.x, 1.65, rig.position.z], rig.rotation.y);
      }
      return;
    }

    const [px, , pz] = useStore.getState().playerPosition;
    rig.position.set(px, 0, pz);
    rig.rotation.set(0, 0, 0);
    rig.add(camera);
    setMenuAnchor({ pos: [px, 1.32, pz - 1.9], yaw: 0 });

    const controllerModelFactory = new XRControllerModelFactory();
    const handModelFactory = new XRHandModelFactory();

    const controllers = [];
    const grips = [];
    const hands = [];

    const laserGeom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -5),
    ]);
    const laserMat = new THREE.LineBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.85 });

    const executeSpatialAction = (action) => {
      const store = useStore.getState();
      if (action === 'action:exit-vr') {
        exitVRSession();
      } else if (action === 'action:hide-menu') {
        store.setVRMenuOpen(false);
      } else if (action === 'action:close-equip') {
        store.setVREquipmentId(null);
      } else if (action === 'action:reset-chairs') {
        chairRegistry.resetAll();
        store.setChairUIState(null, null, 0);
      } else if (action === 'action:clear-board') {
        whiteboardRegistry.clearAll();
      } else if (action === 'action:toggle-tour') {
        if (store.isTourActive) store.stopTour();
        else store.startTour();
      } else if (action.startsWith('teleport:')) {
        const target = action.split(':')[1];
        const spot = LAB_TELEPORT_SPOTS[target];
        if (spot && xrRigRef.current) {
          store.setSeatedChairId(null);
          xrRigRef.current.position.set(spot[0], 0, spot[2]);
          store.setActiveLabId(target);
          setMenuAnchor({ pos: [spot[0], 1.32, spot[2] - 1.9], yaw: 0 });
        }
      } else if (action.startsWith('inspect:')) {
        store.setVREquipmentId(action.split(':')[1]);
      }
    };

    const handleTriggerPress = (ctrlIdx) => {
      activeRayCtrlRef.current = ctrlIdx;
      triggerDownRef.current = true;
      lastDrawPtRef.current = null;
      const store = useStore.getState();

      // 1. Spatial UI buttons / equipment beacons
      if (hoveredActionRef.current) {
        executeSpatialAction(hoveredActionRef.current);
        return;
      }

      // 2. If currently holding a chair -> place it
      if (chairRegistry.heldId) {
        chairRegistry.heldId = null;
        store.setChairUIState(chairRegistry.hoveredId, null, chairRegistry.movedIds.size);
        return;
      }

      // 3. If currently holding MacBook -> place on valid table below
      if (laptopRegistry.heldId) {
        const l = laptopRegistry.laptops.get(laptopRegistry.heldId);
        const surf = l ? getTableSurfaceAt(l.x, l.z) : null;
        if (l && surf) {
          laptopRegistry.moveLaptop(l.id, l.x, surf.topY, l.z, l.rotY);
          laptopRegistry.heldId = null;
          store.setLaptopUIState(laptopRegistry.hoveredId, null, l.isOpen, false);
        }
        return;
      }

      // 4. Raycast from this controller against lab interactables
      const ctrl = gl.xr.getController(ctrlIdx);
      if (!ctrl) return;
      tempMatrix.identity().extractRotation(ctrl.matrixWorld);
      rayOrigin.setFromMatrixPosition(ctrl.matrixWorld);
      rayDir.set(0, 0, -1).applyMatrix4(tempMatrix);

      // 4a. Check pegboard tools / markers / duster
      const hitTool = toolRegistry.pickTool(rayOrigin, rayDir, 3.6);
      if (hitTool) {
        toolRegistry.setHeld(hitTool);
        const t = toolRegistry.tools.get(hitTool);
        store.setToolUIState(hitTool, hitTool, t?.label || '', t?.label || '', t?.toolKind || '');
        return;
      }

      // 4b. If holding a marker/eraser and aiming at whiteboard -> drawing handled in useFrame
      if (toolRegistry.heldId) {
        const held = toolRegistry.tools.get(toolRegistry.heldId);
        if (held && (held.toolKind === 'marker' || held.toolKind === 'eraser')) {
          // Check if pointing at whiteboard; if not, drop tool back on tray
          raycaster.set(rayOrigin, rayDir);
          raycaster.far = 4.8;
          let hittingBoard = false;
          for (const b of whiteboardRegistry.boards.values()) {
            if (b.mesh && raycaster.intersectObject(b.mesh, false).length > 0) {
              hittingBoard = true;
              break;
            }
          }
          if (hittingBoard) return;
        }
        // Put held tool back
        toolRegistry.setHeld(null);
        store.setToolUIState(null, null, '', '', '');
        return;
      }

      // 4c. Check sliding storage drawers
      const hitDrawer = drawerRegistry.pickDrawer(rayOrigin, rayDir, 3.6);
      if (hitDrawer) {
        const isOpen = drawerRegistry.toggle(hitDrawer);
        const d = drawerRegistry.drawers.get(hitDrawer);
        store.setDrawerUIState(hitDrawer, isOpen, d?.label || '');
        return;
      }

      // 4d. Check MacBook Pro
      const hitLaptop = laptopRegistry.pickLaptop(rayOrigin, rayDir, 3.6);
      if (hitLaptop) {
        laptopRegistry.heldId = hitLaptop;
        const l = laptopRegistry.laptops.get(hitLaptop);
        store.setLaptopUIState(hitLaptop, hitLaptop, l ? l.isOpen : true, true);
        return;
      }

      // 4e. Check Chairs: Trigger / Hand Pinch sits in chair (or stands up if already seated)
      const hitChair = chairRegistry.pickChair(rayOrigin, rayDir, 4.0);
      if (hitChair) {
        const c = chairRegistry.chairs.get(hitChair);
        if (c && xrRigRef.current) {
          if (store.seatedChairId === hitChair) {
            store.setSeatedChairId(null);
            if (preSitRigPosRef.current) {
              xrRigRef.current.position.set(preSitRigPosRef.current[0], 0, preSitRigPosRef.current[1]);
              preSitRigPosRef.current = null;
            }
          } else {
            if (!preSitRigPosRef.current) {
              preSitRigPosRef.current = [xrRigRef.current.position.x, xrRigRef.current.position.z];
            }
            camera.getWorldPosition(tmpPos);
            const offX = tmpPos.x - xrRigRef.current.position.x;
            const offZ = tmpPos.z - xrRigRef.current.position.z;
            xrRigRef.current.position.set(c.x - offX, -0.38, c.z - offZ);
            store.setSeatedChairId(c.id);
          }
        }
        return;
      }
      if (store.seatedChairId && xrRigRef.current) {
        store.setSeatedChairId(null);
        if (preSitRigPosRef.current) {
          xrRigRef.current.position.set(preSitRigPosRef.current[0], 0, preSitRigPosRef.current[1]);
          preSitRigPosRef.current = null;
        }
      }
    };

    const handleSqueeze = (e) => {
      const store = useStore.getState();
      if (store.seatedChairId) {
        store.setSeatedChairId(null);
        if (preSitRigPosRef.current && xrRigRef.current) {
          xrRigRef.current.position.set(preSitRigPosRef.current[0], 0, preSitRigPosRef.current[1]);
          preSitRigPosRef.current = null;
        }
        return;
      }
      if (toolRegistry.heldId) {
        toolRegistry.setHeld(null);
        store.setToolUIState(null, null, '', '', '');
        return;
      }
      if (chairRegistry.heldId) {
        chairRegistry.heldId = null;
        store.setChairUIState(null, null, chairRegistry.movedIds.size);
        return;
      }
      if (laptopRegistry.heldId) {
        const l = laptopRegistry.laptops.get(laptopRegistry.heldId);
        if (l) {
          const surf = getTableSurfaceAt(l.x, l.z);
          if (surf) laptopRegistry.moveLaptop(l.id, l.x, surf.topY, l.z, l.rotY);
          else laptopRegistry.moveLaptop(l.id, l.origX, l.origY, l.origZ, l.origRotY);
        }
        laptopRegistry.heldId = null;
        store.setLaptopUIState(null, null, true, false);
        return;
      }
      // Grip while pointing at a chair grabs it for moving
      const ctrl = e?.target;
      if (ctrl) {
        tempMatrix.identity().extractRotation(ctrl.matrixWorld);
        rayOrigin.setFromMatrixPosition(ctrl.matrixWorld);
        rayDir.set(0, 0, -1).applyMatrix4(tempMatrix);
        const hitChair = chairRegistry.pickChair(rayOrigin, rayDir, 4.0);
        if (hitChair) {
          chairRegistry.heldId = hitChair;
          store.setChairUIState(hitChair, hitChair, chairRegistry.movedIds.size);
        }
      }
    };

    for (let i = 0; i < 2; i++) {
      const controller = gl.xr.getController(i);
      const laser = new THREE.Line(laserGeom, laserMat);
      laser.name = `vr-laser-${i}`;
      laser.scale.z = 5;
      controller.add(laser);

      const onSelectStart = () => handleTriggerPress(i);
      const onSelectEnd = () => {
        if (activeRayCtrlRef.current === i) {
          triggerDownRef.current = false;
          lastDrawPtRef.current = null;
        }
      };

      controller.addEventListener('selectstart', onSelectStart);
      controller.addEventListener('selectend', onSelectEnd);
      controller.addEventListener('squeezestart', handleSqueeze);
      controller._onSelectStart = onSelectStart;
      controller._onSelectEnd = onSelectEnd;
      controller._onSqueeze = handleSqueeze;

      rig.add(controller);
      controllers.push(controller);

      const grip = gl.xr.getControllerGrip(i);
      grip.add(controllerModelFactory.createControllerModel(grip));
      rig.add(grip);
      grips.push(grip);

      const hand = gl.xr.getHand(i);
      hand.add(handModelFactory.createHandModel(hand, 'mesh'));
      rig.add(hand);
      hands.push(hand);
    }

    return () => {
      controllers.forEach((c) => {
        if (c._onSelectStart) c.removeEventListener('selectstart', c._onSelectStart);
        if (c._onSelectEnd) c.removeEventListener('selectend', c._onSelectEnd);
        if (c._onSqueeze) c.removeEventListener('squeezestart', c._onSqueeze);
        rig.remove(c);
      });
      grips.forEach((g) => rig.remove(g));
      hands.forEach((h) => rig.remove(h));
      laserGeom.dispose();
      laserMat.dispose();
    };
  }, [isVRMode, gl, scene, camera, raycaster, rayOrigin, rayDir, tempMatrix]);

  // Per-frame VR locomotion, raycasting, held items, whiteboard drawing, and drawer/lid animations
  useFrame((_, delta) => {
    if (!isVRMode || !xrRigRef.current) return;
    const dt = Math.min(delta, 0.05);
    const rig = xrRigRef.current;
    const session = gl.xr.getSession();
    const store = useStore.getState();

    // Animate drawers & laptop lids smoothly in VR too
    for (const d of drawerRegistry.drawers.values()) {
      const target = d.isOpen ? 1.0 : 0.0;
      if (Math.abs(d.progress - target) > 0.001) {
        d.progress = THREE.MathUtils.damp(d.progress, target, 10, dt);
        d.setSlide(d.progress);
      }
    }
    for (const l of laptopRegistry.laptops.values()) {
      const target = l.isOpen ? 1.0 : 0.0;
      if (Math.abs(l.lidProgress - target) > 0.001) {
        l.lidProgress = THREE.MathUtils.damp(l.lidProgress, target, 10, dt);
        l.setLid(l.lidProgress);
      }
    }

    // 1. Read Quest controller thumbsticks & A/X + B/Y buttons
    let moveX = 0;
    let moveZ = 0;
    let snapTurn = 0;
    let menuBtnPressed = false;
    let axBtnPressed = false;

    if (session && session.inputSources) {
      for (const src of session.inputSources) {
        const gp = src.gamepad;
        if (!gp) continue;
        const ax2 = gp.axes[2] || 0;
        const ax3 = gp.axes[3] || 0;
        if (src.handedness === 'left') {
          if (Math.abs(ax2) > 0.15) moveX = ax2;
          if (Math.abs(ax3) > 0.15) moveZ = ax3;
        } else if (src.handedness === 'right') {
          if (Math.abs(ax2) > 0.65) snapTurn = ax2 > 0 ? -1 : 1;
        }
        if (gp.buttons[4]?.pressed) axBtnPressed = true; // A / X
        if (gp.buttons[5]?.pressed) menuBtnPressed = true; // B / Y
      }
    }

    if (menuBtnCooldownRef.current > 0) menuBtnCooldownRef.current -= dt;
    if (menuBtnPressed && menuBtnCooldownRef.current <= 0) {
      menuBtnCooldownRef.current = 0.4;
      const nextOpen = !store.vrMenuOpen;
      store.setVRMenuOpen(nextOpen);
      if (nextOpen) {
        camera.getWorldDirection(headDir);
        headDir.y = 0;
        if (headDir.lengthSq() > 1e-4) headDir.normalize();
        setMenuAnchor({
          pos: [rig.position.x + headDir.x * 1.85, 1.32, rig.position.z + headDir.z * 1.85],
          yaw: Math.atan2(-headDir.x, -headDir.z),
        });
      }
    }

    // A / X button: Sit/Stand in Chair or Open/Close MacBook Lid
    if (axBtnCooldownRef.current > 0) axBtnCooldownRef.current -= dt;
    if (axBtnPressed && axBtnCooldownRef.current <= 0) {
      axBtnCooldownRef.current = 0.35;
      if (store.seatedChairId) {
        store.setSeatedChairId(null);
        if (preSitRigPosRef.current) {
          rig.position.set(preSitRigPosRef.current[0], 0, preSitRigPosRef.current[1]);
          preSitRigPosRef.current = null;
        }
      } else {
        const ctrl = gl.xr.getController(activeRayCtrlRef.current);
        if (ctrl) {
          tempMatrix.identity().extractRotation(ctrl.matrixWorld);
          rayOrigin.setFromMatrixPosition(ctrl.matrixWorld);
          rayDir.set(0, 0, -1).applyMatrix4(tempMatrix);

          const hitLaptop = laptopRegistry.heldId || laptopRegistry.pickLaptop(rayOrigin, rayDir, 3.6);
          if (hitLaptop) {
            const isOpen = laptopRegistry.toggleLid(hitLaptop);
            store.setLaptopUIState(hitLaptop, laptopRegistry.heldId, isOpen, false);
          } else {
            const hitChair = chairRegistry.pickChair(rayOrigin, rayDir, 4.0);
            if (hitChair) {
              const c = chairRegistry.chairs.get(hitChair);
              if (c) {
                preSitRigPosRef.current = [rig.position.x, rig.position.z];
                camera.getWorldPosition(tmpPos);
                const offX = tmpPos.x - rig.position.x;
                const offZ = tmpPos.z - rig.position.z;
                rig.position.set(c.x - offX, -0.38, c.z - offZ);
                store.setSeatedChairId(c.id);
              }
            }
          }
        }
      }
    }

    // Snap-turn on right thumbstick
    if (snapCooldownRef.current > 0) snapCooldownRef.current -= dt;
    if (snapTurn !== 0 && snapCooldownRef.current <= 0) {
      rig.rotation.y += snapTurn * (Math.PI / 6);
      snapCooldownRef.current = 0.28;
    }

    // Guided Automated Tour override in VR mode (moves rig & turns smoothly toward each station)
    if (store.isTourActive && store.tourRigPos) {
      rig.position.x = store.tourRigPos[0];
      rig.position.z = store.tourRigPos[1];
      const targetYaw = store.tourRigYaw || 0;
      const diff = Math.atan2(Math.sin(targetYaw - rig.rotation.y), Math.cos(targetYaw - rig.rotation.y));
      rig.rotation.y += diff * (1 - Math.exp(-4.0 * dt));
    }

    // Maintain proper VR eye height regardless of 'local' vs 'local-floor' or seated posture
    if (store.seatedChairId) {
      const seatedChair = chairRegistry.chairs.get(store.seatedChairId);
      const targetSeatedEyeY = (seatedChair?.y ?? 0) + 1.12;
      rig.position.y = targetSeatedEyeY - camera.position.y;
    } else {
      // If headset local Y is below 1.35m ('local' fallback y=0 or seated user), lift rig to 1.65m eye height
      rig.position.y = camera.position.y < 1.35 ? Math.max(0, 1.65 - camera.position.y) : 0;
    }

    // Smooth locomotion when not seated or touring
    let dx = 0;
    let dz = 0;
    if (!store.seatedChairId && !store.isTourActive && (moveX !== 0 || moveZ !== 0)) {
      camera.getWorldDirection(headDir);
      headDir.y = 0;
      if (headDir.lengthSq() > 1e-4) headDir.normalize();
      rightDir.crossVectors(headDir, upVec).normalize();

      const speed = 2.8;
      dx = (rightDir.x * moveX - headDir.x * moveZ) * speed * dt;
      dz = (rightDir.z * moveX - headDir.z * moveZ) * speed * dt;
    }

    // Proximity auto-doors
    let doorStates = store.doorStates;
    for (let i = 0; i < CAMPUS_CONFIG.doors.length; i++) {
      const door = CAMPUS_CONFIG.doors[i];
      const dxD = rig.position.x - door.position[0];
      const dzD = rig.position.z - door.position[2];
      const open = dxD * dxD + dzD * dzD < 17.64;
      if (doorStates[door.id] !== open) {
        store.setDoorOpen(door.id, open);
        doorStates = useStore.getState().doorStates;
      }
    }

    if (dx !== 0 || dz !== 0) {
      const [nx, nz] = collisionSystem.resolveMovement(rig.position.x, rig.position.z, dx, dz, doorStates);
      rig.position.x = nx;
      rig.position.z = nz;
    }

    // Throttled pose & lab visibility sync (10 Hz)
    syncTimerRef.current += dt;
    if (syncTimerRef.current >= 0.1) {
      syncTimerRef.current = 0;
      store.syncPlayerPose(rig.position.x, 1.65, rig.position.z, rig.rotation.y);
      const loc = collisionSystem.detectLocation(rig.position.x, rig.position.z);
      if (loc.labId !== store.activeLabId) {
        store.setActiveLabId(loc.labId);
      }
    }

    // 2. Controller raycasting & held-object updates
    const ctrl = gl.xr.getController(activeRayCtrlRef.current);
    if (ctrl) {
      tempMatrix.identity().extractRotation(ctrl.matrixWorld);
      rayOrigin.setFromMatrixPosition(ctrl.matrixWorld);
      rayDir.set(0, 0, -1).applyMatrix4(tempMatrix);

      // Move held chair along controller floor intersection
      if (chairRegistry.heldId && rayDir.y < -0.05) {
        const tFloor = -rayOrigin.y / rayDir.y;
        if (tFloor > 0.4 && tFloor < 4.5) {
          const cx = THREE.MathUtils.clamp(rayOrigin.x + rayDir.x * tFloor, 0.55, 59.45);
          const cz = THREE.MathUtils.clamp(rayOrigin.z + rayDir.z * tFloor, 0.55, 11.45);
          const c = chairRegistry.chairs.get(chairRegistry.heldId);
          if (c) {
            const nx = THREE.MathUtils.damp(c.x, cx, 14, dt);
            const nz = THREE.MathUtils.damp(c.z, cz, 14, dt);
            chairRegistry.moveChair(c.id, nx, 0, nz, c.rotY);
          }
        }
      }

      // Move held MacBook along controller ray, snapping to table height
      if (laptopRegistry.heldId) {
        const l = laptopRegistry.laptops.get(laptopRegistry.heldId);
        if (l) {
          const lx = THREE.MathUtils.clamp(rayOrigin.x + rayDir.x * 1.15, 0.4, 59.6);
          const lz = THREE.MathUtils.clamp(rayOrigin.z + rayDir.z * 1.15, 0.4, 11.6);
          const surf = getTableSurfaceAt(lx, lz);
          const ly = surf ? surf.topY + 0.05 : Math.max(0.75, rayOrigin.y + rayDir.y * 1.15);
          laptopRegistry.moveLaptop(l.id, lx, ly, lz, l.rotY);
        }
      }

      // Attach held pegboard tool / marker / duster directly to VR controller
      if (vrHandToolRef.current) {
        if (toolRegistry.heldId && heldTool) {
          vrHandToolRef.current.visible = true;
          ctrl.getWorldPosition(tmpPos);
          ctrl.getWorldQuaternion(tmpQuat);
          vrHandToolRef.current.position.copy(tmpPos);
          vrHandToolRef.current.quaternion.copy(tmpQuat);
          vrHandToolRef.current.rotateY(-Math.PI * 0.5);
        } else {
          vrHandToolRef.current.visible = false;
        }
      }

      // Whiteboard drawing / erasing while holding Trigger with marker or duster
      if (
        triggerDownRef.current &&
        heldTool &&
        (heldTool.toolKind === 'marker' || heldTool.toolKind === 'eraser') &&
        whiteboardRegistry.boards.size > 0
      ) {
        raycaster.set(rayOrigin, rayDir);
        raycaster.far = 4.8;
        let drew = false;
        for (const board of whiteboardRegistry.boards.values()) {
          if (!board.mesh) continue;
          const hits = raycaster.intersectObject(board.mesh, false);
          if (hits.length > 0 && hits[0].uv) {
            drew = true;
            const cx = hits[0].uv.x * board.canvas.width;
            const cy = (1 - hits[0].uv.y) * board.canvas.height;
            const ctx = board.ctx;
            if (heldTool.toolKind === 'marker') {
              ctx.save();
              ctx.strokeStyle = heldTool.inkColor || '#1677FF';
              ctx.fillStyle = heldTool.inkColor || '#1677FF';
              ctx.lineWidth = 6;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              const prev = lastDrawPtRef.current;
              if (prev && prev.boardId === board.id) {
                ctx.beginPath();
                ctx.moveTo(prev.x, prev.y);
                ctx.lineTo(cx, cy);
                ctx.stroke();
              } else {
                ctx.beginPath();
                ctx.arc(cx, cy, 3, 0, Math.PI * 2);
                ctx.fill();
              }
              ctx.restore();
            } else {
              ctx.save();
              ctx.globalCompositeOperation = 'destination-out';
              ctx.strokeStyle = 'rgba(0,0,0,1)';
              ctx.fillStyle = 'rgba(0,0,0,1)';
              ctx.lineWidth = 52;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              const prev = lastDrawPtRef.current;
              if (prev && prev.boardId === board.id) {
                ctx.beginPath();
                ctx.moveTo(prev.x, prev.y);
                ctx.lineTo(cx, cy);
                ctx.stroke();
              } else {
                ctx.beginPath();
                ctx.arc(cx, cy, 26, 0, Math.PI * 2);
                ctx.fill();
              }
              ctx.restore();
            }
            board.texture.needsUpdate = true;
            lastDrawPtRef.current = { boardId: board.id, x: cx, y: cy };
            break;
          }
        }
        if (!drew) lastDrawPtRef.current = null;
      }

      // Raycast against Spatial UI buttons & equipment beacons
      raycaster.set(rayOrigin, rayDir);
      raycaster.far = 12;

      const uiGroup = scene.getObjectByName('vr-spatial-ui-root');
      let hitAction = null;
      let hitPoint = null;

      if (uiGroup) {
        const hits = raycaster.intersectObjects(uiGroup.children, true);
        for (const h of hits) {
          if (h.object?.userData?.vrInteractable) {
            hitAction = h.object.userData.vrAction;
            hitPoint = h.point;
            break;
          }
        }
      }

      if (hoveredActionRef.current !== hitAction) {
        hoveredActionRef.current = hitAction;
        setHoveredAction(hitAction);
      }

      if (reticleRef.current) {
        if (hitPoint) {
          reticleRef.current.visible = true;
          reticleRef.current.position.copy(hitPoint);
        } else {
          reticleRef.current.visible = false;
        }
      }
    }
  });

  const vrToolScale =
    heldTool?.toolKind === 'marker' || heldTool?.toolKind === 'eraser' ? 0.95 : 0.65;

  return (
    <>
      <group ref={xrRigRef} name="webxr-player-rig" />

      {isVRMode && (
        <>
          <VRSpatialUI
            menuPos={menuAnchor.pos}
            menuYaw={menuAnchor.yaw}
            hoveredAction={hoveredAction}
          />
          <mesh ref={reticleRef} visible={false}>
            <sphereGeometry args={[0.025, 10, 10]} />
            <meshBasicMaterial color="#34D399" />
          </mesh>
          <group ref={vrHandToolRef} visible={false} scale={vrToolScale}>
            {heldTool &&
              heldTool.parts.map((p) => (
                <mesh
                  key={`vr-hand-${heldTool.id}-${p.key}`}
                  geometry={p.geometry}
                  material={p.material}
                />
              ))}
          </group>
        </>
      )}
    </>
  );
}
