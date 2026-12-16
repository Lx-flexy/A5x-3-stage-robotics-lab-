import * as THREE from 'three';

let cachedTextures = null;
let cachedMaterial = null;

export function getWallPaintTextures() {
  if (cachedTextures) return cachedTextures;

  const loader = new THREE.TextureLoader();

  const configure = (tex, isSRGB) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 4);
    tex.anisotropy = 8;
    tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedTextures = {
    map: configure(loader.load('/textures/wall_paint/baseColor.jpg?v=2'), true),
    normalMap: configure(loader.load('/textures/wall_paint/normal.jpg?v=2'), false),
    roughnessMap: configure(loader.load('/textures/wall_paint/roughness.jpg?v=2'), false),
  };

  return cachedTextures;
}

export function getSharedWallPaintMaterial() {
  if (cachedMaterial) return cachedMaterial;

  const { map, normalMap, roughnessMap } = getWallPaintTextures();
  cachedMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#FFFFFF'),
    map,
    normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  return cachedMaterial;
}
