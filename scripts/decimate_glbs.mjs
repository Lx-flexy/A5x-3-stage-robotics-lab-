import fs from 'fs';
import path from 'path';

/**
 * Fast O(N) offline GLB 2.0 spatial-grid vertex-clustering decimator.
 * Preserves all nodes, materials, embedded textures, UVs, and normals
 * while cutting redundant micro-triangles by 75-90%.
 */
function decimatePrimitive(posArr, uvArr, normArr, idxArr, cellSize, uvScale = 12) {
  if (!posArr) return null;
  const vertCount = posArr.length / 3;
  const triCount = idxArr ? idxArr.length / 3 : vertCount / 3;
  if (triCount <= 250) return null; // Keep small/detailed parts intact

  // Compute bounding box so cellSize is proportional to primitive dimensions
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let v = 0; v < vertCount; v++) {
    const x = posArr[v * 3], y = posArr[v * 3 + 1], z = posArr[v * 3 + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const maxDim = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 0.001);
  const actualCell = cellSize * maxDim;

  const cellMap = new Map();
  const vertToNew = new Int32Array(vertCount);
  const newPos = [];
  const newUv = uvArr ? [] : null;
  const newNorm = normArr ? [] : null;

  const invCell = 1 / actualCell;

  for (let v = 0; v < vertCount; v++) {
    const x = posArr[v * 3];
    const y = posArr[v * 3 + 1];
    const z = posArr[v * 3 + 2];

    const gx = Math.round(x * invCell);
    const gy = Math.round(y * invCell);
    const gz = Math.round(z * invCell);
    // Include quantized UV bucket if UV exists so texture seams stay clean
    const uq = uvArr ? Math.round(uvArr[v * 2] * uvScale) : 0;
    const vq = uvArr ? Math.round(uvArr[v * 2 + 1] * uvScale) : 0;
    const key = `${gx},${gy},${gz},${uq},${vq}`;

    let nid = cellMap.get(key);
    if (nid === undefined) {
      nid = newPos.length / 3;
      cellMap.set(key, nid);
      newPos.push(x, y, z);
      if (newUv) newUv.push(uvArr[v * 2], uvArr[v * 2 + 1]);
      if (newNorm) newNorm.push(normArr[v * 3], normArr[v * 3 + 1], normArr[v * 3 + 2]);
    }
    vertToNew[v] = nid;
  }

  const newIdx = [];
  for (let t = 0; t < triCount; t++) {
    const a = idxArr ? idxArr[t * 3] : t * 3;
    const b = idxArr ? idxArr[t * 3 + 1] : t * 3 + 1;
    const c = idxArr ? idxArr[t * 3 + 2] : t * 3 + 2;
    const na = vertToNew[a];
    const nb = vertToNew[b];
    const nc = vertToNew[c];
    if (na !== nb && nb !== nc && nc !== na) {
      newIdx.push(na, nb, nc);
    }
  }

  if (newIdx.length / 3 >= triCount * 0.85 || newIdx.length < 12) {
    return null; // Not enough reduction, keep original
  }

  // Recompute smooth vertex normals from the new triangles so curved surfaces stay smooth
  let finalNorm = null;
  if (normArr) {
    finalNorm = new Float32Array(newPos.length);
    for (let t = 0; t < newIdx.length; t += 3) {
      const ia = newIdx[t] * 3;
      const ib = newIdx[t + 1] * 3;
      const ic = newIdx[t + 2] * 3;
      const ux = newPos[ib] - newPos[ia];
      const uy = newPos[ib + 1] - newPos[ia + 1];
      const uz = newPos[ib + 2] - newPos[ia + 2];
      const vx = newPos[ic] - newPos[ia];
      const vy = newPos[ic + 1] - newPos[ia + 1];
      const vz = newPos[ic + 2] - newPos[ia + 2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      finalNorm[ia] += nx; finalNorm[ia + 1] += ny; finalNorm[ia + 2] += nz;
      finalNorm[ib] += nx; finalNorm[ib + 1] += ny; finalNorm[ib + 2] += nz;
      finalNorm[ic] += nx; finalNorm[ic + 1] += ny; finalNorm[ic + 2] += nz;
    }
    for (let v = 0; v < finalNorm.length; v += 3) {
      const len = Math.hypot(finalNorm[v], finalNorm[v + 1], finalNorm[v + 2]) || 1;
      finalNorm[v] /= len;
      finalNorm[v + 1] /= len;
      finalNorm[v + 2] /= len;
    }
  }

  return {
    pos: new Float32Array(newPos),
    uv: newUv ? new Float32Array(newUv) : null,
    norm: finalNorm,
    idx: new Uint32Array(newIdx),
    origTris: triCount,
    newTris: newIdx.length / 3,
  };
}

function readAccessorArray(gltf, binBuf, accIdx, asIndices = false) {
  if (accIdx == null) return null;
  const acc = gltf.accessors[accIdx];
  const bv = gltf.bufferViews[acc.bufferView];
  const baseOffset = binBuf.byteOffset + (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const compCount =
    acc.type === 'VEC3' ? 3 : acc.type === 'VEC2' ? 2 : acc.type === 'SCALAR' ? 1 : 4;
  const compSize =
    acc.componentType === 5126 || acc.componentType === 5125 ? 4 :
    acc.componentType === 5123 || acc.componentType === 5122 ? 2 : 1;
  const stride = bv.byteStride || (compCount * compSize);

  const dv = new DataView(binBuf.buffer, baseOffset, Math.max(0, binBuf.byteLength - (baseOffset - binBuf.byteOffset)));
  const out = asIndices ? new Uint32Array(acc.count * compCount) : new Float32Array(acc.count * compCount);

  for (let i = 0; i < acc.count; i++) {
    const rowOff = i * stride;
    for (let c = 0; c < compCount; c++) {
      const off = rowOff + c * compSize;
      let val = 0;
      switch (acc.componentType) {
        case 5126: val = dv.getFloat32(off, true); break;
        case 5125: val = dv.getUint32(off, true); break;
        case 5123:
          val = dv.getUint16(off, true);
          if (acc.normalized) val /= 65535;
          break;
        case 5122:
          val = dv.getInt16(off, true);
          if (acc.normalized) val = Math.max(val / 32767, -1);
          break;
        case 5121:
          val = dv.getUint8(off);
          if (acc.normalized) val /= 255;
          break;
        case 5120:
          val = dv.getInt8(off);
          if (acc.normalized) val = Math.max(val / 127, -1);
          break;
        default: break;
      }
      out[i * compCount + c] = val;
    }
  }
  return out;
}

function decimateGLB(filePath, cellSize, uvScale = 12) {
  const buf = fs.readFileSync(filePath);
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen + 8;
  const binBuf = buf.slice(binStart);

  // Copy untouched image bufferViews into new binary chunks
  const newChunks = [];
  let byteOffset = 0;

  const appendBuffer = (typedOrBuf) => {
    const u8 =
      typedOrBuf instanceof Uint8Array
        ? typedOrBuf
        : new Uint8Array(typedOrBuf.buffer, typedOrBuf.byteOffset, typedOrBuf.byteLength);
    const pad = (4 - (u8.byteLength % 4)) % 4;
    const chunk = pad ? Buffer.concat([u8, Buffer.alloc(pad)]) : Buffer.from(u8);
    const off = byteOffset;
    newChunks.push(chunk);
    byteOffset += chunk.byteLength;
    return { byteOffset: off, byteLength: u8.byteLength };
  };

  // Preserve images' bufferViews
  const preservedViews = new Map();
  for (const img of gltf.images || []) {
    if (img.bufferView != null && !preservedViews.has(img.bufferView)) {
      const oldBv = gltf.bufferViews[img.bufferView];
      const slice = binBuf.subarray(oldBv.byteOffset || 0, (oldBv.byteOffset || 0) + oldBv.byteLength);
      const { byteOffset: off, byteLength: len } = appendBuffer(slice);
      preservedViews.set(img.bufferView, { byteOffset: off, byteLength: len });
    }
  }

  let totalBefore = 0;
  let totalAfter = 0;

  // Rebuild bufferViews & accessors cleanly
  const newBufferViews = [];
  const newAccessors = [];

  for (const img of gltf.images || []) {
    if (img.bufferView != null) {
      const info = preservedViews.get(img.bufferView);
      const newBvIdx = newBufferViews.length;
      newBufferViews.push({ buffer: 0, byteOffset: info.byteOffset, byteLength: info.byteLength });
      img.bufferView = newBvIdx;
    }
  }

  const pushTypedAccessor = (arr, type, compType, target, computeMinMax = false) => {
    const { byteOffset: off, byteLength: len } = appendBuffer(arr);
    const bvIdx = newBufferViews.length;
    const bv = { buffer: 0, byteOffset: off, byteLength: len };
    if (target) bv.target = target;
    newBufferViews.push(bv);

    const compCount = type === 'VEC3' ? 3 : type === 'VEC2' ? 2 : 1;
    const acc = {
      bufferView: bvIdx,
      componentType: compType,
      count: arr.length / compCount,
      type,
    };
    if (computeMinMax && type === 'VEC3') {
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < arr.length; i += 3) {
        for (let k = 0; k < 3; k++) {
          if (arr[i + k] < min[k]) min[k] = arr[i + k];
          if (arr[i + k] > max[k]) max[k] = arr[i + k];
        }
      }
      acc.min = min;
      acc.max = max;
    }
    const accIdx = newAccessors.length;
    newAccessors.push(acc);
    return accIdx;
  };

  for (const mesh of gltf.meshes || []) {
    for (const prim of mesh.primitives || []) {
      const posArr = readAccessorArray(gltf, binBuf, prim.attributes?.POSITION);
      const uvArr = readAccessorArray(gltf, binBuf, prim.attributes?.TEXCOORD_0);
      const normArr = readAccessorArray(gltf, binBuf, prim.attributes?.NORMAL);
      const idxArr = readAccessorArray(gltf, binBuf, prim.indices, true);
      if (!posArr) continue;

      const tris = idxArr ? idxArr.length / 3 : posArr.length / 9;
      totalBefore += tris;

      const dec = decimatePrimitive(posArr, uvArr, normArr, idxArr, cellSize, uvScale);
      if (dec) {
        totalAfter += dec.newTris;
        prim.attributes = {
          POSITION: pushTypedAccessor(dec.pos, 'VEC3', 5126, 34962, true),
        };
        if (dec.uv) {
          prim.attributes.TEXCOORD_0 = pushTypedAccessor(dec.uv, 'VEC2', 5126, 34962, false);
        }
        if (dec.norm) {
          prim.attributes.NORMAL = pushTypedAccessor(dec.norm, 'VEC3', 5126, 34962, false);
        }
        const useU16 = dec.pos.length / 3 < 65535;
        const idxTyped = useU16 ? new Uint16Array(dec.idx) : dec.idx;
        prim.indices = pushTypedAccessor(idxTyped, 'SCALAR', useU16 ? 5123 : 5125, 34963, false);
      } else {
        totalAfter += tris;
        const posCopy = new Float32Array(posArr);
        prim.attributes = {
          POSITION: pushTypedAccessor(posCopy, 'VEC3', 5126, 34962, true),
        };
        if (uvArr) {
          prim.attributes.TEXCOORD_0 = pushTypedAccessor(new Float32Array(uvArr), 'VEC2', 5126, 34962, false);
        }
        if (normArr) {
          prim.attributes.NORMAL = pushTypedAccessor(new Float32Array(normArr), 'VEC3', 5126, 34962, false);
        }
        if (idxArr) {
          const useU16 = posCopy.length / 3 < 65535;
          const idxCopy = useU16 ? new Uint16Array(idxArr) : new Uint32Array(idxArr);
          prim.indices = pushTypedAccessor(idxCopy, 'SCALAR', useU16 ? 5123 : 5125, 34963, false);
        }
      }
    }
  }

  gltf.bufferViews = newBufferViews;
  gltf.accessors = newAccessors;
  gltf.buffers = [{ byteLength: byteOffset }];
  if (gltf.extensionsUsed) {
    gltf.extensionsUsed = gltf.extensionsUsed.filter((e) => e !== 'KHR_mesh_quantization');
    if (gltf.extensionsUsed.length === 0) delete gltf.extensionsUsed;
  }
  if (gltf.extensionsRequired) {
    gltf.extensionsRequired = gltf.extensionsRequired.filter((e) => e !== 'KHR_mesh_quantization');
    if (gltf.extensionsRequired.length === 0) delete gltf.extensionsRequired;
  }

  const jsonStr = JSON.stringify(gltf);
  const jsonBuf = Buffer.from(jsonStr, 'utf8');
  const jsonPad = (4 - (jsonBuf.byteLength % 4)) % 4;
  const paddedJson = jsonPad ? Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]) : jsonBuf;

  const totalBin = Buffer.concat(newChunks);
  const totalLen = 12 + 8 + paddedJson.byteLength + 8 + totalBin.byteLength;

  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // glTF
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(paddedJson.byteLength, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // JSON

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(totalBin.byteLength, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // BIN

  const outBuf = Buffer.concat([header, jsonHeader, paddedJson, binHeader, totalBin]);
  fs.writeFileSync(filePath, outBuf);
  console.log(
    `${path.basename(filePath).padEnd(30)} tris: ${totalBefore} -> ${totalAfter} (${Math.round((totalAfter / totalBefore) * 100)}%)`
  );
}

const targets = [
  ['public/models/office_chair.glb', 0.065, 2],
  ['public/models/plant_pot_textured.glb', 0.060, 2],
  ['public/models/tree_4k.glb', 0.035, 2],
];

for (const [rel, cell, uvScale] of targets) {
  decimateGLB(path.resolve(rel), cell, uvScale);
}
