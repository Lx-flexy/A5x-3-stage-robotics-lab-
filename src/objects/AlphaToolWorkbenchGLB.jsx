import React, { Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getWoodGrainTexture } from '../labs/Beta/betaTextures';

const TOOL_BENCH_GLB_URL = '/models/tool_workbench.glb';

/**
 * Loads tool_workbench.glb (731 meshes: 4m oak & steel Soldering & Tool Workbench
 * with pegboard, hanging tools, top shelf, LED bar, and lower storage shelf),
 * computes missing vertex normals, enhances wood & steel, and merges per material.
 */
function AlphaToolWorkbenchInner({
  position = [0.52, 0, 4.2],
  rotation = [0, Math.PI / 2, 0],
  scale = [1.02, 1.08, 0.95],
}) {
  const gltf = useGLTF(TOOL_BENCH_GLB_URL);

  const mergedParts = useMemo(() => {
    const woodTex = getWoodGrainTexture();
    const groupsByMatUuid = new Map();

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
          uvs[i * 2] = (pos.getX(i) + 2.0) / 4.0;
          uvs[i * 2 + 1] = (pos.getZ(i) + 0.4) / 0.8;
        }
        nonIndexed.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      }

      const mat = obj.material;
      if (!groupsByMatUuid.has(mat.uuid)) {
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
          clonedMat.emissiveIntensity = 2.4;
        }
        groupsByMatUuid.set(mat.uuid, { material: clonedMat, geos: [] });
      }
      groupsByMatUuid.get(mat.uuid).geos.push(nonIndexed);
    });

    const parts = [];
    groupsByMatUuid.forEach(({ material, geos }, key) => {
      const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (merged) {
        parts.push({ key, geometry: merged, material });
      }
    });
    return parts;
  }, [gltf]);

  return (
    <group position={position} rotation={rotation} scale={scale} name="alpha-tool-workbench-glb">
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

export const AlphaToolWorkbenchGLB = React.memo(function AlphaToolWorkbenchGLB(props) {
  return (
    <Suspense fallback={null}>
      <AlphaToolWorkbenchInner {...props} />
    </Suspense>
  );
});

useGLTF.preload(TOOL_BENCH_GLB_URL);
