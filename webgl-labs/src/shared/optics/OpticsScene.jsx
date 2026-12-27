/**
 * The optical-bench scene, drawn from the same state the image is traced from: the rail with its scale, the three uprights each standing
 * at its mark (and the light itself at the mark plus that upright's index error), the mirror on its stand with its mask, the lamp's lit
 * gauze or the distant window, the white card with the picture that really falls on it or the image pin and the real image floating in
 * the air, the knitting needle for the index correction, and — if asked for — the paths of the light. One scene unit is 13.3 cm (U = 0.075).
 */
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Line } from '@react-three/drei';
import { Studio } from '../three/Studio.jsx';
import { MIRRORS, APERTURES, AP_FULL, ART, WINDOW_ART, CARD, NEEDLE, OBJ_H, sag, contrast } from './optics.js';

export const U = 0.055;
export const X0 = 30; export const AXIS_H = 17; export const RAIL_H = 3; export const RAIL_D = 4.2;          // cm: bench reading at x = 0 in the scene, height of the optical axis, rail size
export const wx = (cm) => (cm - X0) * U; export const wy = (cm) => (AXIS_H + cm) * U;
export const c = (cm) => cm * U;

export function useCanvasTexture(w, h, draw, deps = []) {
  const [canvas, tex] = useMemo(() => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return [c, t];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { const g = canvas.getContext('2d'); if (g) { g.clearRect(0, 0, w, h); draw(g, w, h); tex.needsUpdate = true; } // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return tex;
}

/** The bench scale: a boxwood strip with a millimetre, half-centimetre and centimetre ticks and the centimetres numbered every ten. */
function paintScale(g, w, h) {
  g.fillStyle = '#d9d2bd'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#17120a'; g.font = '700 21px sans-serif'; g.textAlign = 'center';
  const per = w / 100;
  for (let k = 0; k <= 1000; k += 1) {
    const x = (k / 10) * per; const len = k % 10 === 0 ? 30 : k % 5 === 0 ? 20 : 11;
    g.fillRect(x - (k % 10 === 0 ? 1.4 : 0.7), 0, k % 10 === 0 ? 2.8 : 1.4, len);
    if (k % 100 === 0) g.fillText(String(k / 10), Math.min(w - 14, Math.max(14, x)), 56);
  }
}

/** Lines of the figure, drawn as the lamp's gauze: a lit square with dark wires. */
export function paintFigure(g, w, h) {
  g.fillStyle = '#fff1c4'; g.fillRect(0, 0, w, h);
  const sx = w / 2; const sy = h / 2;
  g.strokeStyle = '#1b1b1b'; g.lineCap = 'butt';
  for (const [x1, y1, x2, y2, lw] of ART) { g.lineWidth = Math.max(1.2, lw * sx); g.beginPath(); g.moveTo(sx + x1 * sx, sy - y1 * sy); g.lineTo(sx + x2 * sx, sy - y2 * sy); g.stroke(); }
}

/** The window far away: sky, a frame, two bars and a bracket at the upper left to tell which way up it is. */
export function paintWindow(g, w, h) {
  const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, '#9ed2ff'); grad.addColorStop(1, '#e7f4ff');
  g.fillStyle = '#1c2230'; g.fillRect(0, 0, w, h); g.fillStyle = grad; g.fillRect(0.04 * w, 0.06 * h, 0.92 * w, 0.88 * h);
  g.strokeStyle = '#2a2f3a'; g.lineWidth = 0.025 * w; g.strokeRect(0.04 * w, 0.06 * h, 0.92 * w, 0.88 * h);
  g.lineWidth = 0.02 * w; g.beginPath(); g.moveTo(w / 2, 0.06 * h); g.lineTo(w / 2, 0.94 * h); g.moveTo(0.04 * w, h / 2); g.lineTo(0.96 * w, h / 2); g.stroke();
  g.lineWidth = 0.05 * w; g.beginPath(); g.moveTo(0.04 * w, 0.06 * h); g.lineTo(0.3 * w, 0.06 * h); g.moveTo(0.04 * w, 0.06 * h); g.lineTo(0.04 * w, 0.34 * h); g.stroke();
}

/** What is on the card, as the card panel draws it (40 px to the cm): the figure inverted, blurred by σ, as faint as its lines are after the blur. */
export function paintCard(g, vw, object) {
  const PX = 40; const W = CARD.w * PX; const H = CARD.h * PX;
  g.fillStyle = '#8b909b'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1;
  for (let i = 1; i < CARD.w; i += 1) { g.beginPath(); g.moveTo(i * PX, 0); g.lineTo(i * PX, H); g.stroke(); }
  for (let i = 1; i < CARD.h; i += 1) { g.beginPath(); g.moveTo(0, i * PX); g.lineTo(W, i * PX); g.stroke(); }
  const lamp = object === 'lamp'; const k = vw.scale; const sg = vw.sigma;
  const P = (x, y) => [W / 2 + k * x * PX, H / 2 - (k * y + vw.off) * PX];
  if (!vw.real && lamp) {
    const r = Math.min(300, Math.max(10, vw.spot.rho * PX));
    const grad = g.createRadialGradient(W / 2, H / 2 - vw.off * PX, 0, W / 2, H / 2 - vw.off * PX, r);
    grad.addColorStop(0, 'rgba(255,243,207,0.55)'); grad.addColorStop(1, 'rgba(255,243,207,0)');
    g.fillStyle = grad; g.fillRect(0, 0, W, H); return;
  }
  const [cx, cy] = P(0, 0); const half = (lamp ? 1 : 0.06) * Math.abs(k) * PX; const hh = (lamp ? 1 : 0.045) * Math.abs(k) * PX;
  g.save();
  if ('filter' in g) g.filter = `blur(${Math.max(0.4, sg * PX).toFixed(2)}px)`;
  g.globalAlpha = Math.max(0.25, Math.min(1, Math.sqrt(vw.bright)));
  g.fillStyle = '#fff3cf'; g.fillRect(cx - half, cy - hh, 2 * half, 2 * hh);
  g.restore();
  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.strokeStyle = '#1f2937'; g.lineCap = 'butt';
  for (const s of lamp ? ART : WINDOW_ART) {
    const [x1, y1] = P(s[0], s[1]); const [x2, y2] = P(s[2], s[3]); const w = s[4] * Math.abs(k);
    g.globalAlpha = contrast(w, sg) * 0.95; g.lineWidth = Math.max(0.6, Math.hypot(w, 2.355 * sg) * PX);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  }
  g.restore();
}

export const Steel = (props) => <meshStandardMaterial color="#b8c1cf" metalness={0.9} roughness={0.3} {...props} />;

export function Rail() {
  const scale = useCanvasTexture(4096, 64, paintScale, []);
  return (
    <group>
      <mesh position={[wx(50), c(RAIL_H / 2), 0]}><boxGeometry args={[c(104), c(RAIL_H), c(RAIL_D)]} /><meshStandardMaterial color="#465069" metalness={0.5} roughness={0.42} /></mesh>
      <mesh position={[wx(50), c(RAIL_H - 1.05), c(RAIL_D / 2) + 0.001]}><planeGeometry args={[c(100), c(1.8)]} /><meshBasicMaterial map={scale} toneMapped={false} /></mesh>
    </group>
  );
}

/** A carriage on the rail with its index pointer at the mark, and the rod up to the clamp. `top` is the height (cm above the table) of the top of the rod. */
export function Upright({ mark, top, z = 0 }) {
  const rodLo = RAIL_H + 1.4;
  return (
    <group position={[wx(mark), 0, 0]}>
      <mesh position={[0, c(RAIL_H + 0.7), 0]}><boxGeometry args={[c(5), c(1.4), c(RAIL_D + 0.2)]} /><meshStandardMaterial color="#59647e" metalness={0.5} roughness={0.45} /></mesh>
      <mesh position={[0, c(RAIL_H + 0.7), c(RAIL_D / 2 + 0.2)]}><boxGeometry args={[c(0.25), c(1.4), c(0.25)]} /><meshStandardMaterial color="#ef4444" emissive="#991b1b" /></mesh>
      <mesh position={[0, c((top + rodLo) / 2), c(z)]}><cylinderGeometry args={[c(0.45), c(0.45), c(top - rodLo), 16]} /><Steel /></mesh>
    </group>
  );
}

function MirrorUnit({ useStore }) {
  const id = useStore((s) => s.mirrorId); const ap = useStore((s) => s.aperture);
  const mark = useStore((s) => s.mirrorX); const dm = useStore((s) => s.d.mir); const ym = useStore((s) => s.mirrorY);
  const R = MIRRORS[id].R; const semi = APERTURES[ap].semi;
  const cap = useMemo(() => {
    const th = Math.asin(AP_FULL / R);
    const g = new THREE.SphereGeometry(R * U, 72, 20, 0, Math.PI * 2, 0, th);
    g.rotateZ(Math.PI / 2); g.translate(R * U, 0, 0); return g;
  }, [R]);
  const rim = c(sag(R, AP_FULL));
  return (
    <group>
      <Upright mark={mark} top={AXIS_H + ym - AP_FULL - 1.6} />
      <group position={[wx(mark + dm), wy(ym), 0]}>
        <mesh geometry={cap}><meshStandardMaterial color="#e9eef6" metalness={1} roughness={0.05} envMapIntensity={2.2} emissive="#2a4768" emissiveIntensity={0.55} side={THREE.DoubleSide} /></mesh>
        <mesh position={[-c(0.9), 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[c(AP_FULL + 0.9), c(AP_FULL + 0.9), c(1.6), 56]} /><meshStandardMaterial color="#2c3448" metalness={0.6} roughness={0.45} /></mesh>
        <mesh position={[rim * 0.5, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[c(AP_FULL + 0.45), c(AP_FULL + 0.45), rim + 0.002, 56, 1, true]} /><meshStandardMaterial color="#3b445a" metalness={0.7} roughness={0.4} side={THREE.DoubleSide} /></mesh>
        <mesh position={[rim + 0.003, 0, 0]} rotation-y={Math.PI / 2}><ringGeometry args={[c(semi), c(AP_FULL + 0.5), 64]} /><meshStandardMaterial color={semi < AP_FULL ? '#8a6b3f' : '#27304a'} roughness={0.9} side={THREE.DoubleSide} /></mesh>
        <mesh position={[-c(0.9), -c(AP_FULL + 1.9), 0]}><boxGeometry args={[c(2.2), c(2.4), c(2.2)]} /><meshStandardMaterial color="#59647e" metalness={0.5} roughness={0.45} /></mesh>
      </group>
    </group>
  );
}

/** The lamp with its lit gauze. `facing` is the way the light goes: −1 towards the left (a mirror bench: the lamp is to the right of the mirror), +1 towards the right (a lens bench). */
export function LampUnit({ useStore, facing = -1 }) {
  const on = useStore((s) => s.object === 'lamp');
  const mark = useStore((s) => s.objectX); const d = useStore((s) => s.d.obj);
  const fig = useCanvasTexture(256, 256, paintFigure, []);
  if (!on) return null;
  const half = c(OBJ_H / 2);
  return (
    <group>
      <Upright mark={mark} top={AXIS_H - 4.4} />
      <group position={[wx(mark + d), wy(0), 0]} scale-x={-facing}>
        <mesh position={[c(5.4), 0, 0]}><boxGeometry args={[c(10), c(8), c(8)]} /><meshStandardMaterial color="#6b768d" metalness={0.45} roughness={0.5} /></mesh>
        <mesh position={[c(0.2), 0, 0]}><boxGeometry args={[c(0.4), c(4.4), c(4.4)]} /><meshStandardMaterial color="#1a1e29" roughness={0.8} /></mesh>
        <mesh position={[-c(0.02), 0, 0]} rotation-y={-Math.PI / 2}><planeGeometry args={[2 * half, 2 * half]} /><meshBasicMaterial map={fig} toneMapped={false} /></mesh>
        <pointLight position={[-c(2.5), 0, 0]} intensity={0.9} distance={2.5} color="#ffe3a0" />
      </group>
    </group>
  );
}

/** The distant window: far beyond the end of the bench, large and bright, facing the mirror. */
export function WindowFar({ useStore, at = 108, facing = -1, turn = 0 }) {
  const on = useStore((s) => s.object === 'window');
  const tex = useCanvasTexture(256, 192, paintWindow, []);
  if (!on) return null;
  return (
    <group position={[wx(at), c(AXIS_H + 4), -c(8)]} rotation-y={turn}><group scale-x={-facing}>
      <mesh rotation-y={-Math.PI / 2}><planeGeometry args={[c(40), c(30)]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
      <mesh position={[c(0.8), 0, 0]}><boxGeometry args={[c(1.2), c(34), c(44)]} /><meshStandardMaterial color="#141824" roughness={0.9} /></mesh>
    </group></group>
  );
}

export function ScreenUnit({ useStore }) {
  const mark = useStore((s) => s.screenX); const d = useStore((s) => s.d.scr); const y = useStore((s) => s.screenY);
  const kind = useStore((s) => s.screenKind); const vw = useStore((s) => s.vw); const object = useStore((s) => s.object);
  const card = useCanvasTexture(CARD.w * 40, CARD.h * 40, (g) => paintCard(g, vw, object), [vw, object]);
  const x = wx(mark + d); const m = Math.abs(vw.scale);
  const bar = Math.min(5, 2 * m);
  return (
    <group>
      <Upright mark={mark} top={AXIS_H + y - (kind === 'card' ? CARD.h / 2 + 0.4 : 12)} z={kind === 'card' ? 0 : 2.4} />
      {kind === 'card' ? (
        <group position={[x, wy(y), 0]}>
          <mesh position={[c(0.2), 0, 0]}><boxGeometry args={[c(0.3), c(CARD.h + 0.6), c(CARD.w + 0.6)]} /><meshStandardMaterial color="#d7dbe3" roughness={0.8} /></mesh>
          <mesh rotation-y={-Math.PI / 2}><planeGeometry args={[c(CARD.w), c(CARD.h)]} /><meshBasicMaterial map={card} toneMapped={false} side={THREE.DoubleSide} /></mesh>
        </group>
      ) : (
        <group position={[x, wy(y), 0]}>
          <mesh position={[0, -c(6), 0]}><cylinderGeometry args={[c(0.1), c(0.1), c(12), 10]} /><Steel color="#f1f5f9" /></mesh>
          <mesh position={[0, c(0.35), 0]}><coneGeometry args={[c(0.1), c(0.7), 10]} /><Steel color="#f1f5f9" /></mesh>
          <mesh position={[0, -c(12), c(1.2)]} rotation-x={Math.PI / 2}><cylinderGeometry args={[c(0.2), c(0.2), c(2.4), 10]} /><Steel /></mesh>
          {vw.real ? (
            <group position={[wx(vw.focus.x) - x, c(vw.yImage - y), 0]}>
              <mesh><boxGeometry args={[c(0.12), c(bar), c(0.12)]} /><meshBasicMaterial color="#fde68a" toneMapped={false} /></mesh>
              <mesh><boxGeometry args={[c(0.12), c(0.12), c(bar)]} /><meshBasicMaterial color="#fde68a" toneMapped={false} /></mesh>
            </group>
          ) : null}
        </group>
      )}
    </group>
  );
}

function NeedleUnit({ useStore }) {
  const needle = useStore((s) => s.needle); const mark = useStore((s) => s.mirrorX); const dm = useStore((s) => s.d.mir);
  if (!needle) return null;
  const x0 = wx(mark + dm); const L = c(NEEDLE);
  return (
    <mesh position={[x0 + L / 2, wy(0) - c(2.4), c(1.2)]} rotation-z={Math.PI / 2}><cylinderGeometry args={[c(0.18), c(0.18), L, 10]} /><Steel color="#e2e8f0" /></mesh>
  );
}

const PATH = { in: { c: '#fcd34d', w: 1.6, o: 0.85 }, out: { c: '#fb923c', w: 2.1, o: 0.95 }, virtual: { c: '#94a3b8', w: 1.2, o: 0.7 } };
export function Rays({ useStore }) {
  const rays = useStore((s) => s.rays);
  if (!rays) return null;
  return (
    <group>
      {rays.map((p, i) => {
        const st = PATH[p.kind];
        return <Line key={i} points={p.pts.map(([x, y]) => [wx(x), wy(y), 0.002])} color={p.tag === 'top' ? '#7dd3fc' : st.c} lineWidth={st.w} transparent opacity={st.o} dashed={p.kind === 'virtual'} dashSize={0.04} gapSize={0.035} />;
      })}
    </group>
  );
}

export function OpticsScene({ useStore }) {
  return (
    <>
      <Studio benchRadius={7} shadowScale={12} benchColour="#161e33" />
      <Rail />
      <MirrorUnit useStore={useStore} />
      <LampUnit useStore={useStore} />
      <WindowFar useStore={useStore} />
      <ScreenUnit useStore={useStore} />
      <NeedleUnit useStore={useStore} />
      <Rays useStore={useStore} />
    </>
  );
}

export default OpticsScene;
