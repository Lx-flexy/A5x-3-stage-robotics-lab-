import React, { Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { simplifyMergedGeometry } from './geometryOptimizer';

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

function AlphaPlantPotGLBInner({ position = [0, 0, 0], rotation = [0, 0, 0], scale = 1 }) {
  const { scene } = useGLTF('/models/plant_pot_textured.glb');

  const mergedParts = useMemo(() => {
    const groups = new Map();
    scene.updateMatrixWorld(true);

    scene.traverse((child) => {
      if (!child.isMesh || !child.geometry) return;
      const g = normalizeForMerge(child.geometry);
      g.applyMatrix4(child.matrixWorld);

      const srcMat = Array.isArray(child.material) ? child.material[0] : child.material;
      const key = srcMat ? srcMat.uuid : 'default';

      if (!groups.has(key)) {
        groups.set(key, { key, material: srcMat, geometries: [] });
      }
      groups.get(key).geometries.push(g);
    });

    const parts = [];
    for (const { key, material, geometries } of groups.values()) {
      const merged = simplifyMergedGeometry(mergeGeometries(geometries, false), 0.15);
      geometries.forEach((g) => g.dispose());
      if (!merged) continue;
      parts.push({ key, geometry: merged, material });
    }
    return parts;
  }, [scene]);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {mergedParts.map((part) => (
        <mesh
          key={part.key}
          geometry={part.geometry}
          material={part.material}
          receiveShadow
        />
      ))}
    </group>
  );
}

export function AlphaPlantPotGLB(props) {
  return (
    <Suspense fallback={null}>
      <AlphaPlantPotGLBInner {...props} />
    </Suspense>
  );
}

useGLTF.preload('/models/plant_pot_textured.glb');
