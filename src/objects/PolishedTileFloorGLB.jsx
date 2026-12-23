import React, { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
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

function PolishedTileFloorGLBInner({ cx = 8, cz = 6, width = 16, depth = 12, y = -0.0075 }) {
  const { scene } = useGLTF('/models/tile_polished_grey.glb');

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
        if (srcMat) {
          if (srcMat.map) {
            srcMat.map.anisotropy = 4;
            srcMat.map.generateMipmaps = true;
            srcMat.map.minFilter = THREE.LinearMipmapLinearFilter;
          }
          if (srcMat.roughnessMap) {
            srcMat.roughnessMap.anisotropy = 4;
          }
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

  const { cols, rows, tileW, tileD, count } = useMemo(() => {
    const c = Math.max(1, Math.round(width / 0.6));
    const r = Math.max(1, Math.round(depth / 0.6));
    return {
      cols: c,
      rows: r,
      tileW: width / c,
      tileD: depth / r,
      count: c * r,
    };
  }, [width, depth]);

  const meshRefs = useRef([]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const startX = cx - width / 2 + tileW / 2;
    const startZ = cz - depth / 2 + tileD / 2;
    const sx = tileW / 0.6;
    const sz = tileD / 0.6;

    for (let mIdx = 0; mIdx < parts.length; mIdx++) {
      const inst = meshRefs.current[mIdx];
      if (!inst) continue;
      let idx = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          dummy.position.set(startX + c * tileW, y, startZ + r * tileD);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(sx, 1, sz);
          dummy.updateMatrix();
          inst.setMatrixAt(idx++, dummy.matrix);
        }
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  }, [parts, cols, rows, tileW, tileD, cx, cz, width, depth, y]);

  return (
    <group>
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

export function PolishedTileFloorGLB(props) {
  return (
    <Suspense fallback={null}>
      <PolishedTileFloorGLBInner {...props} />
    </Suspense>
  );
}

useGLTF.preload('/models/tile_polished_grey.glb');
