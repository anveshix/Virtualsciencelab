/** The travelling microscope: base, pillar with its scale, the carriage and tube that wind up and down, the stage with paper, slab and powder. 1 cm = 0.1 world unit. */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Cyl, useCanvasTexture } from '../../../../../shared/station/bench3d.jsx';
import { GRAIN, POINTS, WD, thicknessAt } from '../engine/microscope.js';

const K = 0.1;

export function MicroscopeBench({ useStore }) {
  const carriage = useRef(); const tube = useRef(); const disc = useRef(); const slab = useRef(); const powder = useRef(); const vern = useRef();
  const slabKey = useStore((s) => `${s.slab}|${s.point}`);
  const heavy = useStore((s) => s.powder === 'heavy');
  const paper = useCanvasTexture(512, 320, (x, w, h) => {
    x.fillStyle = '#ecebe3'; x.fillRect(0, 0, w, h); x.strokeStyle = '#141a2b'; x.lineWidth = 3;
    for (const p of POINTS) { const cx = w / 2 + p * 40; x.beginPath(); x.moveTo(cx - 14, h / 2); x.lineTo(cx + 14, h / 2); x.moveTo(cx, h / 2 - 14); x.lineTo(cx, h / 2 + 14); x.stroke(); }
  });
  const scale = useCanvasTexture(64, 1300, (x, w, h) => {
    x.fillStyle = '#d8d5c8'; x.fillRect(0, 0, w, h); x.fillStyle = '#1f2937'; x.font = '15px sans-serif';
    for (let cm = 0; cm <= 13; cm += 1) { const y = h - cm * 100; x.fillRect(w - 34, y - 1, 34, 2); if (cm < 13) x.fillText(String(cm), 4, y - 4); for (let mm = 1; mm < 10; mm += 1) x.fillRect(w - (mm === 5 ? 24 : 14), y - mm * 10, mm === 5 ? 24 : 14, 1); }
  });
  const grains = useMemo(() => { const h = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); }; return Array.from({ length: 110 }, (_, k) => [h(k + 1) - 0.5, (h(k + 211) - 0.5) * 0.5]); }, []);
  const t = thicknessAt(useStore.getState().slab, useStore.getState().point);
  useFrame(() => {
    const s = useStore.getState(); const tip = K * (s.c - s.hidden.W + WD); const x = POINTS[s.point - 1] * K;
    if (tube.current) { tube.current.position.x += (x - tube.current.position.x) * 0.25; tube.current.position.y = tip; }
    if (carriage.current) carriage.current.position.y = tip + 0.12;
    if (vern.current) vern.current.position.y = K * s.c + (K * (WD - s.hidden.W) + 0.12);
    if (disc.current) { disc.current.position.set(tube.current ? tube.current.position.x : x, K * (s.c - s.hidden.W), 0); }
    if (slab.current) { slab.current.visible = s.setup !== 'bare'; const tt = thicknessAt(s.slab, s.point); slab.current.scale.y = tt / 1; slab.current.position.y = (K * tt) / 2; }
    if (powder.current) { powder.current.visible = s.setup === 'dusted'; powder.current.position.y = K * (thicknessAt(s.slab, s.point) + GRAIN[s.powder]) + 0.003; }
  });
  const scaleY0 = 0.01;
  return (
    <>
      <Studio benchRadius={1.7} />
      <Box size={[1.5, 0.05, 0.95]} position={[0, -0.025, -0.08]} colour="#3b4252" metal={0.5} rough={0.5} />
      <Box size={[0.9, 0.05, 0.6]} position={[0, -0.0025, 0]} colour="#8b8d94" metal={0.4} rough={0.45} />
      <mesh position={[0, 0.0012, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.8, 0.5]} /><meshStandardMaterial map={paper} roughness={0.95} /></mesh>
      <Cyl r={0.04} h={1.5} position={[0, 0.75, -0.42]} colour="#9aa3b2" />
      <mesh position={[0.045, 0.65 + scaleY0, -0.385]}><planeGeometry args={[0.05, 1.3]} /><meshStandardMaterial map={scale} roughness={0.6} /></mesh>
      <group ref={carriage} position={[0, 0.4, 0]}>
        <Box size={[0.13, 0.09, 0.09]} position={[0, 0, -0.42]} colour="#475569" metal={0.6} />
        <Box size={[0.05, 0.05, 0.42]} position={[0, 0, -0.21]} colour="#475569" metal={0.6} />
      </group>
      <Box ref={vern} size={[0.07, 0.012, 0.012]} position={[0.07, 0.4, -0.38]} colour="#fbbf24" metal={0.2} />
      <group ref={tube} position={[0, 0.3, 0]}>
        <Cyl r={0.03} r2={0.045} h={0.06} position={[0, 0.03, 0]} colour="#222a36" />
        <Cyl r={0.045} h={0.62} position={[0, 0.37, 0]} colour="#27303f" />
        <Cyl r={0.032} h={0.16} position={[0, 0.76, 0]} colour="#11151d" />
        <Box size={[0.3, 0.02, 0.02]} position={[0, 0.2, 0]} colour="#475569" metal={0.6} />
      </group>
      <mesh ref={disc} rotation-x={-Math.PI / 2}><circleGeometry args={[0.16, 48]} /><meshBasicMaterial color="#fbbf24" transparent opacity={0.14} depthWrite={false} /></mesh>
      <mesh ref={slab} position={[0, K * t / 2, 0]} key={slabKey}><boxGeometry args={[0.8, K, 0.4]} /><meshPhysicalMaterial color="#cfe6ee" transparent opacity={0.3} roughness={0.04} clearcoat={1} /></mesh>
      <group ref={powder}>{grains.map(([gx, gz], k) => <mesh key={k} position={[gx * 0.76, 0, gz * 0.7]}><sphereGeometry args={[heavy ? 0.0055 : 0.0032, 8, 6]} /><meshStandardMaterial color="#e3cf6a" /></mesh>)}</group>
    </>
  );
}
export default MicroscopeBench;
