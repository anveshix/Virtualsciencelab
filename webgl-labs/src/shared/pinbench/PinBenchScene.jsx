/** The drawing board: paper, the glass, the pins, and the pencil lines. 1 cm on the paper = 0.04 world units; paper y is towards the back of the bench. */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Edges } from '@react-three/drei';
import { Studio } from '../three/Studio.jsx';
import { Box, Rope, useCanvasTexture } from '../station/bench3d.jsx';
import { PRISMS } from './physics.js';

const K = 0.04; const PW = 32; const PH = 24; const PX = 20;                 // paper size in cm, canvas pixels per cm
const at = ([x, y], h = 0) => [x * K, h, -y * K];

function Pin({ id, colour, useStore }) {
  const g = useRef();
  useFrame(() => { const p = useStore.getState().pins?.[id]; g.current.visible = Boolean(p); if (p) g.current.position.set(p[0] * K, 0, -p[1] * K); });
  return (
    <group ref={g}>
      <mesh position={[0, 0.07, 0]}><cylinderGeometry args={[0.0035, 0.0035, 0.14, 8]} /><meshStandardMaterial color="#d1d5db" metalness={0.9} roughness={0.25} /></mesh>
      <mesh position={[0, 0.148, 0]}><sphereGeometry args={[0.014, 16, 12]} /><meshStandardMaterial color={colour} roughness={0.4} /></mesh>
    </group>
  );
}

export function PinBenchScene({ useStore, kind }) {
  const glass = useRef();
  const sig = useStore((s) => `${s.board}|${s.acts}`);
  const tex = useCanvasTexture(PW * PX, PH * PX, (x, w, h) => {
    const s = useStore.getState(); const px = ([a, b]) => [w / 2 + a * PX, h / 2 - b * PX];
    x.fillStyle = '#f5f2e9'; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(90,110,140,0.32)'; x.lineWidth = 1;
    for (let c = -PW / 2; c <= PW / 2; c += 1) { const [a] = px([c, 0]); x.beginPath(); x.moveTo(a, 0); x.lineTo(a, h); x.stroke(); }
    for (let r = -PH / 2; r <= PH / 2; r += 1) { const [, b] = px([0, r]); x.beginPath(); x.moveTo(0, b); x.lineTo(w, b); x.stroke(); }
    const line = (pts, col, wd = 1.6, dash = []) => { x.strokeStyle = col; x.lineWidth = wd; x.setLineDash(dash); x.beginPath(); pts.forEach((p, i) => { const [a, b] = px(p); if (i) x.lineTo(a, b); else x.moveTo(a, b); }); x.stroke(); x.setLineDash([]); };
    if (s.outline) line([...s.outline, s.outline[0]], '#475569', 1.8);
    if (s.pins) for (const [id, p] of Object.entries(s.pins)) { const [a, b] = px(p); x.fillStyle = '#1e293b'; x.beginPath(); x.arc(a, b, 2.6, 0, 7); x.fill(); x.fillStyle = '#475569'; x.font = '15px sans-serif'; x.fillText(id.toUpperCase(), a + 6, b - 5); }
    const L = s.lines;
    if (L && s.board === 'drawn') {
      line([s.pins.p1, L.entry], '#b91c1c'); line([L.exit, s.pins.p4], '#1d4ed8'); line([L.entry, L.exit], '#a16207', 1.3, [6, 4]);
      for (const [n, c] of [[L.n1, L.entry], [L.n2, L.exit]]) line([[c[0] - 3 * n[0], c[1] - 3 * n[1]], [c[0] + 3 * n[0], c[1] + 3 * n[1]]], '#64748b', 1.2, [8, 5]);
    }
  }, [sig]);
  useFrame(() => {
    const s = useStore.getState();
    if (glass.current) glass.current.visible = s.board !== 'drawn';
  });
  const geometry = useStore((s) => (kind === 'prism' ? `p${s.prism}` : `s${s.thick}${s.glass}`));
  const glassGeo = useMemo(() => {
    const s = useStore.getState(); const P = kind === 'prism' ? (() => { const p = PRISMS[s.prism]; const A = p.trueA * Math.PI / 180; const L = p.side; const sx = L * Math.sin(A / 2); const H = L * Math.cos(A / 2); return [[-sx, -H / 2], [0, H / 2], [sx, -H / 2]]; })()
      : (() => { const t = { 1.5: 1.53, 3: 3.02, 4.5: 4.47 }[s.thick]; return [[-t / 2, -4.5], [-t / 2, 4.5], [t / 2, 4.5], [t / 2, -4.5]]; })();
    const sh = new THREE.Shape(P.map(([a, b]) => new THREE.Vector2(a * K, b * K))); const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.055, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2); return geo;
  }, [geometry]); // eslint-disable-line react-hooks/exhaustive-deps
  const revealed = useStore((s) => s.revealed);
  const truth = () => { const s = useStore.getState(); if (!s.pins || !s.ray) return [[0, 0, 0], [0, 0, 0]]; const L = s.lines; const e = L ? L.entry : s.pins.p2; return [at(s.pins.p1, 0.005), at(e, 0.005), at(s.ray.exit, 0.005), at([s.ray.exit[0] + s.ray.out.dx * 12, s.ray.exit[1] + s.ray.out.dy * 12], 0.005)]; };
  return (
    <>
      <Studio benchRadius={2.4} />
      <Box size={[PW * K + 0.16, 0.05, PH * K + 0.16]} position={[0, -0.0265, 0]} colour="#7c5a36" />
      <mesh position={[0, 0.0012, 0]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[PW * K, PH * K]} /><meshStandardMaterial map={tex} color="#a9a69c" roughness={0.96} /></mesh>
      <mesh ref={glass} geometry={glassGeo} position={[0, 0.002, 0]} castShadow><meshPhysicalMaterial color="#a8d8ea" transparent opacity={0.4} roughness={0.04} metalness={0} clearcoat={1} />{/* glass on white paper is all but invisible without its edges */}<Edges key={geometry} threshold={20} color="#1f5f75" lineWidth={1.5} /></mesh>
      <Pin id="p1" colour="#ef4444" useStore={useStore} /><Pin id="p2" colour="#ef4444" useStore={useStore} />
      <Pin id="p3" colour="#3b82f6" useStore={useStore} /><Pin id="p4" colour="#3b82f6" useStore={useStore} />
      {revealed ? <Rope points={truth} radius={0.0035} colour="#facc15" /> : null}
    </>
  );
}
export default PinBenchScene;
