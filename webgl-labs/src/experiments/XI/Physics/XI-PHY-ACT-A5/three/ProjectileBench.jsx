/** The launcher on the floor, the ball, the tape and the carbon paper with its marks. 0.65 world units to the metre; the launcher at x = −1.3. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Rule } from '../../../../../shared/station/bench3d.jsx';
import { useProjectile } from '../engine/useProjectile.js';
import { trueAngle } from '../engine/projectile.js';

const S = 0.65; const X0 = -1.3; const DEG = Math.PI / 180;

export function ProjectileBench() {
  const barrel = useRef(); const ball = useRef(); const marks = useRef([]); const plunger = useRef();
  useFrame(() => {
    const s = useProjectile.getState();
    barrel.current.rotation.z = trueAngle(s) * DEG;
    plunger.current.position.x = -0.03 - 0.045 * s.spring;
    const f = s.flight;
    ball.current.position.set(X0 + (f ? f.x * S : 0.12 * Math.cos(trueAngle(s) * DEG)), 0.06 + (f ? f.y * S : 0.12 * Math.sin(trueAngle(s) * DEG)), 0);
    const shots = s.shots.slice(-24);
    marks.current.forEach((m, i) => { if (!m) return; const k = shots[i]; m.visible = !!k; if (k) m.position.set(X0 + k.R * S, 0.012, ((i % 5) - 2) * 0.02); });
  });
  return (
    <>
      <Studio benchRadius={3.6} />
      <Box size={[0.34, 0.07, 0.26]} position={[X0, 0.035, 0]} colour="#3a4150" metal={0.6} />
      <group position={[X0, 0.06, 0]} ref={barrel}>
        <mesh position={[0.09, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.032, 0.032, 0.24, 24]} /><meshStandardMaterial color="#b91c1c" metalness={0.4} roughness={0.4} /></mesh>
        <group ref={plunger}><mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.012, 0.012, 0.12, 16]} /><meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} /></mesh><mesh position={[-0.065, 0, 0]}><sphereGeometry args={[0.024, 16, 12]} /><meshStandardMaterial color="#facc15" /></mesh></group>
      </group>
      <mesh ref={ball} castShadow><sphereGeometry args={[0.032, 24, 16]} /><meshStandardMaterial color="#d7dbe2" metalness={0.95} roughness={0.15} /></mesh>
      <Box size={[2.75, 0.004, 0.3]} position={[X0 + 1.375, 0.005, 0]} colour="#20243a" rough={0.95} />
      <group position={[X0 + 1.3, 0.01, 0.26]}><Rule length={2.6} units={400} major={50} minor={10} width={0.09} thickness={0.01} /></group>
      {Array.from({ length: 24 }, (_, i) => (<mesh key={i} ref={(m) => { marks.current[i] = m; }} visible={false} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.022, 20]} /><meshBasicMaterial color="#e2e8f0" /></mesh>))}
    </>
  );
}
export default ProjectileBench;
