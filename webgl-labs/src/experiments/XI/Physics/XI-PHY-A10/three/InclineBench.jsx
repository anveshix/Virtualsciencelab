/** The tilting plank, the roller, the thread over the pulley at the top and the pan hanging beyond it. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Pulley, Rope, WeightStack } from '../../../../../shared/station/bench3d.jsx';
import { useIncline } from '../engine/useIncline.js';
import { panGrams, trueAngle } from '../engine/incline.js';

const L = 1.3; const HINGE = [-0.75, 0.28]; const R = 0.075; const DEG = Math.PI / 180;
const th = () => trueAngle(useIncline.getState()) * DEG;
const at = (s, up) => [HINGE[0] + s * Math.cos(th()) - up * Math.sin(th()), HINGE[1] + s * Math.sin(th()) + up * Math.cos(th()), 0];
const rollerS = () => 0.55 + useIncline.getState().x * 1.3;
const topPulley = () => at(L + 0.04, R);
const panY = () => topPulley()[1] - 0.24 + useIncline.getState().x * 0.35;

function Plank() {
  const g = useRef(); const roller = useRef(); const pulley = useRef();
  useFrame(() => {
    g.current.rotation.z = th();
    roller.current.position.set(rollerS(), R, 0); roller.current.rotation.z = -useIncline.getState().x / 0.025;
    const p = topPulley(); pulley.current.position.set(p[0], p[1] - 0.07, 0);
  });
  return (
    <>
      <group ref={g} position={[HINGE[0], HINGE[1], 0]}>
        <Box size={[L, 0.05, 0.34]} position={[L / 2, -0.028, 0]} colour="#8a6238" />
        <group ref={roller}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[R, R, 0.2, 40]} /><meshStandardMaterial color="#b9c0cb" metalness={0.92} roughness={0.28} /></mesh>
          <Box size={[0.012, R * 1.7, 0.012]} position={[0, 0, 0.102]} colour="#334155" />
        </group>
      </group>
      <group ref={pulley}><Pulley position={[0, 0, 0]} r={0.07} /></group>
    </>
  );
}

export function InclineBench() {
  return (
    <>
      <Studio benchRadius={2.6} />
      <Box size={[1.7, 0.08, 0.5]} position={[0, 0.2, 0]} colour="#3a4150" metal={0.5} />
      <Box size={[0.08, 0.2, 0.4]} position={[-0.72, 0.08, 0]} colour="#3a4150" />
      <Box size={[0.08, 0.2, 0.4]} position={[0.72, 0.08, 0]} colour="#3a4150" />
      <Plank />
      <Rope points={() => { const a = at(rollerS(), R); const p = topPulley(); return [a, p, [p[0] + 0.07, p[1] - 0.07, 0], [p[0] + 0.07, panY(), 0]]; }} />
      <WeightStack count={() => Math.min(18, Math.ceil(panGrams(useIncline.getState()) / 20))} max={18} r={0.055} disc={0.016} getPosition={() => { const p = topPulley(); return [p[0] + 0.07, panY(), 0]; }} />
    </>
  );
}

export default InclineBench;
