import React, { Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PRINTER_GLB_URL = '/models/enclosed_3d_printer.glb';

let cachedBrushedTex = null;
function getBrushedMetalTexture() {
  if (cachedBrushedTex) return cachedBrushedTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Gunmetal / dark titanium base
  ctx.fillStyle = '#333C4A';
  ctx.fillRect(0, 0, 512, 512);

  // Fine horizontal brushed aluminum/titanium streaks
  for (let i = 0; i < 650; i++) {
    const y = (i * 0.79) % 512;
    const alpha = 0.04 + ((i * 29) % 10) * 0.008;
    ctx.strokeStyle = i % 2 === 0 ? `rgba(226, 232, 240, ${alpha})` : `rgba(15, 23, 42, ${alpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Subtle panel seam border
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 504, 504);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cachedBrushedTex = tex;
  return tex;
}

let cachedPrinterMats = null;
function getPrinterMaterials() {
  if (cachedPrinterMats) return cachedPrinterMats;

  const brushedTex = getBrushedMetalTexture();

  // 1. Brushed Metallic Gunmetal Chassis (base, lid, corner posts, back panel)
  const brushedMetalMat = new THREE.MeshStandardMaterial({
    map: brushedTex,
    color: '#475569',
    roughness: 0.28,
    metalness: 0.78,
  });

  // 2. Dark Anodized Aluminum / Matte Black Accents (feet, vents, hinges, bed, toolhead, flanges)
  const anodizedMat = new THREE.MeshStandardMaterial({
    color: '#181D26',
    roughness: 0.34,
    metalness: 0.58,
  });

  // 3. Polished Chrome / Stainless Steel Motion Rods, Handle, Dial, Nozzle
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#E2E8F0',
    roughness: 0.16,
    metalness: 0.92,
  });

  // 4. Tinted Clear Enclosure Glass (door + side windows)
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#CFE3FF',
    transparent: true,
    opacity: 0.24,
    roughness: 0.06,
    metalness: 0.15,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // 5. Glowing Screen & Toolhead Accent Strip
  const glowAccentMat = new THREE.MeshStandardMaterial({
    color: '#38BDF8',
    emissive: '#38BDF8',
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  // 6. Metallic-Sheen Orange Filament & Printed Vase
  const filamentMat = new THREE.MeshStandardMaterial({
    color: '#F97316',
    roughness: 0.24,
    metalness: 0.22,
  });

  cachedPrinterMats = {
    brushedMetalMat,
    anodizedMat,
    chromeMat,
    glassMat,
    glowAccentMat,
    filamentMat,
  };
  return cachedPrinterMats;
}

function useMergedPrinterGeometries() {
  const gltf = useGLTF(PRINTER_GLB_URL);

  return useMemo(() => {
    const groups = {
      chassis: [],
      anodized: [],
      chrome: [],
      glass: [],
      glow: [],
      filament: [],
    };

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

      // Generate clean box-projected UVs so brushed metal grain maps smoothly on every face
      const pos = nonIndexed.attributes.position;
      const norm = nonIndexed.attributes.normal;
      const uvs = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        const nx = Math.abs(norm.getX(i));
        const ny = Math.abs(norm.getY(i));
        const nz = Math.abs(norm.getZ(i));
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        if (ny >= nx && ny >= nz) {
          uvs[i * 2] = (x + 0.25) * 2.0;
          uvs[i * 2 + 1] = (z + 0.25) * 2.0;
        } else if (nx >= nz) {
          uvs[i * 2] = (z + 0.25) * 2.0;
          uvs[i * 2 + 1] = y * 2.0;
        } else {
          uvs[i * 2] = (x + 0.25) * 2.0;
          uvs[i * 2 + 1] = y * 2.0;
        }
      }
      nonIndexed.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

      const name = (obj.name || '').toLowerCase();
      if (name.includes('glass') || name.includes('door')) {
        groups.glass.push(nonIndexed);
      } else if (name.includes('screen_1') || name.includes('head_stripe')) {
        groups.glow.push(nonIndexed);
      } else if (name.includes('print_') || name.includes('filament')) {
        groups.filament.push(nonIndexed);
      } else if (
        name.includes('rod') ||
        name.includes('rail') ||
        name.includes('screw') ||
        name.includes('handle') ||
        name.includes('dial') ||
        name.includes('nozzle') ||
        name.includes('heater') ||
        name.includes('spool_axle')
      ) {
        groups.chrome.push(nonIndexed);
      } else if (
        name.includes('base') ||
        name.includes('lid_hood') ||
        name.includes('post') ||
        name.includes('back_panel') ||
        name.includes('screen_case')
      ) {
        groups.chassis.push(nonIndexed);
      } else {
        groups.anodized.push(nonIndexed);
      }
    });

    return {
      chassisGeo: groups.chassis.length ? mergeGeometries(groups.chassis, false) : null,
      anodizedGeo: groups.anodized.length ? mergeGeometries(groups.anodized, false) : null,
      chromeGeo: groups.chrome.length ? mergeGeometries(groups.chrome, false) : null,
      glassGeo: groups.glass.length ? mergeGeometries(groups.glass, false) : null,
      glowGeo: groups.glow.length ? mergeGeometries(groups.glow, false) : null,
      filamentGeo: groups.filament.length ? mergeGeometries(groups.filament, false) : null,
    };
  }, [gltf]);
}

function GammaEnclosedPrinterInner({
  position = [0, 0, 0],
  rotation = [0, -Math.PI / 2, 0],
  scale = 1.12,
}) {
  const geos = useMergedPrinterGeometries();
  const mats = useMemo(() => getPrinterMaterials(), []);

  return (
    <group position={position} rotation={rotation} scale={scale} name="gamma-enclosed-printer-glb">
      {geos.chassisGeo && <mesh geometry={geos.chassisGeo} material={mats.brushedMetalMat} castShadow receiveShadow />}
      {geos.anodizedGeo && <mesh geometry={geos.anodizedGeo} material={mats.anodizedMat} castShadow receiveShadow />}
      {geos.chromeGeo && <mesh geometry={geos.chromeGeo} material={mats.chromeMat} />}
      {geos.filamentGeo && <mesh geometry={geos.filamentGeo} material={mats.filamentMat} castShadow />}
      {geos.glowGeo && <mesh geometry={geos.glowGeo} material={mats.glowAccentMat} />}
      {geos.glassGeo && <mesh geometry={geos.glassGeo} material={mats.glassMat} renderOrder={4} />}
    </group>
  );
}

export const GammaEnclosedPrinterGLB = React.memo(function GammaEnclosedPrinterGLB(props) {
  return (
    <Suspense fallback={null}>
      <GammaEnclosedPrinterInner {...props} />
    </Suspense>
  );
});

useGLTF.preload(PRINTER_GLB_URL);
