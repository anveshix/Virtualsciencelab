/** The calorimeter, its lid, thermometer and stirrer; beside it the salt on a watch glass or the second liquid; a water bath and a fume cupboard when used. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../three/Studio.jsx';
import { Box } from '../station/bench3d.jsx';
import { SALTS } from './physics.js';

const R = 0.2; const H = 0.5; const X = -0.18; const SIDE = 0.46;
const column = (t) => 0.08 + Math.max(0, Math.min(1, (t - 10) / 40)) * 0.55;
const WALL = {
  polystyrene: { color: '#f8fafc', opacity: 0.38, roughness: 0.95, metalness: 0 },
  vacuum: { color: '#94a3b8', opacity: 0.34, roughness: 0.25, metalness: 0.9 },
  glass: { color: '#e2e8f0', opacity: 0.16, roughness: 0.03, metalness: 0 },
};

function Thermometer({ mercury }) {
  return (
    <group>
      <mesh position={[0, 0.44, 0]}><cylinderGeometry args={[0.018, 0.018, 0.76, 16]} /><meshStandardMaterial color="#e2e8f0" transparent opacity={0.4} /></mesh>
      <mesh ref={mercury}><cylinderGeometry args={[0.007, 0.007, 1, 10]} /><meshStandardMaterial color="#ef4444" /></mesh>
      <mesh position={[0, 0.09, 0]}><sphereGeometry args={[0.022, 14, 14]} /><meshStandardMaterial color="#ef4444" /></mesh>
    </group>
  );
}

export function CalorimeterBench({ useStore }) {
  const liquid = useRef(); const mercury = useRef(); const mercury2 = useRef(); const rod = useRef(); const lid = useRef(); const second = useRef(); const heap = useRef(); const level2 = useRef();
  const mode = useStore((s) => s.mode); const calorimeter = useStore((s) => s.calorimeter); const where = useStore((s) => s.where);
  const place = useStore((s) => s.place); const solute = useStore((s) => s.solute); const mass = useStore((s) => s.mass);

  useFrame(({ clock }) => {
    const s = useStore.getState(); const mixed = s.cup === 'mixed';
    const vol = s.mode === 'neutralisation' ? s.volume * (mixed ? 2 : 1) : s.mode === 'mixing' ? s.volume * (mixed ? 1 : 1 - s.fraction) : s.volume;
    const h = Math.max(0.004, Math.min(H - 0.03, (vol / 320) * H));
    liquid.current.scale.y = h; liquid.current.position.y = 0.04 + h / 2;
    const tint = s.mode === 'dissolution' && mixed ? SALTS[s.solute].tint : null;
    liquid.current.material.color.set(tint ?? (s.mode === 'mixing' ? '#fde68a' : '#7dd3fc'));
    liquid.current.material.opacity = tint ? 0.25 + 0.6 * s.p : 0.32;
    const c = column(s.th); mercury.current.scale.y = c; mercury.current.position.y = 0.09 + c / 2;
    rod.current.position.y = s.stirrer === 'stirring' ? Math.sin(clock.elapsedTime * 9) * 0.05 : 0;
    lid.current.position.set(s.lid === 'on' ? 0 : -0.46, s.lid === 'on' ? H + 0.03 : 0.02, 0);
    if (heap.current) heap.current.visible = !mixed;
    if (second.current) {
      const v2 = s.mode === 'mixing' ? s.volume * s.fraction : s.volume;
      const h2 = Math.max(0.004, Math.min(0.34, (v2 / 220) * 0.34));
      level2.current.visible = !mixed; level2.current.scale.y = h2; level2.current.position.y = 0.03 + h2 / 2;
      const c2 = column(s.th2); mercury2.current.scale.y = c2; mercury2.current.position.y = 0.09 + c2 / 2;
    }
  });
  const wall = WALL[calorimeter];
  return (
    <>
      <Studio benchRadius={2.2} />
      <group position={[X, 0, 0]}>
        <mesh position={[0, H / 2, 0]}><cylinderGeometry args={[R, R * 0.86, H, 40, 1, true]} /><meshStandardMaterial {...wall} transparent side={2} depthWrite={false} /></mesh>
        <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[R * 0.87, R * 0.87, 0.03, 40]} /><meshStandardMaterial {...wall} transparent /></mesh>
        <mesh ref={liquid}><cylinderGeometry args={[R * 0.9, R * 0.86, 1, 40]} /><meshStandardMaterial color="#7dd3fc" transparent opacity={0.3} depthWrite={false} /></mesh>
        <group position={[0.06, 0, 0.02]}><Thermometer mercury={mercury} /></group>
        <group ref={rod}>
          <mesh position={[-0.08, 0.4, 0]}><cylinderGeometry args={[0.008, 0.008, 0.68, 10]} /><meshStandardMaterial color="#cbd5e1" metalness={0.4} /></mesh>
          <mesh position={[-0.08, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.045, 0.008, 8, 24]} /><meshStandardMaterial color="#cbd5e1" metalness={0.4} /></mesh>
        </group>
        <group ref={lid}><mesh><cylinderGeometry args={[R * 1.07, R * 1.07, 0.045, 40]} /><meshStandardMaterial color="#e5e7eb" transparent opacity={0.75} /></mesh></group>
      </group>
      {mode === 'dissolution' ? (
        <group position={[SIDE, 0, 0.05]}>
          <mesh position={[0, 0.025, 0]}><cylinderGeometry args={[0.17, 0.12, 0.035, 32]} /><meshStandardMaterial color="#e2e8f0" transparent opacity={0.35} /></mesh>
          <mesh ref={heap} position={[0, 0.045 + 0.03 * Math.cbrt(mass), 0]}><coneGeometry args={[0.055 * Math.cbrt(mass), 0.06 * Math.cbrt(mass), 24]} /><meshStandardMaterial color={SALTS[solute].powder} roughness={1} /></mesh>
        </group>
      ) : (
        <group ref={second} position={[SIDE, 0, 0]}>
          <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.15, 0.15, 0.4, 32, 1, true]} /><meshStandardMaterial color="#e2e8f0" transparent opacity={0.16} side={2} depthWrite={false} /></mesh>
          <mesh ref={level2}><cylinderGeometry args={[0.142, 0.142, 1, 32]} /><meshStandardMaterial color={mode === 'mixing' ? '#c4b5fd' : '#86efac'} transparent opacity={0.34} depthWrite={false} /></mesh>
          <group position={[0.05, 0, 0.02]}><Thermometer mercury={mercury2} /></group>
        </group>
      )}
      {place === 'bath' && mode !== 'dissolution' ? <mesh position={[(X + SIDE) / 2, 0.055, 0]}><boxGeometry args={[1.15, 0.11, 0.6]} /><meshStandardMaterial color="#38bdf8" transparent opacity={0.22} depthWrite={false} /></mesh> : null}
      {where === 'hood' && mode === 'mixing' ? (
        <group position={[0.06, 0, -0.05]}>
          {[-0.82, 0.82].map((x) => <Box key={x} size={[0.04, 1.3, 0.04]} position={[x, 0.65, -0.34]} colour="#64748b" metal={0.6} />)}
          <Box size={[1.68, 0.08, 0.4]} position={[0, 1.34, -0.2]} colour="#475569" metal={0.5} />
          <mesh position={[0, 0.65, -0.37]}><boxGeometry args={[1.64, 1.3, 0.01]} /><meshStandardMaterial color="#1e293b" /></mesh>
        </group>
      ) : null}
    </>
  );
}
export default CalorimeterBench;
