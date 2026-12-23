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
function RoomVisibilityController({ rooftopRef, plazaRef, alphaRef, betaRef, gammaRef }) {
  const { camera } = useThree();
  const tmpDir = useMemo(() => new THREE.Vector3(), []);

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
      <RoomVisibilityController
        rooftopRef={rooftopRef}
        plazaRef={plazaRef}
        alphaRef={alphaRef}
        betaRef={betaRef}
        gammaRef={gammaRef}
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
