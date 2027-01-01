/** The glass tube, its water and reservoir, the fork over the mouth with sound rings, and a metre scale read from the mouth down. 1 m = 2 world units. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Cyl, Rope, Rule } from '../../../../../shared/station/bench3d.jsx';
import { DOWNWARD } from '../../../../../shared/station/orient.js';
import { useResonance } from '../engine/useResonance.js';
import { column, loudness } from '../engine/resonance.js';

const TOP = 2.22; const BOT = 0.18; const R = 0.075;
const levelY = (cm) => TOP - (cm / 100) * 2;
const Water = () => <meshPhysicalMaterial color="#38bdf8" transparent opacity={0.6} roughness={0.1} depthWrite={false} />;
const Glass = () => <meshPhysicalMaterial color="#e2e8f0" transparent opacity={0.16} roughness={0.03} side={2} depthWrite={false} />;

export function TubeBench() {
  const water = useRef(); const tank = useRef(); const tankWater = useRef(); const prongs = useRef(); const rings = useRef();
  useFrame(({ clock }) => {
    const s = useResonance.getState(); const y = levelY(column(s)); const h = Math.max(0.005, y - BOT);
    water.current.scale.y = h; water.current.position.y = BOT + h / 2;
    tank.current.position.y = y - 0.05; tankWater.current.scale.y = 0.12;
    prongs.current.position.x = s.ring > 0 ? Math.sin(clock.elapsedTime * 60) * 0.006 * s.ring : 0;
    const L = s.ring > 0 ? loudness(s) / 100 : 0;
    rings.current.children.forEach((m, i) => { const p = (clock.elapsedTime * 0.8 + i / 3) % 1; m.scale.setScalar(0.6 + p * 2.2); m.material.opacity = L * (1 - p) * 0.8; });
  });
  return (
    <>
      <Studio benchRadius={2.4} />
      <mesh position={[0, (TOP + BOT) / 2, 0]}><cylinderGeometry args={[R + 0.008, R + 0.008, TOP - BOT, 40, 1, true]} /><Glass /></mesh>
      <mesh ref={water} position={[0, BOT, 0]}><cylinderGeometry args={[R, R, 1, 40]} /><Water /></mesh>
      <Cyl r={0.12} h={0.08} position={[0, 0.12, 0]} colour="#334155" metal={0.5} />
      <Box size={[0.04, 2.3, 0.04]} position={[0.55, 1.15, -0.1]} colour="#475569" metal={0.6} />
      <group ref={tank} position={[0.5, 1, 0]}>
        <mesh><cylinderGeometry args={[0.12, 0.12, 0.22, 32, 1, true]} /><Glass /></mesh>
        <mesh ref={tankWater} position={[0, 0.05, 0]}><cylinderGeometry args={[0.115, 0.115, 1, 32]} /><Water /></mesh>
      </group>
      <Rope radius={0.018} colour="#52525b" points={() => { const y = levelY(column(useResonance.getState())); return [[0, BOT, 0], [0.05, 0.08, 0.06], [0.35, 0.1, 0.08], [0.5, Math.max(0.12, y - 0.16), 0.02]]; }} />
      <group ref={prongs}>
        <Box size={[0.02, 0.26, 0.04]} position={[-0.035, TOP + 0.2, 0]} colour="#cbd5e1" metal={0.95} />
        <Box size={[0.02, 0.26, 0.04]} position={[0.035, TOP + 0.2, 0]} colour="#cbd5e1" metal={0.95} />
      </group>
      <Box size={[0.09, 0.025, 0.04]} position={[0, TOP + 0.33, 0]} colour="#cbd5e1" metal={0.95} />
      <Box size={[0.03, 0.12, 0.03]} position={[0, TOP + 0.4, 0]} colour="#94a3b8" metal={0.9} />
      <group ref={rings} position={[0, TOP + 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
        {[0, 1, 2].map((i) => <mesh key={i}><torusGeometry args={[0.09, 0.004, 8, 48]} /><meshBasicMaterial color="#67e8f9" transparent opacity={0} depthWrite={false} /></mesh>)}
      </group>
      <group position={[-0.23, TOP - 1, 0]} rotation={DOWNWARD}><Rule length={2} units={100} major={10} minor={1} width={0.09} thickness={0.01} /></group>
    </>
  );
}
export default TubeBench;
