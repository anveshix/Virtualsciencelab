/** The clamped strip, its two metals, the burner beneath and the millimetre scale at the tip. 1 mm = 0.012 world units. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Rule } from '../../../../../shared/station/bench3d.jsx';
import { UPRIGHT } from '../../../../../shared/station/orient.js';
import { useBimetal } from '../engine/useBimetal.js';
import { PAIRS, ROOM, curvature, shape } from '../engine/bimetal.js';

const K = 0.01; const X0 = -0.62; const Y0 = 0.9; const N = 24;
const COLOUR = { invar: '#a1a1aa', brass: '#d4a017', steel: '#71717a', copper: '#c2410c', aluminium: '#e4e4e7' };

export function StripBench() {
  const upper = useRef(); const lower = useRef(); const flame = useRef(); const scale = useRef();
  const pair = useBimetal((s) => s.pair);
  useFrame(({ clock }) => {
    const s = useBimetal.getState(); const k = curvature(s.pair, s.T - ROOM, s.thickness); const pts = shape(k, s.length, N);
    const extra = s.bent / s.length;                                                                     // permanent set drawn as a slight kink
    const half = Math.max(0.006, (s.thickness * K) / 2 + 0.002);
    for (let i = 0; i < N; i += 1) {
      const [x1, y1] = pts[i]; const [x2, y2] = pts[i + 1];
      const mx = X0 + ((x1 + x2) / 2) * K; const my = Y0 + ((y1 + y2) / 2 + extra * ((x1 + x2) / 2)) * K;
      const ang = Math.atan2(y2 - y1 + extra * (x2 - x1), x2 - x1); const len = Math.hypot(x2 - x1, y2 - y1) * K * 1.03;
      for (const [ref, side] of [[upper, 1], [lower, -1]]) {
        const m = ref.current.children[i]; m.position.set(mx - Math.sin(ang) * half * 0.5 * side, my + Math.cos(ang) * half * 0.5 * side, 0); m.rotation.z = ang; m.scale.set(len, half, 0.1);
      }
    }
    scale.current.position.x = X0 + s.length * K + 0.09;
    flame.current.visible = s.burner === 'lit';
    flame.current.scale.y = 0.8 + Math.sin(clock.elapsedTime * 17) * 0.08 + (s.flame / 220) * 0.6;
  });
  const p = PAIRS[pair];
  return (
    <>
      <Studio benchRadius={2.4} />
      <Box size={[0.08, 1.15, 0.16]} position={[X0 - 0.08, 0.57, 0]} colour="#334155" metal={0.6} />
      <Box size={[0.16, 0.09, 0.14]} position={[X0 - 0.02, Y0 + 0.01, 0]} colour="#475569" metal={0.7} />
      {[[upper, p.top], [lower, p.bottom]].map(([ref, metal]) => (
        <group ref={ref} key={metal + (ref === upper ? 't' : 'b')}>{Array.from({ length: N }, (_, i) => <mesh key={i}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color={COLOUR[metal]} metalness={0.85} roughness={0.3} /></mesh>)}</group>
      ))}
      <group position={[-0.12, 0, 0]}>
        <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.05, 0.06, 0.42, 24]} /><meshStandardMaterial color="#52525b" metalness={0.7} /></mesh>
        <mesh ref={flame} position={[0, 0.58, 0]}><coneGeometry args={[0.06, 0.3, 20]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.75} /></mesh>
        <Box size={[0.3, 0.05, 0.3]} position={[0, 0.03, 0]} colour="#3f3f46" />
      </group>
      <group ref={scale} position={[0.5, Y0 + 0.08, -0.02]}><group rotation={UPRIGHT}><Rule length={1.1} units={110} major={10} minor={1} width={0.1} thickness={0.01} /></group></group>
    </>
  );
}
export default StripBench;
