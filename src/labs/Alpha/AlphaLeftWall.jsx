import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AlphaStorageRackGLB } from '../../objects/AlphaStorageRackGLB';
import { AlphaToolWorkbenchGLB } from '../../objects/AlphaToolWorkbenchGLB';
import { getSharedWallPaintMaterial } from '../../campus/wallPaintMaterial';
import {
  getAlphaWallSignTexture,
  getPegboardTexture,
  getSolderingLcdTexture,
  getBinLabelTexture,
  getDrawerCabinetTexture,
  getWoodGrainTexture
} from './alphaTextures';

/**
 * Lab Alpha Left Wall: Workshop-Grade Soldering & Assembly Arena + Electronics Zone (Revision 6)
 * Fixes:
 * - Pegboard: Charcoal #2B323D panel with 25mm round hole grid, light-oak frame, soft bounce light (never black).
 * - Tools: Real recognizable silhouettes with thin black L-hooks touching board, shadow-board outlines.
 * - Soldering Bench: Real stations with "350°C" LCD, iron in coiled stand, brass wool cleaner, helping-hands with PCB, multimeter, fume arms.
 * - Electronics Shelf: Clear bins showing real components inside with labels, drawer cabinet with pulled-out drawers, bench power supply, realistic potted plant.
 * - Signs: Auto-fit text, shortened "SOLDERING & ASSEMBLY", MeshBasicMaterial toneMapped=false.
 */
export function AlphaLeftWall() {
  const signSoldering = useMemo(
    () => getAlphaWallSignTexture('SOLDERING & ASSEMBLY', 'Soldering · Rework · Prototyping'),
    []
  );
  const signElectronics = useMemo(
    () => getAlphaWallSignTexture('ELECTRONICS ZONE', 'Sensors · Microcontrollers · Components'),
    []
  );

  const pegboardTexture = useMemo(() => getPegboardTexture(), []);
  const solderingLcdTexture = useMemo(() => getSolderingLcdTexture(), []);
  const drawerCabinetTexture = useMemo(() => getDrawerCabinetTexture(), []);
  const woodGrainTexture = useMemo(() => getWoodGrainTexture(), []);
  const wallPaintMat = useMemo(() => getSharedWallPaintMaterial(), []);

  // Shared high-performance materials
  const oakMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: woodGrainTexture,
        roughness: 0.6,
        metalness: 0.05
      }),
    [woodGrainTexture]
  );

  const blackMetalMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#151C26',
        metalness: 0.85,
        roughness: 0.25
      }),
    []
  );

  const chromeMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#E2E8F0',
        metalness: 0.95,
        roughness: 0.15
      }),
    []
  );

  const clearBinMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#F1F5F9',
        transparent: true,
        opacity: 0.28,
        roughness: 0.1,
        metalness: 0.05,
        depthWrite: false
      }),
    []
  );

  return (
    <group name="alpha-left-wall">
      {/* =========================================================================
          0. DEDICATED SOFT BOUNCE / FILL LIGHTS (Ensures no surface is pitch black)
         ========================================================================= */}
      <pointLight position={[1.8, 2.3, 4.2]} intensity={0.9} color="#FFF8EE" distance={8} decay={1.5} />
      <pointLight position={[1.8, 2.3, 9.7]} intensity={0.8} color="#FFF8EE" distance={8} decay={1.5} />

      {/* West Wall Perimeter Panel */}
      <mesh position={[0.11, 1.8, 6.0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[11.8, 3.6]} />
        <primitive object={wallPaintMat} />
      </mesh>

      <AlphaToolWorkbenchGLB position={[0.52, 0, 4.2]} rotation={[0, Math.PI / 2, 0]} scale={[1.02, 1.08, 0.95]} />

      {/* Wall Sign: Soldering (Auto-Fit, toneMapped=false) */}
      <mesh position={[0.14, 2.9, 4.2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.2, 0.55]} />
        <meshBasicMaterial map={signSoldering} toneMapped={false} />
      </mesh>

      {/* =========================================================================
          4. ELECTRONICS STORAGE SHELVING UNIT (West Wall, Z = 9.7m)
         ========================================================================= */}
      <AlphaStorageRackGLB position={[0.45, 0, 9.7]} rotation={[0, Math.PI / 2, 0]} width={2.4} height={2.2} depth={0.55} />

      {/* Wall Sign: "SOLDERING & ASSEMBLY" (Shortened, Auto-Fit, toneMapped=false) */}
      <mesh position={[0.14, 2.9, 4.2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.2, 0.55]} />
        <meshBasicMaterial map={signSoldering} toneMapped={false} />
      </mesh>

      {/* =========================================================================
          3. SOLDERING WORKBENCH (Length: 4.2m, Depth: 0.75m, Height: 0.85m)
         ========================================================================= */}
      <group position={[0.55, 0, 4.2]}>
        {/* Light-Oak Table Top with Wood Grain */}
        <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.75, 0.05, 4.2]} />
          <primitive object={oakMaterial} />
        </mesh>

        {/* Under-Bench Cable Tray & Lower Oak Storage Shelf */}
        <mesh position={[0, 0.16, 0]} receiveShadow>
          <boxGeometry args={[0.68, 0.03, 4.0]} />
          <primitive object={oakMaterial} />
        </mesh>
        {/* Cable Tray */}
        <mesh position={[-0.28, 0.78, 0]}>
          <boxGeometry args={[0.08, 0.06, 4.0]} />
          <primitive object={blackMetalMaterial} />
        </mesh>

        {/* Matte Black Steel Upright Legs & Crossbars */}
        {[-1.95, -0.65, 0.65, 1.95].map((lz, idx) => (
          <group key={`bench-leg-${idx}`} position={[0, 0.42, lz]}>
            {/* Front Leg */}
            <mesh position={[0.33, 0, 0]} castShadow>
              <boxGeometry args={[0.04, 0.84, 0.04]} />
              <primitive object={blackMetalMaterial} />
            </mesh>
            {/* Back Leg */}
            <mesh position={[-0.33, 0, 0]} castShadow>
              <boxGeometry args={[0.04, 0.84, 0.04]} />
              <primitive object={blackMetalMaterial} />
            </mesh>
            {/* Crossbar */}
            <mesh position={[0, 0.38, 0]}>
              <boxGeometry args={[0.66, 0.04, 0.04]} />
              <primitive object={blackMetalMaterial} />
            </mesh>
          </group>
        ))}

        {/* -------------------------------------------------------------
            4 WORKSHOP-GRADE SOLDERING STATIONS (Evenly spaced at 1.0m intervals)
           ------------------------------------------------------------- */}
        {[-1.5, -0.5, 0.5, 1.5].map((posZ, sIdx) => (
          <group key={`station-${sIdx}`} position={[0.06, 0.875, posZ]}>
            {/* Dark Charcoal Base Unit */}
            <mesh position={[0, 0.06, 0]} castShadow>
              <boxGeometry args={[0.22, 0.11, 0.18]} />
              <meshStandardMaterial color="#1E242C" roughness={0.35} metalness={0.7} />
            </mesh>
            {/* Crisp Digital LCD Display Showing "350°C" */}
            <mesh position={[0.112, 0.075, 0]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[0.1, 0.05]} />
              <meshBasicMaterial map={solderingLcdTexture} toneMapped={false} />
            </mesh>
            {/* Rotary Control Dial */}
            <mesh position={[0.115, 0.035, -0.04]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.016, 0.016, 0.012, 14]} />
              <primitive object={blackMetalMaterial} />
            </mesh>
            {/* Power Rocker Switch */}
            <mesh position={[0.115, 0.035, 0.04]} rotation={[0, 0, Math.PI / 2]}>
              <boxGeometry args={[0.015, 0.008, 0.018]} />
              <meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={0.8} />
            </mesh>

            {/* Heavy Cast Iron Stand Beside Base */}
            <group position={[-0.04, 0, 0.16]}>
              <mesh position={[0, 0.02, 0]} castShadow>
                <boxGeometry args={[0.12, 0.035, 0.09]} />
                <primitive object={blackMetalMaterial} />
              </mesh>
              {/* Angled Spring-Coil Iron Holder */}
              <mesh position={[0, 0.07, 0]} rotation={[0.45, 0, 0]} castShadow>
                <cylinderGeometry args={[0.025, 0.025, 0.12, 10]} />
                <primitive object={chromeMaterial} />
              </mesh>
              {/* Soldering Iron Handle in Holder */}
              <mesh position={[0, 0.11, 0]} rotation={[0.45, 0, 0]} castShadow>
                <cylinderGeometry args={[0.012, 0.01, 0.18, 10]} />
                <meshStandardMaterial color="#0284C7" roughness={0.4} />
              </mesh>
              {/* Metal Fine Tip */}
              <mesh position={[0, 0.03, -0.04]} rotation={[0.45, 0, 0]}>
                <cylinderGeometry args={[0.003, 0.006, 0.04, 8]} />
                <meshStandardMaterial color="#F59E0B" metalness={0.9} roughness={0.2} />
              </mesh>

              {/* Round Brass-Wool Tip Cleaner Dome */}
              <mesh position={[-0.035, 0.04, -0.03]}>
                <sphereGeometry args={[0.02, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color="#B45309" metalness={0.8} roughness={0.6} />
              </mesh>
              {/* Sponge Tray with Yellow Sponge */}
              <mesh position={[0.03, 0.025, -0.03]}>
                <boxGeometry args={[0.04, 0.012, 0.03]} />
                <meshStandardMaterial color="#FBBF24" roughness={0.9} />
              </mesh>
            </group>
          </group>
        ))}

        {/* -------------------------------------------------------------
            BENCH ACCESSORIES (Helping hands with PCB, multimeter, solder wire)
           ------------------------------------------------------------- */}
        {/* Helping-Hands Stand with Magnifier & Green PCB clamped */}
        <group position={[0.15, 0.875, -1.0]}>
          <mesh position={[0, 0.015, 0]} castShadow>
            <boxGeometry args={[0.12, 0.03, 0.1]} />
            <primitive object={blackMetalMaterial} />
          </mesh>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.008, 0.008, 0.12, 8]} />
            <primitive object={chromeMaterial} />
          </mesh>
          {/* Magnifier Lens */}
          <mesh position={[0, 0.15, 0]} rotation={[0.3, 0, 0]}>
            <torusGeometry args={[0.035, 0.004, 8, 16]} />
            <primitive object={chromeMaterial} />
          </mesh>
          <mesh position={[0, 0.15, 0]} rotation={[0.3, 0, 0]}>
            <circleGeometry args={[0.032, 16]} />
            <meshStandardMaterial color="#E2E8F0" transparent opacity={0.4} roughness={0.1} />
          </mesh>
          {/* Dual Articulated Alligator Clip Arms */}
          <mesh position={[-0.05, 0.1, 0.03]} rotation={[0, 0, -0.4]}>
            <cylinderGeometry args={[0.004, 0.004, 0.08, 6]} />
            <primitive object={chromeMaterial} />
          </mesh>
          <mesh position={[0.05, 0.1, 0.03]} rotation={[0, 0, 0.4]}>
            <cylinderGeometry args={[0.004, 0.004, 0.08, 6]} />
            <primitive object={chromeMaterial} />
          </mesh>
          {/* Green PCB clamped */}
          <mesh position={[0, 0.12, 0.05]} rotation={[-0.3, 0, 0]} castShadow>
            <boxGeometry args={[0.14, 0.003, 0.09]} />
            <meshStandardMaterial color="#15803D" roughness={0.3} />
          </mesh>
        </group>

        {/* Digital Multimeter (Yellow protective holster, rotary dial, probes) */}
        <group position={[0.16, 0.875, 0]}>
          <mesh position={[0, 0.02, 0]} rotation={[-0.2, 0.2, 0]} castShadow>
            <boxGeometry args={[0.12, 0.035, 0.18]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.4} />
          </mesh>
          {/* LCD Screen */}
          <mesh position={[0.015, 0.04, -0.04]} rotation={[-0.2, 0.2, 0]}>
            <planeGeometry args={[0.07, 0.035]} />
            <meshBasicMaterial color="#0A2540" toneMapped={false} />
          </mesh>
          {/* Rotary Dial */}
          <mesh position={[0.015, 0.04, 0.02]} rotation={[-0.2, 0.2, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.008, 12]} />
            <primitive object={blackMetalMaterial} />
          </mesh>
        </group>

        {/* Solder Wire Reel & Flux Pen on Bench */}
        <group position={[0.2, 0.875, 1.0]}>
          <mesh position={[0, 0.035, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.04, 0.07, 16]} />
            <meshStandardMaterial color="#0284C7" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.035, 0]}>
            <cylinderGeometry args={[0.041, 0.041, 0.045, 16]} />
            <primitive object={chromeMaterial} />
          </mesh>
          {/* Flux Pen */}
          <mesh position={[0.08, 0.008, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.007, 0.007, 0.14, 8]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.3} />
          </mesh>
        </group>

        {/* 2 Articulated Fume Extractor Arms over station pairs */}
        {[-1.0, 1.0].map((fz, fIdx) => (
          <group key={`fume-extractor-${fIdx}`} position={[-0.28, 0.875, fz]}>
            {/* Filter Box on wall/bench */}
            <mesh position={[0, 0.06, 0]} castShadow>
              <boxGeometry args={[0.16, 0.12, 0.16]} />
              <meshStandardMaterial color="#475569" roughness={0.5} />
            </mesh>
            {/* Segmented Articulated Arm */}
            <mesh position={[0.1, 0.28, 0]} rotation={[0, 0, -0.45]}>
              <cylinderGeometry args={[0.028, 0.028, 0.55, 10]} />
              <primitive object={blackMetalMaterial} />
            </mesh>
            <mesh position={[0.22, 0.52, 0]}>
              <sphereGeometry args={[0.04, 8, 8]} />
              <primitive object={blackMetalMaterial} />
            </mesh>
            <mesh position={[0.16, 0.7, 0]} rotation={[0, 0, 0.55]}>
              <cylinderGeometry args={[0.024, 0.024, 0.42, 10]} />
              <primitive object={blackMetalMaterial} />
            </mesh>
            {/* Wide Funnel Extraction Hood */}
            <mesh position={[0.04, 0.85, 0]} rotation={[0, 0, 1.3]}>
              <coneGeometry args={[0.14, 0.18, 14, 1, true]} />
              <meshStandardMaterial
                color="#E2E8F0"
                transparent
                opacity={0.65}
                roughness={0.1}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* =========================================================================
          4. ELECTRONICS STORAGE SHELVING UNIT (West Wall, Z = 9.7m)
         ========================================================================= */}
      {/* Wall Sign: "ELECTRONICS ZONE" (Auto-fit, toneMapped=false) */}
      <mesh position={[0.14, 2.9, 9.7]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.2, 0.55]} />
        <meshBasicMaterial map={signElectronics} toneMapped={false} />
      </mesh>
    </group>
  );
}
