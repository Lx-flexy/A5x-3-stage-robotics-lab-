/**
 * Pass-through geometry helper.
 * Runtime SimplifyModifier on >100k-vertex GLBs blocks the main thread;
 * keep geometry intact and rely on instancing + shadow-pass culling instead.
 */
export function simplifyMergedGeometry(geom) {
  return geom;
}
