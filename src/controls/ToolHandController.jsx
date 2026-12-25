import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useStore } from '../store/useStore';
import { toolRegistry } from '../objects/toolRegistry';
import { whiteboardRegistry } from '../objects/whiteboardRegistry';

function syncToolStore(hoveredId, heldId) {
  const hov = hoveredId ? toolRegistry.tools.get(hoveredId) : null;
  const held = heldId ? toolRegistry.tools.get(heldId) : null;
  useStore
    .getState()
    .setToolUIState(
      hoveredId,
      heldId,
      hov ? hov.label : '',
      held ? held.label : '',
      held ? held.toolKind : ''
    );
}

export function ToolHandController() {
  const { camera } = useThree();
  const heldToolId = useStore((s) => s.heldToolId);
  const handGroupRef = useRef();
  const dotRef = useRef();
  const timerRef = useRef(0);
  const swayTimerRef = useRef(0);
  const isDrawingRef = useRef(false);
  const lastDrawPtRef = useRef(null);

  const rayOrigin = useMemo(() => new THREE.Vector3(), []);
  const rayDir = useMemo(() => new THREE.Vector3(), []);
  const handOffset = useMemo(() => new THREE.Vector3(0.28, -0.20, -0.44), []);
  // Snug palm/finger grip offset in Wrist_R local space so tools sit inside the closed fingers
  const palmOffset = useMemo(() => new THREE.Vector3(0.012, -0.012, 0.052), []);
  const localPalm = useMemo(() => new THREE.Vector3(), []);
  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const tmpQuat = useMemo(() => new THREE.Quaternion(), []);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const centerNdc = useMemo(() => new THREE.Vector2(0, 0), []);

  const heldTool = useMemo(() => {
    if (!heldToolId) return null;
    return toolRegistry.tools.get(heldToolId) || null;
  }, [heldToolId]);

  useEffect(() => {
    raycaster.far = 4.6;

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
          lastDrawPtRef.current = null;
          syncToolStore(toolRegistry.hoveredId, toolRegistry.heldId);
          return;
        }

        if (toolRegistry.hoveredId) {
          toolRegistry.setHeld(toolRegistry.hoveredId);
          lastDrawPtRef.current = null;
          syncToolStore(toolRegistry.hoveredId, toolRegistry.heldId);
        }
      }

      if (e.code === 'KeyX' && toolRegistry.heldId) {
        const held = toolRegistry.tools.get(toolRegistry.heldId);
        if (held && (held.toolKind === 'marker' || held.toolKind === 'eraser')) {
          whiteboardRegistry.clearAll();
        }
      }

      if (e.code === 'Escape' && toolRegistry.heldId) {
        toolRegistry.setHeld(null);
        lastDrawPtRef.current = null;
        syncToolStore(toolRegistry.hoveredId, null);
      }
    };

    const onMouseDown = (e) => {
      if (e.button !== 0) return;
      if (!toolRegistry.heldId) return;
      const held = toolRegistry.tools.get(toolRegistry.heldId);
      if (held && (held.toolKind === 'marker' || held.toolKind === 'eraser')) {
        isDrawingRef.current = true;
        lastDrawPtRef.current = null;
      }
    };

    const onMouseUp = (e) => {
      if (e.button === 0) {
        isDrawingRef.current = false;
        lastDrawPtRef.current = null;
      }
    };

    const onBlur = () => {
      isDrawingRef.current = false;
      lastDrawPtRef.current = null;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [raycaster]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const store = useStore.getState();

    if (store.viewMode !== 'firstPerson' || store.activeInteraction) {
      if (handGroupRef.current) handGroupRef.current.visible = false;
      if (dotRef.current) dotRef.current.visible = false;
      return;
    }

    // 1. Update first-person held tool transform (attached to Wrist_R bone when FPS arms are loaded)
    if (handGroupRef.current) {
      if (toolRegistry.heldId && heldTool) {
        handGroupRef.current.visible = true;
        const wristR = typeof window !== 'undefined' ? window.__fpsWristR : null;
        if (wristR) {
          wristR.updateWorldMatrix(true, false);
          wristR.getWorldPosition(tmpPos);
          wristR.getWorldQuaternion(tmpQuat);
          const pushZ = isDrawingRef.current ? 0.03 : 0;
          const isBoardItem =
            heldTool.toolKind === 'marker' || heldTool.toolKind === 'eraser';
          const gx = isBoardItem ? 0.018 : palmOffset.x;
          const gy = isBoardItem ? -0.008 : palmOffset.y;
          const gz = (isBoardItem ? 0.062 : palmOffset.z) + pushZ;

          localPalm.set(gx, gy, gz).applyQuaternion(tmpQuat);
          handGroupRef.current.position.copy(tmpPos).add(localPalm);
          handGroupRef.current.quaternion.copy(tmpQuat);
          if (isBoardItem) {
            handGroupRef.current.rotateY(Math.PI * 0.5);
            handGroupRef.current.rotateZ(-0.25);
          } else {
            handGroupRef.current.rotateY(Math.PI * 0.55);
            handGroupRef.current.rotateX(0.18);
          }
        } else {
          swayTimerRef.current += dt;
          const bobY = Math.sin(swayTimerRef.current * 2.4) * 0.006;
          const bobX = Math.cos(swayTimerRef.current * 1.2) * 0.004;
          const drawPush = isDrawingRef.current ? -0.05 : 0;

          tmpPos.set(handOffset.x + bobX, handOffset.y + bobY, handOffset.z + drawPush);
          camera.getWorldQuaternion(tmpQuat);
          camera.getWorldPosition(localPalm);
          tmpPos.applyQuaternion(tmpQuat).add(localPalm);
          handGroupRef.current.position.copy(tmpPos);
          handGroupRef.current.quaternion.copy(tmpQuat);
          handGroupRef.current.rotateY(-0.35);
          handGroupRef.current.rotateX(0.12);
        }
      } else {
        handGroupRef.current.visible = false;
      }
    }

    // 2. Whiteboard live drawing / erasing while holding marker or duster & Left Click
    if (
      isDrawingRef.current &&
      heldTool &&
      (heldTool.toolKind === 'marker' || heldTool.toolKind === 'eraser') &&
      whiteboardRegistry.boards.size > 0
    ) {
      raycaster.setFromCamera(centerNdc, camera);
      let drewAny = false;
      for (const board of whiteboardRegistry.boards.values()) {
        if (!board.mesh) continue;
        const hits = raycaster.intersectObject(board.mesh, false);
        if (hits.length > 0 && hits[0].uv) {
          drewAny = true;
          const u = hits[0].uv.x;
          const v = hits[0].uv.y;
          const cx = u * board.canvas.width;
          const cy = (1 - v) * board.canvas.height;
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
            // Whiteboard Duster: wide smooth erase swipe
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
      if (!drewAny) {
        lastDrawPtRef.current = null;
      }
    }

    // 3. 10Hz analytical ray-pick against pegboard tools & board markers/duster
    timerRef.current += dt;
    if (timerRef.current >= 0.1) {
      timerRef.current = 0;
      rayOrigin.copy(camera.position);
      camera.getWorldDirection(rayDir);
      const hitId = toolRegistry.pickTool(rayOrigin, rayDir, 3.2);
      toolRegistry.hoveredId = hitId;
      syncToolStore(hitId, toolRegistry.heldId);
    }

    // 4. Subtle highlight indicator on hovered tool/marker/duster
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

  const handScale =
    heldTool?.toolKind === 'marker' || heldTool?.toolKind === 'eraser'
      ? 0.95
      : heldTool
        ? 0.48
        : 0.48;

  return (
    <>
      <mesh ref={dotRef} visible={false}>
        <ringGeometry args={[0.06, 0.085, 24]} />
        <meshBasicMaterial color="#1677FF" transparent opacity={0.9} depthTest={false} />
      </mesh>

      <group ref={handGroupRef} visible={false} scale={handScale}>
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
