/** The shaken tube (the oil creeping back to the top) and two beakers for the drop test. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box } from '../../../../../shared/station/bench3d.jsx';
import { useEmulsion } from '../engine/useEmulsion.js';
import { OILS, filmMm, typeOf } from '../engine/emulsion.js';

const H = 1.0; const WATER = new THREE.Color('#7dd3fc'); const MILK = new THREE.Color('#fdfbea');
function Liquid({ innerRef, radius }) {
  return <mesh ref={innerRef}><cylinderGeometry args={[radius, radius, 1, 32]} /><meshStandardMaterial transparent opacity={0.8} roughness={0.25} /></mesh>;
}
const place = (mesh, bottom, height, colour, opacity = 0.8) => {
  mesh.visible = height > 0.0005; mesh.scale.y = Math.max(height, 0.0005); mesh.position.y = bottom + height / 2;
  mesh.material.color.copy(colour); mesh.material.opacity = opacity;
};

export function EmulsionBench() {
  const low = useRef(); const top = useRef(); const cloudW = useRef(); const beadW = useRef(); const cloudO = useRef(); const beadO = useRef(); const tube = useRef();
  const oil = useRef(new THREE.Color()); const mix = useRef(new THREE.Color());
  useFrame(({ clock }) => {
    const s = useEmulsion.getState(); oil.current.set(OILS[s.oil].colour);
    const empty = s.tube === 'empty';
    if (empty) { place(low.current, 0.1, 0, WATER); place(top.current, 0.1, 0, oil.current); }
    else if (s.tube === 'filled') { place(low.current, 0.1, H / 2, WATER, 0.45); place(top.current, 0.1 + H / 2, H / 2, oil.current, 0.75); }
    else {
      const film = filmMm(s.standS, s.tSep); const thick = film >= 0.3 ? Math.max(0.014, (film / 60) * H) : 0;
      const w = s.agent === 'limewater' && s.pct > 0 ? 0.45 : 0.75;
      mix.current.copy(oil.current).lerp(MILK, w);
      const settled = Math.min(1, film / 30);
      mix.current.lerp(WATER, settled * 0.7);
      place(low.current, 0.1, H - thick, mix.current, 0.92 - settled * 0.4); place(top.current, 0.1 + H - thick, thick, oil.current, 0.95);
    }
    const t = s.tube === 'standing' && s.standS < 1.5 ? Math.sin(clock.elapsedTime * 38) * 0.05 : 0;
    tube.current.rotation.z = t;
    const type = typeOf(s.agent, s.agent === 'none' ? 0 : s.pct);
    cloudW.current.visible = s.dropped && type === 'oil-in-water'; beadW.current.visible = s.dropped && type !== 'oil-in-water';
    cloudO.current.visible = s.dropped && type === 'water-in-oil'; beadO.current.visible = s.dropped && type !== 'water-in-oil';
  });
  return (
    <>
      <Studio benchRadius={2.4} />
      <Box size={[0.5, 0.08, 0.34]} position={[-0.25, 0.04, 0]} colour="#92400e" />
      <group position={[-0.25, 0, 0]}>
        <group ref={tube}>
          <mesh position={[0, 0.1 + H / 2 + 0.06, 0]}><cylinderGeometry args={[0.15, 0.15, H + 0.14, 32, 1, true]} /><meshStandardMaterial color="#e2e8f0" transparent opacity={0.16} side={2} depthWrite={false} /></mesh>
          <Liquid innerRef={low} radius={0.14} />
          <Liquid innerRef={top} radius={0.142} />
          <mesh position={[0, 0.1 + H + 0.17, 0]}><cylinderGeometry args={[0.16, 0.15, 0.08, 32]} /><meshStandardMaterial color="#a8a29e" /></mesh>
        </group>
      </group>
      {[['water', '#7dd3fc', 0.38, cloudW, beadW], ['oil', '#d4a017', 0.88, cloudO, beadO]].map(([name, colour, x, cloud, bead]) => (
        <group key={name} position={[x, 0, 0.12]}>
          <mesh position={[0, 0.14, 0]}><cylinderGeometry args={[0.19, 0.19, 0.28, 32, 1, true]} /><meshStandardMaterial color="#e2e8f0" transparent opacity={0.18} side={2} depthWrite={false} /></mesh>
          <mesh position={[0, 0.11, 0]}><cylinderGeometry args={[0.18, 0.18, 0.2, 32]} /><meshStandardMaterial color={colour} transparent opacity={name === 'oil' ? 0.5 : 0.3} depthWrite={false} /></mesh>
          <mesh ref={cloud} position={[0, 0.16, 0]} scale={[1, 0.45, 1]}><sphereGeometry args={[0.14, 20, 14]} /><meshStandardMaterial color="#fefce8" transparent opacity={0.55} depthWrite={false} /></mesh>
          <mesh ref={bead} position={[0, 0.06, 0]}><sphereGeometry args={[0.045, 20, 14]} /><meshStandardMaterial color="#fefce8" /></mesh>
        </group>
      ))}
    </>
  );
}
export default EmulsionBench;
