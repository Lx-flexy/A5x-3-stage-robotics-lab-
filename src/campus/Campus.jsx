import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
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
function RoomVisibilityController({ rooftopRef, plazaRef, alphaRef, betaRef, gammaRef, mountBeta, mountGamma }) {
  const { camera, gl, scene } = useThree();
  const tmpDir = useMemo(() => new THREE.Vector3(), []);
  const compiledBetaRef = useRef(false);
  const compiledGammaRef = useRef(false);

  // Precompile Beta & Gamma shaders asynchronously once staggered mounting & Suspense settle
  useEffect(() => {
    if (!mountBeta || compiledBetaRef.current) return;
    const t = setTimeout(() => {
      const grp = betaRef.current;
      if (grp && !compiledBetaRef.current && typeof gl.compileAsync === 'function') {
        compiledBetaRef.current = true;
        const prev = grp.visible;
        grp.visible = true;
        const p = gl.compileAsync(grp, camera, scene);
        grp.visible = prev;
        p.catch(() => {});
      }
    }, 1500);
    return () => clearTimeout(t);
  }, [mountBeta, betaRef, gl, camera, scene]);

  useEffect(() => {
    if (!mountGamma || compiledGammaRef.current) return;
    const t = setTimeout(() => {
      const grp = gammaRef.current;
      if (grp && !compiledGammaRef.current && typeof gl.compileAsync === 'function') {
        compiledGammaRef.current = true;
        const prev = grp.visible;
        grp.visible = true;
        const p = gl.compileAsync(grp, camera, scene);
        grp.visible = prev;
        p.catch(() => {});
      }
    }, 2000);
    return () => clearTimeout(t);
  }, [mountGamma, gammaRef, gl, camera, scene]);

  useFrame(() => {
    const s = useStore.getState();
    const isOverview = s.viewMode !== 'firstPerson';
    const lab = s.activeLabId;
    const doors = s.doorStates;
    const px = s.playerPosition[0];
    const pz = s.playerPosition[2];

    if (isOverview) {
      if (rooftopRef.current) rooftopRef.current.visible = true;
      if (plazaRef.current) plazaRef.current.visible = true;
      if (alphaRef.current) alphaRef.current.visible = true;
      if (betaRef.current) betaRef.current.visible = true;
      if (gammaRef.current) gammaRef.current.visible = true;
      return;
    }

    camera.getWorldDirection(tmpDir);
    const lookX = tmpDir.x;

    // Exterior visible from exterior, Alpha (front curtain wall), or main entrance door
    const outsideVis =
      lab === 'exterior' ||
      lab === 'alpha' ||
      Boolean(doors['door-main-entrance']) ||
      (px < 16 && pz > 8.5);

    // Alpha visible from Alpha, Exterior (front curtain wall), or in Beta when near/looking at x=16 door or door open
    const alphaVis =
      lab === 'alpha' ||
      lab === 'exterior' ||
      (lab === 'beta' && (Boolean(doors['door-alpha-beta']) || px < 21.5 || lookX < -0.15));

    // Beta visible from Beta, or in Alpha/Gamma when near/looking at shared glass door or door open
    const betaVis =
      lab === 'beta' ||
      (lab === 'alpha' && (Boolean(doors['door-alpha-beta']) || px > 10.5 || lookX > 0.15)) ||
      ((lab === 'gamma' || lab === 'gamma-arena') && (Boolean(doors['door-beta-gamma']) || px < 37.5 || lookX < -0.15));

    // Gamma visible from Gamma/Arena, or in Beta when near/looking at x=32 glass door or door open
    const gammaVis =
      lab === 'gamma' ||
      lab === 'gamma-arena' ||
      (lab === 'beta' && (Boolean(doors['door-beta-gamma']) || px > 26.5 || lookX > 0.15));

    if (rooftopRef.current) rooftopRef.current.visible = outsideVis;
    if (plazaRef.current) plazaRef.current.visible = outsideVis;
    if (alphaRef.current) alphaRef.current.visible = alphaVis;
    if (betaRef.current) betaRef.current.visible = betaVis;
    if (gammaRef.current) gammaRef.current.visible = gammaVis;
  });

  return null;
}

export const Campus = React.memo(function Campus() {
  if (typeof window !== 'undefined') {
    window.__campusRenderCount = (window.__campusRenderCount || 0) + 1;
  }

  const activeLabId = useStore((state) => state.activeLabId);
  const viewMode = useStore((state) => state.viewMode);

  const isOverview = viewMode !== 'firstPerson';

  const rooftopRef = useRef();
  const plazaRef = useRef();
  const alphaRef = useRef();
  const betaRef = useRef();
  const gammaRef = useRef();

  const isOutsideVisible = isOverview || activeLabId === 'exterior' || activeLabId === 'alpha';
  const isAlphaVisible = isOverview || activeLabId === 'exterior' || activeLabId === 'alpha' || activeLabId === 'beta';
  const isBetaVisible = isOverview || activeLabId === 'alpha' || activeLabId === 'beta' || activeLabId === 'gamma';
  const isGammaVisible = isOverview || activeLabId === 'beta' || activeLabId === 'gamma' || activeLabId === 'gamma-arena';

  // Progressive mount latches: keep LoadingScreen fast, then stream Beta/Gamma in background
  const [mountAlpha] = useState(true);
  const [mountBeta, setMountBeta] = useState(
    () => isOverview || activeLabId === 'beta' || activeLabId === 'gamma'
  );
  const [mountGamma, setMountGamma] = useState(
    () => isOverview || activeLabId === 'gamma' || activeLabId === 'gamma-arena'
  );

  useEffect(() => {
    if (mountBeta) return;
    if (isOverview || activeLabId === 'alpha' || activeLabId === 'beta' || activeLabId === 'gamma') {
      setMountBeta(true);
      return;
    }
    const startWarm = () => setTimeout(() => setMountBeta(true), 150);
    if (typeof window !== 'undefined' && window.__a5xInitialLoaded) {
      const t = startWarm();
      return () => clearTimeout(t);
    }
    window.addEventListener('a5x-initial-loaded', startWarm, { once: true });
    return () => window.removeEventListener('a5x-initial-loaded', startWarm);
  }, [mountBeta, activeLabId, isOverview]);

  useEffect(() => {
    if (mountGamma) return;
    if (isOverview || activeLabId === 'gamma' || activeLabId === 'gamma-arena' || activeLabId === 'beta') {
      setMountGamma(true);
      return;
    }
    const startWarm = () => setTimeout(() => setMountGamma(true), 1400);
    if (typeof window !== 'undefined' && window.__a5xInitialLoaded) {
      const t = startWarm();
      return () => clearTimeout(t);
    }
    window.addEventListener('a5x-initial-loaded', startWarm, { once: true });
    return () => window.removeEventListener('a5x-initial-loaded', startWarm);
  }, [mountGamma, activeLabId, isOverview]);

  return (
    <group name="a5x-campus-complex">
      <RoomVisibilityController
        rooftopRef={rooftopRef}
        plazaRef={plazaRef}
        alphaRef={alphaRef}
        betaRef={betaRef}
        gammaRef={gammaRef}
        mountBeta={mountBeta}
        mountGamma={mountGamma}
      />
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
      <group ref={rooftopRef} visible={isOutsideVisible}>
        <Suspense fallback={null}>
          <RooftopBrandBoard />
        </Suspense>
      </group>

      {/* 5. Brand & Zone Wall Signage */}
      <Signage />
      <ZoneWallSignage />

      {/* 6. Outside Plaza Deck, Landscaping & Trees */}
      <group ref={plazaRef} visible={isOutsideVisible}>
        <Suspense fallback={null}>
          <EntrancePlaza />
        </Suspense>
      </group>

      {/* 7. Lab Alpha (Streamed chunk) */}
      {mountAlpha && (
        <group ref={alphaRef} visible={isAlphaVisible}>
          <Suspense fallback={null}>
            <LabAlpha />
          </Suspense>
        </group>
      )}

      {/* 8. Lab Beta (Streamed chunk on Alpha/Beta proximity) */}
      {mountBeta && (
        <group ref={betaRef} visible={isBetaVisible}>
          <Suspense fallback={null}>
            <LabBeta />
          </Suspense>
        </group>
      )}

      {/* 9. Lab Gamma & Arena Bay (Streamed chunk on Beta/Gamma proximity) */}
      {mountGamma && (
        <group ref={gammaRef} visible={isGammaVisible}>
          <Suspense fallback={null}>
            <LabGamma />
          </Suspense>
        </group>
      )}
    </group>
  );
});
