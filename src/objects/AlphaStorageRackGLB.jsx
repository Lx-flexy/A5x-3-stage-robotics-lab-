import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getWoodGrainTexture } from '../labs/Beta/betaTextures';
import { drawerRegistry } from './drawerRegistry';

const RACK_GLB_URL = '/models/storage_rack.glb';

const DRAWER_LABELS = [
  'RESISTORS',
  'LEDs',
  'TRANSISTORS',
  'SENSORS',
  'CAPACITORS',
  'ICs',
  'DIODES',
  'MODULES',
];

function enhanceMat(mat, woodTex) {
  const clonedMat = mat.clone();
  if (clonedMat.name === 'm1') {
    clonedMat.map = woodTex;
    clonedMat.color.set('#E2C7A4');
    clonedMat.roughness = 0.52;
  }
  if (clonedMat.name === 'm0') {
    clonedMat.color.set('#1B1F27');
    clonedMat.metalness = 0.72;
    clonedMat.roughness = 0.30;
  }
  return clonedMat;
}

function mergeByMat(entries) {
  const byMat = new Map();
  for (const { geo, mat } of entries) {
    if (!byMat.has(mat.uuid)) {
      byMat.set(mat.uuid, { material: mat, geos: [] });
    }
    byMat.get(mat.uuid).geos.push(geo);
  }
  const parts = [];
  byMat.forEach(({ material, geos }, key) => {
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (merged) parts.push({ key, geometry: merged, material });
  });
  return parts;
}

function SlidingGLBDrawer({ drawer, rackRef }) {
  const grpRef = useRef();

  useEffect(() => {
    const grp = grpRef.current;
    if (!grp) return;
    if (rackRef.current) rackRef.current.updateMatrixWorld(true);
    grp.updateWorldMatrix(true, false);

    const worldPos = new THREE.Vector3();
    grp.getWorldPosition(worldPos);

    drawerRegistry.register(drawer.id, {
      label: drawer.label,
      worldPos,
      radius: 0.16,
      setSlide: (progress) => {
        if (grpRef.current) {
          grpRef.current.position.z = progress * 0.17;
        }
      },
    });

    return () => drawerRegistry.unregister(drawer.id);
  }, [drawer, rackRef]);

  return (
    <group ref={grpRef}>
      {drawer.parts.map((p) => (
        <mesh
          key={`${drawer.id}-${p.key}`}
          geometry={p.geometry}
          material={p.material}
          castShadow
          receiveShadow
        />
      ))}
      {/* 3D Drawer Tray & Component Parts revealed when slid open */}
      <mesh position={[drawer.cx, drawer.cy - 0.008, drawer.cz - 0.095]} castShadow>
        <boxGeometry args={[0.26, 0.036, 0.17]} />
        <meshStandardMaterial color="#475569" roughness={0.6} />
      </mesh>
      <mesh position={[drawer.cx - 0.05, drawer.cy - 0.002, drawer.cz - 0.09]}>
        <boxGeometry args={[0.08, 0.018, 0.10]} />
        <meshStandardMaterial color={drawer.accentColor} roughness={0.5} />
      </mesh>
      <mesh position={[drawer.cx + 0.05, drawer.cy - 0.002, drawer.cz - 0.09]}>
        <boxGeometry args={[0.08, 0.018, 0.10]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.5} roughness={0.4} />
      </mesh>
    </group>
  );
}

/**
 * Loads storage_rack.glb, separates the 8 component drawers (drawer_1..drawer_8)
 * into interactive sliding drawers (open/close with 'F'), and merges static rack meshes.
 */
function AlphaStorageRackInner({
  position = [0.45, 0, 9.7],
  rotation = [0, Math.PI / 2, 0],
  width = 2.4,
  height = 2.2,
  depth = 0.55,
}) {
  const gltf = useGLTF(RACK_GLB_URL);
  const rackRef = useRef();

  const { staticParts, drawers } = useMemo(() => {
    const woodTex = getWoodGrainTexture();
    const matCache = new Map();
    const staticEntries = [];
    const drawerMeshes = [];
    const drawerBoxes = [];

    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry || !obj.material) return;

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
        const pos = nonIndexed.attributes.position;
        const uvs = new Float32Array(count * 2);
        for (let i = 0; i < count; i++) {
          uvs[i * 2] = (pos.getX(i) + 0.75) / 1.5;
          uvs[i * 2 + 1] = (pos.getZ(i) + 0.25) / 0.5;
        }
        nonIndexed.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      }

      if (!matCache.has(obj.material.uuid)) {
        matCache.set(obj.material.uuid, enhanceMat(obj.material, woodTex));
      }
      const mat = matCache.get(obj.material.uuid);

      nonIndexed.computeBoundingBox();
      const box = nonIndexed.boundingBox;
      const nm = obj.name || '';

      if (/^drawer_\d+$/i.test(nm)) {
        const idx = drawerBoxes.length;
        drawerBoxes.push({ idx, box, entries: [{ geo: nonIndexed, mat }] });
      } else {
        drawerMeshes.push({ geo: nonIndexed, mat, box, nm });
      }
    });

    // Attach any front label/handle meshes that sit right on a drawer front (Z > 0.12)
    for (const item of drawerMeshes) {
      const c = new THREE.Vector3();
      item.box.getCenter(c);
      let attached = false;
      if (c.z > 0.12 && c.y > 0.49 && c.y < 0.78 && c.x > -0.02 && c.x < 0.62) {
        for (const d of drawerBoxes) {
          if (
            c.x >= d.box.min.x - 0.01 &&
            c.x <= d.box.max.x + 0.01 &&
            c.y >= d.box.min.y - 0.01 &&
            c.y <= d.box.max.y + 0.01
          ) {
            d.entries.push({ geo: item.geo, mat: item.mat });
            attached = true;
            break;
          }
        }
      }
      if (!attached) {
        staticEntries.push({ geo: item.geo, mat: item.mat });
      }
    }

    const accentPalette = ['#EF4444', '#22C55E', '#3B82F6', '#F59E0B', '#8B5CF6', '#06B6D4', '#EC4899', '#10B981'];
    const drawerList = drawerBoxes.map((d, i) => {
      const c = new THREE.Vector3();
      d.box.getCenter(c);
      return {
        id: `alpha-drawer-${i}`,
        label: `${DRAWER_LABELS[i % DRAWER_LABELS.length]} Drawer`,
        cx: c.x,
        cy: c.y,
        cz: c.z,
        accentColor: accentPalette[i % accentPalette.length],
        parts: mergeByMat(d.entries),
      };
    });

    return {
      staticParts: mergeByMat(staticEntries),
      drawers: drawerList,
    };
  }, [gltf]);

  const scale = useMemo(
    () => [width / 1.5, height / 1.64, depth / 0.49],
    [width, height, depth]
  );

  return (
    <group ref={rackRef} position={position} rotation={rotation} scale={scale} name="alpha-storage-rack-glb">
      {staticParts.map((p) => (
        <mesh
          key={p.key}
          geometry={p.geometry}
          material={p.material}
          castShadow={!p.material.transparent}
          receiveShadow
        />
      ))}

      {drawers.map((d) => (
        <SlidingGLBDrawer key={d.id} drawer={d} rackRef={rackRef} />
      ))}
    </group>
  );
}

export const AlphaStorageRackGLB = React.memo(function AlphaStorageRackGLB(props) {
  return (
    <Suspense fallback={null}>
      <AlphaStorageRackInner {...props} />
    </Suspense>
  );
});

useGLTF.preload(RACK_GLB_URL);
