import * as THREE from 'three';

/**
 * Registry for interactive writable/erasable whiteboards.
 */
class WhiteboardRegistry {
  constructor() {
    this.boards = new Map(); // id -> { id, mesh, canvas, ctx, texture }
  }

  register(id, data) {
    this.boards.set(id, data);
  }

  unregister(id) {
    this.boards.delete(id);
  }

  clearAll() {
    for (const b of this.boards.values()) {
      b.ctx.clearRect(0, 0, b.canvas.width, b.canvas.height);
      b.texture.needsUpdate = true;
    }
  }
}

export const whiteboardRegistry = new WhiteboardRegistry();
