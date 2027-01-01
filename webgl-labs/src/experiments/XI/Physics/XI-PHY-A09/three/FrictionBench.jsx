/** The plank, the block, the thread, the pulley and the pan. World: x along the plank (1 unit ≈ 0.5 m), y up. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Pulley, Rope, WeightStack } from '../../../../../shared/station/bench3d.jsx';
import { useFriction } from '../engine/useFriction.js';
import { bubbleDiv, panGrams, tiltOf } from '../engine/friction.js';

const SCALE = 2;                                   // world units per metre
const TOP = 0.9;                                   // top of the plank
const START = -0.55; const END = 0.74;             // block start (centre) and pulley x
const dims = (face) => (face === 'narrow' ? [0.2, 0.14, 0.1] : [0.2, 0.09, 0.2]);

const blockX = () => START + useFriction.getState().x * SCALE;
const hookY = () => TOP + dims(useFriction.getState().face)[1] / 2;
const pulleyY = () => hookY() + (useFriction.getState().pulleyH / 100) * SCALE;        // where the thread leaves the top of the wheel
const panY = () => 0.76 - useFriction.getState().x * SCALE * 0.42;

function Block() {
  const g = useRef(); const slabs = useRef([]); const body = useRef();
  useFrame(() => {
    const s = useFriction.getState(); const [w, h, d] = dims(s.face);
    g.current.position.set(blockX(), TOP, 0);
    body.current.scale.set(w / 0.2, h / 0.09, d / 0.2); body.current.position.y = h / 2;
    slabs.current.forEach((m, i) => { if (m) { m.visible = i < s.loads; m.position.y = h + 0.02 + i * 0.038; } });
  });
  return (
    <group ref={g}>
      <mesh ref={body} castShadow><boxGeometry args={[0.2, 0.09, 0.2]} /><meshStandardMaterial color="#a8713b" roughness={0.7} /></mesh>
      {Array.from({ length: 5 }, (_, i) => (
        <mesh key={i} ref={(m) => { slabs.current[i] = m; }} visible={false} castShadow>
          <boxGeometry args={[0.14, 0.032, 0.09]} /><meshStandardMaterial color="#8a93a3" metalness={0.75} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

function SpiritLevel() {
  const bubble = useRef();
  useFrame(() => { bubble.current.position.x = Math.max(-0.07, Math.min(0.07, -bubbleDiv(useFriction.getState()) * 0.008)); });
  return (
    <group position={[-0.72, TOP + 0.02, -0.17]}>
      <Box size={[0.2, 0.035, 0.05]} colour="#1f7a4c" metal={0.4} />
      <mesh position={[0, 0.02, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.012, 0.012, 0.16, 16]} /><meshStandardMaterial color="#dff6e8" transparent opacity={0.45} /></mesh>
      <mesh ref={bubble} position={[0, 0.032, 0]}><sphereGeometry args={[0.011, 16, 12]} /><meshStandardMaterial color="#ffffff" emissive="#a7f3d0" emissiveIntensity={0.35} /></mesh>
    </group>
  );
}

export function FrictionBench() {
  const plank = useRef();
  useFrame(() => { plank.current.rotation.z = -tiltOf(useFriction.getState()) * 3; });
  return (
    <>
      <Studio benchRadius={2.6} />
      <group ref={plank}>
        <Box size={[1.5, 0.07, 0.42]} position={[-0.03, TOP - 0.035, 0]} colour="#7b5a34" />
        <Box size={[0.07, TOP - 0.07, 0.36]} position={[-0.68, (TOP - 0.07) / 2, 0]} colour="#3a4150" />
        <Box size={[0.07, TOP - 0.07, 0.36]} position={[0.6, (TOP - 0.07) / 2, 0]} colour="#3a4150" />
        <Block />
        <SpiritLevel />
        <group position={[END, 0, 0]}><PulleyAt /></group>
        <Rope points={() => { const x = blockX() + 0.1; const y = hookY(); const py = pulleyY(); return [[x, y, 0], [END, py, 0], [END + 0.09, py - 0.09, 0], [END + 0.09, panY(), 0]]; }} />
        <WeightStack count={() => Math.min(14, Math.ceil(panGrams(useFriction.getState()) / 10))} max={14} r={0.06} disc={0.016} getPosition={() => [END + 0.09, panY(), 0]} />
      </group>
    </>
  );
}

function PulleyAt() {
  const g = useRef();
  useFrame(() => { g.current.position.y = pulleyY() - 0.09; });
  return <group ref={g}><Pulley position={[0, 0, 0]} r={0.09} turn={() => -useFriction.getState().x * SCALE / 0.09} /></group>;
}

export default FrictionBench;
