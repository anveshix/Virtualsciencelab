/** A conical flask on the cross (or on white paper), its thermometer, a water bath while warming, and a stop watch. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color } from 'three';
import { Studio } from '../three/Studio.jsx';
import { Box } from '../station/bench3d.jsx';
import { ROOM, blueness, totalMl, visibility } from './physics.js';

const CLEAR = new Color('#bae6fd'); const MILK = new Color('#fef3c7'); const NAVY = new Color('#172554');
const neckR = 0.085; const baseR = 0.3; const bodyH = 0.42;

export function ClockBench({ useStore }) {
  const liquid = useRef(); const mercury = useRef(); const hand = useRef(); const cross = useRef(); const bath = useRef();
  const kind = useStore((s) => s.kind);
  useFrame(() => {
    const s = useStore.getState(); const h = Math.max(0.03, Math.min(0.3, totalMl(s) * 0.0042));
    const top = baseR - (baseR - neckR) * (h / bodyH);
    liquid.current.scale.set(1, h, 1); liquid.current.position.y = 0.05 + h / 2;
    liquid.current.geometry.parameters.radiusTop !== undefined && (liquid.current.userData.top = top);
    const m = liquid.current.material;
    if (s.kind === 'thio') {
      const cloud = 1 - Math.min(1, visibility(s) / (s.cross === 'faint' ? 0.35 : 1));
      m.color.copy(CLEAR).lerp(MILK, cloud); m.opacity = 0.22 + 0.72 * cloud;
      cross.current.children.forEach((c) => { c.material.opacity = Math.max(0.03, visibility(s)); });
    } else {
      const blue = blueness(s);
      m.color.copy(CLEAR).lerp(NAVY, blue); m.opacity = 0.24 + 0.72 * blue;
    }
    const c = 0.1 + Math.max(0, Math.min(1, (s.th - 10) / 60)) * 0.5; mercury.current.scale.y = c; mercury.current.position.y = 0.1 + c / 2;
    hand.current.rotation.z = -((s.elapsed % 60) / 60) * Math.PI * 2;
    bath.current.visible = s.flask !== 'running' && Math.abs(s.target - ROOM) > 0.5;
  });
  return (
    <>
      <Studio benchRadius={2.1} />
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.8, 0.8]} /><meshStandardMaterial color="#f8fafc" roughness={0.9} /></mesh>
      {kind === 'thio' ? (
        <group ref={cross} position={[0, 0.018, 0]}>
          {[Math.PI / 4, -Math.PI / 4].map((a) => <mesh key={a} rotation={[-Math.PI / 2, 0, a]}><planeGeometry args={[0.46, 0.055]} /><meshBasicMaterial color="#111827" transparent /></mesh>)}
        </group>
      ) : null}
      <mesh position={[0, 0.04 + bodyH / 2, 0]}><cylinderGeometry args={[neckR, baseR, bodyH, 40, 1, true]} /><meshStandardMaterial color="#e2e8f0" transparent opacity={0.16} roughness={0.03} side={2} depthWrite={false} /></mesh>
      <mesh position={[0, 0.04 + bodyH + 0.09, 0]}><cylinderGeometry args={[neckR, neckR, 0.18, 32, 1, true]} /><meshStandardMaterial color="#e2e8f0" transparent opacity={0.18} side={2} depthWrite={false} /></mesh>
      <mesh ref={liquid}><cylinderGeometry args={[0.2, baseR * 0.96, 1, 40]} /><meshStandardMaterial color="#bae6fd" transparent opacity={0.25} depthWrite={false} /></mesh>
      <group position={[0.035, 0, 0]}>
        <mesh position={[0, 0.46, 0]}><cylinderGeometry args={[0.014, 0.014, 0.8, 14]} /><meshStandardMaterial color="#e2e8f0" transparent opacity={0.4} /></mesh>
        <mesh ref={mercury}><cylinderGeometry args={[0.006, 0.006, 1, 10]} /><meshStandardMaterial color="#ef4444" /></mesh>
      </group>
      <group ref={bath}>
        <mesh position={[0, 0.09, 0]}><cylinderGeometry args={[0.46, 0.46, 0.17, 48, 1, true]} /><meshStandardMaterial color="#94a3b8" transparent opacity={0.35} side={2} depthWrite={false} /></mesh>
        <mesh position={[0, 0.07, 0]}><cylinderGeometry args={[0.45, 0.45, 0.11, 48]} /><meshStandardMaterial color="#38bdf8" transparent opacity={0.22} depthWrite={false} /></mesh>
      </group>
      <group position={[0.62, 0.2, 0.18]} rotation={[-0.35, -0.25, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.17, 0.17, 0.07, 40]} /><meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} /></mesh>
        <mesh position={[0, 0, 0.037]}><circleGeometry args={[0.14, 40]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        <group ref={hand} position={[0, 0, 0.042]}><mesh position={[0, 0.055, 0]}><boxGeometry args={[0.012, 0.12, 0.006]} /><meshStandardMaterial color="#dc2626" /></mesh></group>
        <Box size={[0.04, 0.05, 0.04]} position={[0, 0.2, 0]} colour="#94a3b8" metal={0.7} />
      </group>
    </>
  );
}
export default ClockBench;
