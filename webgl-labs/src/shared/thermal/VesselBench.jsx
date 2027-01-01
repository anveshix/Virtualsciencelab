/** A vessel on its stand: liquid, lid, jacket, stirrer, steam and a thermometer whose thread follows the reading. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../three/Studio.jsx';
import { Box } from '../station/bench3d.jsx';
import { FINISH } from './cooling.js';

export function makeVesselBench(useStore, { look, tube = false }) {
  return function VesselBench() {
    const thread = useRef(); const steam = useRef(); const liquidMesh = useRef();
    const finish = useStore((s) => look(s).finish); const lid = useStore((s) => look(s).lid); const colour = useStore((s) => look(s).colour);
    const jacket = useStore((s) => look(s).jacket);
    const f = FINISH[finish] ?? FINISH.glass;
    const R = tube ? 0.11 : 0.3; const H = tube ? 0.85 : 0.6; const base = tube ? 0.5 : 0.12;
    useFrame(({ clock }) => {
      const s = useStore.getState(); const l = look(s);
      const top = 0.18 + Math.max(0, Math.min(110, s.reading)) * 0.009; thread.current.scale.y = top; thread.current.position.y = base + 0.18 + top / 2;
      const fill = Math.max(0.05, Math.min(1, l.fill ?? 0.7)) * H; liquidMesh.current.scale.y = fill; liquidMesh.current.position.y = base + fill / 2;
      if (l.liquidColour) liquidMesh.current.material.color.set(l.liquidColour);
      const hot = Math.max(0, (s.reading - 55) / 40);
      steam.current.visible = hot > 0 && !l.lid && !tube;
      steam.current.children.forEach((m, i) => { const p = (clock.elapsedTime * 0.35 + i / 5) % 1; m.position.set(Math.sin(i * 2.4 + p * 3) * 0.08, base + H + p * 0.6, Math.cos(i * 1.7) * 0.08); m.scale.setScalar(0.4 + p); m.material.opacity = Math.min(0.28, hot * 0.3) * (1 - p); });
    });
    return (
      <>
        <Studio benchRadius={2.2} />
        {jacket ? <mesh position={[0, base + H * 0.45, 0]}><cylinderGeometry args={[R + 0.17, R + 0.17, H * 0.9, 48, 1, true, Math.PI * 0.3, Math.PI * 1.4]} /><meshStandardMaterial color="#7c5a36" roughness={0.9} side={2} /></mesh> : null}
        <mesh position={[0, base + H / 2, 0]}>
          <cylinderGeometry args={[R, R, H, 48, 1, true]} />
          {f.clear || tube ? <meshPhysicalMaterial color="#e2e8f0" transparent opacity={0.18} roughness={0.04} side={2} depthWrite={false} /> : <meshStandardMaterial color={f.colour} metalness={f.metal} roughness={f.rough} side={2} transparent opacity={0.55} />}
        </mesh>
        <mesh position={[0, base + 0.005, 0]}><cylinderGeometry args={[R, R, 0.01, 48]} /><meshStandardMaterial color={f.colour} metalness={f.metal} roughness={f.rough} /></mesh>
        <mesh ref={liquidMesh} position={[0, base, 0]}><cylinderGeometry args={[R * 0.97, R * 0.97, 1, 48]} /><meshStandardMaterial color={colour} transparent opacity={0.6} /></mesh>
        {lid ? <mesh position={[0, base + H + 0.015, 0]}><cylinderGeometry args={[R + 0.015, R + 0.015, 0.03, 48]} /><meshStandardMaterial color="#a16207" roughness={0.6} /></mesh> : null}
        <group position={[tube ? 0.02 : 0.1, 0, 0]}>
          <mesh position={[0, base + 0.18 + 0.6, 0]}><cylinderGeometry args={[0.022, 0.022, 1.2, 16]} /><meshPhysicalMaterial color="#f8fafc" transparent opacity={0.28} depthWrite={false} /></mesh>
          <mesh position={[0, base + 0.16, 0]}><sphereGeometry args={[0.032, 16, 16]} /><meshStandardMaterial color="#ef4444" /></mesh>
          <mesh ref={thread} position={[0, base + 0.2, 0]}><cylinderGeometry args={[0.007, 0.007, 1, 8]} /><meshStandardMaterial color="#ef4444" emissive="#7f1d1d" /></mesh>
        </group>
        {tube ? null : <Box size={[0.012, H * 1.5, 0.012]} position={[-0.16, base + H * 0.75, 0.04]} colour="#b45309" metal={0.8} />}
        <group ref={steam}>{[0, 1, 2, 3, 4].map((i) => <mesh key={i}><sphereGeometry args={[0.06, 12, 12]} /><meshBasicMaterial color="#f1f5f9" transparent opacity={0} depthWrite={false} /></mesh>)}</group>
        <Box size={[tube ? 0.6 : 1.1, 0.1, tube ? 0.4 : 0.9]} position={[0, 0.05, 0]} colour="#3f3f46" />
        {tube ? <><Box size={[0.05, 1.7, 0.05]} position={[-0.35, 0.85, -0.1]} colour="#334155" metal={0.6} /><Box size={[0.32, 0.04, 0.04]} position={[-0.2, base + H * 0.8, -0.05]} colour="#334155" metal={0.6} /></> : null}
      </>
    );
  };
}
