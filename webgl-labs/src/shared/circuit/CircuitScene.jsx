/**
 * The circuit bench in three dimensions, drawn from the same physical state the solver works on: the plug in or out, the knob of the eliminator, the slider
 * on its rod, the needle of each meter at the angle the needle model has given it, the wire on its board, and every lead the student has fixed, each one a length of
 * copper that droops between its two posts. A binding post is a button: click one and then another, and a lead joins them. One scene unit is about 0.5 m.
 */
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Studio } from '../three/Studio.jsx';
import { KINDS, postWorld, postsOf, nodeName } from './parts.js';
import { FACE, paintFace } from './dial.js';
import { angleOf } from './meters.js';
import { HOUSEHOLD_VIEWS } from './HouseholdViews.jsx';
import { CurrentFlow } from './CurrentFlow.jsx';

const BRASS = '#c9a24a'; const STEEL = '#b4bcc8'; const DARK = '#1b2330';
const LEAD_COLOURS = ['#2563eb', '#16a34a', '#eab308', '#e5e7eb', '#a855f7', '#f97316'];

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); if (g) draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const useCanvas = (w, h, draw, deps = []) => useMemo(() => canvasTexture(w, h, draw), deps); // eslint-disable-line react-hooks/exhaustive-deps

/* ── A binding post, which is also a button ──────────────────────────────────────────────────── */
function Post({ name, position, term, useStore }) {
  const picked = useStore((s) => s.sel.a === name);
  const n = useStore((s) => s.leads.reduce((k, l) => k + (l.a === name || l.b === name ? 1 : 0), 0));
  const cap = term === '+' ? '#dc2626' : term === '-' ? '#111827' : term === 'L' ? '#dc2626' : term === 'N' ? '#2563eb' : term === 'E' ? '#16a34a' : n ? '#38bdf8' : '#e5e7eb';
  return (
    <group position={position}>
      <mesh position={[0, -0.025, 0]}><cylinderGeometry args={[0.03, 0.036, 0.05, 20]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.28} /></mesh>
      <mesh position={[0, 0.012, 0]}><cylinderGeometry args={[0.032, 0.032, 0.034, 20]} /><meshStandardMaterial color={cap} roughness={0.5} emissive={picked ? '#38bdf8' : '#000000'} emissiveIntensity={picked ? 1.1 : 0} /></mesh>
      <mesh
        onClick={(e) => { e.stopPropagation(); useStore.getState().selectPost(name); }}
        onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = ''; }}
      >
        <sphereGeometry args={[0.1, 12, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {picked ? <mesh position={[0, 0.045, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[0.055, 0.007, 8, 28]} /><meshBasicMaterial color="#38bdf8" /></mesh> : null}
    </group>
  );
}

/* ── The parts ───────────────────────────────────────────────────────────────────────────────── */

function EliminatorView({ d, useStore }) {
  const k = useStore((s) => s.p[d.id].k); const blown = useStore((s) => s.p[d.id].blown); const live = useStore((s) => s.sol.src > 1e-6);
  const label = useCanvas(512, 128, (g, w, h) => {
    g.fillStyle = '#10151f'; g.fillRect(0, 0, w, h); g.fillStyle = '#e5e7eb'; g.textAlign = 'center'; g.font = 'bold 26px system-ui, sans-serif'; g.fillText('BATTERY ELIMINATOR', w / 2, 38);
    g.font = '20px system-ui, sans-serif'; g.fillStyle = '#9ca3af'; g.fillText(`DC ${d.volts.join(' · ')} V  ·  fuse ${d.fuse} A`, w / 2, 78);
    g.fillStyle = '#dc2626'; g.fillText('+', w / 2 - 110, 112); g.fillStyle = '#e5e7eb'; g.fillText('−', w / 2 + 110, 112);
  }, [d.volts.join(), d.fuse]);
  return (
    <group scale={0.8}>
      <mesh position={[0, 0.14, 0]}><boxGeometry args={[1.0, 0.28, 0.62]} /><meshStandardMaterial color="#2a3446" roughness={0.6} metalness={0.2} /></mesh>
      <mesh position={[0, 0.2, 0.311]}><planeGeometry args={[0.78, 0.2]} /><meshBasicMaterial map={label} toneMapped={false} /></mesh>
      <group position={[-0.28, 0.285, -0.04]} rotation-y={(k - (d.volts.length - 1) / 2) * 0.9}>
        <mesh><cylinderGeometry args={[0.085, 0.095, 0.05, 28]} /><meshStandardMaterial color="#111827" roughness={0.4} /></mesh>
        <mesh position={[0, 0.03, 0.045]}><boxGeometry args={[0.012, 0.012, 0.09]} /><meshBasicMaterial color="#fbbf24" /></mesh>
      </group>
      <mesh position={[0.3, 0.29, -0.1]}><sphereGeometry args={[0.022, 12, 10]} /><meshBasicMaterial color={live ? '#4ade80' : '#14532d'} toneMapped={false} /></mesh>
      <mesh position={[0.3, 0.285, 0.06]}><cylinderGeometry args={[0.05, 0.05, 0.03, 20]} /><meshStandardMaterial color={blown ? '#450a0a' : '#92400e'} roughness={0.5} /></mesh>
    </group>
  );
}

function AcSourceView({ d, useStore }) {
  const k = useStore((s) => s.p[d.id].k); const fk = useStore((s) => s.p[d.id].fk); const blown = useStore((s) => s.p[d.id].blown); const live = useStore((s) => s.sol.src > 1e-6);
  const label = useCanvas(512, 128, (g, w, h) => {
    g.fillStyle = '#10151f'; g.fillRect(0, 0, w, h); g.fillStyle = '#e5e7eb'; g.textAlign = 'center'; g.font = 'bold 26px system-ui, sans-serif'; g.fillText('LOW-VOLTAGE AC SUPPLY', w / 2, 36);
    g.font = '19px system-ui, sans-serif'; g.fillStyle = '#9ca3af'; g.fillText(`${d.volts.join(' · ')} V rms`, w / 2, 70); g.fillText(`${d.freqs.join(' · ')} Hz   (first: mains)`, w / 2, 96);
    g.fillStyle = '#e5e7eb'; g.fillText('~', w / 2 - 110, 120); g.fillText('~', w / 2 + 110, 120);
  }, [d.volts.join(), d.freqs.join()]);
  return (
    <group scale={0.8}>
      <mesh position={[0, 0.14, 0]}><boxGeometry args={[1.0, 0.28, 0.62]} /><meshStandardMaterial color="#27384a" roughness={0.6} metalness={0.2} /></mesh>
      <mesh position={[0, 0.2, 0.311]}><planeGeometry args={[0.78, 0.2]} /><meshBasicMaterial map={label} toneMapped={false} /></mesh>
      {[[-0.3, k, d.volts.length], [0.3, fk, d.freqs.length]].map(([x, pos, count]) => (
        <group key={x} position={[x, 0.285, -0.04]} rotation-y={(pos - (count - 1) / 2) * (count > 5 ? 0.6 : 0.9)}>
          <mesh><cylinderGeometry args={[0.07, 0.08, 0.05, 28]} /><meshStandardMaterial color="#111827" roughness={0.4} /></mesh>
          <mesh position={[0, 0.03, 0.04]}><boxGeometry args={[0.012, 0.012, 0.075]} /><meshBasicMaterial color="#fbbf24" /></mesh>
        </group>
      ))}
      <mesh position={[0, 0.29, -0.14]}><sphereGeometry args={[0.02, 12, 10]} /><meshBasicMaterial color={blown ? '#ef4444' : live ? '#4ade80' : '#14532d'} toneMapped={false} /></mesh>
    </group>
  );
}

function InductorView({ d, useStore }) {
  const which = useStore((s) => s.p[d.id].which); const core = useStore((s) => s.p[d.id].core); const coil = d.coils[which];
  const wind = useCanvas(256, 32, (g, w, h) => { g.fillStyle = coil.colour ?? '#b86a3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a1d16'; for (let x = 0; x < w; x += 4 + (coil.N < 600 ? 3 : coil.N > 1200 ? -1 : 0)) g.fillRect(x, 0, 2.2, h); }, [which]);
  const tag = useCanvas(256, 96, (g, w, h) => { g.fillStyle = '#e5e7eb'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.textAlign = 'center'; g.font = 'bold 40px system-ui, sans-serif'; g.fillText(`${coil.N} turns`, w / 2, 44); g.font = '26px system-ui, sans-serif'; g.fillText(coil.name, w / 2, 80); }, [which]);
  const lams = useCanvas(256, 64, (g, w, h) => { g.fillStyle = '#8b939e'; g.fillRect(0, 0, w, h); g.fillStyle = '#3d434b'; for (let x = 0; x < w; x += 6) g.fillRect(x, 0, 1.4, h); });
  const slide = useRef(); const hot = useRef(); const Ro = 0.075 + 0.04 * Math.min(1, coil.N / 1600);
  useFrame(() => {
    const ps = useStore.getState().p[d.id];
    if (slide.current) slide.current.position.x += ((-0.64 + 0.64 * ps.x) - slide.current.position.x) * 0.35;
    if (hot.current) hot.current.emissiveIntensity = Math.min(0.9, Math.max(0, (ps.T[ps.which] - 55) / 140));
  });
  return (
    <group>
      <mesh position={[0, 0.03, 0]}><boxGeometry args={[0.86, 0.06, 0.4]} /><meshStandardMaterial color="#6b4a2b" roughness={0.75} /></mesh>
      <group position={[0, 0.06 + Ro + 0.012, -0.02]}>
        <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.058, 0.058, 0.44, 24, 1, true]} /><meshStandardMaterial color="#26262c" roughness={0.6} side={2} /></mesh>
        <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[Ro, Ro, 0.34, 36, 1, true]} /><meshStandardMaterial ref={hot} map={wind} roughness={0.5} emissive="#ff4d12" emissiveIntensity={0} /></mesh>
        {[-0.17, 0.17].map((x) => <mesh key={x} position={[x, 0, 0]} rotation-y={Math.PI / 2}><ringGeometry args={[0.058, Ro, 36]} /><meshStandardMaterial color={coil.colour ?? '#b86a3a'} roughness={0.5} side={2} /></mesh>)}
        {[-0.2, 0.2].map((x) => <mesh key={`f${x}`} position={[x, 0, 0]} rotation-y={Math.PI / 2}><ringGeometry args={[0.058, Ro + 0.022, 36]} /><meshStandardMaterial color="#3b3b44" roughness={0.6} side={2} /></mesh>)}
        <group ref={slide} position={[-0.64 + 0.64 * (d.x0 ?? 0), 0, 0]} visible={core !== 'air'}>
          {core === 'rod'
            ? <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.046, 0.046, 0.74, 24]} /><meshStandardMaterial color="#aab2bd" metalness={0.85} roughness={0.32} /></mesh>
            : <mesh><boxGeometry args={[0.74, 0.07, 0.07]} /><meshStandardMaterial map={lams} roughness={0.5} metalness={0.6} /></mesh>}
          <mesh position={[-0.385, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.03, 0.03, 0.03, 16]} /><meshStandardMaterial color="#111827" roughness={0.5} /></mesh>
        </group>
      </group>
      <mesh position={[0, 0.062, 0.165]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.3, 0.11]} /><meshBasicMaterial map={tag} toneMapped={false} /></mesh>
    </group>
  );
}

function PlugKeyView({ d, useStore }) {
  const plug = useRef(); const closed = useStore((s) => s.p[d.id].closed);
  useFrame(() => { if (plug.current) { const y = closed ? 0.12 : 0.27; plug.current.position.y += (y - plug.current.position.y) * 0.3; } });
  return (
    <group>
      <mesh position={[0, 0.025, 0]}><boxGeometry args={[0.62, 0.05, 0.3]} /><meshStandardMaterial color="#5b3a22" roughness={0.7} /></mesh>
      {[-1, 1].map((sgn) => <mesh key={sgn} position={[sgn * 0.2, 0.08, 0]}><boxGeometry args={[0.22, 0.06, 0.2]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3} /></mesh>)}
      <group ref={plug} position={[0, 0.27, 0]}>
        <mesh><cylinderGeometry args={[0.045, 0.03, 0.1, 18]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.28} /></mesh>
        <mesh position={[0, 0.09, 0]}><cylinderGeometry args={[0.055, 0.055, 0.08, 18]} /><meshStandardMaterial color="#111827" roughness={0.5} /></mesh>
      </group>
    </group>
  );
}

function RheostatView({ d, useStore }) {
  const slide = useRef(); const coil = useRef();
  const winding = useCanvas(512, 32, (g, w, h) => { g.fillStyle = '#b86a3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#3b2a20'; for (let x = 0; x < w; x += 6) g.fillRect(x, 0, 3.4, h); });
  useFrame(() => {
    const s = useStore.getState(); const ps = s.p[d.id];
    if (slide.current) slide.current.position.x += ((-0.65 + 1.3 * ps.x) - slide.current.position.x) * 0.4;
    if (coil.current) coil.current.emissiveIntensity = Math.min(1.4, ps.hot * 0.9);
  });
  return (
    <group scale={0.75}>
      <mesh position={[0, 0.03, 0]}><boxGeometry args={[1.78, 0.06, 0.26]} /><meshStandardMaterial color="#3a4660" roughness={0.6} /></mesh>
      <mesh position={[0, 0.17, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.095, 0.095, 1.34, 32]} /><meshStandardMaterial map={winding} roughness={0.55} emissive="#ff4d12" emissiveIntensity={0} ref={coil} /></mesh>
      {[-0.86, 0.86].map((x) => <mesh key={x} position={[x, 0.14, 0]}><boxGeometry args={[0.07, 0.2, 0.2]} /><meshStandardMaterial color={STEEL} metalness={0.85} roughness={0.35} /></mesh>)}
      <mesh position={[0, 0.5, -0.02]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.013, 0.013, 1.72, 12]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.25} /></mesh>
      <mesh position={[0.78, 0.4, -0.02]}><boxGeometry args={[0.05, 0.22, 0.05]} /><meshStandardMaterial color={STEEL} metalness={0.85} roughness={0.35} /></mesh>
      <group ref={slide} position={[-0.65 + 1.3 * d.x0, 0, 0]}>
        <mesh position={[0, 0.5, -0.02]}><boxGeometry args={[0.1, 0.07, 0.07]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3} /></mesh>
        <mesh position={[0, 0.33, -0.02]}><boxGeometry args={[0.012, 0.32, 0.012]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3} /></mesh>
        <mesh position={[0, 0.5, 0.05]}><boxGeometry args={[0.08, 0.05, 0.05]} /><meshStandardMaterial color="#111827" /></mesh>
      </group>
    </group>
  );
}

function MeterView({ d, useStore }) {
  const needle = useRef(); const unit = KINDS[d.kind].dial(d, { range: 0 }).unit;
  const face = useCanvas(FACE.w, FACE.h, (g) => paintFace(g, d, unit, d.name), [d.id]);
  const range = useStore((s) => s.p[d.id].range); const burnt = useStore((s) => s.p[d.id].burnt);
  useFrame(() => {
    const ps = useStore.getState().p[d.id]; const n = d.ranges[ps.range].div;
    if (needle.current) needle.current.rotation.z = (-angleOf(ps.theta, n) * Math.PI) / 180;
  });
  const U = 0.56 / FACE.w;                                          // scene units per canvas pixel
  const pivotY = 0.02 + (FACE.h / 2 - FACE.py) * U;
  return (
    <group scale={0.75}>
      <mesh position={[0, 0.03, 0.04]}><boxGeometry args={[0.7, 0.06, 0.4]} /><meshStandardMaterial color="#111827" roughness={0.6} /></mesh>
      <group position={[0, 0.34, -0.02]} rotation-x={-0.18}>
        <mesh><boxGeometry args={[0.66, 0.5, 0.2]} /><meshStandardMaterial color="#1f2937" roughness={0.45} metalness={0.15} /></mesh>
        <mesh position={[0, 0.02, 0.102]}><planeGeometry args={[0.56, 0.35]} /><meshBasicMaterial map={face} toneMapped={false} /></mesh>
        <group position={[0, pivotY, 0.108]}>
          <group ref={needle}>
            <mesh position={[0, 0.12, 0]}><boxGeometry args={[0.006, 0.26, 0.004]} /><meshBasicMaterial color={burnt ? '#6b7280' : '#b91c1c'} toneMapped={false} /></mesh>
            <mesh position={[0, -0.03, 0]}><boxGeometry args={[0.012, 0.06, 0.004]} /><meshBasicMaterial color="#111827" /></mesh>
          </group>
          <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.014, 0.014, 0.012, 14]} /><meshStandardMaterial color="#111827" /></mesh>
        </group>
        <mesh position={[0.24, -0.18, 0.102]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.03, 0.03, 0.02, 18]} /><meshStandardMaterial color="#0b1020" /></mesh>
        <mesh position={[0.24, -0.18, 0.114]} rotation-z={range ? 0.8 : -0.8}><boxGeometry args={[0.006, 0.05, 0.006]} /><meshBasicMaterial color="#fbbf24" /></mesh>
        <mesh position={[0, 0.02, 0.12]}><planeGeometry args={[0.56, 0.35]} /><meshPhysicalMaterial transparent opacity={0.1} roughness={0.05} clearcoat={1} depthWrite={false} /></mesh>
      </group>
    </group>
  );
}

function SpecimenView({ d, useStore }) {
  const which = useStore((s) => s.p[d.id].which); const w = d.wires[which];
  const wire = useRef(); const BW = d.span + 0.5;                          // the board is a little longer than the clamps are far apart
  const board = useCanvas(2432, 96, (g, wd, h) => {
    g.fillStyle = '#d9c9a4'; g.fillRect(0, 0, wd, h); g.fillStyle = '#1a1a1a'; g.strokeStyle = '#1a1a1a'; g.textAlign = 'center'; g.font = 'bold 22px system-ui, sans-serif';
    const px = (m) => wd / 2 + (m - 0.5) * d.upm * (wd / BW);               // a metre of scale, 0 to 1, centred on the board
    for (let mm = 0; mm <= 1000; mm += 1) {
      const x = px(mm / 1000); const tenth = mm % 10 === 0; const half = mm % 5 === 0;
      g.lineWidth = tenth ? 2 : half ? 1.5 : 0.9; g.beginPath(); g.moveTo(x, 4); g.lineTo(x, tenth ? 34 : half ? 26 : 16); g.stroke();
      if (mm % 50 === 0) g.fillText(String(mm / 10), x, 62);
    }
    g.font = '16px system-ui, sans-serif'; g.fillText('cm', px(0.5), 88);
  }, [d.span, d.upm]);
  const dia = Math.max(0.01, w.d * 1000 * 0.025);
  useFrame(() => {
    if (!wire.current) return;
    const T = useStore.getState().p[d.id].T; wire.current.emissiveIntensity = Math.min(1, Math.max(0, (T - 250) / 500)) * 1.6;
  });
  return (
    <group>
      <mesh position={[0, 0.03, 0.04]}><boxGeometry args={[BW, 0.06, 0.44]} /><meshStandardMaterial color="#6b4a2b" roughness={0.75} /></mesh>
      <mesh position={[0, 0.0615, 0.14]} rotation-x={-Math.PI / 2}><planeGeometry args={[BW, 0.095]} /><meshBasicMaterial map={board} toneMapped={false} /></mesh>
      <mesh position={[0, 0.125, 0.1]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[dia, dia, d.span, 10]} />
        <meshStandardMaterial color={w.colour} metalness={0.85} roughness={0.35} emissive="#ff3b00" emissiveIntensity={0} ref={wire} />
      </mesh>
      {[-d.span / 2, d.span / 2].map((x) => (
        <group key={x} position={[x, 0, 0.1]}>
          <mesh position={[0, 0.075, 0]}><boxGeometry args={[0.1, 0.1, 0.14]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3} /></mesh>
          <mesh position={[0, 0.115, 0]}><cylinderGeometry args={[0.028, 0.028, 0.03, 12]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.3} /></mesh>
        </group>
      ))}
    </group>
  );
}


function CellView({ d, useStore }) {
  const used = useStore((s) => s.p[d.id].used);
  const label = useCanvas(512, 256, (g, w, h) => {
    g.fillStyle = '#1e3a5f'; g.fillRect(0, 0, w, h); g.fillStyle = '#e5e7eb'; g.textAlign = 'center'; g.font = 'bold 44px system-ui, sans-serif'; g.fillText(d.label ?? 'ACCUMULATOR', w / 2, 96);
    g.font = '34px system-ui, sans-serif'; g.fillStyle = '#fbbf24'; g.fillText(`${d.e} V`, w / 2, 160); g.fillStyle = '#dc2626'; g.fillText('+', w / 2 - 110, 220); g.fillStyle = '#e5e7eb'; g.fillText('−', w / 2 + 110, 220);
  }, [d.e, d.label]);
  return (
    <group>
      <mesh position={[0, 0.15, 0]}><boxGeometry args={[0.34, 0.3, 0.22]} /><meshStandardMaterial color="#27496d" roughness={0.45} /></mesh>
      <mesh position={[0, 0.16, 0.111]}><planeGeometry args={[0.3, 0.15]} /><meshBasicMaterial map={label} toneMapped={false} /></mesh>
      <mesh position={[0, 0.304, 0]}><boxGeometry args={[0.3, 0.012, 0.18]} /><meshStandardMaterial color="#111827" /></mesh>
      <mesh position={[0.0, 0.3, 0.0]}><boxGeometry args={[0.02 + 0.2 * Math.min(1, used / (d.Q ?? 1)), 0.004, 0.01]} /><meshBasicMaterial color="#38bdf8" /></mesh>
    </group>
  );
}

function ResBoxView({ d, useStore }) {
  const plugs = useStore((s) => s.p[d.id].plugs); const n = d.coils.length;
  const xk = (k) => -0.5 + (k * 1.0) / (n - 1);
  const marks = useCanvas(1024, 96, (g, w, h) => {
    g.fillStyle = '#d6c7a1'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.textAlign = 'center'; g.font = 'bold 44px system-ui, sans-serif';
    d.coils.forEach((c, k) => g.fillText(String(c), ((xk(k) + 0.62) / 1.24) * w, 60));
  }, [d.coils.join()]);
  const hit = { onPointerOver: (e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }, onPointerOut: () => { document.body.style.cursor = ''; } };
  return (
    <group>
      <mesh position={[0, 0.045, 0.02]}><boxGeometry args={[1.4, 0.09, 0.62]} /><meshStandardMaterial color="#5b3a22" roughness={0.7} /></mesh>
      <mesh position={[0, 0.095, 0]}><boxGeometry args={[1.32, 0.012, 0.3]} /><meshStandardMaterial color="#10141c" roughness={0.45} /></mesh>
      <mesh position={[0, 0.0955, 0.2]} rotation-x={-Math.PI / 2}><planeGeometry args={[1.24, 0.12]} /><meshBasicMaterial map={marks} toneMapped={false} /></mesh>
      {Array.from({ length: n + 1 }, (_, k) => {
        const left = k === 0 ? -0.6 : xk(k - 1) + 0.035; const right = k === n ? 0.6 : xk(k) - 0.035;
        return <mesh key={`b${k}`} position={[(left + right) / 2, 0.112, 0]}><boxGeometry args={[Math.max(0.02, right - left), 0.024, 0.16]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3} /></mesh>;
      })}
      {d.coils.map((c, k) => {
        const inn = plugs[k];
        return (
          <group key={k} position={[xk(k), 0, 0]}>
            <group position={inn ? [0, 0.135, 0] : [0, 0.126, 0.38]} rotation-x={inn ? 0 : Math.PI / 2}>
              <mesh><cylinderGeometry args={[0.03, 0.022, 0.07, 14]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.28} /></mesh>
              <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.038, 0.038, 0.05, 14]} /><meshStandardMaterial color="#111827" roughness={0.5} /></mesh>
            </group>
            <mesh position={[0, 0.14, 0]} onClick={(e) => { e.stopPropagation(); useStore.getState().togglePlug(d.id, k); }} {...hit}><boxGeometry args={[0.12, 0.12, 0.2]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
          </group>
        );
      })}
    </group>
  );
}

/** A decade box: a knob for each decade, clicked on its left half to turn it back and on its right half to turn it on; the pointer turns with it. */
function DecBoxView({ d, useStore }) {
  const digits = useStore((s) => s.p[d.id].digits); const n = d.decades.length;
  const xk = (k) => -0.45 + (k * 0.9) / (n - 1);
  const plate = useCanvas(1024, 420, (g, w, h) => {
    g.fillStyle = '#d6c7a1'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.textAlign = 'center';
    d.decades.forEach((c, k) => {
      const cx = ((xk(k) + 0.62) / 1.24) * w; const cy = 232;
      g.font = 'bold 38px system-ui, sans-serif'; g.fillText(`×${c}`, cx, 50);
      g.font = 'bold 26px system-ui, sans-serif';
      for (let v = 0; v < 10; v += 1) { const a = (v * 2 * Math.PI) / 10; g.fillText(String(v), cx + 96 * Math.sin(a), cy - 96 * Math.cos(a) + 9); }
    });
  }, [d.decades.join()]);
  const hit = { onPointerOver: (e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }, onPointerOut: () => { document.body.style.cursor = ''; } };
  const click = (k, dv) => (e) => { e.stopPropagation(); useStore.getState().stepDial(d.id, k, dv); };
  return (
    <group>
      <mesh position={[0, 0.045, 0.02]}><boxGeometry args={[1.4, 0.09, 0.62]} /><meshStandardMaterial color="#5b3a22" roughness={0.7} /></mesh>
      <mesh position={[0, 0.093, 0.02]} rotation-x={-Math.PI / 2}><planeGeometry args={[1.24, 0.5]} /><meshBasicMaterial map={plate} toneMapped={false} /></mesh>
      {digits.map((v, k) => (
        <group key={k} position={[xk(k), 0.09, 0.046]}>
          <group rotation-y={(-v * 2 * Math.PI) / 10}>
            <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.062, 0.07, 0.06, 24]} /><meshStandardMaterial color="#14161d" roughness={0.4} metalness={0.3} /></mesh>
            <mesh position={[0, 0.066, -0.03]}><boxGeometry args={[0.014, 0.014, 0.075]} /><meshStandardMaterial color="#f5f5f4" roughness={0.4} /></mesh>
          </group>
          <mesh position={[-0.035, 0.07, 0]} {...hit} onClick={click(k, -1)}><boxGeometry args={[0.07, 0.12, 0.16]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
          <mesh position={[0.035, 0.07, 0]} {...hit} onClick={click(k, 1)}><boxGeometry args={[0.07, 0.12, 0.16]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        </group>
      ))}
    </group>
  );
}

/** A shunt board: a ruler along the front edge (0 at the fixed clamp), the sliding clamp wherever the wire's length has put it, the spool's wire between them. */
function ShuntBoardView({ d, useStore }) {
  const L = useStore((s) => s.p[d.id].L); const which = useStore((s) => s.p[d.id].which);
  const w = d.spools[which]; const maxCm = d.maxCm ?? 50; const x0 = -0.5; const x1 = x0 + L * 100 * 0.02;
  const ruler = useCanvas(1040, 64, (g, W, H) => {
    g.fillStyle = '#e9e0c5'; g.fillRect(0, 0, W, H); g.fillStyle = '#111'; g.textAlign = 'center'; g.font = 'bold 24px system-ui, sans-serif';
    for (let cm = 0; cm <= maxCm; cm += 1) { const x = 20 + 20 * cm; g.fillRect(x - 1, 0, 2, cm % 5 === 0 ? 30 : 16); if (cm % 5 === 0) g.fillText(String(cm), x, 56); }
  }, [maxCm]);
  const tag = useCanvas(512, 64, (g, W, H) => { g.fillStyle = '#e5e7eb'; g.fillRect(0, 0, W, H); g.fillStyle = '#111'; g.font = 'bold 30px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(w.tag, W / 2, 44); }, [w.tag]);
  const r = Math.max(0.008, Math.min(0.03, w.d * 9));
  return (
    <group>
      <mesh position={[0, 0.035, 0]}><boxGeometry args={[1.4, 0.07, 0.46]} /><meshStandardMaterial color="#5b3a22" roughness={0.7} /></mesh>
      <mesh position={[0, 0.0715, 0.15]} rotation-x={-Math.PI / 2}><planeGeometry args={[1.04, 0.065]} /><meshBasicMaterial map={ruler} toneMapped={false} /></mesh>
      <mesh position={[0.42, 0.0715, -0.15]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.5, 0.0625]} /><meshBasicMaterial map={tag} toneMapped={false} /></mesh>
      <mesh position={[(x0 + x1) / 2, 0.125, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[r, r, Math.max(0.004, x1 - x0), 14]} /><meshStandardMaterial color={w.colour} metalness={0.7} roughness={0.35} /></mesh>
      {[x0, x1].map((x, i) => <mesh key={i} position={[x, 0.115, 0]}><boxGeometry args={[0.05, 0.09, 0.12]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3} /></mesh>)}
      <mesh position={[(-0.62 + x0) / 2, 0.1, 0.06]}><boxGeometry args={[Math.abs(x0 + 0.62), 0.016, 0.04]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3} /></mesh>
      <mesh position={[(0.62 + x1) / 2, 0.1, 0.06]}><boxGeometry args={[Math.max(0.01, 0.62 - x1), 0.016, 0.04]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3} /></mesh>
    </group>
  );
}

/** A diode in its clips: the body with the band at its cathode end (an LED has a flat on its rim instead, and lights when it conducts); it can be turned round in the clips. */
function DiodeView({ d, useStore }) {
  const ps = useStore((s) => s.p[d.id]); const o = d.options[ps.k]; const glow = useRef();
  useFrame(() => { const p = useStore.getState().p[d.id]; if (glow.current) glow.current.emissiveIntensity = o.led && !p.burnt ? Math.min(2.6, Math.max(0, p.I) / 0.008) : 0; });
  const cx = ps.flip ? -1 : 1;                                              // the side of the cathode: clip 2, unless it has been turned round
  const body = ps.burnt ? '#2b2220' : o.body;
  return (
    <group scale={0.95}>
      <mesh position={[0, 0.03, 0.05]}><boxGeometry args={[0.95, 0.06, 0.32]} /><meshStandardMaterial color="#5b3a22" roughness={0.7} /></mesh>
      {[-0.3, 0.3].map((x) => <mesh key={x} position={[x, 0.09, 0.07]}><boxGeometry args={[0.06, 0.08, 0.1]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3} /></mesh>)}
      <mesh position={[0, 0.115, 0.07]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.007, 0.007, 0.6, 8]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.25} /></mesh>
      {o.led ? (
        <group position={[0, 0.115, 0.07]}>
          <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.065, 0.065, 0.15, 24]} /><meshPhysicalMaterial ref={glow} color={body} emissive={o.glow} emissiveIntensity={0} transparent opacity={0.88} roughness={0.15} /></mesh>
          <mesh position={[-cx * 0.075, 0, 0]}><sphereGeometry args={[0.065, 24, 16]} /><meshPhysicalMaterial color={body} emissive={o.glow} emissiveIntensity={ps.burnt ? 0 : 0.0} transparent opacity={0.88} roughness={0.15} /></mesh>
          <mesh position={[cx * 0.09, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.08, 0.08, 0.016, 24]} /><meshStandardMaterial color={body} roughness={0.4} /></mesh>
        </group>
      ) : (
        <group position={[0, 0.115, 0.07]}>
          <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.06, 0.06, 0.3, 24]} /><meshStandardMaterial color={body} roughness={o.glass ? 0.12 : 0.55} transparent={Boolean(o.glass)} opacity={o.glass ? 0.7 : 1} /></mesh>
          <mesh position={[cx * 0.115, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.0625, 0.0625, 0.045, 24]} /><meshStandardMaterial color={o.band} roughness={0.5} /></mesh>
        </group>
      )}
    </group>
  );
}

function CoilView({ d }) {
  const wind = useCanvas(256, 32, (g, w, h) => { g.fillStyle = d.colour ?? '#b86a3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a1d16'; for (let x = 0; x < w; x += 5) g.fillRect(x, 0, 2.6, h); });
  const tag = useCanvas(256, 96, (g, w, h) => { g.fillStyle = '#e5e7eb'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.font = 'bold 52px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(d.tag ?? d.name, w / 2, 66); }, [d.tag, d.name]);
  return (
    <group>
      <mesh position={[0, 0.03, 0]}><boxGeometry args={[0.62, 0.06, 0.34]} /><meshStandardMaterial color="#6b4a2b" roughness={0.75} /></mesh>
      <mesh position={[0, 0.14, -0.02]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.075, 0.075, 0.36, 28]} /><meshStandardMaterial map={wind} roughness={0.55} /></mesh>
      <mesh position={[0, 0.062, 0.145]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.32, 0.105]} /><meshBasicMaterial map={tag} toneMapped={false} /></mesh>
    </group>
  );
}

/** The metre scale on the board of a wire (a metre bridge's or a potentiometer's): millimetre ticks, the numbers every 5 cm, the zero where the board has it. */
const scaleDrawer = (d, BW) => (g, wd, ht) => {
    g.fillStyle = '#d9c9a4'; g.fillRect(0, 0, wd, ht); g.fillStyle = '#1a1a1a'; g.strokeStyle = '#1a1a1a'; g.textAlign = 'center'; g.font = 'bold 22px system-ui, sans-serif';
    const px = (cm) => wd / 2 + ((cm - (50 + (d.scaleZero ?? 0))) / 100) * d.span * (wd / BW);
    for (let mm = 0; mm <= 1000; mm += 1) {
      const x = px(mm / 10); const tenth = mm % 10 === 0; const half = mm % 5 === 0;
      g.lineWidth = tenth ? 2 : half ? 1.5 : 0.9; g.beginPath(); g.moveTo(x, 4); g.lineTo(x, tenth ? 34 : half ? 26 : 16); g.stroke();
      if (mm % 50 === 0) g.fillText(String(mm / 10), x, 62);
    }
    g.font = '16px system-ui, sans-serif'; g.fillText('cm', px(50), 88);
  };

function BridgeView({ d, useStore }) {
  const jock = useRef(); const h = d.span / 2; const BW = d.span + 0.46;
  const board = useCanvas(2432, 96, scaleDrawer(d, BW), [d.span, d.scaleZero]);
  const hot = useRef();
  useFrame(() => {
    const ps = useStore.getState().p[d.id];
    if (jock.current) { const tx = -h + ps.x * d.span; jock.current.position.x += (tx - jock.current.position.x) * 0.6; const ty = ps.down ? 0 : 0.11; jock.current.position.y += (ty - jock.current.position.y) * 0.4; }
    if (hot.current) hot.current.emissiveIntensity = Math.min(1, Math.max(0, (ps.T - 250) / 500)) * 1.6;
  });
  const copper = <meshStandardMaterial color="#b87333" metalness={0.85} roughness={0.35} />;
  return (
    <group>
      <mesh position={[0, 0.03, 0.0]}><boxGeometry args={[BW, 0.06, 0.82]} /><meshStandardMaterial color="#6b4a2b" roughness={0.75} /></mesh>
      <mesh position={[0, 0.0615, 0.25]} rotation-x={-Math.PI / 2}><planeGeometry args={[BW, 0.095]} /><meshBasicMaterial map={board} toneMapped={false} /></mesh>
      <mesh position={[-h + 0.08, 0.075, -0.23]}>{copper}<boxGeometry args={[0.4, 0.03, 0.16]} /></mesh>
      <mesh position={[h - 0.08, 0.075, -0.23]}>{copper}<boxGeometry args={[0.4, 0.03, 0.16]} /></mesh>
      <mesh position={[0, 0.075, -0.23]}>{copper}<boxGeometry args={[0.6, 0.03, 0.16]} /></mesh>
      <mesh position={[-h - 0.02, 0.075, -0.07]}>{copper}<boxGeometry args={[0.08, 0.03, 0.34]} /></mesh>
      <mesh position={[h + 0.02, 0.075, -0.07]}>{copper}<boxGeometry args={[0.08, 0.03, 0.34]} /></mesh>
      <mesh position={[0, 0.1, 0.11]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.011, 0.011, d.span, 10]} /><meshStandardMaterial color="#c58a5a" metalness={0.85} roughness={0.35} emissive="#ff3b00" emissiveIntensity={0} ref={hot} />
      </mesh>
      {[-h, h].map((x) => <mesh key={x} position={[x, 0.09, 0.11]}><boxGeometry args={[0.07, 0.07, 0.07]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3} /></mesh>)}
      <group ref={jock} position={[0, 0.11, 0.11]}>
        <mesh position={[0, 0.16, 0]}><boxGeometry args={[0.07, 0.22, 0.05]} /><meshStandardMaterial color="#111827" roughness={0.5} /></mesh>
        <mesh position={[0, 0.05, 0]} rotation-z={Math.PI}><coneGeometry args={[0.02, 0.07, 4]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.25} /></mesh>
        <mesh position={[0, 0.3, 0]}><sphereGeometry args={[0.03, 10, 8]} /><meshStandardMaterial color={BRASS} metalness={0.8} roughness={0.3} /></mesh>
      </group>
    </group>
  );
}

function PotWireView({ d, useStore }) {
  const jock = useRef(); const wire = useRef(); const mat = useRef(); const h = d.span / 2; const BW = d.span + 0.46;
  const board = useCanvas(2432, 96, scaleDrawer(d, BW), [d.span, d.scaleZero]);
  useFrame(() => {
    const ps = useStore.getState().p[d.id]; const w = d.wires[ps.which];
    if (jock.current) { const tx = -h + ps.x * d.span; jock.current.position.x += (tx - jock.current.position.x) * 0.6; const ty = ps.down ? 0 : 0.11; jock.current.position.y += (ty - jock.current.position.y) * 0.4; }
    if (wire.current) { const k = w.d / d.wires[Object.keys(d.wires)[0]].d; wire.current.scale.set(k, 1, k); }
    if (mat.current) { mat.current.color.set(w.colour); mat.current.emissiveIntensity = Math.min(1, Math.max(0, (ps.T - 250) / 500)) * 1.6; }
  });
  const copper = <meshStandardMaterial color="#b87333" metalness={0.85} roughness={0.35} />;
  return (
    <group>
      <mesh position={[0, 0.03, 0.0]}><boxGeometry args={[BW, 0.06, 0.82]} /><meshStandardMaterial color="#6b4a2b" roughness={0.75} /></mesh>
      <mesh position={[0, 0.0615, 0.25]} rotation-x={-Math.PI / 2}><planeGeometry args={[BW, 0.095]} /><meshBasicMaterial map={board} toneMapped={false} /></mesh>
      {[-1, 1].map((sd) => (
        <group key={sd}>
          <mesh position={[sd * (h + 0.04), 0.075, -0.0]}>{copper}<boxGeometry args={[0.16, 0.03, 0.26]} /></mesh>
          <mesh position={[sd * (h + 0.1), 0.075, -0.12]}>{copper}<boxGeometry args={[0.1, 0.03, 0.1]} /></mesh>
          <mesh position={[sd * h, 0.09, 0.11]}><boxGeometry args={[0.07, 0.07, 0.07]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3} /></mesh>
        </group>
      ))}
      <mesh position={[0, 0.1, 0.11]} rotation-z={Math.PI / 2} ref={wire}>
        <cylinderGeometry args={[0.011, 0.011, d.span, 12]} /><meshStandardMaterial ref={mat} color="#c58a5a" metalness={0.85} roughness={0.35} emissive="#ff3b00" emissiveIntensity={0} />
      </mesh>
      <group ref={jock} position={[0, 0.11, 0.11]}>
        <mesh position={[0, 0.16, 0]}><boxGeometry args={[0.07, 0.22, 0.05]} /><meshStandardMaterial color="#111827" roughness={0.5} /></mesh>
        <mesh position={[0, 0.05, 0]} rotation-z={Math.PI}><coneGeometry args={[0.02, 0.07, 4]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.25} /></mesh>
        <mesh position={[0, 0.3, 0]}><sphereGeometry args={[0.03, 10, 8]} /><meshStandardMaterial color={BRASS} metalness={0.8} roughness={0.3} /></mesh>
      </group>
    </group>
  );
}

const VIEWS = { ...HOUSEHOLD_VIEWS, acsource: AcSourceView, inductor: InductorView, miammeter: MeterView, mivoltmeter: MeterView, eliminator: EliminatorView, plugkey: PlugKeyView, rheostat: RheostatView, ammeter: MeterView, voltmeter: MeterView, specimen: SpecimenView, cell: CellView, resbox: ResBoxView, decbox: DecBoxView, shuntwire: ShuntBoardView, diode: DiodeView, coil: CoilView, galvo: MeterView, bridge: BridgeView, potwire: PotWireView };

/* ── The leads ───────────────────────────────────────────────────────────────────────────────── */

/** The path a lead takes between its two posts: up out of one, drooping across, down into the other. */
function leadCurve(lead, defs, index) {
  const at = (name) => { const dot = name.indexOf('.'); const d = defs.find((x) => x.id === name.slice(0, dot)); const p = postWorld(d, name.slice(dot + 1)); return new THREE.Vector3(p[0], p[1], p[2]); };
  const a = at(lead.a); const b = at(lead.b); const m = a.clone().lerp(b, 0.5); const span = a.distanceTo(b);
  const lift = 0.12 + 0.18 * span; const off = ((index % 5) - 2) * 0.06; const up = (p, h) => p.clone().add(new THREE.Vector3(0, h, 0));
  return new THREE.CatmullRomCurve3([up(a, 0.03), up(a, 0.12), up(m, lift).add(new THREE.Vector3(0, 0, off)), up(b, 0.12), up(b, 0.03)]);
}

function LeadTube({ lead, defs, index }) {
  const geo = useMemo(() => new THREE.TubeGeometry(leadCurve(lead, defs, index), 40, 0.013, 8, false), [lead.a, lead.b, index, defs]);
  const plus = lead.a.endsWith('.+') || lead.b.endsWith('.+'); const minus = lead.a.endsWith('.-') || lead.b.endsWith('.-');
  const colour = plus && !minus ? '#dc2626' : minus && !plus ? '#18181b' : LEAD_COLOURS[lead.id % LEAD_COLOURS.length];
  return <mesh geometry={geo} castShadow><meshStandardMaterial color={colour} roughness={0.55} /></mesh>;
}

function Leads({ useStore, defs }) {
  const leads = useStore((s) => s.leads);
  return <group>{leads.map((l, i) => <LeadTube key={l.id} lead={l} defs={defs} index={i} />)}</group>;
}

/** For a probe: where on the page a binding post is, so that it can be clicked like a student's mouse would. */
function ScreenProbe({ defs }) {
  const { camera, gl } = useThree();
  useEffect(() => {
    window.__circuitScreen = (name) => {
      const dot = name.indexOf('.'); const d = defs.find((x) => x.id === name.slice(0, dot)); const p = postWorld(d, name.slice(dot + 1));
      const v = new THREE.Vector3(p[0], p[1] + 0.01, p[2]).project(camera); const r = gl.domElement.getBoundingClientRect();
      return [r.left + (v.x * 0.5 + 0.5) * r.width, r.top + (-v.y * 0.5 + 0.5) * r.height];
    };
    /* a point of a part, in the part's own frame (a plug, a knob): where it is on the page */
    window.__circuitPoint = (id, local) => {
      const d = defs.find((x) => x.id === id); const c = Math.cos(d.ry ?? 0); const sn = Math.sin(d.ry ?? 0); const [x, y, z] = local;
      const v = new THREE.Vector3(d.at[0] + x * c + z * sn, y, d.at[1] - x * sn + z * c).project(camera); const r = gl.domElement.getBoundingClientRect();
      return [r.left + (v.x * 0.5 + 0.5) * r.width, r.top + (-v.y * 0.5 + 0.5) * r.height];
    };
    return () => { delete window.__circuitScreen; delete window.__circuitPoint; };
  }, [camera, gl, defs]);
  return null;
}

/* ── The bench ───────────────────────────────────────────────────────────────────────────────── */

export function CircuitScene({ useStore, defs, children, table = [6.0, 3.6], flow = true }) {
  return (
    <>
      <Studio benchRadius={6} shadowScale={8} />
      <mesh position={[0, -0.0185, 0.0]} receiveShadow><boxGeometry args={[table[0], 0.04, table[1]]} /><meshStandardMaterial color="#7c8596" roughness={0.78} metalness={0.04} /></mesh>
      {defs.map((d) => {
        const View = VIEWS[d.kind];
        return (
          <group key={d.id} position={[d.at[0], 0, d.at[1]]} rotation-y={d.ry ?? 0}>
            <View d={d} useStore={useStore} />
            {Object.entries(postsOf(d)).map(([t, at]) => <Post key={t} name={nodeName(d.id, t)} term={t} position={at} useStore={useStore} />)}
          </group>
        );
      })}
      <Leads useStore={useStore} defs={defs} />
      {flow ? <CurrentFlow useStore={useStore} defs={defs} curveOf={leadCurve} /> : null}
      <ScreenProbe defs={defs} />
      {children}
    </>
  );
}

export default CircuitScene;
