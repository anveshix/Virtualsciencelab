/** Two beakers of salt solution, a metal strip in each, the salt bridge between them and the voltmeter behind. */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Rope, useCanvasTexture } from '../../../../../shared/station/bench3d.jsx';
import { useNernst } from '../engine/useNernst.js';
import { METALS } from '../engine/nernst.js';

const XA = -0.46; const XC = 0.46;
const strength = (c) => 0.16 + 0.16 * (3 + Math.log10(c));

function Beaker({ x, metal, conc, tarnished }) {
  const m = METALS[metal];
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, 0.24, 0]}><cylinderGeometry args={[0.22, 0.22, 0.48, 36, 1, true]} /><meshStandardMaterial color="#e2e8f0" transparent opacity={0.16} side={2} depthWrite={false} /></mesh>
      <mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.21, 0.21, 0.31, 36]} /><meshStandardMaterial color={m.solution} transparent opacity={strength(conc)} depthWrite={false} /></mesh>
      <Box size={[0.08, 0.5, 0.015]} position={[x < 0 ? -0.09 : 0.09, 0.33, 0]} colour={tarnished ? '#57534e' : m.metal} metal={tarnished ? 0.2 : 0.9} />
    </group>
  );
}
function Meter() {
  const needle = useRef(); const meter = useNernst((s) => s.meter);
  const shown = useNernst((s) => (s.meter === 'digital' ? `${s.V.toFixed(3)} V` : ''));
  const tex = useCanvasTexture(256, 96, (x, w, h) => {
    x.fillStyle = meter === 'digital' ? '#022c22' : '#f8fafc'; x.fillRect(0, 0, w, h);
    if (meter === 'digital') { x.fillStyle = '#34d399'; x.font = 'bold 52px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(shown, w / 2, h / 2); } else { x.strokeStyle = '#0f172a'; x.lineWidth = 2; for (let i = 0; i <= 20; i += 1) { const a = Math.PI * (0.75 - (i / 20) * 0.5); x.beginPath(); x.moveTo(w / 2 + Math.cos(a) * 70, h + 6 - Math.sin(a) * 70); x.lineTo(w / 2 + Math.cos(a) * 82, h + 6 - Math.sin(a) * 82); x.stroke(); } x.fillStyle = '#0f172a'; x.font = '18px sans-serif'; x.fillText('0        V        2', 44, h - 8); }
  }, [shown, meter]);
  useFrame(() => { needle.current.rotation.z = Math.PI / 4 - (Math.max(0, Math.min(2, useNernst.getState().V)) / 2) * (Math.PI / 2); });
  return (
    <group position={[0, 0.72, -0.36]}>
      <Box size={[0.52, 0.3, 0.1]} position={[0, 0, 0]} colour="#334155" metal={0.4} />
      <mesh position={[0, 0.01, 0.056]}><planeGeometry args={[0.44, 0.17]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
      <group ref={needle} position={[0, -0.07, 0.062]} visible={meter === 'coil'}><mesh position={[0, 0.06, 0]}><boxGeometry args={[0.008, 0.12, 0.004]} /><meshStandardMaterial color="#dc2626" /></mesh></group>
      <Box size={[0.03, 0.03, 0.03]} position={[-0.18, -0.12, 0.06]} colour="#0f172a" />
      <Box size={[0.03, 0.03, 0.03]} position={[0.18, -0.12, 0.06]} colour="#dc2626" />
    </group>
  );
}
export function CellBench() {
  const anode = useNernst((s) => s.anode); const cathode = useNernst((s) => s.cathode); const ac = useNernst((s) => s.anodeConc); const cc = useNernst((s) => s.cathodeConc);
  const strips = useNernst((s) => s.strips); const bridge = useNernst((s) => s.bridge);
  const tube = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.3, 0.16, 0.08], [-0.28, 0.56, 0.08], [-0.12, 0.66, 0.08], [0.12, 0.66, 0.08], [0.28, 0.56, 0.08], [0.3, 0.16, 0.08]].map((p) => new THREE.Vector3(...p))), 60, 0.035, 14), []);
  const tarnished = strips === 'tarnished';
  return (
    <>
      <Studio benchRadius={2.2} />
      <Beaker x={XA} metal={anode} conc={ac} tarnished={tarnished} />
      <Beaker x={XC} metal={cathode} conc={cc} tarnished={tarnished} />
      {bridge === 'in' ? <mesh geometry={tube}><meshStandardMaterial color="#fef9c3" transparent opacity={0.62} /></mesh> : null}
      <Meter />
      <Rope points={() => [[-0.55, 0.57, 0], [-0.62, 0.78, -0.2], [-0.4, 0.66, -0.3], [-0.18, 0.6, -0.3]]} radius={0.008} colour="#0f172a" />
      <Rope points={() => [[0.55, 0.57, 0], [0.62, 0.78, -0.2], [0.4, 0.66, -0.3], [0.18, 0.6, -0.3]]} radius={0.008} colour="#dc2626" />
    </>
  );
}
export default CellBench;
