import React, { Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';

const DESK_GLB_URL = '/models/front_panel_desk.glb';

let cachedOakTex = null;
function getNaturalOakDeskTexture() {
  if (cachedOakTex) return cachedOakTex;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#CFA97E';
  ctx.fillRect(0, 0, 1024, 512);

  const plankH = 128;
  const tones = ['#D4AF85', '#CCA57A', '#D1AC82', '#C9A176'];
  for (let p = 0; p < 4; p++) {
    ctx.fillStyle = tones[p];
    ctx.fillRect(0, p * plankH, 1024, plankH);
    ctx.fillStyle = 'rgba(110, 74, 42, 0.14)';
    ctx.fillRect(0, (p + 1) * plankH - 2, 1024, 2);
  }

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

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedOakTex = tex;
  return tex;
}

function AlphaFrontDeskInner({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  width = 2.8,
  height = 0.74,
  depth = 0.72,
}) {
  const gltf = useGLTF(DESK_GLB_URL);

  const sceneClone = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const oakTex = getNaturalOakDeskTexture();

    const matWood = new THREE.MeshStandardMaterial({
      map: oakTex,
      roughness: 0.54,
      metalness: 0.04,
    });
    const matSteel = new THREE.MeshStandardMaterial({
      color: '#1B1F27',
      metalness: 0.80,
      roughness: 0.28,
    });
    const matRubber = new THREE.MeshStandardMaterial({
      color: '#111827',
      metalness: 0.10,
      roughness: 0.85,
    });
    const matPanel = new THREE.MeshStandardMaterial({
      color: '#F1F5F9',
      metalness: 0.08,
      roughness: 0.28,
    });

    clone.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;

      const g = obj.geometry.clone();
      if (!g.attributes.normal) {
        g.computeVertexNormals();
      }
      obj.geometry = g;

      const name = (obj.name || '').toLowerCase();
      const matName = (obj.material?.name || '').toLowerCase();

      if (name.includes('tabletop') || matName.includes('wood')) {
        // Clean planar UVs for tabletop oak grain
        const pos = g.attributes.position;
        if (pos) {
          const uvs = new Float32Array(pos.count * 2);
          for (let i = 0; i < pos.count; i++) {
            uvs[i * 2] = (pos.getX(i) + 1.5) / 3.0;
            uvs[i * 2 + 1] = (pos.getZ(i) + 0.4) / 0.8;
          }
          g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        }
        obj.material = matWood;
      } else if (name.includes('modesty_panel') || matName.includes('panel')) {
        obj.material = matPanel;
      } else if (name.includes('foot') || matName.includes('rubber')) {
        obj.material = matRubber;
      } else {
        obj.material = matSteel;
      }
    });

    return clone;
  }, [gltf]);

  const scale = useMemo(
    () => [width / 3.0, height / 0.775, depth / 0.80],
    [width, height, depth]
  );

  return (
    <group position={position} rotation={rotation} name="alpha-front-panel-desk-glb">
      <primitive object={sceneClone} scale={scale} />
    </group>
  );
}

export const AlphaFrontDeskGLB = React.memo(function AlphaFrontDeskGLB(props) {
  return (
    <Suspense fallback={null}>
      <AlphaFrontDeskInner {...props} />
    </Suspense>
  );
});

useGLTF.preload(DESK_GLB_URL);
