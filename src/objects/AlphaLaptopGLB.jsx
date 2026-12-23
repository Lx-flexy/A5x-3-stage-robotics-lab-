import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { laptopRegistry } from './laptopRegistry';

const MACBOOK_GLB_URL = '/models/macbook_pro.glb';

function AlphaLaptopGLBInner({
  id = 'alpha-teacher-macbook',
  position = [0.45, 0.74, 0.02],
  rotation = [0, 0, 0],
  scale = 1.0,
}) {
  const { scene } = useGLTF(MACBOOK_GLB_URL);
  const groupRef = useRef();

  const clonedScene = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = false;
        child.receiveShadow = true;
      }
    });
    return clone;
  }, [scene]);

  useEffect(() => {
    const grp = groupRef.current;
    if (!grp) return;

    grp.updateWorldMatrix(true, false);
    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    const worldEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    grp.getWorldPosition(worldPos);
    grp.getWorldQuaternion(worldQuat);
    worldEuler.setFromQuaternion(worldQuat, 'YXZ');

    const lidNode = clonedScene.getObjectByName('Lid_6');
    const tmpVec = new THREE.Vector3();
    const parentQuat = new THREE.Quaternion();
    const parentEuler = new THREE.Euler(0, 0, 0, 'YXZ');

    laptopRegistry.register(id, {
      label: 'MacBook Pro',
      origX: worldPos.x,
      origY: worldPos.y,
      origZ: worldPos.z,
      origRotY: worldEuler.y,
      radius: 0.28,
      setLid: (progress) => {
        if (lidNode) {
          // 1 = open (-0.35 rad), 0 = closed (+1.55 rad)
          lidNode.rotation.order = 'XYZ';
          lidNode.rotation.x = THREE.MathUtils.lerp(1.55, -0.35, progress);
        }
      },
      applyWorldTransform: (wx, wy, wz, wRotY) => {
        if (!groupRef.current) return;
        const parent = groupRef.current.parent;
        if (parent) {
          parent.updateWorldMatrix(true, false);
          tmpVec.set(wx, wy, wz);
          parent.worldToLocal(tmpVec);
          groupRef.current.position.copy(tmpVec);

          parent.getWorldQuaternion(parentQuat);
          parentEuler.setFromQuaternion(parentQuat, 'YXZ');
          groupRef.current.rotation.set(0, wRotY - parentEuler.y, 0);
        } else {
          groupRef.current.position.set(wx, wy, wz);
          groupRef.current.rotation.set(0, wRotY, 0);
        }
      },
    });

    return () => laptopRegistry.unregister(id);
  }, [id, clonedScene, position[0], position[1], position[2]]);

  return (
    <group ref={groupRef} position={position} rotation={rotation} scale={scale}>
      <primitive object={clonedScene} />
    </group>
  );
}

export const AlphaLaptopGLB = React.memo(function AlphaLaptopGLB(props) {
  return (
    <Suspense fallback={null}>
      <AlphaLaptopGLBInner {...props} />
    </Suspense>
  );
});

useGLTF.preload(MACBOOK_GLB_URL);
