import React, { Suspense, useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { simplifyMergedGeometry } from './geometryOptimizer';
import { chairRegistry } from './chairRegistry';

const CHAIR_GLB_URL = '/models/office_chair.glb';

let cachedMeshTexture = null;
function getChairMeshTexture() {
  if (cachedMeshTexture) return cachedMeshTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1E222A';
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = 'rgba(12, 15, 20, 0.8)';
  for (let y = 0; y < 128; y += 4) {
    ctx.fillRect(0, y, 128, 2);
  }
  ctx.fillStyle = 'rgba(55, 65, 81, 0.4)';
  for (let x = 0; x < 128; x += 4) {
    ctx.fillRect(x, 0, 1, 128);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedMeshTexture = tex;
  return tex;
}

let cachedMaterials = null;
function getBlackChairMaterials() {
  if (cachedMaterials) return cachedMaterials;

  const meshTex = getChairMeshTexture();

  // Matte black body/frame/cushion/base material
  const blackMat = new THREE.MeshStandardMaterial({
    color: '#171A21',
    roughness: 0.58,
    metalness: 0.14,
  });

  // Dark woven black mesh backrest material
  const blackMeshMat = new THREE.MeshStandardMaterial({
    map: meshTex,
    color: '#232832',
    roughness: 0.72,
    metalness: 0.08,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });

  // Dark gunmetal/black lift rod
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#2B313C',
    roughness: 0.30,
    metalness: 0.82,
  });

  cachedMaterials = { blackMat, blackMeshMat, darkMetalMat };
  return cachedMaterials;
}

/**
 * Extracts and merges the 57 meshes from office_chair.glb into 3 optimized geometries
 * (bodyGeo, meshGeo, rodGeo), rotated 180 deg around Y so the chair faces -Z
 * and scaled 0.90x (~0.95m tall) with wheels resting cleanly on Y = 0.
 */
function useMergedChairGeometries() {
  const gltf = useGLTF(CHAIR_GLB_URL);

  return useMemo(() => {
    const bodyGeos = [];
    const meshGeos = [];
    const rodGeos = [];

    // Rotate 180 deg around Y (GLB faces +Z; our scene contract faces -Z) and scale 0.90x
    const normMatrix = new THREE.Matrix4()
      .makeRotationY(Math.PI)
      .multiply(new THREE.Matrix4().makeScale(0.90, 0.90, 0.90));

    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry) return;
      const g = obj.geometry.clone();
      // Convert to non-indexed so all attributes match cleanly before merging
      const nonIndexed = g.index ? g.toNonIndexed() : g;
      nonIndexed.applyMatrix4(obj.matrixWorld);
      nonIndexed.applyMatrix4(normMatrix);
      if (!nonIndexed.attributes.normal) {
        nonIndexed.computeVertexNormals();
      }
      // Keep only position + normal + uv (strip extras that might mismatch across meshes)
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
      if (name.includes('back_mesh')) {
        meshGeos.push(nonIndexed);
      } else if (name.includes('lift_rod')) {
        rodGeos.push(nonIndexed);
      } else {
        bodyGeos.push(nonIndexed);
      }
    });

    const bodyGeo = bodyGeos.length > 0 ? simplifyMergedGeometry(mergeGeometries(bodyGeos, false), 0.16) : null;
    const meshGeo = meshGeos.length > 0 ? simplifyMergedGeometry(mergeGeometries(meshGeos, false), 0.16) : null;
    const rodGeo = rodGeos.length > 0 ? simplifyMergedGeometry(mergeGeometries(rodGeos, false), 0.25) : null;

    return { bodyGeo, meshGeo, rodGeo };
  }, [gltf]);
}

function ErgonomicChairInner({ position = [0, 0, 0], rotation = [0, 0, 0], scale = 1 }) {
  const { bodyGeo, meshGeo, rodGeo } = useMergedChairGeometries();
  const mats = useMemo(() => getBlackChairMaterials(), []);
  const groupRef = useRef();

  useEffect(() => {
    const grp = groupRef.current;
    if (!grp) return;

    grp.updateWorldMatrix(true, false);
    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    const worldEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    grp.getWorldPosition(worldPos);
    grp.getWorldQuaternion(worldQuat);
    worldEuler.setFromQuaternion(worldQuat, 'YXZ');

    const origWx = worldPos.x;
    const origWy = worldPos.y;
    const origWz = worldPos.z;
    const origWRotY = worldEuler.y;
    const id = `single-chair-${Math.round(origWx * 100)}_${Math.round(origWz * 100)}`;

    const tmpVec = new THREE.Vector3();
    const parentQuat = new THREE.Quaternion();
    const parentEuler = new THREE.Euler(0, 0, 0, 'YXZ');

    chairRegistry.register(id, {
      origX: origWx,
      origY: origWy,
      origZ: origWz,
      origRotY: origWRotY,
      applyTransform: (wx, wy, wz, wRotY) => {
        if (!groupRef.current) return;
        const parent = groupRef.current.parent;
        if (parent) {
          parent.updateWorldMatrix(true, false);
          tmpVec.set(wx, wy, wz);
          parent.worldToLocal(tmpVec);
          groupRef.current.position.copy(tmpVec);

          parent.getWorldQuaternion(parentQuat);
          parentEuler.setFromQuaternion(parentQuat, 'YXZ');
          groupRef.current.rotation.set(0, wRotY - parentEuler.y, 0);
        } else {
          groupRef.current.position.set(wx, wy, wz);
          groupRef.current.rotation.set(0, wRotY, 0);
        }
      },
    });

    return () => chairRegistry.unregister(id);
  }, [position[0], position[1], position[2], rotation[1]]);

  return (
    <group ref={groupRef} position={position} rotation={rotation} scale={scale}>
      {bodyGeo && <mesh geometry={bodyGeo} material={mats.blackMat} castShadow receiveShadow />}
      {meshGeo && <mesh geometry={meshGeo} material={mats.blackMeshMat} castShadow />}
      {rodGeo && <mesh geometry={rodGeo} material={mats.darkMetalMat} />}
    </group>
  );
}

function FallbackChair({ position = [0, 0, 0], rotation = [0, 0, 0], scale = 1 }) {
  const mats = useMemo(() => getBlackChairMaterials(), []);
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh position={[0, 0.45, 0]} material={mats.blackMat}>
        <boxGeometry args={[0.46, 0.07, 0.45]} />
      </mesh>
      <mesh position={[0, 0.74, 0.20]} rotation={[-0.1, 0, 0]} material={mats.blackMat}>
        <boxGeometry args={[0.44, 0.52, 0.03]} />
      </mesh>
      <mesh position={[0, 0.22, 0]} material={mats.darkMetalMat}>
        <cylinderGeometry args={[0.025, 0.24, 0.44, 8]} />
      </mesh>
    </group>
  );
}

/**
 * Single Black Office Chair from office_chair.glb.
 * Local origin at floor (0, 0, 0). Faces -Z when rotation=[0, 0, 0].
 */
export const ErgonomicChair = React.memo(function ErgonomicChair(props) {
  return (
    <Suspense fallback={<FallbackChair {...props} />}>
      <ErgonomicChairInner {...props} />
    </Suspense>
  );
});

function InstancedErgonomicChairsInner({ chairs = [] }) {
  const { bodyGeo, meshGeo, rodGeo } = useMergedChairGeometries();
  const mats = useMemo(() => getBlackChairMaterials(), []);
  const count = chairs.length;

  const bodyRef = useRef();
  const meshRef = useRef();
  const rodRef = useRef();

  useEffect(() => {
    if (count === 0) return;
    const dummy = new THREE.Object3D();
    const registeredIds = [];

    chairs.forEach((c, i) => {
      const cx = c.x;
      const cy = c.y ?? 0;
      const cz = c.z;
      const crotY = c.rotY ?? 0;

      dummy.position.set(cx, cy, cz);
      dummy.rotation.set(0, crotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();

      if (bodyRef.current) bodyRef.current.setMatrixAt(i, dummy.matrix);
      if (meshRef.current) meshRef.current.setMatrixAt(i, dummy.matrix);
      if (rodRef.current) rodRef.current.setMatrixAt(i, dummy.matrix);

      const id = `inst-chair-${i}-${Math.round(cx * 100)}_${Math.round(cz * 100)}`;
      registeredIds.push(id);
      chairRegistry.register(id, {
        origX: cx,
        origY: cy,
        origZ: cz,
        origRotY: crotY,
        applyTransform: (nx, ny, nz, nRotY) => {
          dummy.position.set(nx, ny, nz);
          dummy.rotation.set(0, nRotY, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          if (bodyRef.current) {
            bodyRef.current.setMatrixAt(i, dummy.matrix);
            bodyRef.current.instanceMatrix.needsUpdate = true;
          }
          if (meshRef.current) {
            meshRef.current.setMatrixAt(i, dummy.matrix);
            meshRef.current.instanceMatrix.needsUpdate = true;
          }
          if (rodRef.current) {
            rodRef.current.setMatrixAt(i, dummy.matrix);
            rodRef.current.instanceMatrix.needsUpdate = true;
          }
        },
      });
    });

    if (bodyRef.current) bodyRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current) meshRef.current.instanceMatrix.needsUpdate = true;
    if (rodRef.current) rodRef.current.instanceMatrix.needsUpdate = true;

    return () => {
      registeredIds.forEach((id) => chairRegistry.unregister(id));
    };
  }, [chairs, count]);

  if (count === 0) return null;

  return (
    <group name="instanced-glb-black-chairs">
      {bodyGeo && <instancedMesh ref={bodyRef} args={[bodyGeo, mats.blackMat, count]} receiveShadow frustumCulled={false} />}
      {meshGeo && <instancedMesh ref={meshRef} args={[meshGeo, mats.blackMeshMat, count]} frustumCulled={false} />}
      {rodGeo && <instancedMesh ref={rodRef} args={[rodGeo, mats.darkMetalMat, count]} frustumCulled={false} />}
    </group>
  );
}

/**
 * High-Performance Instanced Black Office Chairs from office_chair.glb (3 draw calls for all 44 chairs!).
 * Each chair entry: { x, y (optional, defaults to 0), z, rotY (0 = faces -Z) }.
 */
export const InstancedErgonomicChairs = React.memo(function InstancedErgonomicChairs({ chairs = [] }) {
  return (
    <Suspense fallback={null}>
      <InstancedErgonomicChairsInner chairs={chairs} />
    </Suspense>
  );
});

useGLTF.preload(CHAIR_GLB_URL);
