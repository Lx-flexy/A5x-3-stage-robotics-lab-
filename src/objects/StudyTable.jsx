import React, { Suspense, useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TABLE_GLB_URL = '/models/study_table.glb';

let cachedNaturalWoodTex = null;
function getNaturalOakTexture() {
  if (cachedNaturalWoodTex) return cachedNaturalWoodTex;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Warm natural light-oak base
  ctx.fillStyle = '#CFA97E';
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle plank bands
  const plankH = 128;
  const tones = ['#D4AF85', '#CCA57A', '#D1AC82', '#C9A176'];
  for (let p = 0; p < 4; p++) {
    ctx.fillStyle = tones[p];
    ctx.fillRect(0, p * plankH, 1024, plankH);
    ctx.fillStyle = 'rgba(110, 74, 42, 0.14)';
    ctx.fillRect(0, (p + 1) * plankH - 2, 1024, 2);
  }

  // Organic wood grain fibers (deterministic)
  for (let i = 0; i < 240; i++) {
    const y = (i * 2.13) % 512;
    const alpha = 0.05 + ((i * 17) % 10) * 0.012;
    ctx.strokeStyle = i % 3 === 0 ? `rgba(92, 58, 28, ${alpha})` : `rgba(242, 220, 192, ${alpha * 0.8})`;
    ctx.lineWidth = 1 + (i % 3) * 0.7;
    ctx.beginPath();
    ctx.moveTo(0, y);
    const wave1 = Math.sin(i * 0.7) * 5;
    const wave2 = Math.cos(i * 1.3) * 5;
    ctx.bezierCurveTo(340, y + wave1, 680, y + wave2, 1024, y);
    ctx.stroke();
  }

  // Subtle natural wood knots
  const knots = [
    { x: 240, y: 88, rx: 22, ry: 7 },
    { x: 760, y: 210, rx: 18, ry: 6 },
    { x: 480, y: 345, rx: 25, ry: 8 },
    { x: 860, y: 440, rx: 16, ry: 5 },
  ];
  knots.forEach((k) => {
    const grad = ctx.createRadialGradient(k.x, k.y, 1, k.x, k.y, k.rx);
    grad.addColorStop(0, 'rgba(95, 60, 30, 0.28)');
    grad.addColorStop(0.5, 'rgba(120, 78, 42, 0.14)');
    grad.addColorStop(1, 'rgba(120, 78, 42, 0)');
    ctx.fillStyle = grad;
    ctx.save();
    ctx.translate(k.x, k.y);
    ctx.scale(1, k.ry / k.rx);
    ctx.beginPath();
    ctx.arc(0, 0, k.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedNaturalWoodTex = tex;
  return tex;
}

let cachedTableMaterials = null;
function getTableMaterials() {
  if (cachedTableMaterials) return cachedTableMaterials;

  const woodTex = getNaturalOakTexture();

  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.56,
    metalness: 0.04,
  });

  const frameMat = new THREE.MeshStandardMaterial({
    color: '#1B1F27',
    roughness: 0.32,
    metalness: 0.82,
  });

  const socketMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.35,
    metalness: 0.65,
  });

  cachedTableMaterials = { woodMat, frameMat, socketMat };
  return cachedTableMaterials;
}

/**
 * Merges study_table.glb (native size: 3.60m wide x 0.775m tall x 1.20m deep)
 * into 3 optimized geometries: topGeo (natural oak), frameGeo (black steel), socketGeo.
 */
function useMergedTableGeometries() {
  const gltf = useGLTF(TABLE_GLB_URL);

  return useMemo(() => {
    const topGeos = [];
    const frameGeos = [];
    const socketGeos = [];

    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry) return;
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

      const name = (obj.name || '').toLowerCase();
      if (name.includes('tabletop')) {
        // Generate planar UVs from X/Z so the natural oak grain always maps cleanly along the tabletop
        const pos = nonIndexed.attributes.position;
        const uvs = new Float32Array(pos.count * 2);
        for (let i = 0; i < pos.count; i++) {
          uvs[i * 2] = (pos.getX(i) + 1.8) / 3.6;
          uvs[i * 2 + 1] = (pos.getZ(i) + 0.6) / 1.2;
        }
        nonIndexed.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        topGeos.push(nonIndexed);
      } else {
        if (!nonIndexed.attributes.uv) {
          const count = nonIndexed.attributes.position.count;
          nonIndexed.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
        }
        if (name.includes('socket')) {
          socketGeos.push(nonIndexed);
        } else {
          frameGeos.push(nonIndexed);
        }
      }
    });

    const topGeo = topGeos.length > 0 ? mergeGeometries(topGeos, false) : null;
    const frameGeo = frameGeos.length > 0 ? mergeGeometries(frameGeos, false) : null;
    const socketGeo = socketGeos.length > 0 ? mergeGeometries(socketGeos, false) : null;

    return { topGeo, frameGeo, socketGeo };
  }, [gltf]);
}

function StudyTableInner({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  width = 3.6,
  height = 0.75,
  depth = 0.72,
}) {
  const { topGeo, frameGeo, socketGeo } = useMergedTableGeometries();
  const mats = useMemo(() => getTableMaterials(), []);
  const scale = useMemo(
    () => [width / 3.6, height / 0.775, depth / 1.2],
    [width, height, depth]
  );

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {topGeo && <mesh geometry={topGeo} material={mats.woodMat} castShadow receiveShadow />}
      {frameGeo && <mesh geometry={frameGeo} material={mats.frameMat} castShadow />}
      {socketGeo && <mesh geometry={socketGeo} material={mats.socketMat} />}
    </group>
  );
}

/**
 * Single Study Table from study_table.glb with natural oak wood texture.
 */
export const StudyTable = React.memo(function StudyTable(props) {
  return (
    <Suspense fallback={null}>
      <StudyTableInner {...props} />
    </Suspense>
  );
});

function InstancedStudyTablesInner({ tables = [] }) {
  const { topGeo, frameGeo, socketGeo } = useMergedTableGeometries();
  const mats = useMemo(() => getTableMaterials(), []);
  const count = tables.length;

  const topRef = useRef();
  const frameRef = useRef();
  const socketRef = useRef();

  useEffect(() => {
    if (count === 0) return;
    const dummy = new THREE.Object3D();

    tables.forEach((t, i) => {
      const sx = (t.width ?? 3.6) / 3.6;
      const sy = (t.height ?? 0.75) / 0.775;
      const sz = (t.depth ?? 0.72) / 1.2;

      dummy.position.set(t.x, t.y ?? 0, t.z);
      dummy.rotation.set(0, t.rotY ?? 0, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();

      if (topRef.current) topRef.current.setMatrixAt(i, dummy.matrix);
      if (frameRef.current) frameRef.current.setMatrixAt(i, dummy.matrix);
      if (socketRef.current) socketRef.current.setMatrixAt(i, dummy.matrix);
    });

    if (topRef.current) topRef.current.instanceMatrix.needsUpdate = true;
    if (frameRef.current) frameRef.current.instanceMatrix.needsUpdate = true;
    if (socketRef.current) socketRef.current.instanceMatrix.needsUpdate = true;
  }, [tables, count]);

  if (count === 0) return null;

  return (
    <group name="instanced-glb-study-tables">
      {topGeo && <instancedMesh ref={topRef} args={[topGeo, mats.woodMat, count]} castShadow receiveShadow frustumCulled={false} />}
      {frameGeo && <instancedMesh ref={frameRef} args={[frameGeo, mats.frameMat, count]} castShadow frustumCulled={false} />}
      {socketGeo && <instancedMesh ref={socketRef} args={[socketGeo, mats.socketMat, count]} frustumCulled={false} />}
    </group>
  );
}

/**
 * High-Performance Instanced Study Tables from study_table.glb (3 draw calls for all 8 tables!).
 * Each table entry: { x, y (floor=0), z, width, height, depth, rotY }.
 */
export const InstancedStudyTables = React.memo(function InstancedStudyTables({ tables = [] }) {
  return (
    <Suspense fallback={null}>
      <InstancedStudyTablesInner tables={tables} />
    </Suspense>
  );
});

useGLTF.preload(TABLE_GLB_URL);
