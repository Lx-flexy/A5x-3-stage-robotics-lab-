import React, { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PLANT_GLB_URL = '/models/plant_pot_textured.glb';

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

function useMergedPlantParts() {
  const { scene } = useGLTF(PLANT_GLB_URL);

  return useMemo(() => {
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
      const merged = mergeGeometries(geometries, false);
      geometries.forEach((g) => g.dispose());
      if (!merged) continue;
      parts.push({ key, geometry: merged, material });
    }
    return parts;
  }, [scene]);
}

function AlphaPlantPotGLBInner({ position = [0, 0, 0], rotation = [0, 0, 0], scale = 1 }) {
  const mergedParts = useMergedPlantParts();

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

function InstancedAlphaPlantsInner({ plants = [] }) {
  const parts = useMergedPlantParts();
  const count = plants.length;
  const meshRefs = useRef([]);

  useLayoutEffect(() => {
    if (count === 0) return;
    const dummy = new THREE.Object3D();

    for (let mIdx = 0; mIdx < parts.length; mIdx++) {
      const inst = meshRefs.current[mIdx];
      if (!inst) continue;

      plants.forEach((p, i) => {
        const sc = p.scale ?? 1;
        dummy.position.set(p.x, p.y ?? 0, p.z);
        dummy.rotation.set(0, p.rotY ?? 0, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
    }
  }, [parts, plants, count]);

  if (count === 0) return null;

  return (
    <group name="instanced-glb-plants">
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

export const InstancedAlphaPlantsGLB = React.memo(function InstancedAlphaPlantsGLB({ plants = [] }) {
  return (
    <Suspense fallback={null}>
      <InstancedAlphaPlantsInner plants={plants} />
    </Suspense>
  );
});

useGLTF.preload(PLANT_GLB_URL);
