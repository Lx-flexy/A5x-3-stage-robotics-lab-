import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFileSync } from 'child_process';

/**
 * Downscales oversized (> 1024px) embedded textures inside GLB 2.0 files
 * using Windows System.Drawing, preserving PNG alpha for MASK/BLEND materials
 * and converting huge opaque textures to 1024px JPEG (q=86) for fast loading
 * and low-VRAM GPUs / Meta Quest headsets.
 */
function resizeImageBuffer(buf, mime, maxDim = 1024, keepAlpha = false) {
  const tmpDir = os.tmpdir();
  const ext = mime === 'image/png' ? 'png' : 'jpg';
  const inFile = path.join(tmpDir, `glb_in_${process.pid}_${Math.random().toString(36).slice(2)}.${ext}`);
  const outExt = keepAlpha ? 'png' : 'jpg';
  const outFile = path.join(tmpDir, `glb_out_${process.pid}_${Math.random().toString(36).slice(2)}.${outExt}`);

  fs.writeFileSync(inFile, buf);
  const ps = `
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromFile('${inFile.replace(/'/g, "''")}')
$w = $img.Width
$h = $img.Height
$max = ${maxDim}
if ($w -le $max -and $h -le $max -and '${ext}' -eq '${outExt}') {
  $img.Dispose()
  Write-Output "SKIP:$w,$h"
  exit 0
}
$scale = [Math]::Min(1.0, [Math]::Min($max / [double]$w, $max / [double]$h))
$nw = [Math]::Max(1, [int][Math]::Round($w * $scale))
$nh = [Math]::Max(1, [int][Math]::Round($h * $scale))
$bmp = New-Object System.Drawing.Bitmap($nw, $nh)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($img, 0, 0, $nw, $nh)
$g.Dispose()
$img.Dispose()
if ('${outExt}' -eq 'png') {
  $bmp.Save('${outFile.replace(/'/g, "''")}', [System.Drawing.Imaging.ImageFormat]::Png)
} else {
  $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
  $ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
  $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, 85L)
  $bmp.Save('${outFile.replace(/'/g, "''")}', $codec, $ep)
}
$bmp.Dispose()
Write-Output "OK:$w,$h->$nw,$nh"
`;
  try {
    const out = execFileSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8' }).trim();
    if (out.startsWith('SKIP:') || !fs.existsSync(outFile)) {
      return { buf, mime };
    }
    const newBuf = fs.readFileSync(outFile);
    if (newBuf.length >= buf.length) {
      return { buf, mime };
    }
    return { buf: newBuf, mime: outExt === 'png' ? 'image/png' : 'image/jpeg' };
  } finally {
    try { fs.unlinkSync(inFile); } catch {}
    try { fs.unlinkSync(outFile); } catch {}
  }
}

function optimizeGLBTextures(filePath, maxDim = 1024) {
  const buf = fs.readFileSync(filePath);
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen + 8;
  const binBuf = buf.slice(binStart);

  if (!gltf.images || gltf.images.length === 0) return;

  // Determine which images are used as baseColor on MASK/BLEND materials
  const alphaImageIndices = new Set();
  for (const mat of gltf.materials || []) {
    if (mat.alphaMode === 'MASK' || mat.alphaMode === 'BLEND') {
      const texIdx = mat.pbrMetallicRoughness?.baseColorTexture?.index;
      if (texIdx != null && gltf.textures?.[texIdx]?.source != null) {
        alphaImageIndices.add(gltf.textures[texIdx].source);
      }
    }
  }

  // Map image bufferView -> imageIndex
  const bvToImgIdx = new Map();
  gltf.images.forEach((img, idx) => {
    if (img.bufferView != null) bvToImgIdx.set(img.bufferView, idx);
  });

  const newChunks = [];
  let byteOffset = 0;

  for (let bvIdx = 0; bvIdx < (gltf.bufferViews || []).length; bvIdx++) {
    const bv = gltf.bufferViews[bvIdx];
    let slice = binBuf.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);

    if (bvToImgIdx.has(bvIdx)) {
      const imgIdx = bvToImgIdx.get(bvIdx);
      const img = gltf.images[imgIdx];
      const keepAlpha = alphaImageIndices.has(imgIdx) || img.mimeType === 'image/png';
      // Only keep PNG if it's an alpha baseColor texture; normal/roughness/opaque can be JPEG
      const mustKeepAlpha = alphaImageIndices.has(imgIdx);
      if (slice.length > 80 * 1024) {
        const res = resizeImageBuffer(slice, img.mimeType || 'image/png', maxDim, mustKeepAlpha);
        slice = res.buf;
        img.mimeType = res.mime;
      }
    }

    const pad = (4 - (slice.length % 4)) % 4;
    const chunk = pad ? Buffer.concat([slice, Buffer.alloc(pad)]) : Buffer.from(slice);
    bv.byteOffset = byteOffset;
    bv.byteLength = slice.length;
    newChunks.push(chunk);
    byteOffset += chunk.length;
  }

  if (gltf.buffers?.[0]) {
    gltf.buffers[0].byteLength = byteOffset;
  }

  const jsonStr = JSON.stringify(gltf);
  const jsonBuf = Buffer.from(jsonStr, 'utf8');
  const jsonPad = (4 - (jsonBuf.byteLength % 4)) % 4;
  const paddedJson = jsonPad ? Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]) : jsonBuf;

  const totalBin = Buffer.concat(newChunks);
  const totalLen = 12 + 8 + paddedJson.byteLength + 8 + totalBin.byteLength;

  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(paddedJson.byteLength, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4);

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(totalBin.byteLength, 0);
  binHeader.writeUInt32LE(0x004e4942, 4);

  const outBuf = Buffer.concat([header, jsonHeader, paddedJson, binHeader, totalBin]);
  fs.writeFileSync(filePath, outBuf);
  console.log(
    `${path.basename(filePath).padEnd(32)} ${(buf.length / 1048576).toFixed(2)} MB -> ${(outBuf.length / 1048576).toFixed(2)} MB`
  );
}

const files = [
  ['public/models/macbook_pro.glb', 1024],
  ['public/models/tree_4k.glb', 1024],
  ['public/models/printer_compressed.glb', 1024],
  ['public/models/conference_table.glb', 1024],
  ['public/models/plier.glb', 1024],
  ['public/models/electric_drill.glb', 1024],
  ['public/models/sliding_door_transparent.glb', 1024],
  ['public/models/plant_pot_textured.glb', 1024],
  ['public/models/tile_polished_grey.glb', 1024],
  ['public/models/metal_wood_shelf_textured.glb', 1024],
];

for (const [rel, maxDim] of files) {
  optimizeGLBTextures(path.resolve(rel), maxDim);
}
