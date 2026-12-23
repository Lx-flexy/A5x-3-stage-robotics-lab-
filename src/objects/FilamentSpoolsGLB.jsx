import React, { Suspense, useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { simplifyMergedGeometry } from './geometryOptimizer';

const SPOOL_GLB_URL = '/models/filament_spool.glb';

/**
 * Loads filament_spool.glb (22 meshes: windowed flanges + wound filament),
 * centers its origin at (0, 0, 0) along the Z axle, computes vertex normals,
 * and merges into 2 geometries: filamentGeo (per-instance colored) + frameGeo (matte black).
 */
function useMergedSpoolGeometries() {
  const gltf = useGLTF(SPOOL_GLB_URL);

  return useMemo(() => {
    const filamentGeos = [];
    const frameGeos = [];

    // Center Y from [0, 0.20] to [-0.10, +0.10] so axle passes cleanly through (0, 0, 0) along Z
    const centerMat = new THREE.Matrix4().makeTranslation(0, -0.10, 0);

    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry) return;
      const g = obj.geometry.clone();
      const nonIndexed = g.index ? g.toNonIndexed() : g;
      nonIndexed.applyMatrix4(obj.matrixWorld);
      nonIndexed.applyMatrix4(centerMat);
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
        nonIndexed.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      }

      const name = (obj.name || '').toLowerCase();
      if (name.includes('filament')) {
        filamentGeos.push(nonIndexed);
      } else {
        frameGeos.push(nonIndexed);
      }
    });

    const filamentGeo = filamentGeos.length ? simplifyMergedGeometry(mergeGeometries(filamentGeos, false), 0.08) : null;
    const frameGeo = frameGeos.length ? simplifyMergedGeometry(mergeGeometries(frameGeos, false), 0.12) : null;

    return { filamentGeo, frameGeo };
  }, [gltf]);
}

let cachedSpoolMats = null;
function getSpoolMaterials() {
  if (cachedSpoolMats) return cachedSpoolMats;

  // White base so per-instance colors via setColorAt render true-to-hue with glossy filament sheen
  const filamentMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.34,
    metalness: 0.12,
  });

  // Matte black windowed spool frame
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#181C24',
    roughness: 0.45,
    metalness: 0.25,
  });

  cachedSpoolMats = { filamentMat, frameMat };
  return cachedSpoolMats;
}

function InstancedFilamentSpoolsInner({ spools = [] }) {
  const { filamentGeo, frameGeo } = useMergedSpoolGeometries();
  const mats = useMemo(() => getSpoolMaterials(), []);
  const count = spools.length;

  const filamentRef = useRef();
  const frameRef = useRef();

  useEffect(() => {
    if (count === 0) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    spools.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(s.rotX ?? 0, s.rotY ?? 0, s.rotZ ?? 0);
      const sc = s.scale ?? 1;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();

      if (filamentRef.current) {
        filamentRef.current.setMatrixAt(i, dummy.matrix);
        color.set(s.color || '#8B5CF6');
        filamentRef.current.setColorAt(i, color);
      }
      if (frameRef.current) {
        frameRef.current.setMatrixAt(i, dummy.matrix);
      }
    });

    if (filamentRef.current) {
      filamentRef.current.instanceMatrix.needsUpdate = true;
      if (filamentRef.current.instanceColor) filamentRef.current.instanceColor.needsUpdate = true;
    }
    if (frameRef.current) {
      frameRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [spools, count]);

  if (count === 0) return null;

  return (
    <group name="instanced-glb-filament-spools">
      {filamentGeo && (
        <instancedMesh ref={filamentRef} args={[filamentGeo, mats.filamentMat, count]} frustumCulled={false} />
      )}
      {frameGeo && (
        <instancedMesh ref={frameRef} args={[frameGeo, mats.frameMat, count]} frustumCulled={false} />
      )}
    </group>
  );
}

/**
 * High-Performance Instanced Filament Spools from filament_spool.glb (2 draw calls total!).
 * Each entry: { x, y, z, color, rotX, rotY, rotZ, scale }.
 * Native axle is along Z; use rotY = Math.PI / 2 for an X-axis axle!
 */
export const InstancedFilamentSpoolsGLB = React.memo(function InstancedFilamentSpoolsGLB({ spools = [] }) {
  return (
    <Suspense fallback={null}>
      <InstancedFilamentSpoolsInner spools={spools} />
    </Suspense>
  );
});

useGLTF.preload(SPOOL_GLB_URL);
