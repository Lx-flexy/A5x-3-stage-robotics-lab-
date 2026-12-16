import React, { Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getWoodGrainTexture } from '../labs/Beta/betaTextures';

const SHELF_GLB_URL = '/models/lab_storage_shelf.glb';

/**
 * Loads lab_storage_shelf.glb (109 meshes: 4-tier oak & steel Hardware shelving
 * with labeled bins ROBOTICS PARTS / TOOLS / CABLES / MISC and robotics kits),
 * computes missing vertex normals, enhances oak wood & black steel,
 * and merges static geometries per material.
 */
function AlphaLabStorageShelfInner({
  position = [2.4, 0, 0.55],
  rotation = [0, 0, 0],
  scale = [1.5, 1.55, 1.1],
}) {
  const gltf = useGLTF(SHELF_GLB_URL);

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
          uvs[i * 2] = (pos.getX(i) + 0.8) / 1.6;
          uvs[i * 2 + 1] = (pos.getZ(i) + 0.25) / 0.5;
        }
        nonIndexed.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      }

      const meshName = (obj.name || '').toLowerCase();
      const mat = obj.material;

      // Group boards and legs into clean shared materials, preserve label/bin materials
      let groupKey = mat.uuid;
      if (meshName.startsWith('board_')) groupKey = 'oak-board';
      else if (meshName.startsWith('leg_') || meshName.startsWith('brace_')) groupKey = 'black-steel';

      if (!groupsByMatUuid.has(groupKey)) {
        let clonedMat;
        if (groupKey === 'oak-board') {
          clonedMat = new THREE.MeshStandardMaterial({
            map: woodTex,
            color: '#E2C7A4',
            roughness: 0.52,
            metalness: 0.04,
          });
        } else if (groupKey === 'black-steel') {
          clonedMat = new THREE.MeshStandardMaterial({
            color: '#1B1F27',
            metalness: 0.72,
            roughness: 0.30,
          });
        } else {
          clonedMat = mat.clone();
        }
        groupsByMatUuid.set(groupKey, { material: clonedMat, geos: [] });
      }
      groupsByMatUuid.get(groupKey).geos.push(nonIndexed);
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
    <group position={position} rotation={rotation} scale={scale} name="alpha-lab-storage-shelf-glb">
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

export const AlphaLabStorageShelfGLB = React.memo(function AlphaLabStorageShelfGLB(props) {
  return (
    <Suspense fallback={null}>
      <AlphaLabStorageShelfInner {...props} />
    </Suspense>
  );
});

useGLTF.preload(SHELF_GLB_URL);
