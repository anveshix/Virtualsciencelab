/**
 * The sonometer, drawn from the state it is solved in. A hollow wooden box on a table with a metre scale along its front edge (scale 0 at the left); the wire from a tuning peg over a
 * fixed bridge and the movable one, across the pulley at the far end, down to the hanger and its slotted weights; the rider on the wire; and what drives it — a fork lying on its rubber
 * pad or standing with its stem on the box, or a horseshoe magnet over the wire, or an electromagnet under it. One scene unit is a metre. The wire's vibration is drawn slowed down and
 * magnified (a few hertz instead of hundreds, centimetres instead of fractions of a millimetre), in the shape the modes give it, so a student can see a node and an antinode; the
 * readings that matter are made against the scale, through the lenses, not from this picture.
 */
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { Studio } from '../three/Studio.jsx';
import { WIRES, X_LEFT, envelope, A_HOP, A_THROW } from './physics.js';

const TABLE = 0.62; const BOX_H = 0.09; const TOP = TABLE + BOX_H; const BR_H = 0.028; const WIRE_Y = TOP + BR_H + 0.002;
const SX = (m) => m - 0.5;                                          // scale position (m) → scene x
const PULLEY_X = 0.585; const PULLEY_R = 0.025;
const DISC = 0.011; const MAX_DISCS = 16;
const WOOD = '#a67c52'; const BRASS = '#c9a24b'; const STEEL = '#b4bcc8';

function useCanvas(w, h, draw) {
  return useMemo(() => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (g) draw(g, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

function Furniture() {
  return (
    <group>
      <mesh position={[0, TABLE - 0.02, 0]} castShadow receiveShadow><boxGeometry args={[1.5, 0.04, 0.62]} /><meshStandardMaterial color="#5b4636" roughness={0.75} /></mesh>
      {[-0.7, 0.7].flatMap((x) => [-0.27, 0.27].map((z) => (
        <mesh key={`${x}${z}`} position={[x, (TABLE - 0.04) / 2, z]} castShadow><boxGeometry args={[0.05, TABLE - 0.04, 0.05]} /><meshStandardMaterial color="#473625" roughness={0.8} /></mesh>
      )))}
      {/* the box, with its two sound holes */}
      <mesh position={[0, TABLE + BOX_H / 2, 0]} castShadow receiveShadow><boxGeometry args={[1.12, BOX_H, 0.11]} /><meshStandardMaterial color={WOOD} roughness={0.6} /></mesh>
      {[-0.22, 0.22].map((x) => (<mesh key={x} position={[x, TOP + 0.0006, 0]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.024, 32]} /><meshStandardMaterial color="#1a1209" roughness={0.9} /></mesh>))}
      {/* the pulley and its bracket */}
      <mesh position={[0.57, TABLE + 0.045, 0]}><boxGeometry args={[0.04, 0.09, 0.07]} /><meshStandardMaterial color="#2b3340" metalness={0.6} roughness={0.5} /></mesh>
      <mesh position={[PULLEY_X, WIRE_Y - 0.002 - PULLEY_R + 0.0, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[PULLEY_R, PULLEY_R, 0.014, 40]} /><meshStandardMaterial color="#8892a0" metalness={0.85} roughness={0.35} /></mesh>
      {/* the tuning peg at the other end */}
      <mesh position={[-0.545, TOP + 0.02, 0]}><cylinderGeometry args={[0.006, 0.006, 0.04, 16]} /><meshStandardMaterial color="#cfd5de" metalness={0.9} roughness={0.3} /></mesh>
    </group>
  );
}

/** The scale along the box's front edge: ticks to the millimetre, a number at every ten centimetres. */
function Scale() {
  const tex = useCanvas(4000, 44, (g, w, h) => {
    g.fillStyle = '#e8dcb8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1b1b1b'; g.fillStyle = '#1b1b1b'; g.font = '600 15px sans-serif'; g.textAlign = 'center';
    for (let mm = 0; mm <= 1000; mm += 1) {
      const len = mm % 100 === 0 ? 20 : mm % 10 === 0 ? 14 : mm % 5 === 0 ? 10 : 6; g.lineWidth = mm % 10 === 0 ? 1.6 : 0.9;
      g.beginPath(); g.moveTo(mm * 4 + 1, 0); g.lineTo(mm * 4 + 1, len); g.stroke();
      if (mm % 100 === 0 && mm > 0 && mm < 1000) g.fillText(String(mm / 10), mm * 4 + 1, 36);
    }
  });
  return <mesh position={[0, TOP + 0.0008, 0.047]} rotation-x={-Math.PI / 2}><planeGeometry args={[1.0, 0.011]} /><meshStandardMaterial map={tex} roughness={0.7} /></mesh>;
}

function Bridge({ x, side }) {
  const w = 0.014;
  return (
    <group position={[x + (side === 'left' ? -w / 2 : w / 2), TOP + BR_H / 2, 0.004]}>
      <mesh castShadow><boxGeometry args={[w, BR_H, 0.098]} /><meshStandardMaterial color="#3a3f4a" roughness={0.5} metalness={0.4} /></mesh>
      <mesh position={[side === 'left' ? w / 2 - 0.0006 : -w / 2 + 0.0006, BR_H / 2 - 0.0016, 0]}><boxGeometry args={[0.0012, 0.0032, 0.098]} /><meshStandardMaterial color="#c9ced6" metalness={0.9} roughness={0.25} /></mesh>
    </group>
  );
}

/** The wire: peg → fixed bridge, the vibrating span (redrawn every frame), movable bridge → pulley, and the cord and weights below. */
function WireAndLoad({ useStore }) {
  const wireId = useStore((s) => s.wireId); const span = useStore((s) => s.span); const nW = useStore((s) => s.nW); const burnt = useStore((s) => s.wireState === 'burnt');
  const hex = burnt ? '#1f2937' : WIRES[wireId].hex; const live = useRef();
  const xl = SX(X_LEFT); const xr = SX(X_LEFT + span);
  const N = 72; const buf = useMemo(() => new Float32Array((N + 1) * 3), []);
  useFrame(({ clock }) => {
    const s = useStore.getState(); const line = live.current; if (!line) return;
    const x0 = SX(X_LEFT); const x1 = SX(X_LEFT + s.span); const ph = Math.cos(clock.elapsedTime * 2 * Math.PI * 3.2);
    const amp = Math.min(0.03, s.view.peak * 26); const dir = s.view.modes;
    const pk = Math.max(1e-9, s.view.peak);
    for (let i = 0; i <= N; i += 1) {
      const u = i / N; const e = dir.length ? envelope(dir, u) / Math.max(pk, 1e-12) : 0;
      buf[3 * i] = x0 + (x1 - x0) * u; buf[3 * i + 1] = WIRE_Y + amp * e * ph; buf[3 * i + 2] = 0;
    }
    if (line.geometry && line.geometry.setPositions) line.geometry.setPositions(buf);
  });
  return (
    <group>
      <Line points={[[-0.545, TOP + 0.04, 0], [xl, WIRE_Y, 0]]} color={hex} lineWidth={2} />
      {burnt ? <Line points={[[xl, WIRE_Y, 0], [xl + 0.12 * (xr - xl), WIRE_Y - 0.012, 0]]} color={hex} lineWidth={2.4} /> : <Line ref={live} points={[[xl, WIRE_Y, 0], [xr, WIRE_Y, 0]]} color={hex} lineWidth={2.4} />}
      <Line points={[[xr, WIRE_Y, 0], [PULLEY_X, WIRE_Y, 0]]} color={hex} lineWidth={2} />
      <Hanging nW={nW} hex={hex} />
    </group>
  );
}
function Hanging({ nW, hex }) {
  const top = WIRE_Y - 0.002 - PULLEY_R; const cordX = PULLEY_X + PULLEY_R; const hangY = 0.5;
  return (
    <group>
      <mesh position={[cordX, (top + hangY) / 2, 0]}><cylinderGeometry args={[0.0012, 0.0012, top - hangY, 6]} /><meshStandardMaterial color={hex} metalness={0.8} roughness={0.35} /></mesh>
      <group position={[cordX, hangY, 0]}>
        <mesh position={[0, -0.14, 0]}><cylinderGeometry args={[0.0035, 0.0035, 0.28, 10]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.3} /></mesh>
        <mesh position={[0, -0.28, 0]} castShadow><cylinderGeometry args={[0.034, 0.034, 0.008, 32]} /><meshStandardMaterial color="#7e8794" metalness={0.8} roughness={0.4} /></mesh>
        {Array.from({ length: MAX_DISCS }, (_, i) => (i < nW ? (
          <mesh key={i} position={[0, -0.28 + 0.004 + DISC * (i + 0.5), 0]} castShadow><cylinderGeometry args={[0.03, 0.03, DISC * 0.92, 32]} /><meshStandardMaterial color={BRASS} metalness={0.8} roughness={0.35} /></mesh>
        ) : null))}
      </group>
    </group>
  );
}

/** The paper rider: an inverted V on the wire; it dances when the wire moves enough and is flung off when it moves a good deal. */
function Rider({ useStore }) {
  const grp = useRef(); const fall = useRef({ t: 0 });
  useFrame(({ clock }, dt) => {
    const s = useStore.getState(); const g = grp.current; if (!g) return;
    const x0 = SX(X_LEFT); const x1 = SX(X_LEFT + s.span); const x = x0 + (x1 - x0) * s.riderX;
    if (s.riderState === 'thrown') {
      fall.current.t += dt; const t = Math.min(fall.current.t, 0.7);
      g.position.set(x + 0.18 * t, Math.max(TOP + 0.004, WIRE_Y + 0.35 * t - 4.9 * t * t), 0.12 * t); g.rotation.set(5 * t, 0, 7 * t); return;
    }
    fall.current.t = 0; g.rotation.set(0, 0, 0);
    const e = s.view.modes.length ? envelope(s.view.modes, s.riderX) : 0; const a = s.view.A;
    const hop = a > A_HOP ? Math.abs(Math.sin(clock.elapsedTime * 38)) * Math.min(1, a / A_THROW) * 0.014 : 0;
    const vib = Math.min(0.03, s.view.peak * 26) * (s.view.peak > 0 ? e / Math.max(s.view.peak, 1e-12) : 0) * Math.cos(clock.elapsedTime * 2 * Math.PI * 3.2);
    g.position.set(x, WIRE_Y + 0.0025 + hop + (a > A_HOP ? 0 : vib), 0);
  });
  return (
    <group ref={grp}>
      <mesh position={[-0.0035, 0, 0]} rotation-z={0.7}><boxGeometry args={[0.012, 0.0008, 0.012]} /><meshStandardMaterial color="#f4efe1" roughness={0.9} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0.0035, 0, 0]} rotation-z={-0.7}><boxGeometry args={[0.012, 0.0008, 0.012]} /><meshStandardMaterial color="#f4efe1" roughness={0.9} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

/** A tuning fork: lying on its rubber pad, or standing with its stem on the box and its prongs a blur while it rings. */
function Fork({ useStore }) {
  const grp = useRef(); const prongs = [useRef(), useRef()];
  useFrame(({ clock }) => {
    const s = useStore.getState(); const g = grp.current; if (!g) return;
    const ringing = s.driveState === 'driving';
    if (ringing) { g.position.set(SX(0.2), TOP + 0.0, 0.0); g.rotation.set(0, 0, 0); } else { g.position.set(SX(0.12), TABLE + 0.012, 0.215); g.rotation.set(0, 0.4, Math.PI / 2); }
    const age = s.strike ? s.t - s.strike.t : 0; const a = ringing ? Math.exp(-age / 30) : 0; const w = Math.sin(clock.elapsedTime * 40) * 0.0035 * a;
    prongs[0].current.position.x = -0.008 + w; prongs[1].current.position.x = 0.008 - w;
  });
  return (
    <group>
      <group ref={grp}>
        <mesh position={[0, 0.022, 0]}><cylinderGeometry args={[0.004, 0.004, 0.044, 12]} /><meshStandardMaterial color={STEEL} metalness={0.95} roughness={0.22} /></mesh>
        <mesh position={[0, 0.048, 0]}><boxGeometry args={[0.026, 0.008, 0.012]} /><meshStandardMaterial color={STEEL} metalness={0.95} roughness={0.22} /></mesh>
        {prongs.map((r, i) => (<mesh key={i} ref={r} position={[i ? 0.008 : -0.008, 0.108, 0]}><boxGeometry args={[0.007, 0.115, 0.012]} /><meshStandardMaterial color={STEEL} metalness={0.95} roughness={0.22} /></mesh>))}
      </group>
      <mesh position={[SX(0.12), TABLE + 0.004, 0.215]} rotation-y={0.4}><boxGeometry args={[0.2, 0.008, 0.07]} /><meshStandardMaterial color="#1c1c20" roughness={0.95} /></mesh>
    </group>
  );
}

/** The step-down transformer (or the mains plug, when it is the mains that is connected) with its lamp, and the leads to the two ends of the wire. */
function Supply({ useStore }) {
  const on = useStore((s) => s.supply === 'on'); const direct = useStore((s) => s.source === 'mains');
  return (
    <group>
      <mesh position={[-0.3, TABLE + 0.05, -0.2]} castShadow><boxGeometry args={[0.2, 0.1, 0.14]} /><meshStandardMaterial color={direct ? '#7f1d1d' : '#243b53'} roughness={0.6} metalness={0.3} /></mesh>
      <mesh position={[-0.235, TABLE + 0.108, -0.17]}><sphereGeometry args={[0.009, 16, 16]} /><meshStandardMaterial color={on ? '#22c55e' : '#14532d'} emissive={on ? '#22c55e' : '#000000'} emissiveIntensity={on ? 2.2 : 0} /></mesh>
      {[-0.38, -0.34].map((x) => (<mesh key={x} position={[x, TABLE + 0.104, -0.2]}><cylinderGeometry args={[0.007, 0.007, 0.01, 16]} /><meshStandardMaterial color={x < -0.36 ? '#dc2626' : '#1d4ed8'} metalness={0.5} roughness={0.4} /></mesh>))}
      <Line points={[[-0.38, TABLE + 0.112, -0.2], [-0.45, TOP + 0.07, -0.1], [-0.545, TOP + 0.04, 0.0]]} color="#dc2626" lineWidth={2.4} />
      <Line points={[[-0.34, TABLE + 0.112, -0.2], [-0.3, TABLE + 0.03, -0.285], [0.5, TABLE + 0.03, -0.285], [PULLEY_X - 0.02, WIRE_Y - 0.03, -0.05], [PULLEY_X, WIRE_Y, 0.0]]} color="#1d4ed8" lineWidth={2.4} />
    </group>
  );
}

/** A magnet over the wire: a horseshoe straddling it, or an electromagnet's coil under it. */
function Magnet({ useStore }) {
  const grp = useRef(); const driver = useStore((s) => s.driver);
  useFrame(() => { const s = useStore.getState(); const x0 = SX(X_LEFT); const x1 = SX(X_LEFT + s.span); grp.current.position.set(x0 + (x1 - x0) * s.magnetX, 0, 0); });
  return (
    <group ref={grp}>
      {driver === 'permanentMagnet' ? (
        <group position={[0, WIRE_Y, 0]}>
          <mesh position={[0, 0.0, -0.03]}><boxGeometry args={[0.02, 0.07, 0.014]} /><meshStandardMaterial color="#b91c1c" metalness={0.5} roughness={0.4} /></mesh>
          <mesh position={[0, 0.0, 0.03]}><boxGeometry args={[0.02, 0.07, 0.014]} /><meshStandardMaterial color="#1d4ed8" metalness={0.5} roughness={0.4} /></mesh>
          <mesh position={[0, 0.04, 0]}><boxGeometry args={[0.02, 0.016, 0.074]} /><meshStandardMaterial color="#6b7280" metalness={0.8} roughness={0.35} /></mesh>
        </group>
      ) : (
        <group position={[0, TOP, 0]}>
          <mesh position={[0, 0.016, 0]}><cylinderGeometry args={[0.015, 0.015, 0.032, 24]} /><meshStandardMaterial color="#b45309" metalness={0.6} roughness={0.5} /></mesh>
          <mesh position={[0, 0.036, 0]}><cylinderGeometry args={[0.006, 0.006, 0.01, 16]} /><meshStandardMaterial color="#8b94a3" metalness={0.9} roughness={0.3} /></mesh>
        </group>
      )}
    </group>
  );
}

export function SonometerScene({ useStore, drive = 'fork' }) {
  const span = useStore((s) => s.span);
  return (
    <>
      <Studio benchRadius={2.8} shadowScale={4.5} />
      <Furniture />
      <Scale />
      <Bridge x={SX(X_LEFT)} side="left" />
      <Bridge x={SX(X_LEFT + span)} side="right" />
      <WireAndLoad useStore={useStore} />
      <Rider useStore={useStore} />
      {drive === 'fork' ? <Fork useStore={useStore} /> : <><Magnet useStore={useStore} /><Supply useStore={useStore} /></>}
    </>
  );
}
export default SonometerScene;
