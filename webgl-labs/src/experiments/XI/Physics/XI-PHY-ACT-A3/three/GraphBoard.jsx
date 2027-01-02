/** A drawing board facing the student: the graph paper, drawn live, and a transparent ruler lying along the line. */
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, useCanvasTexture } from '../../../../../shared/station/bench3d.jsx';
import { useGraph } from '../engine/useGraph.js';
import { CFG, DATASETS, pageRows, position, ruler, scales } from '../engine/graph.js';

const W = 1024; const H = 768; const L = 96; const B = 74; const T = 22; const R = 22;
const X = (cm) => L + (cm / CFG.W) * (W - L - R); const Y = (cm) => H - B - (cm / CFG.H) * (H - B - T);
const BW = 2.0; const BH = 1.5;
const local = (px, py) => [(px / W - 0.5) * BW, (0.5 - py / H) * BH];
const tidy = (v) => String(+v.toFixed(3));

function draw(c) {
  const s = useGraph.getState(); const d = DATASETS[s.dataset]; const { ux, uy } = scales(s);
  c.fillStyle = '#f8f5ec'; c.fillRect(0, 0, W, H);
  for (let cm = 0; cm <= CFG.W + 1e-9; cm += 0.5) { c.strokeStyle = cm % 1 ? '#d6e4d9' : '#a9c7b1'; c.lineWidth = cm % 1 ? 1 : 1.6; c.beginPath(); c.moveTo(X(cm), Y(0)); c.lineTo(X(cm), Y(CFG.H)); c.stroke(); }
  for (let cm = 0; cm <= CFG.H + 1e-9; cm += 0.5) { c.strokeStyle = cm % 1 ? '#d6e4d9' : '#a9c7b1'; c.lineWidth = cm % 1 ? 1 : 1.6; c.beginPath(); c.moveTo(X(0), Y(cm)); c.lineTo(X(CFG.W), Y(cm)); c.stroke(); }
  c.strokeStyle = '#111827'; c.lineWidth = 3; c.beginPath(); c.moveTo(X(0), Y(CFG.H)); c.lineTo(X(0), Y(0)); c.lineTo(X(CFG.W), Y(0)); c.stroke();
  c.fillStyle = '#111827'; c.font = '600 20px system-ui'; c.textAlign = 'center';
  for (let cm = 0; cm <= CFG.W; cm += 2) c.fillText(tidy(cm * ux), X(cm), Y(0) + 26);
  c.textAlign = 'right';
  for (let cm = 2; cm <= CFG.H; cm += 2) c.fillText(tidy(cm * uy), X(0) - 10, Y(cm) + 7);
  c.textAlign = 'center'; c.font = '700 24px system-ui';
  c.fillText(`${d.x.name} / ${d.x.unit}   (1 cm = ${tidy(ux)})`, (X(0) + X(CFG.W)) / 2, H - 14);
  c.save(); c.translate(24, (Y(0) + Y(CFG.H)) / 2); c.rotate(-Math.PI / 2); c.fillText(`${d.y.name} / ${d.y.unit}   (1 cm = ${tidy(uy)})`, 0, 0); c.restore();
  const { yl, yr } = ruler(s);
  c.save(); c.beginPath(); c.rect(X(0), Y(CFG.H), X(CFG.W) - X(0), Y(0) - Y(CFG.H)); c.clip();
  c.strokeStyle = '#1d4ed8'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(X(0), Y(yl)); c.lineTo(X(CFG.W), Y(yr)); c.stroke();
  for (const r of pageRows(s)) {
    const { px, py } = position(s, r);
    c.strokeStyle = '#b91c1c'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(X(px) - 8, Y(py) - 8); c.lineTo(X(px) + 8, Y(py) + 8); c.moveTo(X(px) + 8, Y(py) - 8); c.lineTo(X(px) - 8, Y(py) + 8); c.stroke();
    if (r.bars === 'drawn') { const e = r.err / uy; c.beginPath(); c.moveTo(X(px), Y(py - e)); c.lineTo(X(px), Y(py + e)); c.moveTo(X(px) - 7, Y(py - e)); c.lineTo(X(px) + 7, Y(py - e)); c.moveTo(X(px) - 7, Y(py + e)); c.lineTo(X(px) + 7, Y(py + e)); c.stroke(); }
  }
  c.restore();
}

export function GraphBoard() {
  const key = useGraph((s) => `${s.dataset}|${s.xScale}|${s.yScale}|${s.origin}|${s.left}|${s.right}|${pageRows(s).map((r) => `${r.n}${r.bars}`).join(',')}`);
  const tex = useCanvasTexture(W, H, draw, [key]);
  const left = useGraph((s) => ruler(s).yl); const right = useGraph((s) => ruler(s).yr);
  const a = local(X(0), Y(left)); const b = local(X(CFG.W), Y(right));
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]); const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return (
    <>
      <Studio benchRadius={2.4} />
      <group position={[0, 0.95, 0]} rotation={[-0.16, 0, 0]}>
        <Box size={[BW + 0.16, BH + 0.16, 0.05]} position={[0, 0, -0.03]} colour="#6b4f37" rough={0.8} />
        <mesh><planeGeometry args={[BW, BH]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
        <mesh position={[(a[0] + b[0]) / 2 + Math.sin(ang) * 0.045, (a[1] + b[1]) / 2 - Math.cos(ang) * 0.045, 0.02]} rotation={[0, 0, ang]}>
          <boxGeometry args={[len, 0.085, 0.012]} />
          <meshStandardMaterial color="#93c5fd" transparent opacity={0.28} roughness={0.1} />
        </mesh>
      </group>
      <Box size={[0.1, 0.25, 0.4]} position={[-0.85, 0.12, -0.14]} colour="#3a4150" />
      <Box size={[0.1, 0.25, 0.4]} position={[0.85, 0.12, -0.14]} colour="#3a4150" />
    </>
  );
}
export default GraphBoard;
