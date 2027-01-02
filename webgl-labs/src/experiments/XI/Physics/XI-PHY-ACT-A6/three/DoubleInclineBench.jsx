/** The two hinged boards with their scales, and the ball on them. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Rule } from '../../../../../shared/station/bench3d.jsx';
import { useIncline2 } from '../engine/useIncline2.js';
import { slopes } from '../engine/incline2.js';

const S = 2; const R = 0.045; const Y = 0.16;
const pos = (st, x) => { const { a1, a2 } = slopes(st); const th = x < 0 ? a1 : a2; const d = Math.abs(x) * S; return [(x < 0 ? -1 : 1) * d * Math.cos(th), Y + d * Math.sin(th), 0]; };

export function DoubleInclineBench() {
  const left = useRef(); const right = useRef(); const ball = useRef(); const mark = useRef(); const top = useRef();
  useFrame(() => {
    const s = useIncline2.getState(); const { a1, a2 } = slopes(s);
    left.current.rotation.z = -a1; right.current.rotation.z = a2;
    const p = pos(s, s.s); const th = s.s < 0 ? a1 : a2;
    ball.current.position.set(p[0] - Math.sin(th) * R * (s.s < 0 ? -1 : 1), p[1] + Math.cos(th) * R, 0);
    ball.current.rotation.z = -(s.s * S) / R;
    const m = pos(s, -s.mark / 100); mark.current.position.set(m[0], m[1] + 0.11, 0);
    top.current.visible = s.top !== null;
    if (s.top !== null) { const q = pos(s, s.top); top.current.position.set(q[0], q[1] + 0.11, 0); }
  });
  const board = (side) => (
    <group ref={side < 0 ? left : right} position={[0, Y, 0]}>
      <Box size={[1.25, 0.03, 0.18]} position={[(side * 1.25) / 2, -0.016, 0]} colour="#8a6238" />
      <group position={[(side * 1.2) / 2, -0.002, 0.14]} rotation={[0, side < 0 ? Math.PI : 0, 0]}><Rule length={1.2} units={60} major={10} minor={1} width={0.07} thickness={0.006} /></group>
    </group>
  );
  return (
    <>
      <Studio benchRadius={2.6} />
      <Box size={[2.7, 0.08, 0.45]} position={[0, 0.08, 0]} colour="#3a4150" metal={0.5} />
      {board(-1)}{board(1)}
      <group ref={ball}><mesh castShadow><sphereGeometry args={[R, 32, 24]} /><meshStandardMaterial color="#c9ced6" metalness={0.95} roughness={0.12} /></mesh><Box size={[0.008, R * 1.9, 0.008]} position={[0, 0, R * 0.9]} colour="#64748b" /></group>
      <mesh ref={mark}><coneGeometry args={[0.025, 0.06, 12]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.3} /></mesh>
      <mesh ref={top} visible={false}><coneGeometry args={[0.025, 0.06, 12]} /><meshStandardMaterial color="#fbbf24" emissive="#d97706" emissiveIntensity={0.35} /></mesh>
    </>
  );
}
export default DoubleInclineBench;
