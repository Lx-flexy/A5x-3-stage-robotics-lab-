import React, { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TREE_GLB_URL = '/models/tree_4k.glb';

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

function InstancedOutdoorTreesInner({ trees = [] }) {
  const { scene } = useGLTF(TREE_GLB_URL);
  const count = trees.length;
  const meshRefs = useRef([]);

  const parts = useMemo(() => {
    const groups = new Map();
    scene.updateMatrixWorld(true);

    scene.traverse((child) => {
      if (!child.isMesh || !child.geometry) return;
      const g = normalizeForMerge(child.geometry);
      g.applyMatrix4(child.matrixWorld);

      const srcMat = Array.isArray(child.material) ? child.material[0] : child.material;
      const key = srcMat ? srcMat.uuid : 'default';

      if (!groups.has(key)) {
        if (srcMat && srcMat.alphaTest === 0 && srcMat.transparent) {
          srcMat.alphaTest = 0.45;
          srcMat.transparent = false;
        }
        groups.set(key, { key, material: srcMat, geometries: [] });
      }
      groups.get(key).geometries.push(g);
    });

    const out = [];
    for (const { key, material, geometries } of groups.values()) {
      const merged = mergeGeometries(geometries, false);
      geometries.forEach((g) => g.dispose());
      if (!merged) continue;
      out.push({ key, geometry: merged, material });
    }
    return out;
  }, [scene]);

  useLayoutEffect(() => {
    if (count === 0) return;
    const dummy = new THREE.Object3D();

    for (let mIdx = 0; mIdx < parts.length; mIdx++) {
      const inst = meshRefs.current[mIdx];
      if (!inst) continue;

      trees.forEach((t, i) => {
        const sc = t.scale ?? 0.92;
        dummy.position.set(t.x, t.y ?? 0.045 * sc, t.z);
        dummy.rotation.set(0, t.rotY ?? 0, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
    }
  }, [parts, trees, count]);

  if (count === 0) return null;

  return (
    <group name="instanced-glb-outdoor-trees">
      {parts.map((part, idx) => (
        <instancedMesh
          key={`${part.key}-${count}`}
          ref={(el) => {
            meshRefs.current[idx] = el;
          }}
          args={[part.geometry, part.material, count]}
          receiveShadow
          frustumCulled={false}
        />
      ))}
    </group>
  );
}

export const InstancedOutdoorTreesGLB = React.memo(function InstancedOutdoorTreesGLB({ trees = [] }) {
  return (
    <Suspense fallback={null}>
      <InstancedOutdoorTreesInner trees={trees} />
    </Suspense>
  );
});

useGLTF.preload(TREE_GLB_URL);
