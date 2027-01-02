/** The board, its two pulleys, the knot and the threads, the hangers and the marks on the paper. Board coordinates × 2 = world. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Cyl, Pulley, Rope, WeightStack } from '../../../../../shared/station/bench3d.jsx';
import { useGravesand } from '../engine/useGravesand.js';
import { CFG } from '../engine/gravesand.js';

const S = 2; const Y0 = 0.35;                                     // world y of board y = 0
const W = (x, y, z = 0.08) => [x * S, Y0 + y * S, z];
const knot = () => { const s = useGravesand.getState(); return [s.kx, s.ky]; };
const A = [-CFG.halfSpan, CFG.pulleyY]; const B = [CFG.halfSpan, CFG.pulleyY];
const hang = (p) => (p === 'P' ? [A[0] - 0.035, 0.28] : [B[0] + 0.035, 0.28]);

function Marks() {
  const a = useRef(); const b = useRef();
  useFrame(() => {
    const s = useGravesand.getState(); const m = s.marks;
    for (const [r, ang, side] of [[a, m?.alpha, -1], [b, m?.beta, 1]]) {
      if (!r.current) continue;
      r.current.visible = !!m;
      if (!m) continue;
      r.current.position.set(...W(s.kx, s.ky, 0.02)); r.current.rotation.z = -side * (ang * Math.PI) / 180;
    }
  });
  return [a, b].map((r, i) => <group key={i} ref={r} visible={false}><Box size={[0.006, 0.5, 0.002]} position={[0, 0.25, 0]} colour="#334155" /></group>);
}

export function GravesandBench() {
  const body = useRef(); const ball = useRef();
  useFrame(() => { const [x, y] = knot(); ball.current.position.set(...W(x, y)); body.current.position.set(...W(x, y - 0.13)); });
  return (
    <>
      <Studio benchRadius={2.6} />
      <Box size={[1.7, 1.25, 0.05]} position={[0, Y0 + 0.55, -0.02]} colour="#5b4631" />
      <Box size={[1.3, 0.95, 0.004]} position={[0, Y0 + 0.55, 0.012]} colour="#eee8da" rough={0.95} />
      <Box size={[0.08, Y0 + 0.02, 0.3]} position={[-0.75, Y0 / 2, 0]} colour="#3a4150" />
      <Box size={[0.08, Y0 + 0.02, 0.3]} position={[0.75, Y0 / 2, 0]} colour="#3a4150" />
      <group position={W(A[0], A[1], 0.06)}><Pulley position={[0, 0, 0]} r={0.05} clampLength={0.08} /></group>
      <group position={W(B[0], B[1], 0.06)}><Pulley position={[0, 0, 0]} r={0.05} clampLength={0.08} /></group>
      <mesh ref={ball}><sphereGeometry args={[0.018, 16, 12]} /><meshStandardMaterial color="#c0392b" /></mesh>
      <Rope points={() => { const [x, y] = knot(); return [W(x, y), W(A[0], A[1] + 0.025), W(hang('P')[0], A[1]), W(hang('P')[0], hang('P')[1])]; }} />
      <Rope points={() => { const [x, y] = knot(); return [W(x, y), W(B[0], B[1] + 0.025), W(hang('Q')[0], B[1]), W(hang('Q')[0], hang('Q')[1])]; }} />
      <Rope points={() => { const [x, y] = knot(); return [W(x, y), W(x, y - 0.1)]; }} />
      <group ref={body}><Cyl r={0.06} h={0.12} colour="#6d5a8f" metal={0.4} rough={0.5} /></group>
      <WeightStack count={() => Math.round(useGravesand.getState().P / 20)} max={13} r={0.05} disc={0.014} position={W(hang('P')[0], hang('P')[1])} />
      <WeightStack count={() => Math.round(useGravesand.getState().Q / 20)} max={13} r={0.05} disc={0.014} position={W(hang('Q')[0], hang('Q')[1])} />
      <Marks />
    </>
  );
}
export default GravesandBench;
