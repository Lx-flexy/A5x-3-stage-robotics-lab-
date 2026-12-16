import * as THREE from 'three';

/**
 * Non-reactive registry of interactive pegboard tools across labs.
 * Enables zero-overhead ray picking, picking up tools into first-person hand,
 * and placing them back onto the pegboard.
 */
class ToolRegistry {
  constructor() {
    this.tools = new Map(); // id -> { id, label, worldPos: THREE.Vector3, radius, parts, onVisibilityChange }
    this.hoveredId = null;
    this.heldId = null;
  }

  register(id, data) {
    this.tools.set(id, {
      id,
      label: data.label || 'Workshop Tool',
      toolKind: data.toolKind || 'tool',
      inkColor: data.inkColor || null,
      handScale: data.handScale ?? 0.62,
      worldPos: data.worldPos.clone(),
      radius: data.radius ?? 0.22,
      parts: data.parts || [],
      onVisibilityChange: data.onVisibilityChange,
    });
  }

  unregister(id) {
    this.tools.delete(id);
    if (this.hoveredId === id) this.hoveredId = null;
    if (this.heldId === id) this.heldId = null;
  }

  setHeld(id) {
    const prev = this.heldId;
    if (prev && prev !== id) {
      const prevTool = this.tools.get(prev);
      if (prevTool?.onVisibilityChange) prevTool.onVisibilityChange(true);
    }
    this.heldId = id;
    if (id) {
      const nextTool = this.tools.get(id);
      if (nextTool?.onVisibilityChange) nextTool.onVisibilityChange(false);
    }
  }

  pickTool(rayOrigin, rayDir, maxDist = 3.2) {
    let bestId = null;
    let bestDist = maxDist;
    const toCenter = new THREE.Vector3();

    for (const t of this.tools.values()) {
      if (t.id === this.heldId) continue;
      toCenter.subVectors(t.worldPos, rayOrigin);
      const proj = toCenter.dot(rayDir);
      if (proj < 0.2 || proj > bestDist) continue;

      const dx = rayOrigin.x + rayDir.x * proj - t.worldPos.x;
      const dy = rayOrigin.y + rayDir.y * proj - t.worldPos.y;
      const dz = rayOrigin.z + rayDir.z * proj - t.worldPos.z;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (distSq <= t.radius * t.radius) {
        bestDist = proj;
        bestId = t.id;
      }
    }

    return bestId;
  }
}

export const toolRegistry = new ToolRegistry();
