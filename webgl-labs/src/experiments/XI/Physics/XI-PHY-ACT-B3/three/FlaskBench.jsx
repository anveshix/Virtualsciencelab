/** The flask in its water bath on the tripod, its stem with the liquid and a millimetre scale. 1 mm of stem = 0.005 world units. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Rule } from '../../../../../shared/station/bench3d.jsx';
import { UPRIGHT } from '../../../../../shared/station/orient.js';
import { useExpansion } from '../engine/useExpansion.js';
import { LIQUIDS, STEMS, STEM_MM, levelMm } from '../engine/expansion.js';

const MM = 0.005; const BASE = 0.95; const R = 0.26;
const Glass = () => <meshPhysicalMaterial color="#e2e8f0" transparent opacity={0.16} roughness={0.03} side={2} depthWrite={false} />;

export function FlaskBench() {
  const column = useRef(); const flame = useRef(); const bathWater = useRef(); const flask = useRef();
  const liquid = useExpansion((s) => s.liquid); const stem = useExpansion((s) => s.stem);
  const colour = LIQUIDS[liquid].colour; const rs = 0.006 + STEMS[stem].d * 0.004;
  useFrame(({ clock }) => {
    const s = useExpansion.getState(); const h = Math.max(1, Math.min(STEM_MM, levelMm(s))) * MM;
    column.current.scale.y = h; column.current.position.y = BASE + h / 2;
    flask.current.position.y = s.flask === 'in' ? 0 : 0.62;
    flame.current.visible = s.bath === 'heating'; flame.current.scale.y = 0.85 + Math.sin(clock.elapsedTime * 15) * 0.1;
    bathWater.current.material.opacity = 0.18 + Math.min(0.2, Math.max(0, s.tb - 20) * 0.004);
  });
  return (
    <>
      <Studio benchRadius={2.2} />
      <group ref={flask}>
        <mesh position={[0, BASE - R, 0]}><sphereGeometry args={[R, 40, 32]} /><meshStandardMaterial color={colour} transparent opacity={0.65} metalness={liquid === 'mercury' ? 0.9 : 0} roughness={0.15} /></mesh>
        <mesh position={[0, BASE - R, 0]}><sphereGeometry args={[R + 0.012, 40, 32]} /><Glass /></mesh>
        <mesh position={[0, BASE + (STEM_MM * MM) / 2, 0]}><cylinderGeometry args={[rs + 0.01, rs + 0.01, STEM_MM * MM, 24, 1, true]} /><Glass /></mesh>
        <mesh ref={column} position={[0, BASE, 0]}><cylinderGeometry args={[rs, rs, 1, 24]} /><meshStandardMaterial color={colour} metalness={liquid === 'mercury' ? 0.9 : 0} roughness={0.15} /></mesh>
        <group position={[0.15, BASE + (STEM_MM * MM) / 2, -0.01]} rotation={UPRIGHT}><Rule length={STEM_MM * MM} units={300} major={50} minor={5} width={0.09} thickness={0.01} /></group>
      </group>
      <mesh position={[0, BASE - R - 0.06, 0]}><cylinderGeometry args={[0.44, 0.44, 0.56, 48, 1, true]} /><Glass /></mesh>
      <mesh ref={bathWater} position={[0, BASE - R - 0.1, 0]}><cylinderGeometry args={[0.43, 0.43, 0.46, 48]} /><meshStandardMaterial color="#38bdf8" transparent opacity={0.18} depthWrite={false} /></mesh>
      <mesh position={[0, BASE - R - 0.36, 0]}><cylinderGeometry args={[0.48, 0.48, 0.025, 48]} /><meshStandardMaterial color="#52525b" metalness={0.7} /></mesh>
      {[0, 1, 2].map((i) => <Box key={i} size={[0.035, 0.34, 0.035]} position={[Math.cos((i * 2 * Math.PI) / 3) * 0.4, 0.18, Math.sin((i * 2 * Math.PI) / 3) * 0.4]} colour="#3f3f46" metal={0.7} />)}
      <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.06, 0.08, 0.12, 20]} /><meshStandardMaterial color="#52525b" metalness={0.7} /></mesh>
      <mesh ref={flame} position={[0, 0.2, 0]}><coneGeometry args={[0.05, 0.18, 16]} /><meshBasicMaterial color="#60a5fa" transparent opacity={0.8} /></mesh>
      <Box size={[0.012, 1.0, 0.012]} position={[-0.32, BASE + 0.1, 0.1]} colour="#e2e8f0" />
      <mesh position={[-0.32, BASE - 0.38, 0.1]}><sphereGeometry args={[0.03, 16, 16]} /><meshStandardMaterial color="#ef4444" /></mesh>
    </>
  );
}
export default FlaskBench;
