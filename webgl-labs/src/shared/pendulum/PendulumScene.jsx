/**
 * The pendulum bench, drawn from the state the swing is solved in: the stand and its split cork, the thread, the bob at the place the equation has put it (the thread runs from the
 * cork's face to the bob along the line the bob is really on), the rule hung beside the thread, a paper scale on the bench under the swing, the draught as a paper streamer.
 * One scene unit is a metre. The bob is drawn three times its size, or it could not be seen from across the room; the thread a good deal thicker for the same reason.
 */
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../three/Studio.jsx';
import { ALL_BOBS, STANDS } from './physics.js';

export const H = 2.0;           // the cork's face above the bench, m
export const VIS = 3;           // the bob is drawn at this multiple of its size
const STEEL = '#b4bcc8'; const CORK = '#b98f5a';

function useCanvas(w, h, draw) {
  return useMemo(() => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); if (g) draw(g, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** The stand: a base plate set back and to the left, a rod, a boss with an arm that reaches over the swing to the clamp that holds the two halves of the cork. */
const ROD = new THREE.Vector3(-0.42, 0, -0.26);
function Stand({ useStore }) {
  const id = useStore((s) => s.standId); const st = STANDS[id]; const heavy = id === 'heavy';
  const rod = heavy ? 0.014 : 0.008; const base = heavy ? [0.34, 0.05, 0.3] : [0.22, 0.016, 0.2];
  const top = useMemo(() => new THREE.Vector3(ROD.x, H + 0.1, ROD.z), []);
  const tip = useMemo(() => new THREE.Vector3(0, H + 0.1, 0), []);
  const arm = useMemo(() => {
    const d = tip.clone().sub(top); const len = d.length(); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    return { len, q, mid: top.clone().add(tip).multiplyScalar(0.5) };
  }, [top, tip]);
  return (
    <group>
      <mesh position={[ROD.x, base[1] / 2, ROD.z]} castShadow receiveShadow><boxGeometry args={base} /><meshStandardMaterial color={st.hex} metalness={0.7} roughness={0.45} /></mesh>
      <mesh position={[ROD.x, (H + 0.2) / 2, ROD.z]} castShadow><cylinderGeometry args={[rod, rod, H + 0.2, 24]} /><meshStandardMaterial color="#cfd5de" metalness={0.9} roughness={0.25} /></mesh>
      <mesh position={[ROD.x, H + 0.1, ROD.z]}><boxGeometry args={[0.06, 0.05, 0.06]} /><meshStandardMaterial color={st.hex} metalness={0.7} roughness={0.4} /></mesh>
      <mesh position={arm.mid.toArray()} quaternion={arm.q}><cylinderGeometry args={[0.009, 0.009, arm.len, 20]} /><meshStandardMaterial color="#cfd5de" metalness={0.9} roughness={0.25} /></mesh>
      <mesh position={[0, H + 0.1, 0]}><boxGeometry args={[0.07, 0.03, 0.05]} /><meshStandardMaterial color={st.hex} metalness={0.7} roughness={0.4} /></mesh>
      {/* the clamp, and the cork in two halves with the thread between them */}
      <mesh position={[-0.0275, H + 0.045, 0]}><boxGeometry args={[0.006, 0.07, 0.05]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.3} /></mesh>
      <mesh position={[0.0275, H + 0.045, 0]}><boxGeometry args={[0.006, 0.07, 0.05]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.3} /></mesh>
      <mesh position={[-0.0125, H + 0.03, 0]}><boxGeometry args={[0.023, 0.06, 0.044]} /><meshStandardMaterial color={CORK} roughness={0.95} /></mesh>
      <mesh position={[0.0125, H + 0.03, 0]}><boxGeometry args={[0.023, 0.06, 0.044]} /><meshStandardMaterial color={CORK} roughness={0.95} /></mesh>
    </group>
  );
}

/** A rule hung from the cork clamp with its zero at the cork's face, ticks to the millimetre and numbers every ten centimetres. */
function Rule() {
  const tex = useCanvas(64, 1800, (g, w, h) => {
    g.fillStyle = '#e8dcb8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1b1b'; g.strokeStyle = '#1b1b1b'; g.font = '600 13px sans-serif'; g.textAlign = 'left';
    for (let mm = 0; mm <= 1750; mm += 1) {
      const len = mm % 100 === 0 ? 30 : mm % 10 === 0 ? 20 : mm % 5 === 0 ? 14 : 8;
      g.lineWidth = mm % 10 === 0 ? 2 : 1; g.beginPath(); g.moveTo(0, mm + 1); g.lineTo(len, mm + 1); g.stroke();
      if (mm % 100 === 0) g.fillText(String(mm / 10), 33, mm + 15);
    }
  });
  return (
    <group position={[0.045, H - 0.9, 0.035]}>
      <mesh><planeGeometry args={[0.03, 1.8]} /><meshStandardMaterial map={tex} roughness={0.7} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.9 + 0.02, -0.004]}><boxGeometry args={[0.04, 0.03, 0.012]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.3} /></mesh>
    </group>
  );
}

/** A strip of paper on the bench, marked every centimetre, centred under the swing, for the eye to judge how far the bob was drawn. */
function BenchPaper() {
  const tex = useCanvas(2400, 220, (g, w, h) => {
    g.fillStyle = '#eee7cf'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1b1b'; g.strokeStyle = '#1b1b1b'; g.font = '600 26px sans-serif'; g.textAlign = 'center';
    for (let cm = -60; cm <= 60; cm += 1) {
      const x = w / 2 + cm * 20; const len = cm % 10 === 0 ? 70 : cm % 5 === 0 ? 46 : 28;
      g.lineWidth = cm === 0 ? 4 : cm % 10 === 0 ? 3 : 1.6; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, cm === 0 ? 100 : len); g.stroke();
      if (cm % 10 === 0 && cm !== 0) g.fillText(String(Math.abs(cm)), x, 112);
    }
  });
  return (
    <mesh position={[0, 0.004, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[1.2, 0.11]} /><meshStandardMaterial map={tex} roughness={0.9} /></mesh>
  );
}

/** The bob on its thread. The bob goes where the state has put it; the thread joins the cork's face to the point on the bob facing the cork. */
function BobAndThread({ useStore }) {
  const id = useStore((s) => s.bobId); const b = ALL_BOBS[id];
  const r = (b.dMm / 2000) * VIS; const hook = (b.eyeMm / 1000) * VIS;               // the hook's height, drawn at the bob's enlargement
  const grp = useRef(); const thread = useRef(); const hand = useRef();
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const dir = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const s = useStore.getState(); const p = s.params();
    const x = s.sw.x; const y = s.sw.y; const z = Math.sqrt(Math.max(1e-6, p.L2 - x * x - y * y));
    const cx = x; const cy = H - z; const cz = y;
    grp.current.position.set(cx, cy, cz);
    const len = Math.hypot(cx, H - cy, cz);
    dir.set(-cx / len, (H - cy) / len, -cz / len);                                 // from the bob to the cork
    const vis = Math.max(0.001, len - r - hook);
    thread.current.position.set(cx + dir.x * (r + hook + vis / 2), cy + dir.y * (r + hook + vis / 2), cz + dir.z * (r + hook + vis / 2));
    thread.current.scale.set(1, vis, 1);
    thread.current.quaternion.setFromUnitVectors(up, dir);
    if (hand.current) hand.current.visible = s.swing === 'held';
  });
  return (
    <>
      <mesh ref={thread}><cylinderGeometry args={[0.0026, 0.0026, 1, 6]} /><meshStandardMaterial color="#ece6d6" roughness={0.9} /></mesh>
      <group ref={grp}>
        <mesh castShadow><sphereGeometry args={[r, 48, 32]} /><meshStandardMaterial color={b.hex} metalness={b.metal} roughness={b.rough} /></mesh>
        <mesh position={[0, r + hook / 2, 0]}><cylinderGeometry args={[0.0018, 0.0018, hook, 8]} /><meshStandardMaterial color="#cfd5de" metalness={0.9} roughness={0.3} /></mesh>
        <mesh position={[0, r + hook, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[0.005, 0.0016, 8, 16]} /><meshStandardMaterial color="#cfd5de" metalness={0.9} roughness={0.3} /></mesh>
        <group ref={hand}>
          <mesh position={[r + 0.012, 0, 0.0]} rotation-z={0.2}><capsuleGeometry args={[0.012, 0.07, 6, 12]} /><meshStandardMaterial color="#d9a98a" roughness={0.8} /></mesh>
          <mesh position={[r + 0.012, 0.05, 0.0]} rotation-z={0.6}><capsuleGeometry args={[0.01, 0.05, 6, 12]} /><meshStandardMaterial color="#d9a98a" roughness={0.8} /></mesh>
        </group>
      </group>
    </>
  );
}

/** A paper streamer hung in the room, blown about by the same air that blows the bob. */
function Streamer({ useStore }) {
  const on = useStore((s) => s.mediumId === 'draught'); const ref = useRef();
  useFrame(() => { if (ref.current) ref.current.rotation.z = Math.max(-1.1, Math.min(1.1, useStore.getState().sw.ux * 1.4)); });
  if (!on) return null;
  return (
    <group position={[-1.1, 1.7, 0.1]}>
      <mesh position={[0, 0.02, 0]}><boxGeometry args={[0.08, 0.02, 0.02]} /><meshStandardMaterial color={STEEL} metalness={0.8} roughness={0.4} /></mesh>
      <group ref={ref}><mesh position={[0, -0.18, 0]}><boxGeometry args={[0.03, 0.36, 0.002]} /><meshStandardMaterial color="#f43f5e" roughness={0.8} /></mesh></group>
    </group>
  );
}

/** The bench: a lab may hang more on it (a shelf of bobs, a balance) as children. */
export function PendulumScene({ useStore, children = null, paper = true }) {
  return (
    <>
      <Studio benchRadius={2.4} shadowScale={4.4} />
      <Stand useStore={useStore} />
      <Rule />
      {paper ? <BenchPaper /> : null}
      <BobAndThread useStore={useStore} />
      <Streamer useStore={useStore} />
      {children}
    </>
  );
}

export default PendulumScene;
