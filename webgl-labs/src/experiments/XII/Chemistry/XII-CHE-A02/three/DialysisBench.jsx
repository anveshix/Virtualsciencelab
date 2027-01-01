/** The sol in its bag hung in a beaker of water (a torch shows a Tyndall cone if colloid has escaped), and the burette of silver nitrate. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Cyl } from '../../../../../shared/station/bench3d.jsx';
import { useDialysis } from '../engine/useDialysis.js';
import { BAGS } from '../engine/dialysis.js';

export function DialysisBench() {
  const bag = useRef(); const liquid = useRef(); const beam = useRef(); const clot = useRef(); const column = useRef(); const flask = useRef();
  const size = useDialysis((s) => s.bag); const membrane = useDialysis((s) => s.membrane); const torch = useDialysis((s) => s.torch);
  const k = BAGS[size].factor;
  useFrame(({ clock }) => {
    const s = useDialysis.getState();
    bag.current.position.y = s.bagState === 'immersed' ? 0.36 : 0.86;
    liquid.current.material.opacity = 0.14 + s.escaped * 0.18;
    clot.current.visible = s.coagulated;
    beam.current.material.opacity = 0.06 + s.escaped * 0.7;
    const used = s.sample ? s.sample.titre : 0; const h = 0.62 * (1 - used / 11);
    column.current.scale.y = Math.max(0.02, h); column.current.position.y = 0.52 + Math.max(0.02, h) / 2;
    flask.current.material.color.set(s.sample ? '#f59e0b' : '#fef3c7');
    liquid.current.rotation.y = s.stirred ? clock.elapsedTime : 0;
  });
  return (
    <>
      <Studio benchRadius={2.4} />
      <group position={[-0.25, 0, 0]}>
        <mesh position={[0, 0.33, 0]}><cylinderGeometry args={[0.46, 0.46, 0.66, 44, 1, true]} /><meshStandardMaterial color="#e2e8f0" transparent opacity={0.14} side={2} depthWrite={false} /></mesh>
        <mesh ref={liquid} position={[0, 0.29, 0]}><cylinderGeometry args={[0.45, 0.45, 0.55, 44]} /><meshStandardMaterial color="#7dd3fc" transparent opacity={0.14} depthWrite={false} /></mesh>
        <group ref={bag}>
          <mesh scale={[k, k, k]}><capsuleGeometry args={[0.11, 0.22, 8, 24]} /><meshStandardMaterial color={membrane === 'cellophane' ? '#bae6fd' : '#fde68a'} transparent opacity={0.3} depthWrite={false} /></mesh>
          <mesh scale={[k * 0.9, k * 0.88, k * 0.9]}><capsuleGeometry args={[0.11, 0.22, 8, 24]} /><meshStandardMaterial color="#9a3412" transparent opacity={0.8} /></mesh>
          <mesh ref={clot} position={[0, -0.14 * k, 0.02]}><dodecahedronGeometry args={[0.07 * k, 0]} /><meshStandardMaterial color="#7c2d12" roughness={1} /></mesh>
          <Cyl r={0.006} h={0.5} position={[0, 0.48, 0]} colour="#e7e5e4" />
        </group>
        <Box size={[1.1, 0.02, 0.02]} position={[0, 0.9, 0]} colour="#94a3b8" metal={0.6} />
        {torch ? (
          <group position={[-0.72, 0.3, 0.16]}>
            <Cyl r={0.06} h={0.2} position={[0, 0, 0]} colour="#334155" metal={0.5} />
            <mesh ref={beam} position={[0.7, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.06, 0.02, 1.2, 20]} /><meshBasicMaterial color="#fde047" transparent opacity={0.06} depthWrite={false} /></mesh>
          </group>
        ) : <mesh ref={beam} visible={false}><boxGeometry args={[0.001, 0.001, 0.001]} /><meshBasicMaterial transparent /></mesh>}
      </group>
      <group position={[0.55, 0, 0]}>
        <Box size={[0.03, 1.5, 0.03]} position={[0.14, 0.75, -0.05]} colour="#475569" metal={0.6} />
        <mesh position={[0, 0.84, 0]}><cylinderGeometry args={[0.04, 0.04, 0.72, 20, 1, true]} /><meshStandardMaterial color="#e2e8f0" transparent opacity={0.25} side={2} depthWrite={false} /></mesh>
        <mesh ref={column}><cylinderGeometry args={[0.032, 0.032, 1, 16]} /><meshStandardMaterial color="#cbd5e1" transparent opacity={0.75} /></mesh>
        <Cyl r={0.012} h={0.1} position={[0, 0.43, 0]} colour="#1e293b" />
        <mesh ref={flask} position={[0, 0.12, 0]}><cylinderGeometry args={[0.04, 0.16, 0.24, 28]} /><meshStandardMaterial color="#fef3c7" transparent opacity={0.7} /></mesh>
      </group>
    </>
  );
}
export default DialysisBench;
