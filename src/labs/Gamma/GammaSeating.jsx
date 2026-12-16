import React, { useMemo } from 'react';
import { InstancedErgonomicChairs } from '../../objects/ErgonomicChair';
import { ConferenceTableGLB } from '../../objects/ConferenceTableGLB';
import { AlphaPlantPotGLB } from '../../objects/AlphaPlantPotGLB';

/**
 * Gamma Student Seating: 2 Long Conference Tables (left & right of center aisle)
 * with 6 black mesh office chairs on each side (24 seats total) + small center table plants.
 */
export function GammaSeating() {
  const { tableCenters, chairs, plants } = useMemo(() => {
    const labOffsetX = 32.0;
    const centers = [labOffsetX + 4.5, labOffsetX + 11.5];
    const centerZ = 6.2;
    const chairList = [];
    const plantList = [];
    const zOffsets = [-2.1, -1.26, -0.42, 0.42, 1.26, 2.1];

    centers.forEach((tx) => {
      zOffsets.forEach((dz) => {
        chairList.push({
          x: tx - 0.95,
          y: 0,
          z: centerZ + dz,
          rotY: -Math.PI / 2,
        });
        chairList.push({
          x: tx + 0.95,
          y: 0,
          z: centerZ + dz,
          rotY: Math.PI / 2,
        });
      });

      plantList.push([tx, 0.751, centerZ - 1.35]);
      plantList.push([tx, 0.751, centerZ + 1.35]);
    });

    return {
      tableCenters: centers.map((tx) => [tx, 0, centerZ]),
      chairs: chairList,
      plants: plantList,
    };
  }, []);

  return (
    <group name="gamma-conference-seating">
      {tableCenters.map((pos, idx) => (
        <ConferenceTableGLB
          key={`gamma-conf-table-${idx}`}
          position={pos}
          rotation={[0, Math.PI / 2, 0]}
          scale={[1.15, 1.0, 1.05]}
        />
      ))}

      {plants.map((pos, idx) => (
        <AlphaPlantPotGLB
          key={`gamma-conf-plant-${idx}`}
          position={pos}
          scale={0.18}
        />
      ))}

      <InstancedErgonomicChairs chairs={chairs} />
    </group>
  );
}
