/** The jar on its base with its two bands, the falling sphere, a metre rule and a thermometer. 1 m = 2 world units; the sphere is drawn eight times over. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Rule } from '../../../../../shared/station/bench3d.jsx';
import { UPRIGHT } from '../../../../../shared/station/orient.js';
import { useStokes } from '../engine/useStokes.js';
import { BALLS, JAR_DEPTH, LIQUIDS, TUBES, lowerDepth, upperDepth } from '../engine/stokes.js';

const M = 2; const FLOOR = 0.08; const at = (depth) => FLOOR + (JAR_DEPTH - depth) * M;

export function JarBench() {
  const ball = useRef(); const upper = useRef(); const lower = useRef();
  const liquid = useStokes((s) => s.liquid); const tube = useStokes((s) => s.tube); const ballKey = useStokes((s) => s.ball);
  const R = TUBES[tube] * M; const h = JAR_DEPTH * M; const radius = (BALLS[ballKey].d / 2) * M * 8;
  useFrame(() => {
    const s = useStokes.getState();
    upper.current.position.y = at(upperDepth(s)); lower.current.position.y = at(lowerDepth(s));
    ball.current.visible = s.released;
    ball.current.position.set(s.release === 'wall' ? R - radius : 0, at(s.drop === 'floating' ? 0 : s.y), 0);
  });
  return (
    <>
      <Studio benchRadius={2.4} />
      <mesh position={[0, FLOOR + h / 2, 0]}><cylinderGeometry args={[R, R, h, 48]} /><meshPhysicalMaterial color={LIQUIDS[liquid].colour} transparent opacity={LIQUIDS[liquid].opacity} roughness={0.08} depthWrite={false} /></mesh>
      <mesh position={[0, FLOOR + h / 2 + 0.03, 0]}><cylinderGeometry args={[R + 0.012, R + 0.012, h + 0.06, 48, 1, true]} /><meshPhysicalMaterial color="#e2e8f0" transparent opacity={0.16} roughness={0.03} side={2} depthWrite={false} /></mesh>
      <mesh position={[0, FLOOR - 0.03, 0]}><cylinderGeometry args={[R + 0.06, R + 0.07, 0.06, 48]} /><meshStandardMaterial color="#334155" metalness={0.5} /></mesh>
      {[upper, lower].map((ref, i) => (
        <mesh key={i} ref={ref} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[R + 0.014, 0.008, 8, 64]} /><meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.35} /></mesh>
      ))}
      <mesh ref={ball}><sphereGeometry args={[radius, 24, 24]} /><meshStandardMaterial color={ballKey.startsWith('glass') ? '#a5f3fc' : ballKey.startsWith('nylon') ? '#f8fafc' : '#cbd5e1'} metalness={ballKey.startsWith('steel') ? 0.95 : 0.1} roughness={0.2} /></mesh>
      <group position={[-(R + 0.2), FLOOR + h / 2, 0]} rotation={UPRIGHT}><Rule length={h} units={95} major={10} minor={1} width={0.08} thickness={0.01} /></group>
      <Box size={[0.012, 1.1, 0.012]} position={[R + 0.22, 0.65, 0.04]} colour="#e2e8f0" metal={0.2} />
      <mesh position={[R + 0.22, 0.1, 0.04]}><sphereGeometry args={[0.04, 16, 16]} /><meshStandardMaterial color="#ef4444" /></mesh>
    </>
  );
}
export default JarBench;
