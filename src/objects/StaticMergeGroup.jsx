import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { mergeEntriesByMaterial } from './geometryOptimizer';

/**
 * Automatically merges static, opaque procedural <mesh> children into minimal
 * material-grouped draw calls on mount, while skipping transparent meshes,
 * InstancedMeshes, and any subtree marked with `userData={{ noMerge: true }}`.
 */
export function StaticMergeGroup({ children, name = 'static-merge-group' }) {
  const rootRef = useRef();
  const mergedRef = useRef(false);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || mergedRef.current) return;
    mergedRef.current = true;

    root.updateMatrixWorld(true);
    const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const localMatrix = new THREE.Matrix4();

    const toMerge = [];
    const stack = [...root.children];

    while (stack.length > 0) {
      const obj = stack.pop();
      if (!obj) continue;
      if (obj.userData?.noMerge || obj.isInstancedMesh) continue;

      if (obj.isMesh && obj.geometry && obj.material) {
        const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        // Skip transparent, animated, or already vertex-colored meshes
        if (mat && !mat.transparent && !mat.vertexColors && obj.geometry.attributes?.position) {
          toMerge.push({ mesh: obj, mat });
        }
        continue;
      }

      if (obj.children && obj.children.length > 0) {
        for (let i = 0; i < obj.children.length; i++) {
          stack.push(obj.children[i]);
        }
      }
    }

    if (toMerge.length <= 1) return;

    const entries = [];
    for (const { mesh, mat } of toMerge) {
      const g = mesh.geometry.clone();
      const nonIndexed = g.index ? g.toNonIndexed() : g;
      if (g.index) g.dispose();

      localMatrix.multiplyMatrices(invRoot, mesh.matrixWorld);
      nonIndexed.applyMatrix4(localMatrix);

      if (!nonIndexed.attributes.normal) {
        nonIndexed.computeVertexNormals();
      }
      for (const key of Object.keys(nonIndexed.attributes)) {
        if (key !== 'position' && key !== 'normal' && key !== 'uv') {
          nonIndexed.deleteAttribute(key);
        }
      }
      if (!nonIndexed.attributes.uv) {
        const cnt = nonIndexed.attributes.position.count;
        nonIndexed.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
      }

      entries.push({ geo: nonIndexed, mat });
      if (mesh.parent) mesh.parent.remove(mesh);
      mesh.geometry.dispose();
    }

    const parts = mergeEntriesByMaterial(entries);
    for (const p of parts) {
      const mergedMesh = new THREE.Mesh(p.geometry, p.material);
      mergedMesh.name = `${name}-${p.key}`;
      mergedMesh.receiveShadow = true;
      mergedMesh.castShadow = false;
      root.add(mergedMesh);
    }

    return () => {
      for (const p of parts) {
        p.geometry.dispose();
      }
    };
  }, [name]);

  return (
    <group ref={rootRef} name={name}>
      {children}
    </group>
  );
}
