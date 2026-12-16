import * as THREE from 'three';

/**
 * Non-reactive registry of all interactive chairs across Alpha, Beta, and Gamma.
 * Enables zero-overhead 3D ray-cylinder picking, smooth per-frame dragging,
 * and instant one-click reset to original positions.
 */
class ChairRegistry {
  constructor() {
    this.chairs = new Map(); // id -> { id, origX, origY, origZ, origRotY, x, y, z, rotY, applyTransform }
    this.movedIds = new Set();
    this.hoveredId = null;
    this.heldId = null;
  }

  register(id, data) {
    const existing = this.chairs.get(id);
    if (existing) {
      existing.origX = data.origX;
      existing.origY = data.origY;
      existing.origZ = data.origZ;
      existing.origRotY = data.origRotY;
      existing.applyTransform = data.applyTransform;
      // Preserve moved position if already moved
      if (!this.movedIds.has(id)) {
        existing.x = data.origX;
        existing.y = data.origY;
        existing.z = data.origZ;
        existing.rotY = data.origRotY;
      } else {
        data.applyTransform(existing.x, existing.y, existing.z, existing.rotY);
      }
      return;
    }

    this.chairs.set(id, {
      id,
      origX: data.origX,
      origY: data.origY,
      origZ: data.origZ,
      origRotY: data.origRotY,
      x: data.origX,
      y: data.origY,
      z: data.origZ,
      rotY: data.origRotY,
      applyTransform: data.applyTransform,
    });
  }

  unregister(id) {
    this.chairs.delete(id);
    this.movedIds.delete(id);
    if (this.hoveredId === id) this.hoveredId = null;
    if (this.heldId === id) this.heldId = null;
  }

  moveChair(id, x, y, z, rotY) {
    const c = this.chairs.get(id);
    if (!c) return;
    c.x = x;
    c.y = y;
    c.z = z;
    c.rotY = rotY;
    c.applyTransform(x, y, z, rotY);
    this.movedIds.add(id);
  }

  resetAll() {
    this.heldId = null;
    for (const c of this.chairs.values()) {
      c.x = c.origX;
      c.y = c.origY;
      c.z = c.origZ;
      c.rotY = c.origRotY;
      c.applyTransform(c.origX, c.origY, c.origZ, c.origRotY);
    }
    this.movedIds.clear();
  }

  /**
   * Fast analytical ray-cylinder intersection against all chairs within maxDist.
   */
  pickChair(rayOrigin, rayDir, maxDist = 3.6) {
    let bestId = null;
    let bestDist = maxDist;
    const toCenter = new THREE.Vector3();

    for (const c of this.chairs.values()) {
      // Chair center is ~0.48m above floor
      const cx = c.x;
      const cy = c.y + 0.48;
      const cz = c.z;

      toCenter.set(cx - rayOrigin.x, cy - rayOrigin.y, cz - rayOrigin.z);
      const proj = toCenter.dot(rayDir);
      if (proj < 0.25 || proj > bestDist) continue;

      // Closest point on ray to chair center
      const dx = rayOrigin.x + rayDir.x * proj - cx;
      const dy = rayOrigin.y + rayDir.y * proj - cy;
      const dz = rayOrigin.z + rayDir.z * proj - cz;

      // Bounding cylinder/ellipsoid: radius ~0.42m XZ, half-height ~0.52m Y
      const distSqXZ = dx * dx + dz * dz;
      if (distSqXZ <= 0.42 * 0.42 && Math.abs(dy) <= 0.52) {
        bestDist = proj;
        bestId = c.id;
      }
    }

    return bestId;
  }
}

export const chairRegistry = new ChairRegistry();
