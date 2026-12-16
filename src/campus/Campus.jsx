import React, { Suspense, lazy, useEffect, useState } from 'react';
import { useStore } from '../store/useStore';
import { Architecture } from './Architecture';
import { Facade } from './Facade';
import { RooftopBrandBoard } from './RooftopBrandBoard';
import { Lighting } from './Lighting';
import { Signage } from './Signage';
import { EntrancePlaza } from './EntrancePlaza';
import { ZoneWallSignage } from './ZoneWallSignage';

// Code-split each lab into its own lazy chunk so the campus streams in part-by-part
const LabAlpha = lazy(() =>
  import('../labs/Alpha/LabAlpha').then((m) => ({ default: m.LabAlpha }))
);
const LabBeta = lazy(() =>
  import('../labs/Beta/LabBeta').then((m) => ({ default: m.LabBeta }))
);
const LabGamma = lazy(() =>
  import('../labs/Gamma/LabGamma').then((m) => ({ default: m.LabGamma }))
);

/**
 * High-Performance Streaming Campus Root
 * - Streams rooms part-by-part like a game: Shell/Plaza first -> Alpha -> Beta -> Gamma on proximity.
 * - Keeps mounted rooms cached and hides non-adjacent rooms via `visible` for instant transitions.
 */
export const Campus = React.memo(function Campus() {
  if (typeof window !== 'undefined') {
    window.__campusRenderCount = (window.__campusRenderCount || 0) + 1;
  }

  const activeLabId = useStore((state) => state.activeLabId);
  const viewMode = useStore((state) => state.viewMode);

  const isOverview = viewMode !== 'firstPerson';

  const isOutsideVisible = isOverview || activeLabId === 'exterior' || activeLabId === 'alpha';
  const isAlphaVisible = isOverview || activeLabId === 'exterior' || activeLabId === 'alpha' || activeLabId === 'beta';
  const isBetaVisible = isOverview || activeLabId === 'alpha' || activeLabId === 'beta' || activeLabId === 'gamma';
  const isGammaVisible = isOverview || activeLabId === 'beta' || activeLabId === 'gamma' || activeLabId === 'gamma-arena';

  // Progressive mount latches: once a room streams in, keep it mounted & toggle `visible`
  const [mountAlpha, setMountAlpha] = useState(
    () => isOverview || activeLabId === 'alpha' || activeLabId === 'beta'
  );
  const [mountBeta, setMountBeta] = useState(
    () => isOverview || activeLabId === 'beta' || activeLabId === 'gamma'
  );
  const [mountGamma, setMountGamma] = useState(
    () => isOverview || activeLabId === 'gamma' || activeLabId === 'gamma-arena'
  );

  // Stagger Alpha slightly after exterior spawn so initial frame renders immediately
  useEffect(() => {
    if (mountAlpha) return;
    const t = setTimeout(() => setMountAlpha(true), 250);
    return () => clearTimeout(t);
  }, [mountAlpha]);

  // Stream Beta only when approaching/entering Alpha or Overview (deferred 500ms)
  useEffect(() => {
    if (mountBeta) return;
    if (isOverview || activeLabId === 'beta' || activeLabId === 'gamma') {
      setMountBeta(true);
      return;
    }
    if (activeLabId === 'alpha') {
      const t = setTimeout(() => setMountBeta(true), 500);
      return () => clearTimeout(t);
    }
  }, [mountBeta, activeLabId, isOverview]);

  // Stream Gamma + Arena only when entering Beta/Gamma or Overview (deferred 500ms in Beta)
  useEffect(() => {
    if (mountGamma) return;
    if (isOverview || activeLabId === 'gamma' || activeLabId === 'gamma-arena') {
      setMountGamma(true);
      return;
    }
    if (activeLabId === 'beta') {
      const t = setTimeout(() => setMountGamma(true), 500);
      return () => clearTimeout(t);
    }
  }, [mountGamma, activeLabId, isOverview]);

  return (
    <group name="a5x-campus-complex">
      {/* 1. Consolidated Campus Lighting */}
      <Lighting />

      {/* 2. Architectural Shell: Walls, Partitions, Sliding Doors */}
      <Suspense fallback={null}>
        <Architecture />
      </Suspense>

      {/* 3. Front Facade, Curtain Wall Glazing & Main AutoDoor */}
      <Suspense fallback={null}>
        <Facade />
      </Suspense>

      {/* 4. Rooftop Brand Board (culled when deep inside Beta/Gamma) */}
      <group visible={isOutsideVisible}>
        <Suspense fallback={null}>
          <RooftopBrandBoard />
        </Suspense>
      </group>

      {/* 5. Brand & Zone Wall Signage */}
      <Signage />
      <ZoneWallSignage />

      {/* 6. Outside Plaza Deck, Landscaping & Trees */}
      <group visible={isOutsideVisible}>
        <Suspense fallback={null}>
          <EntrancePlaza />
        </Suspense>
      </group>

      {/* 7. Lab Alpha (Streamed chunk) */}
      {mountAlpha && (
        <group visible={isAlphaVisible}>
          <Suspense fallback={null}>
            <LabAlpha />
          </Suspense>
        </group>
      )}

      {/* 8. Lab Beta (Streamed chunk on Alpha/Beta proximity) */}
      {mountBeta && (
        <group visible={isBetaVisible}>
          <Suspense fallback={null}>
            <LabBeta />
          </Suspense>
        </group>
      )}

      {/* 9. Lab Gamma & Arena Bay (Streamed chunk on Beta/Gamma proximity) */}
      {mountGamma && (
        <group visible={isGammaVisible}>
          <Suspense fallback={null}>
            <LabGamma />
          </Suspense>
        </group>
      )}
    </group>
  );
});
