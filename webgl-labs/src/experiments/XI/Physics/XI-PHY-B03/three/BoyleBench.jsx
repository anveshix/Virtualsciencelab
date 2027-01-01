/** The two glass limbs on their board, the mercury, the trapped air, the scales and the barometer. 1 m on the scale = 1.7 world units. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Rope, Rule } from '../../../../../shared/station/bench3d.jsx';
import { UPRIGHT } from '../../../../../shared/station/orient.js';
import { useBoyle } from '../engine/useBoyle.js';
import { CFG, levels } from '../engine/boyle.js';

const K = 0.017; const Y = (cm) => 0.12 + cm * K;                                   // scale cm → world y
const XC = -0.3; const XO = 0.3; const R = 0.032;
const Hg = () => <meshStandardMaterial color="#d5dbe5" metalness={1} roughness={0.12} />;
const Glass = () => <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.16} roughness={0.04} side={2} depthWrite={false} />;

export function BoyleBench() {
  const closed = useRef(); const open = useRef(); const air = useRef(); const openTube = useRef();
  useFrame(() => {
    const s = useBoyle.getState(); const l = levels(s);
    const bottomC = 6; const ch = Math.max(0.5, l.closed - bottomC) * K;
    closed.current.scale.y = ch; closed.current.position.y = Y(bottomC) + ch / 2;
    const ob = Math.max(2, s.limb - 42); const oh = Math.max(0.5, l.open - ob) * K;
    open.current.scale.y = oh; open.current.position.y = Y(ob) + oh / 2;
    openTube.current.position.y = Y(ob) + (60 * K) / 2;
    const ah = (CFG.top - l.closed) * K; air.current.scale.y = ah; air.current.position.y = Y(l.closed) + ah / 2;
  });
  return (
    <>
      <Studio benchRadius={2.6} />
      <Box size={[1.35, 2.1, 0.05]} position={[0, 1.12, -0.12]} colour="#5b4631" rough={0.85} />
      <mesh position={[XC, Y(6) + ((CFG.top - 6) * K) / 2, 0]}><cylinderGeometry args={[R + 0.006, R + 0.006, (CFG.top - 6) * K, 24, 1, true]} /><Glass /></mesh>
      <mesh position={[XC, Y(CFG.top), 0]}><sphereGeometry args={[R + 0.006, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><Glass /></mesh>
      <mesh ref={closed} position={[XC, 0, 0]}><cylinderGeometry args={[R, R, 1, 24]} /><Hg /></mesh>
      <mesh ref={air} position={[XC, 0, 0]}><cylinderGeometry args={[R * 0.96, R * 0.96, 1, 24]} /><meshStandardMaterial color="#fde68a" transparent opacity={0.22} depthWrite={false} /></mesh>
      <mesh ref={openTube} position={[XO, 0, 0]}><cylinderGeometry args={[R + 0.006, R + 0.006, 60 * K, 24, 1, true]} /><Glass /></mesh>
      <mesh ref={open} position={[XO, 0, 0]}><cylinderGeometry args={[R, R, 1, 24]} /><Hg /></mesh>
      <Rope radius={R * 0.7} colour="#3f3f46" points={() => { const s = useBoyle.getState(); const ob = Math.max(2, s.limb - 42); return [[XC, Y(6), 0], [XC, Y(2), 0.02], [0, Y(0.5), 0.05], [XO, Y(Math.min(ob, 2)), 0.02], [XO, Y(ob), 0]]; }} />
      <group position={[XC - 0.12, Y(60), -0.06]} rotation={UPRIGHT}><Rule length={120 * K} units={120} major={10} minor={1} width={0.09} thickness={0.01} /></group>
      <group position={[XO + 0.13, Y(60), -0.06]} rotation={UPRIGHT}><Rule length={120 * K} units={120} major={10} minor={1} width={0.09} thickness={0.01} /></group>
      <group position={[0.95, 0, 0]}>
        <Box size={[0.24, 1.9, 0.05]} position={[0, 1.0, -0.06]} colour="#334155" />
        <mesh position={[0, 0.85, 0]}><cylinderGeometry args={[0.03, 0.03, 1.5, 20, 1, true]} /><Glass /></mesh>
        <mesh position={[0, 0.1 + (76 * K) / 2, 0]}><cylinderGeometry args={[0.024, 0.024, 76 * K, 20]} /><Hg /></mesh>
        <Box size={[0.18, 0.08, 0.12]} position={[0, 0.08, 0]} colour="#a16207" metal={0.6} />
      </group>
    </>
  );
}
export default BoyleBench;
