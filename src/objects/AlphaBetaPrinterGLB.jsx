import React, { Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { safeMergeGeometries } from './geometryOptimizer';

const PRINTER_GLB_URL = '/models/printer_compressed.glb';

let cachedBrushedTex = null;
function getBrushedMetalTex() {
  if (cachedBrushedTex) return cachedBrushedTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#B8C2CF';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 700; i++) {
    const y = (i * 0.73) % 512;
    const alpha = 0.05 + ((i * 23) % 10) * 0.008;
    ctx.strokeStyle = i % 2 === 0 ? `rgba(255, 255, 255, ${alpha})` : `rgba(30, 41, 59, ${alpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cachedBrushedTex = tex;
  return tex;
}

let cachedPeiTex = null;
function getPeiBedTex() {
  if (cachedPeiTex) return cachedPeiTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#20252E';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle PEI grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedPeiTex = tex;
  return tex;
}

let cachedPrinterData = null;

function buildMergedPrinter(gltfScene) {
  if (cachedPrinterData) return cachedPrinterData;

  const brushedTex = getBrushedMetalTex();
  const peiTex = getPeiBedTex();

  const materials = {
    body: new THREE.MeshStandardMaterial({
      map: brushedTex,
      color: '#E2E8F0',
      metalness: 0.35,
      roughness: 0.26,
    }),
    zaxis: new THREE.MeshStandardMaterial({
      map: brushedTex,
      color: '#F1F5F9',
      metalness: 0.68,
      roughness: 0.20,
    }),
    motor: new THREE.MeshStandardMaterial({
      color: '#1B1F27',
      metalness: 0.35,
      roughness: 0.42,
    }),
    heatbed: new THREE.MeshStandardMaterial({
      map: peiTex,
      color: '#1F242D',
      metalness: 0.35,
      roughness: 0.50,
    }),
    toolhead: new THREE.MeshStandardMaterial({
      map: brushedTex,
      color: '#DCE3EC',
      metalness: 0.35,
      roughness: 0.26,
    }),
  };

  const buckets = { body: [], zaxis: [], motor: [], heatbed: [], toolhead: [] };
  gltfScene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(gltfScene);

  gltfScene.traverse((obj) => {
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
    if (!nonIndexed.attributes.uv) {
      const count = nonIndexed.attributes.position.count;
      nonIndexed.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }

    const matName = (obj.material?.name || '').toLowerCase();
    const meshName = (obj.name || '').toLowerCase();
    if (meshName.includes('cable') || meshName.includes('rubber') || meshName.includes('nozzle') || meshName.includes('fan')) {
      buckets.motor.push(nonIndexed);
    } else if (matName.includes('z-axis') || meshName.includes('rail') || meshName.includes('rod')) {
      buckets.zaxis.push(nonIndexed);
    } else if (matName.includes('heatbed') || meshName.includes('bed')) {
      buckets.heatbed.push(nonIndexed);
    } else if (matName.includes('motor') || meshName.includes('screw')) {
      buckets.motor.push(nonIndexed);
    } else if (matName.includes('toolhead')) {
      buckets.toolhead.push(nonIndexed);
    } else {
      buckets.body.push(nonIndexed);
    }
  });

  const parts = [];
  for (const [key, geos] of Object.entries(buckets)) {
    if (!geos.length) continue;
    const merged = safeMergeGeometries(geos);
    if (merged) parts.push({ key, geometry: merged, material: materials[key] });
  }

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  cachedPrinterData = { parts, size, center, minY: box.min.y };
  return cachedPrinterData;
}

function AlphaBetaPrinterInner({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  targetHeight = 0.46,
}) {
  const gltf = useGLTF(PRINTER_GLB_URL);

  const { parts, normScale, normOffset } = useMemo(() => {
    const data = buildMergedPrinter(gltf.scene);
    const scale = data.size.y > 0.0001 ? targetHeight / data.size.y : 1;
    const offset = [
      -data.center.x * scale,
      -data.minY * scale,
      -data.center.z * scale,
    ];
    return { parts: data.parts, normScale: scale, normOffset: offset };
  }, [gltf, targetHeight]);

  return (
    <group position={position} rotation={rotation} name="alpha-beta-printer-glb">
      <group position={normOffset} scale={[normScale, normScale, normScale]}>
        {parts.map((p) => (
          <mesh
            key={p.key}
            geometry={p.geometry}
            material={p.material}
            castShadow
            receiveShadow
          />
        ))}
      </group>
    </group>
  );
}

export const AlphaBetaPrinterGLB = React.memo(function AlphaBetaPrinterGLB(props) {
  return (
    <Suspense fallback={null}>
      <AlphaBetaPrinterInner {...props} />
    </Suspense>
  );
});

useGLTF.preload(PRINTER_GLB_URL);
