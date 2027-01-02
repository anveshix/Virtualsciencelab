/** An optical rail, 0.0075 world unit to the cm: candle (flame flickers), convex lens or concave mirror at the 80 cm mark, card. What stands on the rail is drawn S times life size so it reads. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Box, Cyl } from '../../../../../shared/station/bench3d.jsx';
import { CARD } from '../../../../../shared/imaging/physics.js';
import { flick, amplitude } from '../engine/bench.js';

const K = 0.0075; const E = 80; const S = 1.6; const X = (cm) => (cm - 0) * K;

export function ImageBench({ useStore }) {
  const room = useStore((s) => s.room);
  const candle = useRef(); const flame = useRef(); const card = useRef(); const lensG = useRef(); const mirrorG = useRef(); const amb = useRef(); const key = useRef(); const glowL = useRef(); const holder = useRef();
  useFrame(() => {
    const s = useStore.getState(); const lens = s.element === 'lens'; const lit = s.candle === 'lit'; const dark = s.room === 'dark';
    if (candle.current) candle.current.position.x = X(E - s.u);
    if (card.current) card.current.position.x = X(lens ? E + s.v : E - s.v);
    if (card.current) card.current.position.z = lens ? 0 : 0.07 * S;
    if (lensG.current) lensG.current.visible = lens; if (mirrorG.current) mirrorG.current.visible = !lens;
    if (flame.current) { const f = lit ? (1 + flick(s.t, amplitude(s.air))) : 0.001; flame.current.scale.set(1, f, 1); flame.current.visible = lit; }
    if (glowL.current) { glowL.current.intensity = lit ? (dark ? 0.35 : 0.1) : 0; glowL.current.position.x = X(E - s.u); }
    if (amb.current) amb.current.intensity = dark ? 0.16 : 1.0; if (key.current) key.current.intensity = dark ? 0.18 : 1.1;
    const h = (s.hidden.ly + s.lensH) * K; const hc = (s.hidden.sy + s.screenH) * K;
    if (holder.current) holder.current.position.y = h * S; if (card.current) card.current.children[0].position.y = 0.05 + hc;
  });
  const lensH = 0.09;
  return (
    <>
      <color attach="background" args={[room === 'dark' ? '#06070b' : '#252d3f']} />
      <ambientLight ref={amb} intensity={1} /><directionalLight ref={key} position={[1.5, 2.5, 2]} intensity={1.1} />
      <pointLight ref={glowL} position={[X(E - 45), 0.18, 0.05]} color="#ffb14a" intensity={0.3} distance={1.2} />
      <mesh position={[X(85), -0.04, 0]} userData={{ scenery: true }}><boxGeometry args={[1.6, 0.03, 0.4]} /><meshStandardMaterial color="#6b4f36" roughness={0.85} /></mesh>
      <Box size={[1.35, 0.025, 0.1]} position={[X(85), -0.0125, 0]} colour="#8b95a7" metal={0.35} rough={0.45} />
      {Array.from({ length: 35 }, (_, k) => <Box key={k} size={[0.0016, 0.004, 0.02]} position={[X(5 + k * 5), 0.0005, 0.04]} colour="#cbd5e1" />)}
      <group ref={candle} position={[X(E - 45), 0, 0]} scale={S}>
        <Cyl r={0.012} h={0.065} position={[0, 0.0325 + 0.012, 0]} colour="#ece6d4" rough={0.7} metal={0} />
        <Box size={[0.05, 0.012, 0.05]} position={[0, 0.006, 0]} colour="#3a3f4a" />
        <group position={[0, 0.098, 0]} scale={[1, 1, 1]}>
          <group ref={flame} position={[0, 0.012, 0]}><mesh position={[0, 0.0, 0]}><sphereGeometry args={[0.009, 12, 10]} /><meshBasicMaterial color="#ffc24a" /></mesh><mesh position={[0, 0.013, 0]}><coneGeometry args={[0.009, 0.03, 12]} /><meshBasicMaterial color="#ffd86a" /></mesh></group>
        </group>
      </group>
      <group ref={holder} position={[X(E), 0, 0]} scale={S}>
        <Box size={[0.02, 0.012, 0.04]} position={[0, 0.006, 0]} colour="#3a3f4a" />
        <Cyl r={0.004} h={lensH} position={[0, 0.006 + lensH / 2 - 0.02, 0]} colour="#9aa3b2" />
        <group ref={lensG} position={[0, 0.1 + 0.0 + 0.0, 0]}>
          <mesh scale={[0.14, 1, 1]}><sphereGeometry args={[0.045, 32, 20]} /><meshStandardMaterial color="#9fd4ee" transparent opacity={0.55} roughness={0.08} metalness={0.1} emissive="#1d3a4a" /></mesh>
          <mesh rotation-y={Math.PI / 2}><torusGeometry args={[0.046, 0.0035, 8, 40]} /><meshStandardMaterial color="#374151" metalness={0.6} roughness={0.4} /></mesh>
        </group>
        <group ref={mirrorG} position={[0, 0.1, 0]}>
          <mesh position={[-0.3, 0, 0]} rotation-z={-Math.PI / 2}><sphereGeometry args={[0.3, 48, 24, 0, Math.PI * 2, 0, 0.16]} /><meshStandardMaterial color="#c7d2e0" metalness={1} roughness={0.08} side={2} /></mesh>
          <mesh position={[0.004, 0, 0]} rotation-y={Math.PI / 2}><torusGeometry args={[0.046, 0.004, 8, 40]} /><meshStandardMaterial color="#374151" metalness={0.6} roughness={0.4} /></mesh>
        </group>
      </group>
      <group ref={card} position={[X(E + 25), 0, 0]} scale={S}>
        <group position={[0, 0.05, 0]}>
          <Box size={[0.004, CARD.h * K * 1.6, CARD.w * K * 1.6]} position={[0, 0.07, 0]} colour="#ece9e0" rough={0.95} metal={0} />
        </group>
        <Box size={[0.02, 0.012, 0.04]} position={[0, 0.006, 0]} colour="#3a3f4a" />
        <Cyl r={0.004} h={0.05} position={[0, 0.03, 0]} colour="#9aa3b2" />
      </group>
    </>
  );
}
export default ImageBench;
