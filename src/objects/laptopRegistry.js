import * as THREE from 'three';

/**
 * Non-reactive registry of interactive laptops (lid open/close + pick up & place anywhere).
 */
class LaptopRegistry {
  constructor() {
    this.laptops = new Map();
    this.hoveredId = null;
    this.heldId = null;
  }

  register(id, data) {
    this.laptops.set(id, {
      id,
      label: data.label || 'MacBook Pro',
      origX: data.origX,
      origY: data.origY,
      origZ: data.origZ,
      origRotY: data.origRotY,
      x: data.origX,
      y: data.origY,
      z: data.origZ,
      rotY: data.origRotY,
      radius: data.radius ?? 0.28,
      isOpen: true,
      lidProgress: 1, // 1 = open (-0.35 rad), 0 = closed (+1.55 rad)
      setLid: data.setLid,
      applyWorldTransform: data.applyWorldTransform,
    });
  }

  unregister(id) {
    this.laptops.delete(id);
    if (this.hoveredId === id) this.hoveredId = null;
    if (this.heldId === id) this.heldId = null;
  }

  toggleLid(id) {
    const l = this.laptops.get(id);
    if (!l) return true;
    l.isOpen = !l.isOpen;
    return l.isOpen;
  }

  moveLaptop(id, wx, wy, wz, wRotY) {
    const l = this.laptops.get(id);
    if (!l) return;
    l.x = wx;
    l.y = wy;
    l.z = wz;
    l.rotY = wRotY;
    l.applyWorldTransform(wx, wy, wz, wRotY);
  }

  pickLaptop(rayOrigin, rayDir, maxDist = 3.2) {
    let bestId = null;
    let bestDist = maxDist;
    const toCenter = new THREE.Vector3();

    for (const l of this.laptops.values()) {
      if (l.id === this.heldId) continue;
      const cy = l.y + 0.08;
      toCenter.set(l.x - rayOrigin.x, cy - rayOrigin.y, l.z - rayOrigin.z);
      const proj = toCenter.dot(rayDir);
      if (proj < 0.2 || proj > bestDist) continue;

      const dx = rayOrigin.x + rayDir.x * proj - l.x;
      const dy = rayOrigin.y + rayDir.y * proj - cy;
      const dz = rayOrigin.z + rayDir.z * proj - l.z;
      if (dx * dx + dy * dy + dz * dz <= l.radius * l.radius) {
        bestDist = proj;
        bestId = l.id;
      }
    }
    return bestId;
  }
}

export const laptopRegistry = new LaptopRegistry();
