import React, { useMemo } from 'react';
import { InstancedErgonomicChairs } from '../../objects/ErgonomicChair';
import { ConferenceTableGLB } from '../../objects/ConferenceTableGLB';
import { AlphaPlantPotGLB } from '../../objects/AlphaPlantPotGLB';

/**
 * Lab Alpha Seating: 2 Long Conference Tables (left & right of center aisle)
 * with 6 black mesh office chairs on each side (24 seats total) + small center table plants.
 */
export function AlphaSeating() {
  const { tableCenters, chairs, plants } = useMemo(() => {
    const centers = [4.5, 11.5];
    const centerZ = 6.6;
    const chairList = [];
    const plantList = [];

    // 6 chairs per side along the 5.52m table (spacing 0.84m)
    const zOffsets = [-2.1, -1.26, -0.42, 0.42, 1.26, 2.1];

    centers.forEach((tx) => {
      zOffsets.forEach((dz) => {
        // Left side of table (faces +X -> rotY = -Math.PI / 2 since chair faces -Z at rotY=0)
        chairList.push({
          x: tx - 0.95,
          y: 0,
          z: centerZ + dz,
          rotY: -Math.PI / 2,
        });
        // Right side of table (faces -X -> rotY = +Math.PI / 2)
        chairList.push({
          x: tx + 0.95,
          y: 0,
          z: centerZ + dz,
          rotY: Math.PI / 2,
        });
      });

      // Two small potted plants along the center power strip of each conference table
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
    <group name="alpha-conference-seating">
      {tableCenters.map((pos, idx) => (
        <ConferenceTableGLB
          key={`alpha-conf-table-${idx}`}
          position={pos}
          rotation={[0, Math.PI / 2, 0]}
          scale={[1.15, 1.0, 1.05]}
        />
      ))}

      {plants.map((pos, idx) => (
        <AlphaPlantPotGLB
          key={`alpha-conf-plant-${idx}`}
          position={pos}
          scale={0.18}
        />
      ))}

      <InstancedErgonomicChairs chairs={chairs} />
    </group>
  );
}
