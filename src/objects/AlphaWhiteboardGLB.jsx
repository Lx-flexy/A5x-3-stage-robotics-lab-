import React, { Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function normalizeForMerge(geom) {
  let g = geom.index ? geom.toNonIndexed() : geom.clone();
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

function AlphaWhiteboardGLBInner({ position = [0, 0, 0], rotation = [0, 0, 0], scale = 1 }) {
  const { scene } = useGLTF('/models/whiteboard_only.glb');

  const mergedParts = useMemo(() => {
    const groups = new Map();
    scene.updateMatrixWorld(true);

    scene.traverse((child) => {
      if (!child.isMesh || !child.geometry) return;
      const g = normalizeForMerge(child.geometry);
      g.applyMatrix4(child.matrixWorld);

      const srcMat = Array.isArray(child.material) ? child.material[0] : child.material;
      const name = (child.name || '').toLowerCase();

      let key = 'frame';
      if (name.includes('surface')) key = 'surface';
      else if (name.includes('m_red')) key = 'marker_red';
      else if (name.includes('m_blue')) key = 'marker_blue';
      else if (name.includes('m_black')) key = 'marker_black';
      else if (name.includes('eraser')) key = 'eraser';
      else if (name.includes('corner')) key = 'corner';
      else if (name.includes('tray')) key = 'tray';
      else if (srcMat && srcMat.name) key = srcMat.name;

      if (!groups.has(key)) {
        groups.set(key, { key, srcMat, geometries: [] });
      }
      groups.get(key).geometries.push(g);
    });

    const parts = [];
    for (const { key, srcMat, geometries } of groups.values()) {
      const merged = mergeGeometries(geometries, false);
      geometries.forEach((g) => g.dispose());
      if (!merged) continue;

      let mat;
      if (key === 'surface') {
        mat = new THREE.MeshStandardMaterial({
          color: '#FFFFFF',
          roughness: 0.14,
          metalness: 0.02,
        });
      } else if (key === 'frame' || key === 'tray') {
        mat = new THREE.MeshStandardMaterial({
          color: key === 'tray' ? '#B0BCCB' : '#CBD5E1',
          metalness: 0.78,
          roughness: 0.24,
        });
      } else if (key === 'corner') {
        mat = new THREE.MeshStandardMaterial({
          color: '#475569',
          metalness: 0.4,
          roughness: 0.45,
        });
      } else if (key === 'marker_red') {
        mat = new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.35, metalness: 0.05 });
      } else if (key === 'marker_blue') {
        mat = new THREE.MeshStandardMaterial({ color: '#1677FF', roughness: 0.35, metalness: 0.05 });
      } else if (key === 'marker_black') {
        mat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.4, metalness: 0.05 });
      } else if (key === 'eraser') {
        mat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.65, metalness: 0.05 });
      } else {
        const baseColor = srcMat?.color ? srcMat.color.clone() : new THREE.Color('#CBD5E1');
        mat = new THREE.MeshStandardMaterial({
          color: baseColor,
          roughness: srcMat?.roughness ?? 0.35,
          metalness: srcMat?.metalness ?? 0.3,
        });
      }

      parts.push({ key, geometry: merged, material: mat });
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
          castShadow
          receiveShadow
        />
      ))}
    </group>
  );
}

export function AlphaWhiteboardGLB(props) {
  return (
    <Suspense fallback={null}>
      <AlphaWhiteboardGLBInner {...props} />
    </Suspense>
  );
}

useGLTF.preload('/models/whiteboard_only.glb');
