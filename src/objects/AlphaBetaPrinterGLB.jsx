import React, { Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';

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

function AlphaBetaPrinterInner({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  targetHeight = 0.46,
}) {
  const gltf = useGLTF(PRINTER_GLB_URL);

  const { sceneClone, normScale, normOffset } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const brushedTex = getBrushedMetalTex();
    const peiTex = getPeiBedTex();

    // Build realistic metallic PBR materials matching the Bambu Lab A1 mini reference
    const matBody = new THREE.MeshStandardMaterial({
      map: brushedTex,
      color: '#E2E8F0',
      metalness: 0.35,
      roughness: 0.26,
    });
    const matZAxis = new THREE.MeshStandardMaterial({
      map: brushedTex,
      color: '#F1F5F9',
      metalness: 0.68,
      roughness: 0.20,
    });
    const matMotor = new THREE.MeshStandardMaterial({
      color: '#1B1F27',
      metalness: 0.35,
      roughness: 0.42,
    });
    const matHeatbed = new THREE.MeshStandardMaterial({
      map: peiTex,
      color: '#1F242D',
      metalness: 0.35,
      roughness: 0.50,
    });
    const matToolhead = new THREE.MeshStandardMaterial({
      map: brushedTex,
      color: '#DCE3EC',
      metalness: 0.35,
      roughness: 0.26,
    });

    clone.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;

      const matName = (obj.material?.name || '').toLowerCase();
      const meshName = (obj.name || '').toLowerCase();
      if (meshName.includes('cable') || meshName.includes('rubber') || meshName.includes('nozzle') || meshName.includes('fan')) {
        obj.material = matMotor;
      } else if (matName.includes('z-axis') || meshName.includes('rail') || meshName.includes('rod')) {
        obj.material = matZAxis;
      } else if (matName.includes('heatbed') || meshName.includes('bed')) {
        obj.material = matHeatbed;
      } else if (matName.includes('motor') || meshName.includes('screw')) {
        obj.material = matMotor;
      } else if (matName.includes('toolhead')) {
        obj.material = matToolhead;
      } else {
        obj.material = matBody;
      }
    });

    // Normalize bounding box so bottom rests at y = 0 and centered at (0, 0)
    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const scale = size.y > 0.0001 ? targetHeight / size.y : 1;
    const offset = [
      -center.x * scale,
      -box.min.y * scale,
      -center.z * scale,
    ];

    return { sceneClone: clone, normScale: scale, normOffset: offset };
  }, [gltf, targetHeight]);

  return (
    <group position={position} rotation={rotation} name="alpha-beta-printer-glb">
      <primitive
        object={sceneClone}
        position={normOffset}
        scale={[normScale, normScale, normScale]}
      />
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
