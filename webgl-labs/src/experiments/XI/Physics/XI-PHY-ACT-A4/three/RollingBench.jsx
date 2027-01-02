/** The roller on its plane, the thread, the pulley and the pan. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Pulley, Rope, WeightStack } from '../../../../../shared/station/bench3d.jsx';
import { useRolling } from '../engine/useRolling.js';
import { SURFACES, panGrams, tiltOf } from '../engine/rolling.js';

const SCALE = 2; const TOP = 0.9; const START = -0.55; const END = 0.74; const R = 0.08;
const bx = () => START + useRolling.getState().x * SCALE;
const pulleyY = () => TOP + R + (useRolling.getState().pulleyH / 100) * SCALE;
const panY = () => 0.76 - useRolling.getState().x * SCALE * 0.42;

function Roller() {
  const g = useRef(); const body = useRef(); const slabs = useRef([]);
  useFrame(() => {
    const s = useRolling.getState();
    g.current.position.set(bx(), TOP, 0);
    body.current.rotation.z = s.mode === 'rolls' ? -(s.x * SCALE) / R : 0;
    slabs.current.forEach((m, i) => { if (m) m.visible = i < s.loads; });
  });
  return (
    <group ref={g}>
      <group ref={body} position={[0, R, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[R, R, 0.22, 40]} /><meshStandardMaterial color="#b9c0cb" metalness={0.92} roughness={0.28} /></mesh>
        <Box size={[0.012, R * 1.7, 0.012]} position={[0, 0, 0.115]} colour="#334155" />
      </group>
      {Array.from({ length: 4 }, (_, i) => (
        <mesh key={i} ref={(m) => { slabs.current[i] = m; }} visible={false} position={[0, 2 * R + 0.02 + i * 0.038, 0]} castShadow>
          <boxGeometry args={[0.1, 0.032, 0.16]} /><meshStandardMaterial color="#8a93a3" metalness={0.75} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}
function Plane() {
  const g = useRef(); const mat = useRef();
  useFrame(() => { const s = useRolling.getState(); g.current.rotation.z = -tiltOf(s) * 8; mat.current.color.set(SURFACES[s.surface].colour); });
  return (
    <group ref={g}>
      <mesh position={[-0.03, TOP - 0.035, 0]} castShadow receiveShadow><boxGeometry args={[1.5, 0.07, 0.42]} /><meshStandardMaterial ref={mat} roughness={0.45} metalness={0.15} /></mesh>
      <Roller />
    </group>
  );
}
function PulleyAt() {
  const g = useRef();
  useFrame(() => { g.current.position.y = pulleyY() - 0.07; });
  return <group ref={g}><Pulley position={[0, 0, 0]} r={0.07} turn={() => -(useRolling.getState().x * SCALE) / 0.07} /></group>;
}
export function RollingBench() {
  return (
    <>
      <Studio benchRadius={2.6} />
      <Box size={[0.07, TOP - 0.07, 0.36]} position={[-0.68, (TOP - 0.07) / 2, 0]} colour="#3a4150" />
      <Box size={[0.07, TOP - 0.07, 0.36]} position={[0.6, (TOP - 0.07) / 2, 0]} colour="#3a4150" />
      <Plane />
      <group position={[END, 0, 0]}><PulleyAt /></group>
      <Rope points={() => { const y = pulleyY(); return [[bx() + R * 0.4, TOP + R, 0], [END, y, 0], [END + 0.07, y - 0.07, 0], [END + 0.07, panY(), 0]]; }} />
      <WeightStack count={() => Math.min(14, Math.ceil(panGrams(useRolling.getState()) / 3))} max={14} r={0.045} disc={0.012} getPosition={() => [END + 0.07, panY(), 0]} />
    </>
  );
}
export default RollingBench;
