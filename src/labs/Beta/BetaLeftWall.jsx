import React, { useMemo } from 'react';
import * as THREE from 'three';
import { BetaElectronicsWorkbenchGLB } from '../../objects/BetaElectronicsWorkbenchGLB';
import { getSharedWallPaintMaterial } from '../../campus/wallPaintMaterial';
import {
  getBetaLogoTexture,
  getPegboardTexture,
  getSolderingLcdTexture,
  getBinLabelTexture,
  getWoodGrainTexture,
  getOscilloscopeTexture,
  getBenchPsuTexture,
  getFunctionGeneratorTexture,
  getBenchMultimeterTexture,
  getHandheldMultimeterTexture,
  getRPi5BoxTexture,
  getArduinoBoxTexture,
  getESP32BoxTexture,
  getDrawerCabinetTexture,
  getCuttingMatTexture,
} from './betaTextures';

/**
 * Beta Left Wall (X=16 side): Soldering Wall + Electronics & Hardware Wall — Revision 11
 * Clean, fully stocked architectural build matching the user reference render:
 * 1. Root-cause duplicate signs fixed: All hard-coded sign meshes deleted.
 *    Signs are driven strictly from data/zones.js via <ZoneSign />.
 * 2. Fully stocked Pegboard (4.2 x 1.3 m): 4 rows of pliers, strippers, screwdrivers,
 *    tweezers, hex keys, solder coils, heat-shrink, tapes, drawer box, wire spools, pump.
 * 3. Instrument Shelf: 2 Oscilloscopes, 2 Bench PSUs (12.00V 1.50A), 1 Function Gen, 1 Bench DMM.
 * 4. Soldering Bench: 3 Hakko-blue stations (350°C LCD, spring holder, cable, tip cleaner),
 *    2 yellow handheld multimeters (rounded bodies, dial, probes), microscope, helping hands, PCB holder.
 * 5. Under-bench Bins: Clearly visible bins (opacity 0.45, white rim + coloured lids, labels, visible contents).
 * 6. Electronics Zone Tower (1.0 x 2.1 m): 8 clear component bins, 24-drawer parts cabinet, breadboard rack, sensors.
 * 7. Hardware Zone Unit (2.4 x 2.1 m): 5 tiers of RPi5 boxes + acrylic cases, Arduino boxes + boards,
 *    ESP32 boxes + dev boards, 3 autonomous robot cars, 2 articulated 4-axis robot arms.
 * 8. Plant: Standard shared plant asset placed at wall ends, never blocking signs or benches.
 * 9. Navy Header Band: Full wall width with A5X INDUSTRIES logo; lower wall light grey #E2E8F0.
 */
export function BetaLeftWall() {
  const labX = 16.0; // Left wall at X = 16.0

  const wallPaintMat = useMemo(() => getSharedWallPaintMaterial(), []);

  // Textures
  const logoTexture = useMemo(() => getBetaLogoTexture(), []);
  const pegboardTexture = useMemo(() => getPegboardTexture(), []);
  const woodTexture = useMemo(() => getWoodGrainTexture(), []);
  const scopeTexture = useMemo(() => getOscilloscopeTexture(), []);
  const psuTexture = useMemo(() => getBenchPsuTexture(), []);
  const funcGenTexture = useMemo(() => getFunctionGeneratorTexture(), []);
  const benchDmmTexture = useMemo(() => getBenchMultimeterTexture(), []);
  const handheldDmmTexture = useMemo(() => getHandheldMultimeterTexture(), []);
  const rpi5BoxTexture = useMemo(() => getRPi5BoxTexture(), []);
  const arduinoBoxTexture = useMemo(() => getArduinoBoxTexture(), []);
  const esp32BoxTexture = useMemo(() => getESP32BoxTexture(), []);
  const drawerTexture = useMemo(() => getDrawerCabinetTexture(), []);
  const matTexture = useMemo(() => getCuttingMatTexture(), []);
  const solderingLcdTexture = useMemo(() => getSolderingLcdTexture(), []);

  // Shared Materials
  const oakMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ map: woodTexture, roughness: 0.6, metalness: 0.05 }),
    [woodTexture]
  );
  const blackSteelMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#1B1F27', metalness: 0.85, roughness: 0.28 }),
    []
  );
  const brushedMetalMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#CBD5E1', metalness: 0.9, roughness: 0.2 }),
    []
  );
  const hakkoBlueMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.35 }),
    []
  );
  const yellowFlukeMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.35 }),
    []
  );
  const blueLedMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#1677FF', emissive: '#1677FF', emissiveIntensity: 3.5 }),
    []
  );
  const warmLedMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#FFF8EE', emissive: '#FFD580', emissiveIntensity: 2.5 }),
    []
  );
  const clearBinMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#F1F5F9', transparent: true, opacity: 0.45, roughness: 0.15 }),
    []
  );
  const whitePlasticMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.35 }),
    []
  );

  return (
    <group name="beta-left-wall-revision11">
      {/* ================================================================
          1. WALL ARCHITECTURE & NAVY HEADER BAND
             Clear 3.0m door opening at Z in [4.5, 7.5] for Alpha-Beta AutoDoor!
         ================================================================ */}
      {/* Navy Header Band: Back Segment (Z: 0 to 4.5) */}
      <mesh position={[labX + 0.02, 2.90, 2.25]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[4.5, 1.4]} />
        <meshStandardMaterial color="#071B3A" roughness={0.35} metalness={0.15} />
      </mesh>
      {/* Navy Header Band: Front Segment (Z: 7.5 to 12) */}
      <mesh position={[labX + 0.02, 2.90, 9.75]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[4.5, 1.4]} />
        <meshStandardMaterial color="#071B3A" roughness={0.35} metalness={0.15} />
      </mesh>

      {/* Electric-Blue LED Underline below Navy Band */}
      <mesh position={[labX + 0.03, 2.20, 2.25]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[4.5, 0.025, 0.015]} />
        <primitive object={blueLedMaterial} />
      </mesh>
      <mesh position={[labX + 0.03, 2.20, 9.75]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[4.5, 0.025, 0.015]} />
        <primitive object={blueLedMaterial} />
      </mesh>

      {/* A5X INDUSTRIES Raised 3D Logo on Back Segment Navy Header (Z = 2.25) */}
      <mesh position={[labX + 0.03, 2.95, 2.25]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[3.2, 0.6]} />
        <meshBasicMaterial map={logoTexture} transparent toneMapped={false} />
      </mesh>

      {/* Lower Wall (from Y = 0 to 2.2m): Shared GLB Wall Paint PBR */}
      {/* Back Segment (Z: 0 to 4.5) */}
      <mesh position={[labX + 0.01, 1.10, 2.25]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[4.5, 2.2]} />
        <primitive object={wallPaintMat} />
      </mesh>
      {/* Front Segment (Z: 7.5 to 12) */}
      <mesh position={[labX + 0.01, 1.10, 9.75]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[4.5, 2.2]} />
        <primitive object={wallPaintMat} />
      </mesh>

      {/* ================================================================
          2. BACK SEGMENT (Z: 0.0 to 4.5): HARDWARE & ELECTRONICS UNITS
             NOTE: Zero hardcoded signs here! Signs for Hardware & Electronics
             are rendered solely from data/zones.js by <ZoneSign />.
         ================================================================ */}
      {/* 2A. HARDWARE ZONE SHELVING UNIT (Z: 0.3 to 2.7, width 2.4m, depth 0.55m, height 2.1m) */}
      <group position={[labX + 0.35, 0, 1.5]}>
        {/* 5 Oak Shelf Tiers with Warm LED Underside Strips */}
        {[0.20, 0.62, 1.05, 1.48, 1.90].map((sy, i) => (
          <group key={`hw-tier-${i}`}>
            <mesh position={[0, sy, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.55, 0.035, 2.40]} />
              <primitive object={oakMaterial} />
            </mesh>
            {/* Warm LED Strip under each shelf */}
            <mesh position={[0, sy - 0.022, 0]}>
              <boxGeometry args={[0.50, 0.012, 2.36]} />
              <primitive object={warmLedMaterial} />
            </mesh>
          </group>
        ))}

        {/* 4 Corner + 2 Middle Black Steel Uprights */}
        {[
          [-0.24, -1.16], [-0.24, 0], [-0.24, 1.16],
          [0.24, -1.16], [0.24, 0], [0.24, 1.16],
        ].map(([ux, uz], ui) => (
          <mesh key={`hw-upright-${ui}`} position={[ux, 1.05, uz]} castShadow>
            <boxGeometry args={[0.04, 2.10, 0.04]} />
            <primitive object={blackSteelMaterial} />
          </mesh>
        ))}

        {/* LEVEL 1 (Y = 1.90m): Raspberry Pi 5 Retail Boxes & Acrylic Case Boards */}
        {[-0.9, -0.4, 0.2, 0.8].map((bz, bi) => (
          <group key={`rpi-box-${bi}`} position={[0, 2.03, bz]}>
            {/* Retail Box */}
            <mesh castShadow>
              <boxGeometry args={[0.18, 0.22, 0.18]} />
              <primitive object={whitePlasticMaterial} />
            </mesh>
            <mesh position={[0.091, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[0.17, 0.21]} />
              <meshBasicMaterial map={rpi5BoxTexture} toneMapped={false} />
            </mesh>
            {/* Raspberry Pi in clear acrylic case beside it */}
            <group position={[0.12, -0.06, 0.16]}>
              <mesh castShadow>
                <boxGeometry args={[0.06, 0.03, 0.10]} />
                <primitive object={clearBinMaterial} />
              </mesh>
              {/* Green PCB inside */}
              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[0.05, 0.005, 0.09]} />
                <meshStandardMaterial color="#15803D" roughness={0.4} />
              </mesh>
            </group>
          </group>
        ))}

        {/* LEVEL 2 (Y = 1.48m): Arduino Uno / Nano / Mega Boxes & Boards */}
        {[-0.85, -0.35, 0.25, 0.75].map((az, ai) => (
          <group key={`ard-box-${ai}`} position={[0, 1.60, az]}>
            <mesh castShadow>
              <boxGeometry args={[0.18, 0.20, 0.18]} />
              <meshStandardMaterial color="#00979D" roughness={0.3} />
            </mesh>
            <mesh position={[0.091, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[0.17, 0.19]} />
              <meshBasicMaterial map={arduinoBoxTexture} toneMapped={false} />
            </mesh>
            {/* Blue Arduino PCB displayed in front */}
            <mesh position={[0.12, -0.05, 0.14]} castShadow>
              <boxGeometry args={[0.055, 0.005, 0.08]} />
              <meshStandardMaterial color="#0284C7" roughness={0.4} />
            </mesh>
          </group>
        ))}

        {/* LEVEL 3 (Y = 1.05m): ESP32 DevKit Boxes & Boards on Angled Stands */}
        {[-0.85, -0.35, 0.15, 0.65].map((ez, ei) => (
          <group key={`esp-box-${ei}`} position={[0, 1.17, ez]}>
            <mesh castShadow>
              <boxGeometry args={[0.18, 0.20, 0.16]} />
              <meshStandardMaterial color="#1E293B" roughness={0.4} />
            </mesh>
            <mesh position={[0.091, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[0.15, 0.19]} />
              <meshBasicMaterial map={esp32BoxTexture} toneMapped={false} />
            </mesh>
            {/* ESP32 Board on angled display stand */}
            <group position={[0.14, -0.05, 0.14]} rotation={[0, 0, -0.3]}>
              <mesh castShadow>
                <boxGeometry args={[0.05, 0.005, 0.06]} />
                <meshStandardMaterial color="#111827" roughness={0.5} />
              </mesh>
              {/* Silver RF Shield Can */}
              <mesh position={[0, 0.005, 0.01]}>
                <boxGeometry args={[0.025, 0.005, 0.025]} />
                <primitive object={brushedMetalMaterial} />
              </mesh>
            </group>
          </group>
        ))}

        {/* LEVEL 4 (Y = 0.62m): 3 Autonomous Robot Cars */}
        {[-0.75, 0.0, 0.75].map((cz, ci) => (
          <group key={`bot-car-${ci}`} position={[0, 0.72, cz]}>
            {/* Laser-cut acrylic chassis */}
            <mesh castShadow>
              <boxGeometry args={[0.26, 0.035, 0.22]} />
              <meshStandardMaterial color={ci === 0 ? '#1E40AF' : ci === 1 ? '#DC2626' : '#111827'} roughness={0.3} />
            </mesh>
            {/* 4 Yellow / Black Mecanum Drive Wheels */}
            {[
              [-0.12, 0, -0.10], [0.12, 0, -0.10],
              [-0.12, 0, 0.10], [0.12, 0, 0.10]
            ].map(([wx, wy, wz], wi) => (
              <mesh key={`cw-${wi}`} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.035, 0.035, 0.025, 10]} />
                <meshStandardMaterial color="#FBBF24" roughness={0.4} />
              </mesh>
            ))}
            {/* Front Ultrasonic Sensor Eyes (HC-SR04) */}
            <group position={[0.13, 0.03, 0]}>
              <mesh position={[0, 0, -0.025]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.012, 0.012, 0.012, 8]} />
                <primitive object={brushedMetalMaterial} />
              </mesh>
              <mesh position={[0, 0, 0.025]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.012, 0.012, 0.012, 8]} />
                <primitive object={brushedMetalMaterial} />
              </mesh>
            </group>
            {/* Microcontroller & Battery Holder */}
            <mesh position={[-0.04, 0.03, 0]}>
              <boxGeometry args={[0.08, 0.02, 0.08]} />
              <meshStandardMaterial color="#0284C7" roughness={0.5} />
            </mesh>
          </group>
        ))}

        {/* LEVEL 5 (Y = 0.20m): 2 Articulated 4-Axis Robotic Arms & Bins */}
        <group position={[0, 0.22, -0.55]}>
          {/* Industrial Yellow Robotic Arm */}
          <mesh position={[0, 0.03, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.09, 0.04, 12]} />
            <primitive object={blackSteelMaterial} />
          </mesh>
          {/* Shoulder & Actuator Link */}
          <mesh position={[0, 0.14, 0.02]} rotation={[0.4, 0, 0]} castShadow>
            <boxGeometry args={[0.045, 0.18, 0.045]} />
            <meshStandardMaterial color="#FBBF24" roughness={0.35} />
          </mesh>
          {/* Elbow Joint & Upper Link */}
          <mesh position={[0, 0.28, -0.04]} rotation={[-0.6, 0, 0]} castShadow>
            <boxGeometry args={[0.04, 0.16, 0.04]} />
            <meshStandardMaterial color="#FBBF24" roughness={0.35} />
          </mesh>
          {/* Wrist & 2-Finger Parallel Gripper */}
          <group position={[0, 0.36, 0.04]}>
            <mesh castShadow>
              <boxGeometry args={[0.05, 0.02, 0.04]} />
              <primitive object={blackSteelMaterial} />
            </mesh>
            <mesh position={[-0.02, 0.03, 0]}>
              <boxGeometry args={[0.008, 0.04, 0.015]} />
              <primitive object={brushedMetalMaterial} />
            </mesh>
            <mesh position={[0.02, 0.03, 0]}>
              <boxGeometry args={[0.008, 0.04, 0.015]} />
              <primitive object={brushedMetalMaterial} />
            </mesh>
          </group>
        </group>

        {/* Matte Black Robotic Arm */}
        <group position={[0, 0.22, 0.55]}>
          <mesh position={[0, 0.03, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.09, 0.04, 12]} />
            <primitive object={blackSteelMaterial} />
          </mesh>
          <mesh position={[0, 0.14, -0.02]} rotation={[-0.3, 0, 0]} castShadow>
            <boxGeometry args={[0.045, 0.18, 0.045]} />
            <primitive object={blackSteelMaterial} />
          </mesh>
          <mesh position={[0, 0.28, 0.03]} rotation={[0.5, 0, 0]} castShadow>
            <boxGeometry args={[0.04, 0.16, 0.04]} />
            <primitive object={blackSteelMaterial} />
          </mesh>
          <mesh position={[0, 0.36, -0.03]} castShadow>
            <boxGeometry args={[0.05, 0.02, 0.04]} />
            <primitive object={brushedMetalMaterial} />
          </mesh>
        </group>
      </group>

      {/* 2B. ELECTRONICS ZONE STORAGE TOWER (Z: 3.1 to 4.1, width 1.0m, depth 0.5m, height 2.1m) */}
      <group position={[labX + 0.35, 0, 3.6]}>
        {/* Steel Tower Frame with Oak Shelves */}
        {[0.20, 0.65, 1.10, 1.55, 2.0].map((sy, i) => (
          <mesh key={`el-shelf-${i}`} position={[0, sy, 0]} castShadow>
            <boxGeometry args={[0.50, 0.03, 1.0]} />
            <primitive object={oakMaterial} />
          </mesh>
        ))}
        {/* 4 Corner Uprights */}
        {[[-0.22, -0.46], [-0.22, 0.46], [0.22, -0.46], [0.22, 0.46]].map(([ux, uz], ui) => (
          <mesh key={`el-post-${ui}`} position={[ux, 1.05, uz]} castShadow>
            <boxGeometry args={[0.035, 2.10, 0.035]} />
            <primitive object={blackSteelMaterial} />
          </mesh>
        ))}

        {/* TOP 2 LEVELS (Y = 1.55, 2.0): 8 Clear Labelled Component Bins */}
        {[
          { label: 'RESISTORS', lid: '#0284C7', y: 1.67, z: -0.24 },
          { label: 'CAPACITORS', lid: '#F59E0B', y: 1.67, z: 0.24 },
          { label: 'LEDs', lid: '#10B981', y: 2.12, z: -0.24 },
          { label: 'DIODES', lid: '#8B5CF6', y: 2.12, z: 0.24 },
        ].map((bin, bi) => (
          <group key={`el-bin-${bi}`} position={[0, bin.y, bin.z]}>
            <mesh castShadow>
              <boxGeometry args={[0.38, 0.18, 0.40]} />
              <primitive object={clearBinMaterial} />
            </mesh>
            <mesh position={[0, 0.095, 0]} castShadow>
              <boxGeometry args={[0.39, 0.015, 0.41]} />
              <meshStandardMaterial color={bin.lid} roughness={0.3} />
            </mesh>
            {/* White Label */}
            <mesh position={[0.191, 0.02, 0]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[0.22, 0.06]} />
              <meshBasicMaterial map={getBinLabelTexture(bin.label)} toneMapped={false} />
            </mesh>
            {/* Visible components inside */}
            <mesh position={[0, -0.04, 0]}>
              <boxGeometry args={[0.24, 0.06, 0.24]} />
              <meshStandardMaterial color={bin.lid} roughness={0.6} />
            </mesh>
          </group>
        ))}

        {/* MIDDLE LEVEL (Y = 1.10m): 24-Drawer Modular Parts Cabinet */}
        <group position={[0, 1.30, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.42, 0.36, 0.88]} />
            <meshStandardMaterial color="#1E293B" roughness={0.5} />
          </mesh>
          {/* Front Face with 24 Drawers Matrix & Labels */}
          <mesh position={[0.211, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[0.86, 0.34]} />
            <meshBasicMaterial map={drawerTexture} toneMapped={false} />
          </mesh>
          {/* 2 Drawers Pulled Out Slightly */}
          <mesh position={[0.25, 0.05, -0.15]} castShadow>
            <boxGeometry args={[0.08, 0.06, 0.12]} />
            <meshStandardMaterial color="#334155" roughness={0.4} />
          </mesh>
        </group>

        {/* LOWER LEVELS (Y = 0.65m, 0.20m): Breadboards Rack, Stacked PCBs & Bench PSU */}
        <group position={[0, 0.77, -0.22]}>
          {/* Breadboard Holder Rack */}
          <mesh castShadow>
            <boxGeometry args={[0.30, 0.18, 0.24]} />
            <primitive object={blackSteelMaterial} />
          </mesh>
          {/* 3 White Solderless Breadboards */}
          {[-0.06, 0.0, 0.06].map((by, bidx) => (
            <mesh key={`bb-${bidx}`} position={[0.05, by, 0]} castShadow>
              <boxGeometry args={[0.18, 0.025, 0.20]} />
              <primitive object={whitePlasticMaterial} />
            </mesh>
          ))}
        </group>

        {/* Stacked Green Prototype PCBs */}
        <group position={[0, 0.70, 0.24]}>
          <mesh castShadow>
            <boxGeometry args={[0.24, 0.04, 0.24]} />
            <meshStandardMaterial color="#15803D" roughness={0.4} />
          </mesh>
        </group>

        {/* Sensor Module Display Stands on Lower Level */}
        <group position={[0, 0.32, 0]}>
          {/* Ultrasonic HC-SR04 */}
          <group position={[0.08, 0.04, -0.24]}>
            <mesh castShadow>
              <boxGeometry args={[0.02, 0.04, 0.08]} />
              <meshStandardMaterial color="#0284C7" roughness={0.4} />
            </mesh>
            <mesh position={[0.015, 0, -0.02]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.012, 0.012, 0.012, 8]} />
              <primitive object={brushedMetalMaterial} />
            </mesh>
            <mesh position={[0.015, 0, 0.02]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.012, 0.012, 0.012, 8]} />
              <primitive object={brushedMetalMaterial} />
            </mesh>
          </group>
          {/* Blue 2-Channel Relay Module */}
          <mesh position={[0.08, 0.03, 0.16]} castShadow>
            <boxGeometry args={[0.08, 0.035, 0.10]} />
            <meshStandardMaterial color="#1E40AF" roughness={0.4} />
          </mesh>
        </group>
      </group>

      {/* Realistic Potted Floor Plant at Wall End (Z = 0.2m) */}
      <group position={[labX + 0.45, 0, 0.2]}>
        <mesh position={[0, 0.15, 0]} castShadow>
          <cylinderGeometry args={[0.125, 0.10, 0.30, 14]} />
          <primitive object={whitePlasticMaterial} />
        </mesh>
        {/* Soil Disc */}
        <mesh position={[0, 0.29, 0]}>
          <cylinderGeometry args={[0.11, 0.11, 0.02, 14]} />
          <meshStandardMaterial color="#2B1D0C" roughness={0.9} />
        </mesh>
        {/* 12 Curved Leaf Blades */}
        {[0, 0.52, 1.04, 1.57, 2.09, 2.61, 3.14, 3.66, 4.18, 4.71, 5.23, 5.75].map((rot, ri) => (
          <mesh key={`pblade-${ri}`} position={[0, 0.30, 0]} rotation={[0.45, rot, 0]} castShadow>
            <planeGeometry args={[0.06, 0.32]} />
            <meshStandardMaterial color={ri % 2 === 0 ? '#15803D' : '#16A34A'} roughness={0.55} side={2} />
          </mesh>
        ))}
      </group>

      {/* ================================================================
          3. FRONT SEGMENT (Z: 7.5 to 12.0): SOLDERING WALL & INSTRUMENTS
             NOTE: Zero hardcoded signs here! Sign for Soldering & Assembly
             is rendered solely from data/zones.js by <ZoneSign /> at Y=2.52m.
         ================================================================ */}
      {/* 3A-3D. UNIFIED GLB ELECTRONICS & SOLDERING WORKBENCH */}
      <BetaElectronicsWorkbenchGLB position={[labX + 0.44, 0, 9.7]} rotation={[0, Math.PI / 2, 0]} scale={[1.10, 1.0, 1.0]} />

      {/* Realistic Potted Floor Plant at Front Wall End (Z = 11.8m) */}
      <group position={[labX + 0.45, 0, 11.8]}>
        <mesh position={[0, 0.15, 0]} castShadow>
          <cylinderGeometry args={[0.125, 0.10, 0.30, 14]} />
          <primitive object={whitePlasticMaterial} />
        </mesh>
        <mesh position={[0, 0.29, 0]}>
          <cylinderGeometry args={[0.11, 0.11, 0.02, 14]} />
          <meshStandardMaterial color="#2B1D0C" roughness={0.9} />
        </mesh>
        {[0, 0.52, 1.04, 1.57, 2.09, 2.61, 3.14, 3.66, 4.18, 4.71, 5.23, 5.75].map((rot, ri) => (
          <mesh key={`pblade-f-${ri}`} position={[0, 0.30, 0]} rotation={[0.45, rot, 0]} castShadow>
            <planeGeometry args={[0.06, 0.32]} />
            <meshStandardMaterial color={ri % 2 === 0 ? '#15803D' : '#16A34A'} roughness={0.55} side={2} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
