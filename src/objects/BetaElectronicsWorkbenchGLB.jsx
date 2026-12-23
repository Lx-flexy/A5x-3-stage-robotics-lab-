import React, { Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { mergeEntriesByMaterial } from './geometryOptimizer';
import { getWoodGrainTexture } from '../labs/Beta/betaTextures';

const WORKBENCH_GLB_URL = '/models/electronics_workbench.glb';

/**
 * Loads electronics_workbench.glb (371 meshes, native 3.60m wide x 0.80m deep),
 * computes missing vertex normals, enhances wood worktop with natural oak texture,
 * and merges static geometries per material so all 371 meshes render in ~35 draw calls.
 */
function BetaElectronicsWorkbenchInner({
  position = [16.44, 0, 9.7],
  rotation = [0, Math.PI / 2, 0],
  scale = [1.10, 1.0, 1.0],
}) {
  const gltf = useGLTF(WORKBENCH_GLB_URL);

  const mergedParts = useMemo(() => {
    const woodTex = getWoodGrainTexture();
    const entries = [];
    const matCache = new Map();

    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry || !obj.material) return;

      const g = obj.geometry.clone();
      const nonIndexed = g.index ? g.toNonIndexed() : g;
      nonIndexed.applyMatrix4(obj.matrixWorld);
      if (!nonIndexed.attributes.normal) {
        nonIndexed.computeVertexNormals();
      }
      for (const key of Object.keys(nonIndexed.attributes)) {
        if (key !== 'position' && key !== 'normal' && key !== 'uv') {
          nonIndexed.deleteAttribute(key);
        }
      }
      if (!nonIndexed.attributes.uv) {
        const count = nonIndexed.attributes.position.count;
        const pos = nonIndexed.attributes.position;
        const uvs = new Float32Array(count * 2);
        for (let i = 0; i < count; i++) {
          uvs[i * 2] = (pos.getX(i) + 1.8) / 3.6;
          uvs[i * 2 + 1] = (pos.getZ(i) + 0.4) / 0.8;
        }
        nonIndexed.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      }

      const mat = obj.material;
      if (!matCache.has(mat.uuid)) {
        const clonedMat = mat.clone();
        if (clonedMat.name === 'm1') {
          clonedMat.map = woodTex;
          clonedMat.color.set('#E2C7A4');
          clonedMat.roughness = 0.52;
        }
        if (clonedMat.name === 'm0') {
          clonedMat.color.set('#1B1F27');
          clonedMat.metalness = 0.72;
          clonedMat.roughness = 0.30;
        }
        if (clonedMat.name === 'led') {
          clonedMat.emissiveIntensity = 2.2;
        }
        matCache.set(mat.uuid, clonedMat);
      }
      entries.push({ geo: nonIndexed, mat: matCache.get(mat.uuid) });
    });

    return mergeEntriesByMaterial(entries);
  }, [gltf]);

  return (
    <group position={position} rotation={rotation} scale={scale} name="beta-electronics-workbench-glb">
      {mergedParts.map((p) => (
        <mesh
          key={p.key}
          geometry={p.geometry}
          material={p.material}
          castShadow={!p.material.transparent}
          receiveShadow
        />
      ))}
    </group>
  );
}

export const BetaElectronicsWorkbenchGLB = React.memo(function BetaElectronicsWorkbenchGLB(props) {
  return (
    <Suspense fallback={null}>
      <BetaElectronicsWorkbenchInner {...props} />
    </Suspense>
  );
});

useGLTF.preload(WORKBENCH_GLB_URL);
