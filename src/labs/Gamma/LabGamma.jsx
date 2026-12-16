import React, { Suspense } from 'react';
import { GammaBackWall } from './GammaBackWall';
import { GammaLeftWall } from './GammaLeftWall';
import { GammaRightWall } from './GammaRightWall';
import { GammaFrontWall } from './GammaFrontWall';
import { GammaSeating } from './GammaSeating';
import { GammaArenaBay } from './GammaArenaBay';
import { GammaCeiling } from './GammaCeiling';

/**
 * Lab Gamma — Advanced Innovation Lab & Robotics Arena
 * Per-zone Suspense boundaries allow progressive part-by-part streaming.
 */
export const LabGamma = React.memo(function LabGamma() {
  return (
    <group name="lab-gamma-container">
      <Suspense fallback={null}>
        <GammaCeiling isArena={false} />
      </Suspense>
      <Suspense fallback={null}>
        <GammaBackWall />
      </Suspense>
      <Suspense fallback={null}>
        <GammaLeftWall />
      </Suspense>
      <Suspense fallback={null}>
        <GammaRightWall />
      </Suspense>
      <Suspense fallback={null}>
        <GammaFrontWall />
      </Suspense>
      <Suspense fallback={null}>
        <GammaSeating />
      </Suspense>
      <Suspense fallback={null}>
        <GammaArenaBay />
      </Suspense>
      <Suspense fallback={null}>
        <GammaCeiling isArena={true} />
      </Suspense>
    </group>
  );
});
