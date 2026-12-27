/**
 * The convex-mirror bench, drawn from the same state the images are traced from: the rail with its scale, the four uprights each standing at its mark (the
 * light itself at the mark plus that upright's index error), the pin O, the glass lens with its card mask, the convex mirror on its stand (or put away on
 * the table), the pin I, the knitting needle for the index correction, the aerial image where the eye would find it, and — if asked for — the paths of the
 * light. One scene unit is 18 cm.
 */
import { useMemo } from 'react';
import * as THREE from 'three';
import { Studio } from '../three/Studio.jsx';
import { Rail, Upright, Steel, Rays, wx, wy, c, AXIS_H, RAIL_H } from '../optics/OpticsScene.jsx';
import { LENS, STOPS, MIRRORS, MIRROR_AP, NEEDLE } from './auxlens.js';

const sagOf = (R, h) => R - Math.sqrt(R * R - h * h);

/** A pin on its upright: the tip at the given height, pointing up, the shaft clamped to the rod in front of it. */
function PinPost({ mark, d, y, tone = '#f1f5f9' }) {
  return (
    <group>
      <Upright mark={mark} top={AXIS_H + y - 11.2} z={2.4} />
      <group position={[wx(mark + d), wy(y), 0]}>
        <mesh position={[0, -c(5.6), 0]}><cylinderGeometry args={[c(0.1), c(0.1), c(11.2), 10]} /><Steel color={tone} /></mesh>
        <mesh position={[0, -c(0.3), 0]}><coneGeometry args={[c(0.1), c(0.6), 10]} /><Steel color={tone} /></mesh>
        <mesh position={[0, -c(11.2), c(1.2)]} rotation-x={Math.PI / 2}><cylinderGeometry args={[c(0.2), c(0.2), c(2.4), 10]} /><Steel /></mesh>
      </group>
    </group>
  );
}

/** A double-convex or double-concave lens of glass in its ring, on its upright, with a card mask against the face towards the light if `stop` is less than the whole lens. */
export function LensGlass({ item, mark, dl, y, stop }) {
  const geo = useMemo(() => {
    const pts = []; const N = 20; const { R1, R2, ap, t } = item; const sg = Math.sign(R1);                                                       // + convex, − concave
    for (let i = 0; i <= N; i += 1) { const r = (ap * i) / N; pts.push(new THREE.Vector2(c(r), c(-t / 2 + sg * sagOf(Math.abs(R1), r)))); }        // the front face, axis to rim
    for (let i = N; i >= 0; i -= 1) { const r = (ap * i) / N; pts.push(new THREE.Vector2(c(r), c(t / 2 - sg * sagOf(Math.abs(R2), r)))); }       // the back face, rim to axis
    const g = new THREE.LatheGeometry(pts, 64); g.rotateZ(-Math.PI / 2); return g;
  }, [item]);
  const masked = stop < item.ap - 1e-9;
  return (
    <group>
      <Upright mark={mark} top={AXIS_H + y - item.ap - 0.9} />
      <group position={[wx(mark + dl), wy(y), 0]}>
        <mesh geometry={geo}><meshPhysicalMaterial color="#d6f1ff" transparent opacity={0.34} roughness={0.04} metalness={0} clearcoat={1} envMapIntensity={2} side={THREE.DoubleSide} depthWrite={false} /></mesh>
        <mesh rotation-y={Math.PI / 2}><torusGeometry args={[c(item.ap + 0.22), c(0.32), 12, 56]} /><meshStandardMaterial color="#2c3448" metalness={0.6} roughness={0.45} /></mesh>
        {masked ? <mesh position={[-c(item.t / 2 + 0.05), 0, 0]} rotation-y={-Math.PI / 2}><ringGeometry args={[c(stop), c(item.ap + 0.5), 56]} /><meshStandardMaterial color="#8a6b3f" roughness={0.9} side={THREE.DoubleSide} /></mesh> : null}
        <mesh position={[0, -c(item.ap + 1.3), 0]}><boxGeometry args={[c(2.2), c(2.2), c(2.2)]} /><meshStandardMaterial color="#59647e" metalness={0.5} roughness={0.45} /></mesh>
      </group>
    </group>
  );
}
function LensUnit({ useStore }) {
  const mark = useStore((s) => s.lensX); const dl = useStore((s) => s.d.L); const y = useStore((s) => s.lensY); const stop = useStore((s) => STOPS[s.stop].semi);
  return <LensGlass item={LENS} mark={mark} dl={dl} y={y} stop={stop} />;
}

function MirrorUnit({ useStore }) {
  const id = useStore((s) => s.mirrorId); const mark = useStore((s) => s.mirrorX); const dm = useStore((s) => s.d.M); const ym = useStore((s) => s.mirrorY);
  const on = useStore((s) => s.mirrorOn);
  const R = MIRRORS[id].R;
  const cap = useMemo(() => { const g = new THREE.SphereGeometry(R * 0.055, 72, 20, 0, Math.PI * 2, 0, Math.asin(MIRROR_AP / R)); g.rotateZ(Math.PI / 2); g.translate(R * 0.055, 0, 0); return g; }, [R]);
  const depth = c(sagOf(R, MIRROR_AP));
  const away = on ? [0, 0, 0] : [0, -c(RAIL_H), c(10)];                          // put away: on the table in front of the rail
  return (
    <group position={away}>
      <Upright mark={mark} top={AXIS_H + ym - MIRROR_TOP} />
      <group position={[wx(mark + dm), wy(ym), 0]}>
        <mesh geometry={cap}><meshStandardMaterial color="#f4f7fb" metalness={0.95} roughness={0.08} envMapIntensity={2.6} emissive="#7e9bbd" emissiveIntensity={0.55} side={THREE.DoubleSide} /></mesh>
        <mesh position={[depth + c(0.7), 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[c(MIRROR_AP + 0.35), c(MIRROR_AP + 0.35), c(1.4), 48]} /><meshStandardMaterial color="#2c3448" metalness={0.6} roughness={0.45} /></mesh>
        <mesh position={[depth * 0.5, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[c(MIRROR_AP + 0.12), c(MIRROR_AP + 0.12), depth + 0.002, 48, 1, true]} /><meshStandardMaterial color="#3b445a" metalness={0.7} roughness={0.4} side={THREE.DoubleSide} /></mesh>
        <mesh position={[c(0.6), -c(MIRROR_AP + 1.7), 0]}><boxGeometry args={[c(2.2), c(2.2), c(2.2)]} /><meshStandardMaterial color="#59647e" metalness={0.5} roughness={0.45} /></mesh>
      </group>
    </group>
  );
}
const MIRROR_TOP = MIRROR_AP + 3.2;

/** The aerial image: where the light of the pin O comes together, drawn as a faint inverted pin (it is only there for the eye in the right place). */
function Aerial({ useStore }) {
  const on = useStore((s) => s.mirrorOn); const vw = useStore((s) => s.vw);
  const im = on ? vw.rv : vw.lv;
  if (!im || !im.real) return null;
  const h = 6;
  return (
    <group position={[wx(im.x), wy(im.y), 0]}>
      <mesh position={[0, c(h / 2), 0]}><cylinderGeometry args={[c(0.08), c(0.08), c(h), 8]} /><meshBasicMaterial color="#fbbf24" transparent opacity={0.45} toneMapped={false} depthWrite={false} /></mesh>
      <mesh position={[0, c(0.3), 0]} rotation-x={Math.PI}><coneGeometry args={[c(0.08), c(0.6), 8]} /><meshBasicMaterial color="#fde68a" transparent opacity={0.8} toneMapped={false} depthWrite={false} /></mesh>
    </group>
  );
}

function NeedleUnit({ useStore }) {
  const needle = useStore((s) => s.needle); const mark = useStore((s) => s.mirrorX); const dm = useStore((s) => s.d.M);
  if (!needle) return null;
  const L = c(NEEDLE);
  return <mesh position={[wx(mark + dm) + L / 2, wy(0) - c(2.6), c(1.2)]} rotation-z={Math.PI / 2}><cylinderGeometry args={[c(0.18), c(0.18), L, 10]} /><Steel color="#e2e8f0" /></mesh>;
}

export function LensBenchScene({ useStore }) {
  const o = useStore((s) => s.pinOX); const d = useStore((s) => s.d); const i = useStore((s) => s.pinIX); const py = useStore((s) => s.pinY);
  return (
    <>
      <Studio benchRadius={8} shadowScale={14} benchColour="#161e33" />
      <Rail />
      <PinPost mark={o} d={d.O} y={0} />
      <LensUnit useStore={useStore} />
      <MirrorUnit useStore={useStore} />
      <PinPost mark={i} d={d.I} y={py} />
      <Aerial useStore={useStore} />
      <NeedleUnit useStore={useStore} />
      <Rays useStore={useStore} />
    </>
  );
}
export default LensBenchScene;
