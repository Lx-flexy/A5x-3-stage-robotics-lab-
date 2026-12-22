import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { XRControllerModelFactory } from 'three/examples/jsm/webxr/XRControllerModelFactory.js';
import { XRHandModelFactory } from 'three/examples/jsm/webxr/XRHandModelFactory.js';
import { useStore } from '../store/useStore';
import { collisionSystem } from '../controls/Collision';
import { CAMPUS_CONFIG } from '../data/config';
import { chairRegistry } from '../objects/chairRegistry';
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

/**
 * Manages the WebXR camera rig, Meta Quest Touch controllers + hand tracking,
 * controller laser raycasting, thumbstick locomotion with collision, and 3D Spatial UI.
 */
export function VRSessionRig() {
  const { gl, scene, camera } = useThree();
  const isVRMode = useStore((s) => s.isVRMode);

  const xrRigRef = useRef();
  const reticleRef = useRef();
  const [hoveredAction, setHoveredAction] = useState(null);
  const [menuAnchor, setMenuAnchor] = useState({ pos: [8, 1.35, 15.6], yaw: 0 });

  const hoveredActionRef = useRef(null);
  const snapCooldownRef = useRef(0);
  const menuBtnCooldownRef = useRef(0);
  const syncTimerRef = useRef(0);
  const activeRayCtrlRef = useRef(0);

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const tempMatrix = useMemo(() => new THREE.Matrix4(), []);
  const headDir = useMemo(() => new THREE.Vector3(), []);
  const rightDir = useMemo(() => new THREE.Vector3(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  // Register WebGLRenderer for ENTER VR button
  useEffect(() => {
    registerXRRenderer(gl);
  }, [gl]);

  // Attach/detach camera + XR controllers + XR hands when entering/exiting VR
  useEffect(() => {
    const rig = xrRigRef.current;
    if (!rig) return;

    if (!isVRMode) {
      // Restore camera back to scene root when exiting VR
      if (camera.parent === rig) {
        scene.add(camera);
        camera.position.set(rig.position.x, 1.65, rig.position.z);
        useStore.getState().teleportPlayer([rig.position.x, 1.65, rig.position.z], rig.rotation.y);
      }
      return;
    }

    // Position XR rig at player's current XZ (local-floor handles eye height)
    const [px, , pz] = useStore.getState().playerPosition;
    rig.position.set(px, 0, pz);
    rig.rotation.set(0, 0, 0);
    rig.add(camera);

    // Place spatial menu comfortably 1.9m in front of spawn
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

    const executeAction = (action) => {
      if (!action) return;
      const store = useStore.getState();

      if (action === 'action:exit-vr') {
        exitVRSession();
        return;
      }
      if (action === 'action:hide-menu') {
        store.setVRMenuOpen(false);
        return;
      }
      if (action === 'action:close-equip') {
        store.setVREquipmentId(null);
        return;
      }
      if (action === 'action:reset-chairs') {
        chairRegistry.resetAll();
        store.setChairUIState(null, null, 0);
        return;
      }
      if (action === 'action:clear-board') {
        whiteboardRegistry.clearAll();
        return;
      }
      if (action.startsWith('teleport:')) {
        const target = action.split(':')[1];
        const spot = LAB_TELEPORT_SPOTS[target];
        if (spot && xrRigRef.current) {
          xrRigRef.current.position.set(spot[0], 0, spot[2]);
          store.setActiveLabId(target);
          setMenuAnchor({ pos: [spot[0], 1.32, spot[2] - 1.9], yaw: 0 });
        }
        return;
      }
      if (action.startsWith('inspect:')) {
        const eqId = action.split(':')[1];
        store.setVREquipmentId(eqId);
      }
    };

    for (let i = 0; i < 2; i++) {
      const controller = gl.xr.getController(i);
      const laser = new THREE.Line(laserGeom, laserMat);
      laser.name = `vr-laser-${i}`;
      laser.scale.z = 5;
      controller.add(laser);

      const onSelectStart = () => {
        activeRayCtrlRef.current = i;
        if (hoveredActionRef.current) {
          executeAction(hoveredActionRef.current);
        }
      };
      controller.addEventListener('selectstart', onSelectStart);
      controller._onSelectStart = onSelectStart;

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
        rig.remove(c);
      });
      grips.forEach((g) => rig.remove(g));
      hands.forEach((h) => rig.remove(h));
      laserGeom.dispose();
      laserMat.dispose();
    };
  }, [isVRMode, gl, scene, camera]);

  // Per-frame VR locomotion, raycasting, and door proximity
  useFrame((_, delta) => {
    if (!isVRMode || !xrRigRef.current) return;
    const dt = Math.min(delta, 0.05);
    const rig = xrRigRef.current;
    const session = gl.xr.getSession();
    const store = useStore.getState();

    // 1. Read Quest controller thumbsticks & menu buttons
    let moveX = 0;
    let moveZ = 0;
    let snapTurn = 0;
    let menuBtnPressed = false;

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
        // B or Y button (index 5) toggles spatial menu
        if (gp.buttons[5]?.pressed) {
          menuBtnPressed = true;
        }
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
        const yaw = Math.atan2(-headDir.x, -headDir.z);
        setMenuAnchor({
          pos: [
            rig.position.x + headDir.x * 1.85,
            1.32,
            rig.position.z + headDir.z * 1.85,
          ],
          yaw,
        });
      }
    }

    // Snap-turn on right thumbstick
    if (snapCooldownRef.current > 0) snapCooldownRef.current -= dt;
    if (snapTurn !== 0 && snapCooldownRef.current <= 0) {
      rig.rotation.y += snapTurn * (Math.PI / 6);
      snapCooldownRef.current = 0.28;
    }

    // Smooth locomotion along HMD forward with existing wall/furniture CollisionSystem
    let dx = 0;
    let dz = 0;
    if (moveX !== 0 || moveZ !== 0) {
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
      const [nx, nz] = collisionSystem.resolveMovement(
        rig.position.x,
        rig.position.z,
        dx,
        dz,
        doorStates
      );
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

    // 2. Controller raycasting against Spatial UI buttons & equipment beacons
    const ctrl = gl.xr.getController(activeRayCtrlRef.current);
    if (ctrl) {
      tempMatrix.identity().extractRotation(ctrl.matrixWorld);
      raycaster.ray.origin.setFromMatrixPosition(ctrl.matrixWorld);
      raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);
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
        </>
      )}
    </>
  );
}
