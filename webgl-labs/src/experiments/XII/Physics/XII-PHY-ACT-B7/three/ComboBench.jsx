/** An optical rail, 0.01 world unit to the cm: the holder with two lenses (a gap between them when asked), the card. The window is a long way off to the left. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Box, Cyl } from '../../../../../shared/station/bench3d.jsx';
import { SHELF } from '../engine/combo.js';

const K = 0.01; const E = 30; const S = 1.6;                    // S: how much larger than life the things on the rail are drawn
function Lens({ id, refObj }) {
  const conv = SHELF[id].mark > 0;
  return (
    <group ref={refObj}>
      {conv
        ? <mesh scale={[0.12, 1, 1]}><sphereGeometry args={[0.042, 32, 20]} /><meshStandardMaterial color="#9fd4ee" transparent opacity={0.6} roughness={0.08} emissive="#1d3a4a" /></mesh>
        : <group><mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.042, 0.042, 0.004, 32]} /><meshStandardMaterial color="#9fd4ee" transparent opacity={0.5} roughness={0.08} emissive="#1d3a4a" /></mesh><mesh rotation-y={Math.PI / 2}><torusGeometry args={[0.04, 0.008, 10, 40]} /><meshStandardMaterial color="#9fd4ee" transparent opacity={0.6} roughness={0.08} emissive="#1d3a4a" /></mesh></group>}
      <mesh rotation-y={Math.PI / 2}><torusGeometry args={[0.046, 0.003, 8, 40]} /><meshStandardMaterial color="#374151" metalness={0.6} roughness={0.4} /></mesh>
    </group>
  );
}
export function ComboBench({ useStore }) {
  const aId = useStore((s) => s.a); const bId = useStore((s) => s.b);
  const a = useRef(); const b = useRef(); const card = useRef(); const holder = useRef(); const lampA = useRef(); const lampB = useRef();
  useFrame(() => {
    const s = useStore.getState();
    const A = SHELF[s.a].def; const B = SHELF[s.b].def; const len = A.t + s.gap + B.t;
    if (a.current) a.current.position.x = (-len / 2 + A.t / 2) * K; if (b.current) b.current.position.x = (len / 2 - B.t / 2) * K + (s.mount === 'seated' ? 0 : 0);
    if (b.current) b.current.position.y = s.mount === 'seated' ? 0 : s.hidden.dec * K;
    if (card.current) card.current.position.x = (E + s.v) * K;
    if (lampA.current) lampA.current.intensity = 1.0; if (lampB.current) lampB.current.intensity = 0.7;
  });
  return (
    <>
      <color attach="background" args={['#252d3f']} />
      <ambientLight intensity={0.9} /><directionalLight ref={lampA} position={[1.5, 2.5, 2]} intensity={1} /><directionalLight ref={lampB} position={[-1, 1, 1]} intensity={0.5} />
      <mesh position={[0.65, -0.04, 0]} userData={{ scenery: true }}><boxGeometry args={[1.5, 0.03, 0.4]} /><meshStandardMaterial color="#6b4f36" roughness={0.85} /></mesh>
      <Box size={[1.3, 0.025, 0.1]} position={[0.65, -0.0125, 0]} colour="#8b95a7" metal={0.35} rough={0.45} />
      {Array.from({ length: 24 }, (_, k) => <Box key={k} size={[0.0016, 0.004, 0.02]} position={[(5 + k * 5) * K, 0.0005, 0.04]} colour="#cbd5e1" />)}
      <group ref={holder} position={[E * K, 0, 0]} scale={S}>
        <Box size={[0.03, 0.012, 0.05]} position={[0, 0.006, 0]} colour="#3a3f4a" />
        <Cyl r={0.004} h={0.055} position={[0, 0.03, 0]} colour="#9aa3b2" />
        <group position={[0, 0.095, 0]}><Lens id={aId} refObj={a} /><Lens id={bId} refObj={b} /></group>
      </group>
      <group ref={card} position={[(E + 10) * K, 0, 0]} scale={S}>
        <Box size={[0.004, 0.09, 0.12]} position={[0, 0.07, 0]} colour="#ece9e0" rough={0.95} metal={0} />
        <Box size={[0.03, 0.012, 0.05]} position={[0, 0.006, 0]} colour="#3a3f4a" />
        <Cyl r={0.004} h={0.03} position={[0, 0.02, 0]} colour="#9aa3b2" />
      </group>
      <Box size={[0.01, 0.13 * S, 0.1 * S]} position={[-0.02, 0.09 * S, 0]} colour="#8a6b3d" />
    </>
  );
}
export default ComboBench;
