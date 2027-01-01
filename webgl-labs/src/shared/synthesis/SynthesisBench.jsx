/** Flask in its bath, beaker of ice water, suction funnel, balance and melting-point bath. Colours follow the chemistry. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Studio } from '../three/Studio.jsx';
import { Box, Cyl } from '../station/bench3d.jsx';
import { mass } from './physics.js';

const BROWN = new THREE.Color('#5b3413');
const Glass = ({ args, position, open = true }) => (<mesh position={position}><cylinderGeometry args={[...args, 36, 1, open]} /><meshStandardMaterial color="#e2e8f0" transparent opacity={0.16} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} /></mesh>);

export function SynthesisBench({ useStore, recipe }) {
  const flask = useRef(); const water = useRef(); const ppt = useRef(); const cake = useRef(); const heap = useRef(); const oil = useRef(); const bathWater = useRef(); const ice = useRef(); const thread = useRef();
  const colour = useRef(new THREE.Color()); const product = useRef(new THREE.Color(recipe.product.colour));
  useFrame(() => {
    const s = useStore.getState();
    const reacting = s.prep === 'reacting'; const th = Math.max(1e-6, recipe.theoretical({ a1: 1, a2: 1, a3: 1 }));
    const made = recipe.crude(s.y); const done = Math.min(1, made.product / recipe.product.M / (0.05 * th));
    const tar = Math.min(0.8, (made.tar ?? 0) / Math.max(0.5, made.product + made.tar));
    colour.current.set('#d6e4f0').lerp(product.current, done).lerp(BROWN, tar);
    flask.current.material.color.copy(colour.current);
    flask.current.visible = reacting || s.prep === 'ready';
    water.current.visible = s.prep === 'poured';
    ppt.current.visible = s.prep === 'poured';
    const collected = s.solid && (s.prep === 'filtered' || s.prep === 'purified');
    const amount = collected ? Math.min(1, mass(s.solid) / 8) : 0;
    const dirt = collected ? Math.min(0.7, (s.solid.byproduct + s.solid.tar + s.solid.start) / Math.max(0.01, s.solid.product + s.solid.byproduct + s.solid.tar + s.solid.start)) : 0;
    colour.current.copy(product.current).lerp(BROWN, dirt);
    for (const m of [cake.current, heap.current]) m.material.color.copy(colour.current);
    ppt.current.material.color.copy(product.current).lerp(BROWN, tar);
    cake.current.visible = collected && s.weighed === null; cake.current.scale.y = 0.2 + amount;
    heap.current.visible = collected && s.weighed !== null; heap.current.scale.setScalar(0.5 + amount);
    ice.current.visible = s.bath === 'ice'; bathWater.current.material.color.set(s.bath === 'hot' ? '#f97316' : s.bath === 'warm' ? '#fbbf24' : '#7dd3fc'); bathWater.current.visible = s.bath !== 'room';
    oil.current.material.color.set('#fde68a').lerp(BROWN, Math.min(0.5, Math.max(0, s.mpBath - 100) / 250));
    thread.current.visible = s.tube !== null;
  });
  return (
    <>
      <Studio benchRadius={3} />
      <group position={[-0.8, 0, 0]}>
        <Glass args={[0.31, 0.28, 0.2]} position={[0, 0.1, 0]} />
        <mesh ref={bathWater} position={[0, 0.075, 0]}><cylinderGeometry args={[0.28, 0.26, 0.13, 36]} /><meshStandardMaterial transparent opacity={0.35} depthWrite={false} /></mesh>
        <group ref={ice}>{[[-0.21, 0.14, 0.06], [0.2, 0.13, 0.08], [-0.08, 0.13, -0.2], [0.15, 0.15, -0.16], [0.02, 0.12, 0.22]].map((p) => <Box key={p.join()} size={[0.09, 0.08, 0.09]} position={p} rotation={[0.4, 0.7, 0.2]} colour="#f0f9ff" rough={0.2} />)}</group>
        <mesh ref={flask} position={[0, 0.2, 0]}><cylinderGeometry args={[0.11, 0.23, 0.24, 36]} /><meshStandardMaterial transparent opacity={0.85} roughness={0.15} /></mesh>
        <Glass args={[0.07, 0.25, 0.42]} position={[0, 0.3, 0]} />
        <Glass args={[0.07, 0.07, 0.18]} position={[0, 0.6, 0]} />
      </group>
      <group position={[-0.25, 0, 0.1]}>
        <Glass args={[0.24, 0.22, 0.4]} position={[0, 0.2, 0]} />
        <mesh ref={water} position={[0, 0.16, 0]}><cylinderGeometry args={[0.21, 0.2, 0.28, 36]} /><meshStandardMaterial color="#bae6fd" transparent opacity={0.3} depthWrite={false} /></mesh>
        <mesh ref={ppt} position={[0, 0.06, 0]}><cylinderGeometry args={[0.19, 0.19, 0.07, 36]} /><meshStandardMaterial roughness={1} /></mesh>
      </group>
      <group position={[0.27, 0, -0.1]}>
        <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.09, 0.24, 0.4, 36]} /><meshStandardMaterial color="#e2e8f0" transparent opacity={0.22} depthWrite={false} /></mesh>
        <Cyl r={0.05} r2={0.2} h={0.14} position={[0, 0.5, 0]} colour="#e2e8f0" metal={0.1} rough={0.6} />
        <mesh ref={cake} position={[0, 0.59, 0]}><cylinderGeometry args={[0.17, 0.17, 0.08, 36]} /><meshStandardMaterial roughness={1} /></mesh>
      </group>
      <group position={[0.74, 0, 0.18]}>
        <Box size={[0.42, 0.1, 0.34]} position={[0, 0.05, 0]} colour="#334155" metal={0.4} />
        <Cyl r={0.15} h={0.02} position={[0, 0.12, 0]} colour="#cbd5e1" />
        <mesh ref={heap} position={[0, 0.15, 0]}><sphereGeometry args={[0.07, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial roughness={1} /></mesh>
      </group>
      <group position={[1.14, 0, -0.1]}>
        <Glass args={[0.17, 0.17, 0.5]} position={[0, 0.25, 0]} />
        <mesh ref={oil} position={[0, 0.2, 0]}><cylinderGeometry args={[0.16, 0.16, 0.36, 32]} /><meshStandardMaterial transparent opacity={0.55} depthWrite={false} /></mesh>
        <Cyl r={0.018} h={0.95} position={[0.03, 0.55, 0]} colour="#f1f5f9" metal={0.1} />
        <Cyl r={0.026} h={0.07} position={[0.03, 0.09, 0]} colour="#94a3b8" />
        <group ref={thread}><Cyl r={0.008} h={0.34} position={[-0.01, 0.24, 0]} colour="#fef3c7" metal={0} /></group>
      </group>
    </>
  );
}
export default SynthesisBench;
