/**
 * The beam-balance scene, drawn from the same physical state the pointer is computed from: the beam turned through θ (the picture
 * exaggerates the angle by VIS, as the scale in the lens is magnified), the pans hanging level from its ends, the pointer moving over
 * the scale, whatever is on each pan, the weights still in the box, the case doors up or down, the beam lever, the bubble.
 * One scene unit is 100 mm.
 */
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../three/Studio.jsx';
import { BODIES, WEIGHTS, WEIGHT, OPTICS, bubbleMm } from './beam.js';

export const VIS = 4.4;
const PIVOT = 3.1; const ARM = 1.0; const POINTER = 2.0; const HANG = 1.2; const BASE = 0.16;
const BRASS = '#c9a24a'; const STEEL = '#b4bcc8'; const DARK = '#232a38';

function useCanvas(w, h, draw) {
  return useMemo(() => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); if (g) draw(g, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** A body, on the pan, its size from its true mass and density (a little larger than life so it can be seen). */
function Body({ id }) {
  if (id === 'bodyA') {
    return (
      <group position={[0, 0.2, 0]}>
        <mesh><cylinderGeometry args={[0.2, 0.2, 0.34, 40]} /><meshPhysicalMaterial color="#cfe9f2" transparent opacity={0.55} roughness={0.05} clearcoat={1} /></mesh>
        <mesh position={[0, 0.27, 0]}><coneGeometry args={[0.12, 0.2, 32]} /><meshPhysicalMaterial color="#cfe9f2" transparent opacity={0.55} roughness={0.05} clearcoat={1} /></mesh>
        <mesh position={[0, 0.4, 0]}><sphereGeometry args={[0.07, 24, 16]} /><meshPhysicalMaterial color="#cfe9f2" transparent opacity={0.6} roughness={0.05} clearcoat={1} /></mesh>
      </group>
    );
  }
  if (id === 'bodyB') {
    return (
      <mesh position={[0, 0.23, 0]}><cylinderGeometry args={[0.2, 0.2, 0.46, 48]} /><meshStandardMaterial color="#9aa3b2" metalness={0.92} roughness={0.28} /></mesh>
    );
  }
  return (
    <mesh position={[0, 0.1, 0]} scale={[1.3, 0.8, 1]}><dodecahedronGeometry args={[0.15, 1]} /><meshStandardMaterial color="#7a7060" roughness={0.95} /></mesh>
  );
}

/** A weight: a brass cylinder with a knob (a flake of aluminium for the milligram weights). */
function Weight({ id, position }) {
  const w = WEIGHT[id]; const mg = w.nominal < 1;
  if (mg) return <mesh position={[position[0], position[1] + 0.008, position[2]]} rotation-y={0.4}><boxGeometry args={[0.07 + w.nominal * 0.12, 0.014, 0.05 + w.nominal * 0.06]} /><meshStandardMaterial color="#cfd5de" metalness={0.9} roughness={0.3} /></mesh>;
  const r = 0.045 * w.nominal ** (1 / 3); const h = r * 1.5;
  return (
    <group position={position}>
      <mesh position={[0, h / 2, 0]}><cylinderGeometry args={[r, r * 1.08, h, 28]} /><meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.32} /></mesh>
      <mesh position={[0, h + r * 0.28, 0]}><sphereGeometry args={[r * 0.45, 16, 12]} /><meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.32} /></mesh>
    </group>
  );
}
const widthOf = (id) => { const w = WEIGHT[id]; return w.nominal < 1 ? 0.1 + w.nominal * 0.12 : 0.09 * w.nominal ** (1 / 3) + 0.03; };

/** What is on one pan: the body at the back, the weights in rows at the front. */
function PanContents({ useStore, side }) {
  const body = useStore((s) => s.pans[side].body);
  const ids = useStore((s) => s.pans[side].weights.join(','));
  const list = ids ? ids.split(',').sort((a, b) => WEIGHT[b].nominal - WEIGHT[a].nominal) : [];
  let x = -0.4; let z = body ? 0.12 : -0.05; const placed = [];
  for (const id of list) {
    const d = widthOf(id);
    if (x + d > 0.42) { x = -0.4; z += 0.2; }
    placed.push([id, [x + d / 2, 0.02, z]]); x += d + 0.02;
  }
  return (
    <group>
      {body ? <group position={[0, 0, -0.12]}><Body id={body} /></group> : null}
      {placed.map(([id, p]) => <Weight key={id} id={id} position={p} />)}
    </group>
  );
}

/** The weight box: wood, a lid of slots, and the weights not in a pan. */
function WeightBox({ useStore }) {
  const out = useStore((s) => [...s.pans.L.weights, ...s.pans.R.weights].join(','));
  const away = new Set(out ? out.split(',') : []);
  const slot = (i) => (i < 9 ? [-0.88 + (i % 5) * 0.44, 0.07, i < 5 ? -0.2 : 0.04] : [-0.76 + ((i - 9) % 4) * 0.5, 0.07, 0.34 + Math.floor((i - 9) / 4) * 0.2]);
  return (
    <group position={[1.75, 0, 1.95]} rotation-y={-0.12} scale={0.72}>
      <mesh position={[0, 0.07, 0.1]}><boxGeometry args={[2.2, 0.14, 1.1]} /><meshStandardMaterial color="#5b3a22" roughness={0.7} /></mesh>
      <mesh position={[0, 0.145, 0.1]}><boxGeometry args={[2.1, 0.01, 1.0]} /><meshStandardMaterial color="#2b1c12" roughness={0.9} /></mesh>
      {WEIGHTS.map((w, i) => {
        const p = slot(i);
        return (
          <group key={w.id}>
            <mesh position={[p[0], p[1] + 0.08, p[2]]}><cylinderGeometry args={[Math.max(0.05, widthOf(w.id) / 2), Math.max(0.05, widthOf(w.id) / 2), 0.02, 24]} /><meshStandardMaterial color="#120c07" roughness={1} /></mesh>
            {away.has(w.id) ? null : <Weight id={w.id} position={[p[0], p[1] + 0.09, p[2]]} />}
          </group>
        );
      })}
      {/* the forceps, lying by the box */}
      <group position={[1.35, 0.03, 0.4]} rotation-y={0.6}>
        <mesh position={[0, 0, 0.14]} rotation-x={0.04}><boxGeometry args={[0.025, 0.012, 0.9]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.25} /></mesh>
        <mesh position={[0.04, 0, 0.14]} rotation-x={-0.04}><boxGeometry args={[0.025, 0.012, 0.9]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.25} /></mesh>
      </group>
    </group>
  );
}

export function BeamScene({ useStore }) {
  const beam = useRef(); const pointer = useRef(); const panL = useRef(); const panR = useRef(); const doors = useRef(); const knob = useRef();
  const bubble = useRef(); const postL = useRef(); const postR = useRef(); const rider = useRef(); const state = useRef({ door: 0, lift: 1 });
  const bodyId = useStore((s) => s.bodyId);
  const onPan = useStore((s) => s.pans.L.body === s.bodyId || s.pans.R.body === s.bodyId);
  const scaleTex = useCanvas(1024, 96, (g, w, h) => {
    g.fillStyle = '#e9e4d2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1a1a1a'; g.fillStyle = '#1a1a1a'; g.textAlign = 'center'; g.font = 'bold 26px system-ui, sans-serif';
    const half = w / 2; const px = (0.35 / 1.1) * (w / 10);          // ±10 divisions span ±0.35 of the plate's 1.1 units: where the pointer's tip goes
    for (let d = -10; d <= 10; d += 0.5) {
      const whole = Number.isInteger(d); const x = half + d * px;
      g.lineWidth = whole ? 2.5 : 1.2; g.beginPath(); g.moveTo(x, 8); g.lineTo(x, whole ? (d % 5 === 0 ? 52 : 38) : 26); g.stroke();
      if (whole && d % 5 === 0) g.fillText(String(Math.abs(d)), x, 82);
    }
  });

  useFrame((_, dt) => {
    const s = useStore.getState(); const th = s.theta * VIS;
    if (beam.current) beam.current.rotation.z = th;
    const yl = PIVOT - Math.sin(th) * ARM; const yr = PIVOT + Math.sin(th) * ARM; const xl = -Math.cos(th) * ARM; const xr = Math.cos(th) * ARM;
    if (panL.current) panL.current.position.set(xl, yl - HANG, 0);
    if (panR.current) panR.current.position.set(xr, yr - HANG, 0);
    const st = state.current;
    st.door += ((s.doors === 'open' ? 1 : 0) - st.door) * Math.min(1, dt * 5);
    if (doors.current) doors.current.position.y = st.door * 2.3;
    const target = s.arrest === 'arrested' ? 0 : s.arrest === 'half' ? 0.9 : 1.8;
    if (knob.current) knob.current.rotation.z += (target - knob.current.rotation.z) * Math.min(1, dt * 8);
    st.lift += ((s.arrest === 'arrested' ? 1 : 0) - st.lift) * Math.min(1, dt * 8);
    const top = (y) => y - HANG - 0.04 - 0.1 * (1 - st.lift);
    if (postL.current) { postL.current.position.set(xl, (BASE + top(yl)) / 2, 0); postL.current.scale.y = Math.max(0.01, top(yl) - BASE); }
    if (postR.current) { postR.current.position.set(xr, (BASE + top(yr)) / 2, 0); postR.current.scale.y = Math.max(0.01, top(yr) - BASE); }
    if (bubble.current) bubble.current.position.x = Math.max(-0.5, Math.min(0.5, bubbleMm(s) * 0.09));
    if (rider.current) {
      rider.current.visible = s.rider.mg > 0;
      rider.current.position.x = (s.rider.side === 'L' ? -1 : 1) * ARM * (0.12 + 0.82 * (s.rider.mg / 10));
    }
    void pointer;
  });

  return (
    <group>
      <Studio benchRadius={7} shadowScale={10} benchColour="#171f2e" />
      {/* base, feet, column */}
      <mesh position={[0, BASE / 2, 0]}><boxGeometry args={[3.6, BASE, 1.5]} /><meshStandardMaterial color={DARK} roughness={0.6} metalness={0.3} /></mesh>
      {[-1.5, 1.5].map((x) => <mesh key={x} position={[x, 0.05, 0.55]}><cylinderGeometry args={[0.1, 0.12, 0.1, 24]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.3} /></mesh>)}
      <mesh position={[0, (PIVOT + BASE) / 2 - 0.1, 0]}><cylinderGeometry args={[0.09, 0.11, PIVOT - BASE - 0.1, 28]} /><meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.3} /></mesh>
      <mesh position={[0, PIVOT - 0.07, 0]}><boxGeometry args={[0.26, 0.1, 0.14]} /><meshStandardMaterial color="#e5e1d3" roughness={0.3} metalness={0.1} /></mesh>
      {/* the scale, on the column, behind the pointer's tip */}
      <mesh position={[0, PIVOT - POINTER - 0.0, 0.1]}><boxGeometry args={[1.1, 0.16, 0.04]} /><meshStandardMaterial map={scaleTex} roughness={0.5} /></mesh>
      {/* the spirit level on the base, and its bubble */}
      <mesh position={[-1.2, BASE + 0.05, 0.55]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.05, 0.05, 1.1, 24]} /><meshPhysicalMaterial color="#d9f1d6" transparent opacity={0.55} roughness={0.05} clearcoat={1} /></mesh>
      <group position={[-1.2, BASE + 0.05, 0.55]}><mesh ref={bubble}><sphereGeometry args={[0.055, 16, 12]} /><meshStandardMaterial color="#f7fbe8" roughness={0.2} /></mesh></group>
      {/* the beam-raising lever */}
      <mesh position={[0, BASE / 2, 0.78]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.1, 0.1, 0.1, 24]} /><meshStandardMaterial color="#111827" metalness={0.5} roughness={0.5} /></mesh>
      <group position={[0, BASE / 2, 0.84]}><mesh ref={knob}><boxGeometry args={[0.34, 0.06, 0.05]} /><meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.3} /></mesh></group>
      {/* the pan arrests */}
      <mesh ref={postL}><cylinderGeometry args={[0.03, 0.03, 1, 12]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.3} /></mesh>
      <mesh ref={postR}><cylinderGeometry args={[0.03, 0.03, 1, 12]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.3} /></mesh>

      {/* the beam and its pointer */}
      <group ref={beam} position={[0, PIVOT, 0]}>
        <mesh><boxGeometry args={[ARM * 2 + 0.08, 0.09, 0.06]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.28} /></mesh>
        <mesh position={[0, 0.07, 0]}><boxGeometry args={[0.5, 0.08, 0.05]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.28} /></mesh>
        {[-ARM, ARM].map((x) => <mesh key={x} position={[x, -0.055, 0]}><boxGeometry args={[0.08, 0.04, 0.1]} /><meshStandardMaterial color="#e5e1d3" roughness={0.3} /></mesh>)}
        <group ref={rider} position={[ARM * 0.5, 0.06, 0]}>
          <mesh position={[0, 0.05, 0]}><boxGeometry args={[0.012, 0.1, 0.012]} /><meshStandardMaterial color="#f1f5f9" metalness={0.9} roughness={0.25} /></mesh>
          <mesh position={[0, 0.1, 0]}><boxGeometry args={[0.07, 0.012, 0.012]} /><meshStandardMaterial color="#f1f5f9" metalness={0.9} roughness={0.25} /></mesh>
        </group>
        <mesh ref={pointer} position={[0, -POINTER / 2, 0.14]}><cylinderGeometry args={[0.012, 0.004, POINTER, 8]} /><meshStandardMaterial color="#151515" metalness={0.5} roughness={0.4} /></mesh>
      </group>

      {/* the pans: hung from the ends, always level */}
      {[['L', panL], ['R', panR]].map(([side, ref]) => (
        <group key={side} ref={ref} position={[side === 'L' ? -ARM : ARM, PIVOT - HANG, 0]}>
          <mesh position={[0, HANG / 2 + 0.02, 0]}><cylinderGeometry args={[0.012, 0.012, HANG, 8]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.3} /></mesh>
          <mesh><cylinderGeometry args={[0.52, 0.48, 0.04, 56]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3} /></mesh>
          <group position={[0, 0.02, 0]}><PanContents useStore={useStore} side={side} /></group>
        </group>
      ))}

      {/* the case; its front doors slide up when open */}
      <group>
        <mesh position={[0, 2.35, -0.76]}><boxGeometry args={[4.6, 4.5, 0.02]} /><meshPhysicalMaterial color="#cfe4f2" transparent opacity={0.07} roughness={0.05} /></mesh>
        {[-2.3, 2.3].map((x) => <mesh key={x} position={[x, 2.35, 0]}><boxGeometry args={[0.02, 4.5, 1.5]} /><meshPhysicalMaterial color="#cfe4f2" transparent opacity={0.07} roughness={0.05} /></mesh>)}
        <mesh position={[0, 4.6, 0]}><boxGeometry args={[4.62, 0.03, 1.52]} /><meshPhysicalMaterial color="#cfe4f2" transparent opacity={0.1} roughness={0.05} /></mesh>
        <group ref={doors} position={[0, 0, 0]}><mesh position={[0, 2.35, 0.76]}><boxGeometry args={[4.6, 4.5, 0.02]} /><meshPhysicalMaterial color="#cfe4f2" transparent opacity={0.1} roughness={0.05} clearcoat={1} /></mesh></group>
      </group>

      {/* the bodies not on a pan wait on the bench */}
      <group position={[-1.85, 0, 1.95]}>
        <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.55, 0.55, 0.04, 40]} /><meshStandardMaterial color="#3a4256" roughness={0.8} /></mesh>
        {onPan ? null : <group position={[0, 0.04, 0]} scale={1.15}><Body id={bodyId} /></group>}
      </group>
      <WeightBox useStore={useStore} />
    </group>
  );
}

export { OPTICS, BODIES };
export default BeamScene;
