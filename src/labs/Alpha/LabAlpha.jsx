import React, { Suspense } from 'react';
import { AlphaBackWall } from './AlphaBackWall';
import { AlphaLeftWall } from './AlphaLeftWall';
import { AlphaRightWall } from './AlphaRightWall';
import { AlphaSeating } from './AlphaSeating';
import { AlphaCeiling } from './AlphaCeiling';

/**
 * Lab Alpha - Foundation Lab
 * Wrapped with per-zone Suspense boundaries so ceiling/floor/walls render immediately
 * while individual GLB props stream in part-by-part.
 */
export const LabAlpha = React.memo(function LabAlpha() {
  return (
    <group name="lab-alpha-content">
      <Suspense fallback={null}>
        <AlphaCeiling />
      </Suspense>
      <Suspense fallback={null}>
        <AlphaBackWall />
      </Suspense>
      <Suspense fallback={null}>
        <AlphaLeftWall />
      </Suspense>
      <Suspense fallback={null}>
        <AlphaRightWall />
      </Suspense>
      <Suspense fallback={null}>
        <AlphaSeating />
      </Suspense>
    </group>
  );
});
