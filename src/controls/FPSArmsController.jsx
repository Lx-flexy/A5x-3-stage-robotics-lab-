import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import { useStore } from '../store/useStore';
import { inputManager } from './inputManager';

const FPS_ARMS_URL = '/models/fps_arms.glb';

function FPSArmsInner() {
  const { camera } = useThree();
  const { scene, animations } = useGLTF(FPS_ARMS_URL);
  const rootRef = useRef();
  const modelRef = useRef();
  const bobTimerRef = useRef(0);
  const activeAnimRef = useRef('Idle');
  const prevCamEulerRef = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));
  const swayRef = useRef({ x: 0, y: 0, liftR: 0 });
  const bonesRef = useRef({ elbowL: null, elbowR: null, wristL: null, wristR: null });

  const { actions } = useAnimations(animations, modelRef);

  const heldToolId = useStore((s) => s.heldToolId);
  const heldToolKind = useStore((s) => s.heldToolKind);
  const hoveredToolId = useStore((s) => s.hoveredToolId);
  const hoveredDrawerId = useStore((s) => s.hoveredDrawerId);
  const heldChairId = useStore((s) => s.heldChairId);
  const hoveredChairId = useStore((s) => s.hoveredChairId);
  const heldLaptopId = useStore((s) => s.heldLaptopId);
  const hoveredLaptopId = useStore((s) => s.hoveredLaptopId);

  const offsetVec = useMemo(() => new THREE.Vector3(), []);
  const curCamEuler = useMemo(() => new THREE.Euler(0, 0, 0, 'YXZ'), []);

  useEffect(() => {
    scene.traverse((obj) => {
      if (obj.isMesh || obj.isSkinnedMesh) {
        obj.frustumCulled = false;
        obj.castShadow = false;
        obj.receiveShadow = true;
      }
    });

    const wristR = scene.getObjectByName('Wrist_R');
    bonesRef.current = {
      elbowL: scene.getObjectByName('Elbow_L') || null,
      elbowR: scene.getObjectByName('Elbow_R') || null,
      wristL: scene.getObjectByName('Wrist_L') || null,
      wristR: wristR || null,
    };

    if (typeof window !== 'undefined') {
      window.__fpsWristR = wristR || null;
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.__fpsWristR = null;
      }
    };
  }, [scene]);

  // Determine target hand pose from current interaction state
  const targetAnim = useMemo(() => {
    if (heldToolId && (heldToolKind === 'marker' || heldToolKind === 'eraser')) {
      return 'Pinch';
    }
    if (heldToolId || heldChairId || heldLaptopId) {
      return 'Grab';
    }
    if (hoveredToolId || hoveredDrawerId || hoveredLaptopId || hoveredChairId) {
      return 'Point';
    }
    return 'Idle';
  }, [
    heldToolId,
    heldToolKind,
    heldChairId,
    heldLaptopId,
    hoveredToolId,
    hoveredDrawerId,
    hoveredLaptopId,
    hoveredChairId,
  ]);

  useEffect(() => {
    if (!actions || !actions[targetAnim]) return;
    const prevName = activeAnimRef.current;
    if (prevName !== targetAnim && actions[prevName]) {
      actions[prevName].fadeOut(0.18);
    }
    actions[targetAnim].reset().fadeIn(0.18).play();
    activeAnimRef.current = targetAnim;
  }, [actions, targetAnim]);

  useFrame((_, delta) => {
    const grp = rootRef.current;
    if (!grp) return;

    const store = useStore.getState();
    if (store.viewMode !== 'firstPerson' || store.activeInteraction) {
      grp.visible = false;
      return;
    }
    grp.visible = true;

    const dt = Math.min(delta, 0.05);
    const keys = inputManager.keys;
    const isMoving = keys.forward || keys.backward || keys.left || keys.right;

    // 1. Natural breathing + walk bob timing
    if (isMoving && !store.seatedChairId) {
      bobTimerRef.current += dt * (keys.sprint ? 11.5 : 7.5);
    } else {
      bobTimerRef.current += dt * 1.8;
    }

    const t = bobTimerRef.current;
    const bobX = isMoving && !store.seatedChairId
      ? Math.cos(t * 0.5) * 0.010
      : Math.sin(t * 0.7) * 0.003;
    const bobY = isMoving && !store.seatedChairId
      ? Math.sin(t) * 0.012
      : Math.sin(t * 1.1) * 0.0045;

    // 2. Subtle camera-look inertia sway (hands lag slightly behind mouse turns)
    curCamEuler.setFromQuaternion(camera.quaternion, 'YXZ');
    let dYaw = curCamEuler.y - prevCamEulerRef.current.y;
    if (dYaw > Math.PI) dYaw -= Math.PI * 2;
    if (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const dPitch = curCamEuler.x - prevCamEulerRef.current.x;
    prevCamEulerRef.current.copy(curCamEuler);

    const sw = swayRef.current;
    sw.x = THREE.MathUtils.damp(sw.x, THREE.MathUtils.clamp(-dYaw * 0.35, -0.025, 0.025), 10, dt);
    sw.y = THREE.MathUtils.damp(sw.y, THREE.MathUtils.clamp(dPitch * 0.35, -0.02, 0.02), 10, dt);

    // Raise right arm slightly into view when holding an object
    const isHolding = Boolean(store.heldToolId || store.heldChairId || store.heldLaptopId);
    sw.liftR = THREE.MathUtils.damp(sw.liftR, isHolding ? 1 : 0, 10, dt);

    offsetVec.set(bobX + sw.x, -0.22 + bobY + sw.y + sw.liftR * 0.025, -0.10 - sw.liftR * 0.015);
    offsetVec.applyQuaternion(camera.quaternion).add(camera.position);
    grp.position.copy(offsetVec);
    grp.quaternion.copy(camera.quaternion);

    // 3. Subtle organic micro-motion on elbows/wrists so idle hands feel alive
    const { elbowL, elbowR } = bonesRef.current;
    if (elbowL) {
      elbowL.rotation.x = Math.sin(t * 0.9) * 0.025;
      elbowL.rotation.z = Math.cos(t * 0.6) * 0.02;
    }
    if (elbowR) {
      elbowR.rotation.x = Math.sin(t * 0.9 + 0.8) * 0.025 - sw.liftR * 0.14;
      elbowR.rotation.y = sw.liftR * 0.08;
      elbowR.rotation.z = Math.cos(t * 0.6 + 0.5) * 0.02;
    }
  });

  return (
    <group ref={rootRef} visible={false}>
      <group ref={modelRef} rotation={[0.06, Math.PI, 0]}>
        <primitive object={scene} />
      </group>
    </group>
  );
}

export function FPSArmsController() {
  return (
    <Suspense fallback={null}>
      <FPSArmsInner />
    </Suspense>
  );
}
