/**
 * The needle-over-a-mirror bench (XII-PHY-B08), drawn from the same state the light is traced from: a concave mirror lying face up in its dish, the liquid in it at
 * the depth the student poured, and a stand with a steel needle clamped horizontally with its tip over the middle. The stand's scale runs up its rod, and the
 * clamp's index line stands against it at the reading the gauge shows. The real image of the tip floats in the air as a ghost of the needle, inverted, and — if asked
 * for — the paths of the light. One scene unit is 18.2 cm (U = 0.055).
 */
import { useMemo } from 'react';
import * as THREE from 'three';
import { Line } from '@react-three/drei';
import { Studio } from '../three/Studio.jsx';
import { useCanvasTexture, Steel } from '../optics/OpticsScene.jsx';
import { MIRRORS, LIQUIDS, RIM, MAX_DEPTH, sagOf, coverRadius } from './stand.js';

export const U = 0.055;
export const c = (cm) => cm * U;
export const POLE_Y = 3.0;                   // cm: the pole of the mirror above the table
export const TOP = 66;                       // cm: the length of the stand's scale
export const NEEDLE_LEN = 20;                // cm: the needle between the clamp and its tip
const ROD_X = -(NEEDLE_LEN + 1.2);           // cm: the stand's rod, behind the clamp
const PPCM = 20;                             // pixels per cm on the scale's picture
const COLOUR = { water: '#7cc4f2', glycerine: '#e8d9a0', kerosene: '#e9b660', turpentine: '#d8e29a' };

/** The stand's scale: a boxwood strip, 0 at the bottom, a tick every millimetre, longer at the half and whole centimetres, numbered every five. */
function paintStandScale(g, w, h) {
  g.fillStyle = '#d9d2bd'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#17120a'; g.font = '700 15px sans-serif'; g.textAlign = 'left';
  for (let k = 0; k <= TOP * 10; k += 1) {
    const y = h - (k / 10) * PPCM; const len = k % 10 === 0 ? 26 : k % 5 === 0 ? 18 : 10;
    g.fillRect(0, y - (k % 10 === 0 ? 1.1 : 0.5), len, k % 10 === 0 ? 2.2 : 1);
    if (k % 50 === 0 && k > 0) g.fillText(String(k / 10), 30, y + 5);
  }
}

/** The surface of revolution of the mirror: r from `a` to `b` along the sphere of radius R, the pole at y = 0 (scene units, y up). */
function bowl(R, a, b, lift = 0, n = 36) {
  const pts = [];
  for (let i = 0; i <= n; i += 1) { const r = a + ((b - a) * i) / n; pts.push(new THREE.Vector2(c(r), c(sagOf(R, r) + lift))); }
  return new THREE.LatheGeometry(pts, 72);
}

function Dish({ useStore }) {
  const id = useStore((s) => s.mirrorId); const lid = useStore((s) => s.liquidId); const t = useStore((s) => s.depth);
  const m = MIRRORS[id]; const R = m.R; const rOut = m.ap + RIM;
  const surface = useMemo(() => bowl(R, 0, m.ap), [R, m.ap]);
  const edge = useMemo(() => bowl(R, m.ap, rOut, 0.01, 6), [R, m.ap, rOut]);
  const puck = useMemo(() => {
    const pts = [new THREE.Vector2(0, -c(POLE_Y)), new THREE.Vector2(c(rOut + 0.3), -c(POLE_Y)), new THREE.Vector2(c(rOut + 0.3), c(sagOf(R, rOut) - 0.02))];
    for (let i = 24; i >= 0; i -= 1) { const r = (rOut * i) / 24; pts.push(new THREE.Vector2(c(r), c(sagOf(R, r) - 0.02))); }
    return new THREE.LatheGeometry(pts, 72);
  }, [R, rOut]);
  const liquid = useMemo(() => {
    if (t <= 0) return null;
    const rs = coverRadius(R, m.ap, t); const pts = [];
    for (let i = 0; i <= 28; i += 1) { const r = (rs * i) / 28; pts.push(new THREE.Vector2(c(r), c(sagOf(R, r) + 0.005))); }
    pts.push(new THREE.Vector2(c(rs), c(t))); pts.push(new THREE.Vector2(0, c(t)));
    return new THREE.LatheGeometry(pts, 72);
  }, [R, m.ap, t]);
  return (
    <group position={[0, c(POLE_Y), 0]}>
      <mesh geometry={puck}><meshStandardMaterial color="#232b3f" metalness={0.5} roughness={0.5} /></mesh>
      <mesh geometry={surface}><meshStandardMaterial color="#e9eef6" metalness={1} roughness={0.05} envMapIntensity={2.2} emissive="#2a4768" emissiveIntensity={0.5} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={edge}><meshStandardMaterial color="#59647e" metalness={0.6} roughness={0.55} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, c(MAX_DEPTH + 0.2) / 2 + c(sagOf(R, rOut)) / 2, 0]}><cylinderGeometry args={[c(rOut + 0.3), c(rOut + 0.3), c(MAX_DEPTH + 0.2) - c(sagOf(R, rOut)), 64, 1, true]} /><meshStandardMaterial color="#3b445a" metalness={0.6} roughness={0.4} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, c(MAX_DEPTH + 0.2), 0]} rotation-x={-Math.PI / 2}><ringGeometry args={[c(rOut), c(rOut + 0.3), 64]} /><meshStandardMaterial color="#59647e" metalness={0.6} roughness={0.4} side={THREE.DoubleSide} /></mesh>
      {liquid ? <mesh geometry={liquid}><meshPhysicalMaterial color={COLOUR[lid]} transparent opacity={0.5} roughness={0.04} metalness={0} clearcoat={1} depthWrite={false} side={THREE.DoubleSide} /></mesh> : null}
    </group>
  );
}

/** A needle lying along x, its tip at x = 0 pointing +x (or, for the ghost, the other way), with `len` of body. */
export function Needle({ len, tint, ghost = false, flip = false }) {
  const body = c(len - 1.2);
  return (
    <group scale-x={flip ? -1 : 1}>
      <mesh position={[-c(1.2) - body / 2, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[c(0.2), c(0.2), body, 12]} />{ghost ? <meshBasicMaterial color={tint} transparent opacity={0.55} toneMapped={false} depthWrite={false} /> : <Steel color={tint} />}</mesh>
      <mesh position={[-c(0.6), 0, 0]} rotation-z={-Math.PI / 2}><coneGeometry args={[c(0.2), c(1.2), 12]} />{ghost ? <meshBasicMaterial color={tint} transparent opacity={0.9} toneMapped={false} depthWrite={false} /> : <Steel color={tint} />}</mesh>
    </group>
  );
}

/** Reads tipH, clamp, slide and d.cen from the store: any bench with a needle in a clamp over something at POLE_Y can use it. */
export function StandUnit({ useStore }) {
  const h = useStore((s) => s.tipH); const mark = useStore((s) => s.clamp); const lateral = useStore((s) => s.slide - s.d.cen);
  const scale = useCanvasTexture(64, TOP * PPCM, paintStandScale, []);
  const yTip = POLE_Y + h; const zero = yTip - mark;                    // the scale's zero: the reading at the index line less the reading's height above it
  return (
    <group position={[0, 0, c(lateral)]}>
      <mesh position={[c(ROD_X), c(0.8), 0]}><boxGeometry args={[c(15), c(1.6), c(12)]} /><meshStandardMaterial color="#465069" metalness={0.5} roughness={0.45} /></mesh>
      <mesh position={[c(ROD_X), c(TOP / 2 + 1.6), 0]}><cylinderGeometry args={[c(0.55), c(0.55), c(TOP), 20]} /><Steel /></mesh>
      <mesh position={[c(ROD_X), c(zero + TOP / 2), c(0.58)]}><planeGeometry args={[c(3.2), c(TOP)]} /><meshBasicMaterial map={scale} toneMapped={false} /></mesh>
      <mesh position={[c(ROD_X), c(yTip), 0]}><cylinderGeometry args={[c(1.0), c(1.0), c(2.2), 24]} /><meshStandardMaterial color="#59647e" metalness={0.5} roughness={0.45} /></mesh>
      <mesh position={[c(ROD_X), c(yTip), c(1.0)]}><boxGeometry args={[c(2.4), c(0.14), c(0.5)]} /><meshStandardMaterial color="#ef4444" emissive="#991b1b" /></mesh>
      <group position={[0, c(yTip), 0]}><group position={[c(0), 0, 0]}><Needle len={NEEDLE_LEN} tint="#e2e8f0" /></group></group>
    </group>
  );
}

/** What the tip's image looks like: the needle's own picture, inverted, with its tip at the image of the tip. */
export function Ghost({ useStore, which = 'focus', tint = '#fde68a' }) {
  const vw = useStore((s) => s.vw);
  const f = vw.real ? vw[which] : null;
  if (!f) return null;
  const y = POLE_Y - f.x; const z = f.y; const k = Math.min(1.6, Math.abs(vw.scale));
  if (y > 150 || y < POLE_Y) return null;
  return (
    <group position={[0, c(y), c(z)]}>
      <Needle len={Math.max(4, NEEDLE_LEN * k)} tint={tint} ghost flip />
      <mesh><sphereGeometry args={[c(0.22), 14, 10]} /><meshBasicMaterial color="#fff3b0" toneMapped={false} /></mesh>
    </group>
  );
}

const PATH = { in: { c: '#fcd34d', w: 1.6, o: 0.85 }, out: { c: '#fb923c', w: 2.1, o: 0.95 } };
export function Rays({ useStore }) {
  const rays = useStore((s) => s.rays);
  if (!rays) return null;
  return (
    <group>
      {rays.map((p, i) => <Line key={i} points={p.pts.map(([x, y]) => [0.004, c(POLE_Y - x), c(y)])} color={PATH[p.kind].c} lineWidth={PATH[p.kind].w} transparent opacity={PATH[p.kind].o} />)}
    </group>
  );
}

export function StandScene({ useStore }) {
  return (
    <>
      <Studio benchRadius={4.4} shadowScale={9} benchColour="#161e33" />
      <Dish useStore={useStore} />
      <StandUnit useStore={useStore} />
      <Ghost useStore={useStore} />
      <Rays useStore={useStore} />
    </>
  );
}
export { LIQUIDS };
export default StandScene;
