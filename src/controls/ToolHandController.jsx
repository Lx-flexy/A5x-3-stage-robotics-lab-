import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useStore } from '../store/useStore';
import { toolRegistry } from '../objects/toolRegistry';

export function ToolHandController() {
  const { camera } = useThree();
  const heldToolId = useStore((s) => s.heldToolId);
  const handGroupRef = useRef();
  const dotRef = useRef();
  const timerRef = useRef(0);
  const swayTimerRef = useRef(0);

  const rayOrigin = useMemo(() => new THREE.Vector3(), []);
  const rayDir = useMemo(() => new THREE.Vector3(), []);
  const handOffset = useMemo(() => new THREE.Vector3(0.30, -0.22, -0.46), []);
  const tmpPos = useMemo(() => new THREE.Vector3(), []);

  const heldTool = useMemo(() => {
    if (!heldToolId) return null;
    return toolRegistry.tools.get(heldToolId) || null;
  }, [heldToolId]);

  useEffect(() => {
    const onKeyDown = (e) => {
      const store = useStore.getState();
      if (store.viewMode !== 'firstPerson' || store.activeInteraction) return;

      if (e.code === 'KeyF') {
        if (toolRegistry.heldId) {
          if (toolRegistry.hoveredId && toolRegistry.hoveredId !== toolRegistry.heldId) {
            toolRegistry.setHeld(toolRegistry.hoveredId);
          } else {
            toolRegistry.setHeld(null);
          }
          store.setToolUIState(toolRegistry.hoveredId, toolRegistry.heldId);
          return;
        }

        if (toolRegistry.hoveredId) {
          toolRegistry.setHeld(toolRegistry.hoveredId);
          store.setToolUIState(toolRegistry.hoveredId, toolRegistry.heldId);
        }
      }

      if (e.code === 'Escape' && toolRegistry.heldId) {
        toolRegistry.setHeld(null);
        store.setToolUIState(toolRegistry.hoveredId, null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const store = useStore.getState();

    if (store.viewMode !== 'firstPerson' || store.activeInteraction) {
      if (handGroupRef.current) handGroupRef.current.visible = false;
      if (dotRef.current) dotRef.current.visible = false;
      return;
    }

    // 1. Update first-person held tool transform in camera space
    if (handGroupRef.current) {
      if (toolRegistry.heldId && heldTool) {
        handGroupRef.current.visible = true;
        swayTimerRef.current += dt;
        const bobY = Math.sin(swayTimerRef.current * 2.4) * 0.006;
        const bobX = Math.cos(swayTimerRef.current * 1.2) * 0.004;

        tmpPos.set(handOffset.x + bobX, handOffset.y + bobY, handOffset.z);
        tmpPos.applyQuaternion(camera.quaternion).add(camera.position);
        handGroupRef.current.position.copy(tmpPos);
        handGroupRef.current.quaternion.copy(camera.quaternion);
        handGroupRef.current.rotateY(-0.35);
        handGroupRef.current.rotateX(0.12);
      } else {
        handGroupRef.current.visible = false;
      }
    }

    // 2. 10Hz analytical ray-pick against pegboard tools
    timerRef.current += dt;
    if (timerRef.current >= 0.1) {
      timerRef.current = 0;
      rayOrigin.copy(camera.position);
      camera.getWorldDirection(rayDir);
      const hitId = toolRegistry.pickTool(rayOrigin, rayDir, 3.2);
      toolRegistry.hoveredId = hitId;
      store.setToolUIState(hitId, toolRegistry.heldId);
    }

    // 3. Subtle highlight indicator on hovered pegboard tool
    if (dotRef.current) {
      const hovered = toolRegistry.hoveredId
        ? toolRegistry.tools.get(toolRegistry.hoveredId)
        : null;
      if (hovered) {
        dotRef.current.visible = true;
        dotRef.current.position.copy(hovered.worldPos);
        dotRef.current.lookAt(camera.position);
      } else {
        dotRef.current.visible = false;
      }
    }
  });

  return (
    <>
      {/* Subtle ring highlight on hovered pegboard tool */}
      <mesh ref={dotRef} visible={false}>
        <ringGeometry args={[0.08, 0.105, 24]} />
        <meshBasicMaterial color="#1677FF" transparent opacity={0.9} depthTest={false} />
      </mesh>

      {/* First-person right-hand held tool */}
      <group ref={handGroupRef} visible={false} scale={0.62}>
        {heldTool &&
          heldTool.parts.map((p) => (
            <mesh
              key={`hand-${heldTool.id}-${p.key}`}
              geometry={p.geometry}
              material={p.material}
            />
          ))}
      </group>
    </>
  );
}
