import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toolRegistry } from './toolRegistry';
import { whiteboardRegistry } from './whiteboardRegistry';

const WHITEBOARD_GLB_URL = '/models/whiteboard_only.glb';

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

function getMatForKey(key, srcMat) {
  if (key === 'surface') {
    return new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.14,
      metalness: 0.02,
    });
  }
  if (key === 'frame' || key === 'tray') {
    return new THREE.MeshStandardMaterial({
      color: key === 'tray' ? '#B0BCCB' : '#CBD5E1',
      metalness: 0.78,
      roughness: 0.24,
    });
  }
  if (key === 'corner') {
    return new THREE.MeshStandardMaterial({
      color: '#475569',
      metalness: 0.4,
      roughness: 0.45,
    });
  }
  if (key === 'marker_red') {
    return new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.35, metalness: 0.05 });
  }
  if (key === 'marker_blue') {
    return new THREE.MeshStandardMaterial({ color: '#1677FF', roughness: 0.35, metalness: 0.05 });
  }
  if (key === 'marker_black') {
    return new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.4, metalness: 0.05 });
  }
  if (key === 'eraser') {
    return new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.65, metalness: 0.05 });
  }
  const baseColor = srcMat?.color ? srcMat.color.clone() : new THREE.Color('#CBD5E1');
  return new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: srcMat?.roughness ?? 0.35,
    metalness: srcMat?.metalness ?? 0.3,
  });
}

function classifyKey(name, srcMat) {
  const n = (name || '').toLowerCase();
  if (n.includes('surface')) return 'surface';
  if (n.includes('m_red')) return 'marker_red';
  if (n.includes('m_blue')) return 'marker_blue';
  if (n.includes('m_black')) return 'marker_black';
  if (n.includes('eraser')) return 'eraser';
  if (n.includes('corner')) return 'corner';
  if (n.includes('tray')) return 'tray';
  if (srcMat && srcMat.name) return srcMat.name;
  return 'frame';
}

function mergeGroupEntries(entries) {
  const byKey = new Map();
  for (const { key, geo, srcMat } of entries) {
    if (!byKey.has(key)) {
      byKey.set(key, { key, srcMat, geos: [] });
    }
    byKey.get(key).geos.push(geo);
  }
  const parts = [];
  for (const { key, srcMat, geos } of byKey.values()) {
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (geos.length > 1) geos.forEach((g) => g.dispose());
    if (!merged) continue;
    parts.push({ key, geometry: merged, material: getMatForKey(key, srcMat) });
  }
  return parts;
}

function PickableBoardItem({ item, boardGroupRef }) {
  const grpRef = useRef();

  useEffect(() => {
    const grp = grpRef.current;
    if (!grp) return;
    if (boardGroupRef.current) boardGroupRef.current.updateMatrixWorld(true);
    grp.updateWorldMatrix(true, false);

    const worldPos = new THREE.Vector3();
    grp.getWorldPosition(worldPos);

    toolRegistry.register(item.id, {
      label: item.label,
      toolKind: item.toolKind,
      inkColor: item.inkColor,
      handScale: item.handScale,
      worldPos,
      radius: item.radius,
      parts: item.parts,
      onVisibilityChange: (visible) => {
        if (grpRef.current) grpRef.current.visible = visible;
      },
    });

    return () => toolRegistry.unregister(item.id);
  }, [item, boardGroupRef]);

  return (
    <group ref={grpRef} position={item.center}>
      {item.parts.map((p) => (
        <mesh
          key={`${item.id}-${p.key}`}
          geometry={p.geometry}
          material={p.material}
          castShadow
          receiveShadow
        />
      ))}
    </group>
  );
}

function AlphaWhiteboardGLBInner({ position = [0, 0, 0], rotation = [0, 0, 0], scale = 1 }) {
  const { scene } = useGLTF(WHITEBOARD_GLB_URL);
  const boardGroupRef = useRef();
  const drawPlaneRef = useRef();

  const { staticParts, trayItems } = useMemo(() => {
    const staticEntries = [];
    const itemBuckets = {
      marker_red: [],
      marker_blue: [],
      marker_black: [],
      eraser: [],
    };

    scene.updateMatrixWorld(true);
    scene.traverse((child) => {
      if (!child.isMesh || !child.geometry) return;
      const g = normalizeForMerge(child.geometry);
      g.applyMatrix4(child.matrixWorld);
      const srcMat = Array.isArray(child.material) ? child.material[0] : child.material;
      const key = classifyKey(child.name, srcMat);

      if (itemBuckets[key]) {
        g.computeBoundingBox();
        itemBuckets[key].push({ key, geo: g, srcMat, box: g.boundingBox });
      } else {
        staticEntries.push({ key, geo: g, srcMat });
      }
    });

    const itemSpecs = [
      { key: 'marker_red', id: 'wb-marker-red', label: 'Red Marker', toolKind: 'marker', inkColor: '#DC2626', radius: 0.22, handScale: 1.45 },
      { key: 'marker_blue', id: 'wb-marker-blue', label: 'Blue Marker', toolKind: 'marker', inkColor: '#1677FF', radius: 0.22, handScale: 1.45 },
      { key: 'marker_black', id: 'wb-marker-black', label: 'Black Marker', toolKind: 'marker', inkColor: '#0F172A', radius: 0.22, handScale: 1.45 },
      { key: 'eraser', id: 'wb-duster', label: 'Whiteboard Duster', toolKind: 'eraser', inkColor: null, radius: 0.24, handScale: 1.25 },
    ];

    const builtItems = [];
    for (const spec of itemSpecs) {
      const entries = itemBuckets[spec.key];
      if (!entries.length) continue;
      const box = new THREE.Box3();
      entries.forEach((e) => box.union(e.box));
      const center = new THREE.Vector3();
      box.getCenter(center);

      const centered = entries.map((e) => {
        const cg = e.geo.clone();
        cg.translate(-center.x, -center.y, -center.z);
        e.geo.dispose();
        return { key: e.key, geo: cg, srcMat: e.srcMat };
      });

      builtItems.push({
        ...spec,
        center: [center.x, center.y, center.z],
        parts: mergeGroupEntries(centered),
      });
    }

    return {
      staticParts: mergeGroupEntries(staticEntries),
      trayItems: builtItems,
    };
  }, [scene]);

  // Live 1024x512 drawing canvas overlay on the whiteboard surface
  const drawCanvas = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return { canvas, ctx, texture };
  }, []);

  useEffect(() => {
    if (!drawPlaneRef.current) return;
    whiteboardRegistry.register('alpha-main-whiteboard', {
      id: 'alpha-main-whiteboard',
      mesh: drawPlaneRef.current,
      canvas: drawCanvas.canvas,
      ctx: drawCanvas.ctx,
      texture: drawCanvas.texture,
    });
    return () => whiteboardRegistry.unregister('alpha-main-whiteboard');
  }, [drawCanvas]);

  return (
    <group ref={boardGroupRef} position={position} rotation={rotation} scale={scale}>
      {staticParts.map((part) => (
        <mesh
          key={part.key}
          geometry={part.geometry}
          material={part.material}
          castShadow
          receiveShadow
        />
      ))}

      {/* Transparent Drawing Canvas Overlay flush on front face of surface (Z = +0.007) */}
      <mesh ref={drawPlaneRef} position={[0, 0, 0.007]}>
        <planeGeometry args={[2.34, 0.94]} />
        <meshBasicMaterial map={drawCanvas.texture} transparent depthWrite={false} />
      </mesh>

      {/* Pickable Markers & Duster on the tray */}
      {trayItems.map((item) => (
        <PickableBoardItem key={item.id} item={item} boardGroupRef={boardGroupRef} />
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

useGLTF.preload(WHITEBOARD_GLB_URL);
