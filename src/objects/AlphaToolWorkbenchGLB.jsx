import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getWoodGrainTexture } from '../labs/Beta/betaTextures';
import { toolRegistry } from './toolRegistry';

const TOOL_BENCH_GLB_URL = '/models/tool_workbench.glb';
const DRILL_GLB_URL = '/models/electric_drill.glb';
const PLIER_GLB_URL = '/models/plier.glb';

const DRILL_PART_NAMES = new Set([
  'tool_1', 'tool_2', 'tool_3', 'tool_4', 'battery_1', 'battery_base_1',
  'tool_5', 'tool_6', 'tool_7', 'tool_8',
  'tool_9', 'tool_10', 'tool_11', 'tool_12', 'tool_13',
]);

const PLIER_PART_NAMES = new Set([
  'tool_36', 'tool_37', 'tool_38', 'tool_39',
  'tool_40', 'tool_41', 'tool_42', 'tool_43',
  'tool_44', 'tool_45', 'tool_46', 'tool_47',
  'tool_48', 'tool_49', 'tool_50', 'tool_51',
]);

const PLIER_VARIANTS = [
  { color: '#2563EB', label: 'Blue Plier' },
  { color: '#DC2626', label: 'Red Plier' },
  { color: '#EAB308', label: 'Yellow Plier' },
  { color: '#16A34A', label: 'Green Plier' },
];

function buildColoredPlierParts(plierScene, handleHex) {
  plierScene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(plierScene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const normScale = 0.25 / maxDim;
  // Rotate -90deg around X so +Z jaws point UP (+Y) and -Z handles hang DOWN (-Y)
  const xform = new THREE.Matrix4()
    .makeRotationX(-Math.PI / 2)
    .multiply(new THREE.Matrix4().makeScale(normScale, normScale, normScale))
    .multiply(new THREE.Matrix4().makeTranslation(-center.x, -center.y, -center.z));

  const handleCol = new THREE.Color(handleHex);
  const steelCol = new THREE.Color('#CBD5E1');
  const geos = [];

  plierScene.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const g = obj.geometry.clone();
    const nonIndexed = g.index ? g.toNonIndexed() : g;
    nonIndexed.applyMatrix4(obj.matrixWorld);
    nonIndexed.applyMatrix4(xform);
    if (!nonIndexed.attributes.normal) nonIndexed.computeVertexNormals();
    for (const key of Object.keys(nonIndexed.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        nonIndexed.deleteAttribute(key);
      }
    }
    const pos = nonIndexed.attributes.position;
    if (!nonIndexed.attributes.uv && pos) {
      nonIndexed.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
    }

    // Color lower handle region (y < 0.015) with handleHex, upper jaws with brushed steel
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const c = pos.getY(i) < 0.015 ? handleCol : steelCol;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geos.push(nonIndexed);
  });

  if (!geos.length) return [];
  const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
  if (!merged) return [];
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.35,
    metalness: 0.45,
  });
  return [{ key: `plier-${handleHex}`, geometry: merged, material: mat }];
}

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
  if (clonedMat.name === 'led') {
    clonedMat.emissiveIntensity = 2.4;
  }
  return clonedMat;
}

function isPegboardToolMesh(name, box) {
  const n = (name || '').toLowerCase();
  if (
    n.includes('pegboard') ||
    n.includes('board_back') ||
    n.includes('upright') ||
    n.includes('top_shelf') ||
    n.includes('led_bar') ||
    n.includes('worktop') ||
    n.includes('leg_') ||
    n.includes('apron') ||
    n.includes('lower_shelf')
  ) {
    return false;
  }
  const c = new THREE.Vector3();
  box.getCenter(c);
  // Pegboard hangs at Y in [1.02, 1.96], Z in [-0.42, -0.22], X in [-1.62, 1.62]
  return c.y >= 1.02 && c.y <= 1.96 && c.z <= -0.22 && c.z >= -0.45 && Math.abs(c.x) <= 1.62;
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

function PickablePegboardTool({ tool, benchGroupRef }) {
  const groupRef = useRef();

  useEffect(() => {
    const grp = groupRef.current;
    if (!grp) return;
    if (benchGroupRef.current) benchGroupRef.current.updateMatrixWorld(true);
    grp.updateWorldMatrix(true, false);

    const worldPos = new THREE.Vector3();
    grp.getWorldPosition(worldPos);

    toolRegistry.register(tool.id, {
      label: tool.label,
      worldPos,
      radius: tool.radius,
      parts: tool.parts,
      onVisibilityChange: (visible) => {
        if (groupRef.current) {
          groupRef.current.visible = visible;
        }
      },
    });

    return () => toolRegistry.unregister(tool.id);
  }, [tool, benchGroupRef]);

  return (
    <group ref={groupRef} position={tool.center}>
      {tool.parts.map((p) => (
        <mesh
          key={`${tool.id}-${p.key}`}
          geometry={p.geometry}
          material={p.material}
          castShadow
          receiveShadow
        />
      ))}
    </group>
  );
}

/**
 * Loads tool_workbench.glb, separates pegboard tools into individual pickable clusters
 * (pick up into hand with 'F'), and merges static workbench meshes per material.
 */
function AlphaToolWorkbenchInner({
  position = [0.52, 0, 4.2],
  rotation = [0, Math.PI / 2, 0],
  scale = [1.02, 1.08, 0.95],
}) {
  const gltf = useGLTF(TOOL_BENCH_GLB_URL);
  const drillGltf = useGLTF(DRILL_GLB_URL);
  const plierGltf = useGLTF(PLIER_GLB_URL);
  const benchRef = useRef();

  const plierVariantsParts = useMemo(
    () => PLIER_VARIANTS.map((v) => ({ ...v, parts: buildColoredPlierParts(plierGltf.scene, v.color) })),
    [plierGltf]
  );

  const drillParts = useMemo(() => {
    const dScene = drillGltf.scene;
    dScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(dScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const normScale = 0.28 / maxDim;
    // Rotate -90deg around Y so thin X faces pegboard and length Z lies horizontally along X
    const xform = new THREE.Matrix4()
      .makeRotationY(-Math.PI / 2)
      .multiply(new THREE.Matrix4().makeScale(normScale, normScale, normScale))
      .multiply(new THREE.Matrix4().makeTranslation(-center.x, -center.y, -center.z));

    const entries = [];
    dScene.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry || !obj.material) return;
      const g = obj.geometry.clone();
      const nonIndexed = g.index ? g.toNonIndexed() : g;
      nonIndexed.applyMatrix4(obj.matrixWorld);
      nonIndexed.applyMatrix4(xform);
      if (!nonIndexed.attributes.normal) nonIndexed.computeVertexNormals();
      for (const key of Object.keys(nonIndexed.attributes)) {
        if (key !== 'position' && key !== 'normal' && key !== 'uv') {
          nonIndexed.deleteAttribute(key);
        }
      }
      if (!nonIndexed.attributes.uv) {
        const cnt = nonIndexed.attributes.position.count;
        nonIndexed.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
      }
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      entries.push({ geo: nonIndexed, mat });
    });

    return mergeByMat(entries);
  }, [drillGltf]);

  const { staticParts, tools } = useMemo(() => {
    const woodTex = getWoodGrainTexture();
    const matCache = new Map();
    const staticEntries = [];
    const pegEntries = [];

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
          uvs[i * 2] = (pos.getX(i) + 2.0) / 4.0;
          uvs[i * 2 + 1] = (pos.getZ(i) + 0.4) / 0.8;
        }
        nonIndexed.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      }

      if (!matCache.has(obj.material.uuid)) {
        matCache.set(obj.material.uuid, enhanceMat(obj.material, woodTex));
      }
      const mat = matCache.get(obj.material.uuid);

      nonIndexed.computeBoundingBox();
      const box = nonIndexed.boundingBox;
      if (isPegboardToolMesh(obj.name, box)) {
        pegEntries.push({ geo: nonIndexed, mat, box, name: obj.name || 'tool' });
      } else {
        staticEntries.push({ geo: nonIndexed, mat });
      }
    });

    // Cluster pegboard tool meshes by 2D (X, Y) bounding-box overlap (+3.5cm pad)
    const n = pegEntries.length;
    const parent = Array.from({ length: n }, (_, i) => i);
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const union = (a, b) => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) parent[ra] = rb;
    };

    const pad = 0.035;
    for (let i = 0; i < n; i++) {
      const a = pegEntries[i].box;
      for (let j = i + 1; j < n; j++) {
        const b = pegEntries[j].box;
        if (
          a.min.x - pad <= b.max.x &&
          a.max.x + pad >= b.min.x &&
          a.min.y - pad <= b.max.y &&
          a.max.y + pad >= b.min.y
        ) {
          union(i, j);
        }
      }
    }

    const clusters = new Map();
    for (let i = 0; i < n; i++) {
      const root = find(i);
      if (!clusters.has(root)) clusters.set(root, []);
      clusters.get(root).push(pegEntries[i]);
    }

    const toolList = [];
    let toolIdx = 0;
    let plierIdx = 0;
    clusters.forEach((items) => {
      const cBox = new THREE.Box3();
      items.forEach((it) => cBox.union(it.box));
      const center = new THREE.Vector3();
      cBox.getCenter(center);
      const size = new THREE.Vector3();
      cBox.getSize(size);

      const isDrill = items.some((it) => DRILL_PART_NAMES.has(it.name));
      const isPlier = !isDrill && items.some((it) => PLIER_PART_NAMES.has(it.name));

      let parts;
      let label = 'Pegboard Tool';
      if (isDrill && drillParts.length > 0) {
        items.forEach((it) => it.geo.dispose());
        parts = drillParts;
        label = 'Cordless Electric Drill';
      } else if (isPlier && plierVariantsParts.length > 0) {
        items.forEach((it) => it.geo.dispose());
        const variant = plierVariantsParts[plierIdx % plierVariantsParts.length];
        plierIdx++;
        parts = variant.parts;
        label = variant.label;
      } else {
        // Re-center geometries at (0, 0, 0) so holding in hand is perfectly centered
        const centeredEntries = items.map((it) => {
          const cg = it.geo.clone();
          cg.translate(-center.x, -center.y, -center.z);
          it.geo.dispose();
          return { geo: cg, mat: it.mat };
        });
        parts = mergeByMat(centeredEntries);
      }

      const radius = Math.max(0.14, Math.min(0.32, Math.max(size.x, size.y) * 0.58));

      toolList.push({
        id: `alpha-peg-tool-${toolIdx++}`,
        label,
        center: [center.x, center.y, center.z],
        radius,
        parts,
      });
    });

    return {
      staticParts: mergeByMat(staticEntries),
      tools: toolList,
    };
  }, [gltf, drillParts, plierVariantsParts]);

  return (
    <group ref={benchRef} position={position} rotation={rotation} scale={scale} name="alpha-tool-workbench-glb">
      {staticParts.map((p) => (
        <mesh
          key={p.key}
          geometry={p.geometry}
          material={p.material}
          castShadow={!p.material.transparent}
          receiveShadow
        />
      ))}

      {tools.map((tool) => (
        <PickablePegboardTool key={tool.id} tool={tool} benchGroupRef={benchRef} />
      ))}
    </group>
  );
}

export const AlphaToolWorkbenchGLB = React.memo(function AlphaToolWorkbenchGLB(props) {
  return (
    <Suspense fallback={null}>
      <AlphaToolWorkbenchInner {...props} />
    </Suspense>
  );
});

useGLTF.preload(TOOL_BENCH_GLB_URL);
useGLTF.preload(DRILL_GLB_URL);
useGLTF.preload(PLIER_GLB_URL);
