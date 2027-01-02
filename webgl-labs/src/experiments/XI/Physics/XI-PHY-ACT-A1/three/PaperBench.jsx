/** The desk: the strip with its ruled marks, the object laid along it, and the metre rule alongside. 1 world unit = 10 cm. */
import { useMemo } from 'react';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Rule, useCanvasTexture } from '../../../../../shared/station/bench3d.jsx';
import { usePaper } from '../engine/usePaper.js';
import { CFG, OBJECTS, POINTS, laid } from '../engine/paper.js';

const U = 0.1; const X0 = -0.75; const SPAN = CFG.strip + CFG.edge + 0.1;

function Strip() {
  const key = usePaper((s) => `${s.marks?.join(',') ?? ''}|${s.flat}|${s.point}`);
  const tex = useCanvasTexture(2048, 256, (x, w, h) => {
    const s = usePaper.getState(); const px = (cm) => ((cm + CFG.edge) / SPAN) * w;
    x.fillStyle = '#f1ead6'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#475569'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, h * 0.5); x.lineTo(w, h * 0.5); x.stroke();
    x.strokeStyle = '#111827'; x.fillStyle = '#111827'; x.font = '600 44px system-ui'; x.textAlign = 'center';
    laid(s).forEach((cm, i) => {
      const d = i * (s.marks[1] ? Math.round(s.marks[1] * 10) / 10 : 1); const whole = Math.abs(d - Math.round(d)) < 0.04;
      x.lineWidth = Math.max(2, (POINTS[s.point].width / SPAN) * w);
      x.beginPath(); x.moveTo(px(cm), h * 0.5); x.lineTo(px(cm), h * (whole ? 0.83 : 0.68)); x.stroke();
      if (whole) x.fillText(String(Math.round(d)), px(cm), h * 0.98);
    });
  }, [key]);
  const curl = usePaper((s) => (s.flat === 'flat' ? 1 : CFG.curl));
  const len = SPAN * U;
  return (
    <mesh position={[X0 - CFG.edge * U + (len * curl) / 2, 0.006, 0.03]} rotation={[-Math.PI / 2, 0, 0]} scale={[curl, 1, 1]} receiveShadow>
      <planeGeometry args={[len, 0.22]} />
      <meshStandardMaterial map={tex} roughness={0.9} />
    </mesh>
  );
}

function ObjectOnStrip() {
  const kind = usePaper((s) => s.object); const start = usePaper((s) => s.start); const L = usePaper((s) => s.hidden.lengths[s.object]);
  const len = L * U; const x = X0 - (start === 'edge' ? CFG.edge * U : 0); const h = OBJECTS[kind].h * U * 0.6 + 0.01;
  const body = useMemo(() => {
    if (kind === 'pencil') return <><mesh position={[(len - 0.09) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.032, 0.032, len - 0.09, 6]} /><meshStandardMaterial color="#f59e0b" /></mesh><mesh position={[len - 0.045, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.032, 0.09, 6]} /><meshStandardMaterial color="#e7c39a" /></mesh></>;
    if (kind === 'eraser') return <Box size={[len, 0.09, 0.1]} position={[len / 2, 0.01, 0]} colour="#f472b6" />;
    if (kind === 'card') return <Box size={[len, 0.008, 0.18]} position={[len / 2, -0.005, 0]} colour="#93c5fd" />;
    if (kind === 'clip') return <><Box size={[len, 0.012, 0.012]} position={[len / 2, 0, -0.035]} colour="#cbd5e1" metal={0.9} /><Box size={[len * 0.8, 0.012, 0.012]} position={[len * 0.5, 0, 0.005]} colour="#cbd5e1" metal={0.9} /><Box size={[len, 0.012, 0.012]} position={[len / 2, 0, 0.035]} colour="#cbd5e1" metal={0.9} /><Box size={[0.012, 0.012, 0.082]} position={[0.006, 0, 0]} colour="#cbd5e1" metal={0.9} /><Box size={[0.012, 0.012, 0.082]} position={[len - 0.006, 0, 0]} colour="#cbd5e1" metal={0.9} /></>;
    return <><Box size={[len - 0.28, 0.018, 0.035]} position={[(len - 0.28) / 2, 0, 0]} colour="#a8b3c4" metal={0.9} /><mesh position={[len - 0.15, 0, 0]} scale={[1.5, 0.22, 0.9]}><sphereGeometry args={[0.1, 24, 16]} /><meshStandardMaterial color="#b9c3d3" metalness={0.95} roughness={0.2} /></mesh></>;
  }, [kind, len]);
  return <group position={[x, h, -0.055]}>{body}</group>;
}

export function PaperBench() {
  return (
    <>
      <Studio benchRadius={2.2} />
      <Box size={[2.1, 0.04, 0.9]} position={[0, -0.022, 0.05]} colour="#6b4f37" rough={0.85} />
      <Strip />
      <ObjectOnStrip />
      <group position={[X0 + 0.75, 0.012, 0.24]}><Rule length={1.5} units={15} major={1} minor={0.1} width={0.1} thickness={0.014} /></group>
    </>
  );
}
export default PaperBench;
