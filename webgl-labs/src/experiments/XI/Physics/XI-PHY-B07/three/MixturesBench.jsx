/** The steam heater on the left, the calorimeter in its box on the right, and the block on its thread going from one to the other. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box } from '../../../../../shared/station/bench3d.jsx';
import { useMixtures } from '../engine/useMixtures.js';
import { TRANSFER_S } from '../engine/mixtures.js';

const HX = -0.62; const CX = 0.55; const METAL = { copper: '#c2410c', aluminium: '#d4d4d8', brass: '#ca8a04', lead: '#64748b' };
const Glass = () => <meshPhysicalMaterial color="#e2e8f0" transparent opacity={0.18} roughness={0.04} side={2} depthWrite={false} />;

export function MixturesBench() {
  const block = useRef(); const thread = useRef(); const hot = useRef(); const cold = useRef(); const water = useRef();
  const solid = useMixtures((s) => s.solid);
  useFrame(() => {
    const s = useMixtures.getState();
    const p = s.block === 'moving' ? Math.min(1, s.moved / TRANSFER_S[s.transfer]) : s.block === 'mixing' ? 1 : 0;
    const x = HX + (CX - HX) * p; const y = s.block === 'mixing' ? 0.36 : s.block === 'moving' ? 0.95 + Math.sin(Math.PI * p) * 0.35 : 0.52;
    const k = 0.07 + (s.solidMass / 200) * 0.06;
    block.current.position.set(x, y, 0); block.current.scale.set(k, k, k);
    thread.current.position.set(x, (y + 1.6) / 2, 0); thread.current.scale.y = Math.max(0.01, 1.6 - y);
    const th = (t) => 0.1 + Math.max(0, Math.min(110, t)) * 0.007;
    hot.current.scale.y = th(s.th); hot.current.position.y = 0.55 + th(s.th) / 2;
    cold.current.scale.y = th(s.twr); cold.current.position.y = 0.4 + th(s.twr) / 2;
    const h = 0.18 + (s.waterMass / 200) * 0.24; water.current.scale.y = h; water.current.position.y = 0.16 + h / 2;
  });
  return (
    <>
      <Studio benchRadius={2.6} />
      <mesh position={[HX, 0.55, 0]}><cylinderGeometry args={[0.27, 0.27, 0.85, 40, 1, true]} /><meshStandardMaterial color="#52525b" metalness={0.8} roughness={0.35} side={2} transparent opacity={0.5} /></mesh>
      <mesh position={[HX, 0.14, 0]}><cylinderGeometry args={[0.3, 0.32, 0.08, 40]} /><meshStandardMaterial color="#27272a" /></mesh>
      <mesh position={[HX, 0.25, 0]}><cylinderGeometry args={[0.26, 0.26, 0.14, 40]} /><meshStandardMaterial color="#38bdf8" transparent opacity={0.45} /></mesh>
      <mesh position={[CX, 0.3, 0]}><cylinderGeometry args={[0.3, 0.3, 0.5, 48, 1, true, Math.PI * 0.32, Math.PI * 1.36]} /><meshStandardMaterial color="#7c5a36" roughness={0.9} side={2} /></mesh>
      <mesh position={[CX, 0.09, 0]}><cylinderGeometry args={[0.31, 0.31, 0.06, 48]} /><meshStandardMaterial color="#5b4027" roughness={0.9} /></mesh>
      <mesh position={[CX, 0.46, 0]}><cylinderGeometry args={[0.22, 0.22, 0.65, 40, 1, true]} /><meshStandardMaterial color="#c2825a" metalness={0.9} roughness={0.2} side={2} transparent opacity={0.55} /></mesh>
      <mesh ref={water} position={[CX, 0.3, 0]}><cylinderGeometry args={[0.21, 0.21, 1, 40]} /><meshStandardMaterial color="#38bdf8" transparent opacity={0.5} /></mesh>
      <mesh ref={block} position={[HX, 0.5, 0]}><boxGeometry args={[1.6, 1.6, 1.6]} /><meshStandardMaterial color={METAL[solid]} metalness={0.85} roughness={0.3} /></mesh>
      <mesh ref={thread} position={[HX, 1, 0]}><cylinderGeometry args={[0.004, 0.004, 1, 6]} /><meshStandardMaterial color="#e7e5e4" /></mesh>
      {[[HX + 0.16, 0.55, hot], [CX + 0.12, 0.4, cold]].map(([x, base, ref]) => (
        <group key={x} position={[x, 0, 0.04]}>
          <mesh position={[0, base + 0.55, 0]}><cylinderGeometry args={[0.022, 0.022, 1.1, 16]} /><Glass /></mesh>
          <mesh position={[0, base, 0]}><sphereGeometry args={[0.03, 16, 16]} /><meshStandardMaterial color="#ef4444" /></mesh>
          <mesh ref={ref} position={[0, base, 0]}><cylinderGeometry args={[0.007, 0.007, 1, 8]} /><meshStandardMaterial color="#ef4444" emissive="#7f1d1d" /></mesh>
        </group>
      ))}
      <Box size={[2.1, 0.05, 0.8]} position={[-0.03, 0.03, 0]} colour="#3f3f46" />
    </>
  );
}
export default MixturesBench;
