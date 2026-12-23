import React, { Suspense, useEffect, useState } from 'react';
import { useStore } from '../../store/useStore';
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
  const activeLabId = useStore((s) => s.activeLabId);
  const viewMode = useStore((s) => s.viewMode);
  const immediate = viewMode !== 'firstPerson' || activeLabId === 'gamma' || activeLabId === 'gamma-arena';
  const [stage, setStage] = useState(() => (immediate ? 8 : 1));

  useEffect(() => {
    if (immediate) {
      setStage(8);
      return;
    }
    if (stage >= 8) return;
    const t = setTimeout(() => setStage((s) => Math.min(8, s + 1)), 50);
    return () => clearTimeout(t);
  }, [stage, immediate]);

  return (
    <group name="lab-gamma-container">
      {stage >= 1 && (
        <Suspense fallback={null}>
          <GammaCeiling isArena={false} />
        </Suspense>
      )}
      {stage >= 2 && (
        <Suspense fallback={null}>
          <GammaBackWall />
        </Suspense>
      )}
      {stage >= 3 && (
        <Suspense fallback={null}>
          <GammaLeftWall />
        </Suspense>
      )}
      {stage >= 4 && (
        <Suspense fallback={null}>
          <GammaRightWall />
        </Suspense>
      )}
      {stage >= 5 && (
        <Suspense fallback={null}>
          <GammaFrontWall />
        </Suspense>
      )}
      {stage >= 6 && (
        <Suspense fallback={null}>
          <GammaSeating />
        </Suspense>
      )}
      {stage >= 7 && (
        <Suspense fallback={null}>
          <GammaArenaBay />
        </Suspense>
      )}
      {stage >= 8 && (
        <Suspense fallback={null}>
          <GammaCeiling isArena={true} />
        </Suspense>
      )}
    </group>
  );
});
