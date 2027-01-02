/** Beaker, capillary tube with its column, pointer, and the travelling microscope on its pillar. 1 cm = 0.22 world units, heights about the free surface exaggerated only by that. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../three/Studio.jsx';
import { Box, Cyl, Rule } from '../station/bench3d.jsx';
import { UPRIGHT } from '../station/orient.js';
import { LIQUIDS } from './physics.js';

const CM = 0.2;

export function makeCapillaryBench(kit) {
  const { useStore } = kit.station ?? kit;
  return function CapillaryBench() {
    const column = useRef(); const scope = useRef(); const meniscus = useRef();
    const liquid = useStore((s) => kit.liquidNow(s));
    const colour = LIQUIDS[liquid].colour;
    const SURF = 0.5;                                                       // world height of the free surface
    useFrame(() => {
      const s = useStore.getState(); const h = s.h * CM * 1.0;
      column.current.scale.y = Math.max(0.001, Math.abs(h)); column.current.position.y = SURF + h / 2; column.current.visible = s.h > 0;
      meniscus.current.position.y = SURF + h;
      scope.current.position.y = SURF + (kit.z(s) - s.hidden.surface) * CM;
    });
    return (
      <>
        <Studio benchRadius={2.2} />
        <mesh position={[0, SURF / 2, 0]}><cylinderGeometry args={[0.34, 0.34, SURF, 40]} /><meshPhysicalMaterial color={colour} transparent opacity={0.55} roughness={0.15} depthWrite={false} /></mesh>
        <mesh position={[0, SURF * 0.7, 0]}><cylinderGeometry args={[0.36, 0.36, SURF * 1.5, 40, 1, true]} /><meshPhysicalMaterial color="#e2e8f0" transparent opacity={0.14} roughness={0.03} side={2} depthWrite={false} /></mesh>
        <mesh position={[0, 1.15, 0]}><cylinderGeometry args={[0.035, 0.035, 1.9, 20, 1, true]} /><meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.25} roughness={0.02} side={2} depthWrite={false} /></mesh>
        <mesh ref={column} position={[0, SURF, 0]}><cylinderGeometry args={[0.022, 0.022, 1, 16]} /><meshStandardMaterial color={colour} /></mesh>
        <mesh ref={meniscus}><torusGeometry args={[0.022, 0.006, 8, 24]} /><meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={0.4} /></mesh>
        <Box size={[0.012, 0.9, 0.012]} position={[0.2, SURF + 0.45, 0]} colour="#cbd5e1" metal={0.9} />
        <Cyl r={0.045} h={2.15} position={[-0.6, 1.07, -0.25]} colour="#334155" />
        <Box size={[0.6, 0.06, 0.06]} position={[-0.32, 2.1, -0.18]} colour="#334155" />
        <group position={[0.62, 0, 0.1]}>
          <Box size={[0.07, 1.9, 0.07]} position={[0.06, 0.95, -0.05]} colour="#475569" metal={0.6} />
          <group position={[-0.01, 1.0, 0.03]} rotation={UPRIGHT}><Rule length={1.8} units={9} major={1} minor={0.2} width={0.07} thickness={0.01} /></group>
          <group ref={scope}>
            <group position={[-0.17, 0, 0]} rotation={[0, 0, Math.PI / 2]}><Cyl r={0.055} h={0.32} colour="#111827" metal={0.7} /></group>
            <Box size={[0.16, 0.12, 0.14]} position={[0.03, 0, 0]} colour="#1f2937" metal={0.5} />
          </group>
        </group>
        <Box size={[1.4, 0.06, 0.8]} position={[0.05, 0.0, 0]} colour="#3a4150" />
      </>
    );
  };
}
