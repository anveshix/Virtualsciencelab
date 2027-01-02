/** The scale, bent to its shape, the clamp or the knife edges, the weights and the pointer against a vertical millimetre scale. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Cyl, Rope, Rule, WeightStack } from '../../../../../shared/station/bench3d.jsx';
import { useBeam } from '../engine/useBeam.js';
import { UPRIGHT } from '../../../../../shared/station/orient.js';

const SEGS = 40; const Y = 1.05; const LEN = 1.6; const X0 = -0.8;       // 1.6 world units = 100 cm of scale
const u = (cm) => (cm / 100) * LEN;
/** Depression (world units) at distance x (world) along the span; depth exaggerated only as much as needed to see. */
function shape(s, x) {
  const span = u(s.span); const t = Math.max(0, Math.min(1, x / span));
  const y = s.y * 1.6;                                                   // metres → world (1.6 units per metre)
  if (s.arr === 'cantilever') return y * ((t * t * (3 - t)) / 2) + (x > span ? y * 1.5 * ((x - span) / span) : 0);
  const h = t <= 0.5 ? 3 * t - 4 * t * t * t : 3 * (1 - t) - 4 * (1 - t) ** 3;
  return y * h;
}

function Scale() {
  const segs = useRef([]);
  useFrame(() => {
    const s = useBeam.getState();
    for (let i = 0; i < SEGS; i += 1) {
      const m = segs.current[i]; if (!m) continue;
      const a = (i / SEGS) * LEN; const b = ((i + 1) / SEGS) * LEN;
      const ya = shape(s, a); const yb = shape(s, b);
      m.position.set(X0 + (a + b) / 2, Y - (ya + yb) / 2, 0); m.rotation.z = -Math.atan2(yb - ya, b - a);
    }
  });
  return Array.from({ length: SEGS }, (_, i) => (
    <mesh key={i} ref={(m) => { segs.current[i] = m; }} castShadow>
      <boxGeometry args={[(LEN / SEGS) * 1.04, 0.022, 0.09]} />
      <meshStandardMaterial color={i % 4 < 2 ? '#d9c9a4' : '#c9b48a'} roughness={0.75} />
    </mesh>
  ));
}

export function BeamBench() {
  const load = useRef(); const ptr = useRef(); const far = useRef(); const clamp = useRef(); const near = useRef(); const ruleG = useRef();
  useFrame(() => {
    const s = useBeam.getState(); const cant = s.arr === 'cantilever';
    const at = cant ? u(s.span) : u(s.span) / 2;
    const y = Y - shape(s, at);
    load.current.position.set(X0 + at, y - 0.015, 0);
    ptr.current.position.set(X0 + at, y, 0.08);
    ruleG.current.position.x = X0 + at;
    clamp.current.visible = cant; near.current.visible = !cant; far.current.visible = !cant;
    far.current.position.x = X0 + u(s.span);
  });
  const edge = (r, x) => (<group ref={r} position={[x, 0, 0]}><mesh position={[0, Y - 0.06, 0]}><coneGeometry args={[0.04, 0.1, 3]} /><meshStandardMaterial color="#c2c8d2" metalness={0.9} roughness={0.2} /></mesh><Cyl r={0.02} h={Y - 0.1} position={[0, (Y - 0.1) / 2, 0]} /></group>);
  return (
    <>
      <Studio benchRadius={2.6} />
      <Scale />
      <group ref={clamp}><Box size={[0.22, 0.14, 0.18]} position={[X0 - 0.05, Y, 0]} colour="#4b5568" metal={0.7} /><Box size={[0.16, Y - 0.07, 0.16]} position={[X0 - 0.05, (Y - 0.07) / 2, 0]} colour="#3a4150" /></group>
      {edge(near, X0)}{edge(far, 0)}
      <group ref={load}><WeightStack count={() => Math.round(useBeam.getState().load / 50)} max={10} r={0.06} disc={0.018} /></group>
      <group ref={ptr}><Box size={[0.012, 0.006, 0.14]} position={[0, 0, 0.02]} colour="#dc2626" /></group>
      <group ref={ruleG} position={[0, 0, -0.02]}><group position={[0, Y - 0.25, 0.19]} rotation={UPRIGHT}><Rule length={0.62} units={40} major={10} minor={2} width={0.07} thickness={0.008} /></group></group>
      <Rope points={() => [[X0 - 0.05, Y + 0.08, 0.09], [X0 - 0.05, Y + 0.16, 0.09]]} radius={0.012} colour="#9aa3b2" />
    </>
  );
}
export default BeamBench;
