import React, { Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function normalizeForMerge(geom) {
  const g = geom.index ? geom.toNonIndexed() : geom.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position;
  if (!g.attributes.uv && pos) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  }
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') {
      g.deleteAttribute(name);
    }
  }
  return g;
}

function mergeBucket(meshes) {
  const byMat = new Map();
  for (const { geometry, material, isGlass } of meshes) {
    const key = material ? material.uuid : 'default';
    if (!byMat.has(key)) {
      byMat.set(key, { key, material, isGlass, geometries: [] });
    }
    byMat.get(key).geometries.push(geometry);
  }
  const parts = [];
  for (const { key, material, isGlass, geometries } of byMat.values()) {
    const merged = mergeGeometries(geometries, false);
    geometries.forEach((g) => g.dispose());
    if (!merged) continue;
    if (material && isGlass) {
      material.transparent = true;
      material.depthWrite = false;
      material.side = THREE.DoubleSide;
      if (material.opacity === undefined || material.opacity > 0.45) {
        material.opacity = 0.28;
      }
    }
    parts.push({ key, geometry: merged, material, isGlass });
  }
  return parts;
}

function SlidingDoorGLBInner({
  leftLeafRef,
  rightLeafRef,
  width = 3.0,
  height = 2.4,
  wallThickness = 0.24,
}) {
  const { scene } = useGLTF('/models/sliding_door_transparent.glb');

  const { frameParts, leftParts, rightParts } = useMemo(() => {
    const frameMeshes = [];
    const leftMeshes = [];
    const rightMeshes = [];
    scene.updateMatrixWorld(true);

    scene.traverse((child) => {
      if (!child.isMesh || !child.geometry) return;
      const g = normalizeForMerge(child.geometry);
      g.applyMatrix4(child.matrixWorld);

      const srcMat = Array.isArray(child.material) ? child.material[0] : child.material;
      const name = child.name || '';
      const isGlass = name.includes('glass') || (srcMat && srcMat.transparent);

      const entry = { geometry: g, material: srcMat, isGlass };
      if (name.startsWith('L_')) {
        leftMeshes.push(entry);
      } else if (name.startsWith('R_')) {
        rightMeshes.push(entry);
      } else {
        frameMeshes.push(entry);
      }
    });

    return {
      frameParts: mergeBucket(frameMeshes),
      leftParts: mergeBucket(leftMeshes),
      rightParts: mergeBucket(rightMeshes),
    };
  }, [scene]);

  const sx = width / 2.5;
  const sy = height / 1.95;
  const sz = (wallThickness + 0.02) / 0.18;

  return (
    <group scale={[sx, sy, sz]}>
      <group name="door-glb-frame">
        {frameParts.map((part) => (
          <mesh
            key={`f-${part.key}`}
            geometry={part.geometry}
            material={part.material}
            castShadow
            receiveShadow
          />
        ))}
      </group>

      <group ref={leftLeafRef} name="door-glb-left-leaf">
        {leftParts.map((part) => (
          <mesh
            key={`l-${part.key}`}
            geometry={part.geometry}
            material={part.material}
            renderOrder={part.isGlass ? 5 : 0}
            castShadow={!part.isGlass}
            receiveShadow
          />
        ))}
      </group>

      <group ref={rightLeafRef} name="door-glb-right-leaf">
        {rightParts.map((part) => (
          <mesh
            key={`r-${part.key}`}
            geometry={part.geometry}
            material={part.material}
            renderOrder={part.isGlass ? 5 : 0}
            castShadow={!part.isGlass}
            receiveShadow
          />
        ))}
      </group>
    </group>
  );
}

export function SlidingDoorGLB(props) {
  return (
    <Suspense fallback={null}>
      <SlidingDoorGLBInner {...props} />
    </Suspense>
  );
}

useGLTF.preload('/models/sliding_door_transparent.glb');
