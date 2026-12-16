import React, { useMemo } from 'react';
import * as THREE from 'three';
import { getAlphaLogoTexture } from './alphaTextures';
import { ErgonomicChair } from '../../objects/ErgonomicChair';
import { AlphaFrontDeskGLB } from '../../objects/AlphaFrontDeskGLB';
import { InstancedFilamentSpoolsGLB } from '../../objects/FilamentSpoolsGLB';
import { AlphaLabStorageShelfGLB } from '../../objects/AlphaLabStorageShelfGLB';
import { AlphaWhiteboardGLB } from '../../objects/AlphaWhiteboardGLB';
import { AlphaMetalWoodShelfGLB } from '../../objects/AlphaMetalWoodShelfGLB';
import { AlphaPlantPotGLB } from '../../objects/AlphaPlantPotGLB';

/**
 * Lab Alpha Feature Back Wall (Teaching Wall) - Revision 5
 * Exactly matches reference render:
 * - Navy #071B3A feature wall with diagonal electric-blue LED stripes
 * - Centered A5X INDUSTRIES logo & large whiteboard with marker tray
 * - Teacher desk with laptop and black mesh chair
 * - Flanking 5-tier black metal/oak shelving units:
 *     Left: Hardware & tools, testing gear, clear labelled bins
 *     Right: Bambu Lab A1 Mini 3D printer, filament spool rack, prototype robot arm & 4-wheel rover
 * - Potted plants in white floor pots flanking whiteboard
 */
export function AlphaBackWall() {
  const logoTexture = useMemo(() => getAlphaLogoTexture(), []);

  // Oak shelf board material
  const oakMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#D4B996',
        roughness: 0.5,
        metalness: 0.1
      }),
    []
  );

  // Black metal frame material
  const blackMetalMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#151C26',
        metalness: 0.85,
        roughness: 0.25
      }),
    []
  );

  // Blue LED emissive material
  const blueLedMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#1677FF',
        emissive: '#1677FF',
        emissiveIntensity: 3.5
      }),
    []
  );

  return (
    <group name="alpha-back-wall">
      {/* 1. Main Navy #071B3A Wall Panel (In front of architecture back wall Z=0.10) */}
      <mesh position={[8.0, 1.8, 0.12]} receiveShadow>
        <planeGeometry args={[16.0, 3.6]} />
        <meshStandardMaterial color="#071B3A" roughness={0.4} metalness={0.2} />
      </mesh>

      {/* 2. Signature Angled Diagonal Electric-Blue LED Lines */}
      {/* Left Diagonal LED Stripe */}
      <mesh position={[5.2, 1.65, 0.135]} rotation={[0, 0, 0.22]}>
        <boxGeometry args={[0.035, 3.4, 0.02]} />
        <primitive object={blueLedMaterial} />
      </mesh>
      {/* Right Diagonal LED Stripe */}
      <mesh position={[10.8, 1.65, 0.135]} rotation={[0, 0, -0.22]}>
        <boxGeometry args={[0.035, 3.4, 0.02]} />
        <primitive object={blueLedMaterial} />
      </mesh>

      {/* Top Horizontal Blue Accent LED Bar */}
      <mesh position={[8.0, 3.38, 0.135]}>
        <boxGeometry args={[5.8, 0.035, 0.02]} />
        <primitive object={blueLedMaterial} />
      </mesh>

      {/* 3. A5X INDUSTRIES Logo Centered Above Whiteboard */}
      <mesh position={[8.0, 2.95, 0.14]}>
        <planeGeometry args={[3.2, 0.8]} />
        <meshBasicMaterial map={logoTexture} transparent toneMapped={false} />
      </mesh>

      {/* 4. Whiteboard (~4.28m x 1.68m, bottom at ~0.91m, center Y = 1.75m) */}
      <AlphaWhiteboardGLB position={[8.0, 1.75, 0.16]} scale={[1.78, 1.68, 1.2]} />

      {/* 5. Teacher Desk in Front of Whiteboard (X = 8.0, Z = 1.45) */}
      <group position={[8.0, 0, 1.45]}>
        <AlphaFrontDeskGLB position={[0, 0, 0]} width={2.8} height={0.74} depth={0.72} />

        {/* Laptop with screen on */}
        <group position={[0.45, 0.74, 0.02]}>
          {/* Base */}
          <mesh castShadow>
            <boxGeometry args={[0.34, 0.012, 0.24]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.9} roughness={0.2} />
          </mesh>
          {/* Open Screen tilted back */}
          <mesh position={[0, 0.12, -0.11]} rotation={[-0.24, 0, 0]}>
            <boxGeometry args={[0.34, 0.22, 0.008]} />
            <meshStandardMaterial color="#1E293B" metalness={0.8} roughness={0.2} />
          </mesh>
          {/* Glowing display */}
          <mesh position={[0, 0.12, -0.105]} rotation={[-0.24, 0, 0]}>
            <planeGeometry args={[0.32, 0.2]} />
            <meshStandardMaterial color="#60A5FA" emissive="#60A5FA" emissiveIntensity={1.5} />
          </mesh>
        </group>

        {/* Unified Ergonomic Black Mesh Office Chair behind desk (Facing +Z towards students) */}
        <ErgonomicChair position={[0, 0, -0.55]} rotation={[0, Math.PI, 0]} />
      </group>

      {/* 6. Flanking 5-Tier Shelving Units */}
      {/* LEFT UNIT: Hardware Zone (GLB Storage Shelf at X = 2.4, Z = 0.55) */}
      <AlphaLabStorageShelfGLB position={[2.4, 0, 0.55]} rotation={[0, 0, 0]} scale={[1.5, 1.55, 1.1]} />

      {/* RIGHT UNIT: 3D Print & Prototype Display (GLB Metal-Wood Rack at X = 13.6, Z = 0.55) */}
      <group position={[13.6, 0, 0.55]}>
        <AlphaMetalWoodShelfGLB position={[0, 0, 0]} scale={[1.25, 1.25, 1.25]} />

        {/* Tier 1 (Bottom board_5 maxY=0.238): Clear storage bins */}
        {[-0.7, 0, 0.7].map((bx, bIdx) => (
          <mesh key={`rbin-bottom-${bIdx}`} position={[bx, 0.368, 0.02]} castShadow>
            <boxGeometry args={[0.42, 0.26, 0.44]} />
            <meshStandardMaterial color="#CBD5E1" transparent opacity={0.65} roughness={0.2} />
          </mesh>
        ))}

        {/* Tier 2 (board_4 maxY=0.671): Prototype Display - 4-Wheel Rover Robot */}
        <group position={[-0.6, 0.725, 0.02]}>
          <mesh castShadow>
            <boxGeometry args={[0.32, 0.06, 0.26]} />
            <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.3} />
          </mesh>
          {/* 4 Yellow Wheels */}
          {[[-0.14, -0.11], [-0.14, 0.11], [0.14, -0.11], [0.14, 0.11]].map(([wx, wz], wIdx) => (
            <mesh key={`wheel-${wIdx}`} position={[wx, -0.01, wz]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.045, 0.045, 0.03, 12]} />
              <meshStandardMaterial color="#FBBF24" roughness={0.5} />
            </mesh>
          ))}
          {/* Top Sensor Tower */}
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 0.06, 10]} />
            <meshStandardMaterial color="#0284C7" />
          </mesh>
        </group>

        {/* Tier 3 (board_3 maxY=1.019): 6-DOF Robot Arm */}
        <group position={[0.55, 1.02, 0.02]}>
          <mesh position={[0, 0.02, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.1, 0.04, 12]} />
            <primitive object={blackMetalMaterial} />
          </mesh>
          {/* Articulated Segments */}
          <mesh position={[0, 0.12, 0]} rotation={[0.2, 0, 0]}>
            <boxGeometry args={[0.04, 0.18, 0.04]} />
            <meshStandardMaterial color="#F8FAFC" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.26, 0.05]} rotation={[-0.4, 0, 0]}>
            <boxGeometry args={[0.035, 0.16, 0.035]} />
            <meshStandardMaterial color="#1677FF" metalness={0.7} roughness={0.3} />
          </mesh>
          {/* Gripper */}
          <mesh position={[0, 0.35, 0.1]}>
            <boxGeometry args={[0.06, 0.04, 0.05]} />
            <primitive object={blackMetalMaterial} />
          </mesh>
        </group>

        {/* Tier 4 (Eye Level board_2 maxY=1.468): Filament Spool Rack */}
        <group position={[0.5, 1.47, 0.02]}>
          {/* Spool Axle Bar */}
          <mesh position={[0, 0.14, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.015, 0.015, 0.8, 8]} />
            <meshStandardMaterial color="#64748B" metalness={0.9} />
          </mesh>
          {/* Coloured GLB Spools */}
          <InstancedFilamentSpoolsGLB
            spools={['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899'].map((c, i) => ({
              x: -0.32 + i * 0.13,
              y: 0.14,
              z: 0,
              color: c,
              rotY: Math.PI / 2,
              scale: 1.0,
            }))}
          />
        </group>

        {/* Top Tier Plant (board_0 maxY=2.381) */}
        <AlphaPlantPotGLB position={[0.7, 2.381, 0]} scale={0.22} />
      </group>

      {/* 7. Tall Potted Floor Plants Flanking Whiteboard */}
      {/* Left Floor Plant (X = 5.4, Z = 0.5) */}
      <AlphaPlantPotGLB position={[5.4, 0, 0.5]} rotation={[0, 0.35, 0]} scale={1.0} />

      {/* Right Floor Plant (X = 10.6, Z = 0.5) */}
      <AlphaPlantPotGLB position={[10.6, 0, 0.5]} rotation={[0, -0.35, 0]} scale={1.0} />
    </group>
  );
}
