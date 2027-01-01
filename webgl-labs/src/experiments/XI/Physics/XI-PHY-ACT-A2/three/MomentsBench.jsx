/** The knife edge on its stand, the rule, the loops and what hangs from them. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Cyl, Rule, WeightStack } from '../../../../../shared/station/bench3d.jsx';
import { useMoments } from '../engine/useMoments.js';

const LEN = 1.8; const Y = 1.05;                       // rule length in world units, edge height
const u = (cm) => (cm / 100) * LEN;

function RuleArm() {
  const g = useRef(); const rule = useRef(); const a = useRef(); const b = useRef();
  useFrame(() => {
    const s = useMoments.getState();
    g.current.position.set(u(s.knife) - LEN / 2, Y, 0); g.current.rotation.z = -s.theta;
    rule.current.position.x = u(50 - s.knife);
    a.current.position.x = u(s.xu - s.knife); a.current.visible = s.hang === 'unknown' || s.hang === 'both';
    b.current.position.x = u(s.xk - s.knife); b.current.visible = s.hang === 'known' || s.hang === 'both';
    a.current.rotation.z = s.theta; b.current.rotation.z = s.theta;                  // what hangs, hangs plumb
  });
  return (
    <group ref={g}>
      <group ref={rule} position={[0, 0.012, 0]}><Rule length={LEN} units={100} major={10} minor={1} width={0.09} thickness={0.024} /></group>
      <group ref={a}><Box size={[0.006, 0.18, 0.006]} position={[0, -0.09, 0]} colour="#e8e2d0" /><Cyl r={0.055} h={0.14} position={[0, -0.25, 0]} colour="#6d5a8f" metal={0.4} rough={0.5} /></group>
      <group ref={b}><Box size={[0.006, 0.12, 0.006]} position={[0, -0.06, 0]} colour="#e8e2d0" /><group position={[0, -0.12, 0]}><WeightStack count={() => Math.round(useMoments.getState().knownG / 10)} max={10} r={0.05} disc={0.016} position={[0, 0, 0]} /></group></group>
    </group>
  );
}

function Edge() {
  const g = useRef();
  useFrame(() => { g.current.position.x = u(useMoments.getState().knife) - LEN / 2; });
  return (
    <group ref={g}>
      <mesh position={[0, Y - 0.045, 0]}><coneGeometry args={[0.05, 0.09, 3]} /><meshStandardMaterial color="#c2c8d2" metalness={0.9} roughness={0.2} /></mesh>
      <Cyl r={0.018} h={Y - 0.09} position={[0, (Y - 0.09) / 2, 0]} />
      <Box size={[0.3, 0.04, 0.2]} position={[0, 0.02, 0]} colour="#2b3240" metal={0.6} />
    </group>
  );
}

export function MomentsBench() {
  return (<><Studio benchRadius={2.6} /><Edge /><RuleArm /></>);
}
export default MomentsBench;
