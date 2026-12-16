import * as THREE from 'three';

/**
 * Non-reactive registry of all interactive sliding component drawers across Alpha, Beta, and Gamma.
 */
class DrawerRegistry {
  constructor() {
    this.drawers = new Map(); // id -> { id, label, worldPos, radius, isOpen, progress, setSlide }
    this.hoveredId = null;
  }

  register(id, data) {
    this.drawers.set(id, {
      id,
      label: data.label || 'Storage Drawer',
      worldPos: data.worldPos.clone(),
      radius: data.radius ?? 0.22,
      isOpen: false,
      progress: 0,
      setSlide: data.setSlide,
    });
  }

  unregister(id) {
    this.drawers.delete(id);
    if (this.hoveredId === id) this.hoveredId = null;
  }

  toggle(id) {
    const d = this.drawers.get(id);
    if (!d) return false;
    d.isOpen = !d.isOpen;
    return d.isOpen;
  }

  pickDrawer(rayOrigin, rayDir, maxDist = 3.2) {
    let bestId = null;
    let bestDist = maxDist;
    const toCenter = new THREE.Vector3();

    for (const d of this.drawers.values()) {
      toCenter.subVectors(d.worldPos, rayOrigin);
      const proj = toCenter.dot(rayDir);
      if (proj < 0.2 || proj > bestDist) continue;

      const dx = rayOrigin.x + rayDir.x * proj - d.worldPos.x;
      const dy = rayOrigin.y + rayDir.y * proj - d.worldPos.y;
      const dz = rayOrigin.z + rayDir.z * proj - d.worldPos.z;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (distSq <= d.radius * d.radius) {
        bestDist = proj;
        bestId = d.id;
      }
    }

    return bestId;
  }
}

export const drawerRegistry = new DrawerRegistry();
