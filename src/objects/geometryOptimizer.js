import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Pass-through geometry helper.
 * Runtime SimplifyModifier on >100k-vertex GLBs blocks the main thread;
 * keep geometry intact and rely on instancing + shadow-pass culling instead.
 */
export function simplifyMergedGeometry(geom) {
  return geom;
}

const sharedVertexColorMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.46,
  metalness: 0.24,
});

/**
 * Merges `{ geo, mat }` entries into minimal draw calls:
 * - Preserves textured, transparent, emissive/LED, and named m0/m1 materials by signature.
 * - Collapses all untextured, opaque, non-emissive colored sub-meshes into a single
 *   vertex-colored MeshStandardMaterial draw call.
 */
function ensureFloat32Attr(geo, name, itemSize) {
  const attr = geo.attributes[name];
  if (!attr) return;
  if (!(attr.array instanceof Float32Array)) {
    const f32 = new Float32Array(attr.count * itemSize);
    for (let i = 0; i < attr.count; i++) {
      f32[i * itemSize] = attr.getX(i);
      if (itemSize >= 2) f32[i * itemSize + 1] = attr.getY(i);
      if (itemSize >= 3) f32[i * itemSize + 2] = attr.getZ(i);
    }
    geo.setAttribute(name, new THREE.BufferAttribute(f32, itemSize));
  }
}

export function safeMergeGeometries(geos) {
  if (!geos || geos.length === 0) return null;
  if (geos.length === 1) return geos[0];
  for (const g of geos) {
    ensureFloat32Attr(g, 'position', 3);
    ensureFloat32Attr(g, 'normal', 3);
    ensureFloat32Attr(g, 'uv', 2);
  }
  return mergeGeometries(geos, false);
}

export function mergeEntriesByMaterial(entries) {
  const byBucket = new Map();
  const vcGeos = [];

  for (const { geo, mat } of entries) {
    if (!geo || !mat) continue;
    ensureFloat32Attr(geo, 'position', 3);
    ensureFloat32Attr(geo, 'normal', 3);
    ensureFloat32Attr(geo, 'uv', 2);
    const isSpecial =
      mat.transparent ||
      !!mat.map ||
      (mat.emissiveIntensity > 0 && mat.emissive && (mat.emissive.r + mat.emissive.g + mat.emissive.b > 0.01)) ||
      mat.name === 'm0' ||
      mat.name === 'm1' ||
      mat.name === 'led';

    if (!isSpecial && geo.attributes.position) {
      const c = mat.color || new THREE.Color('#888888');
      const count = geo.attributes.position.count;
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      vcGeos.push(geo);
      continue;
    }

    if (geo.attributes.color) geo.deleteAttribute('color');
    const sig = mat.map
      ? `map-${mat.map.uuid}-${mat.color?.getHexString() || ''}-${mat.transparent ? mat.opacity : 1}`
      : mat.transparent
        ? `trans-${mat.color?.getHexString() || ''}-${mat.opacity}-${mat.roughness}`
        : `spec-${mat.name || ''}-${mat.color?.getHexString() || ''}-${mat.emissive?.getHexString() || ''}-${mat.emissiveIntensity}-${mat.metalness}-${mat.roughness}`;

    if (!byBucket.has(sig)) {
      byBucket.set(sig, { material: mat, geos: [] });
    }
    byBucket.get(sig).geos.push(geo);
  }

  const parts = [];
  if (vcGeos.length > 0) {
    const mergedVc = vcGeos.length === 1 ? vcGeos[0] : mergeGeometries(vcGeos, false);
    if (mergedVc) parts.push({ key: 'vc-merged', geometry: mergedVc, material: sharedVertexColorMat });
  }
  byBucket.forEach(({ material, geos }, key) => {
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (merged) parts.push({ key, geometry: merged, material });
  });
  return parts;
}
