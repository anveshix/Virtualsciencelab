/**
 * The household parts in three dimensions, drawn from the physical state the solver works on: the knife of a switch up or down on its contact, the wire of a fuse intact, hot or broken, the filament of a bulb
 * as bright as the power in it makes it (and its glass, and the light it throws on the bench), the bars of a heater glowing, the lever of the breaker at the board. One scene unit is about 0.5 m. Each view
 * takes `{ d, useStore }` like the views in CircuitScene.jsx, which puts the binding posts on them.
 */
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

const BRASS = '#c9a24a'; const STEEL = '#b4bcc8'; const DARK = '#1b2330';

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); if (g) draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const useCanvas = (w, h, draw, deps = []) => useMemo(() => canvasTexture(w, h, draw), deps); // eslint-disable-line react-hooks/exhaustive-deps
const hover = { onPointerOver: (e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }, onPointerOut: () => { document.body.style.cursor = ''; } };
const warm = (light) => new THREE.Color().setRGB(1, 0.32 + 0.6 * Math.min(1, light), 0.05 + 0.75 * Math.min(1, light) ** 2);

/* ── The mains board ─────────────────────────────────────────────────────────────────────────── */
function MainsView({ d, useStore }) {
  const blown = useStore((s) => s.p[d.id].blown); const live = useStore((s) => s.sol.src > 1e-6);
  const plate = useCanvas(512, 160, (g, w, h) => {
    g.fillStyle = '#e8e2d2'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f2937'; g.textAlign = 'center'; g.font = 'bold 34px system-ui, sans-serif'; g.fillText('MAINS BOARD', w / 2, 44);
    g.font = '24px system-ui, sans-serif'; g.fillText(`${d.V} V   ~   ${d.f} Hz`, w / 2, 80);
    g.font = 'bold 30px system-ui, sans-serif'; [[73, 'L', '#b91c1c'], [256, 'N', '#1d4ed8'], [439, 'E', '#15803d']].forEach(([x, t, c]) => { g.fillStyle = c; g.fillText(t, x, 146); });
  }, [d.V, d.f]);
  const lever = useRef();
  useFrame(() => { if (lever.current) lever.current.rotation.z += ((blown ? 0.7 : -0.7) - lever.current.rotation.z) * 0.3; });
  return (
    <group>
      <mesh position={[0, 0.07, 0]}><boxGeometry args={[1.12, 0.14, 0.58]} /><meshStandardMaterial color="#3b4252" roughness={0.6} metalness={0.15} /></mesh>
      <mesh position={[0, 0.142, 0.1]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.95, 0.3]} /><meshBasicMaterial map={plate} toneMapped={false} /></mesh>
      <group position={[0.36, 0.14, -0.2]}>
        <mesh position={[0, 0.02, 0]}><boxGeometry args={[0.3, 0.04, 0.16]} /><meshStandardMaterial color="#111827" roughness={0.5} /></mesh>
        <group ref={lever} position={[0, 0.05, 0]}><mesh position={[0, 0.05, 0]}><boxGeometry args={[0.07, 0.11, 0.07]} /><meshStandardMaterial color={blown ? '#dc2626' : '#e5e7eb'} roughness={0.5} /></mesh></group>
      </group>
      <mesh position={[-0.38, 0.16, -0.2]}><sphereGeometry args={[0.028, 14, 10]} /><meshBasicMaterial color={blown ? '#ef4444' : live ? '#4ade80' : '#14532d'} toneMapped={false} /></mesh>
    </group>
  );
}

/* ── A busbar ────────────────────────────────────────────────────────────────────────────────── */
function BusbarView({ d }) {
  const n = d.n ?? 6; const len = (n - 1) * 0.31 + 0.34; const live = d.id === 'bl';
  const tag = useCanvas(256, 48, (g, w, h) => { g.fillStyle = live ? '#b91c1c' : '#1d4ed8'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 30px system-ui, sans-serif'; g.fillText(live ? 'LIVE BAR' : 'NEUTRAL BAR', w / 2, 34); }, [live]);
  return (
    <group>
      <mesh position={[0, 0.045, 0]}><boxGeometry args={[len, 0.05, 0.14]} /><meshStandardMaterial color="#b87333" metalness={0.9} roughness={0.3} /></mesh>
      {[-1, 1].map((sg) => <mesh key={sg} position={[sg * (len / 2 - 0.02), 0.02, 0]}><boxGeometry args={[0.07, 0.04, 0.2]} /><meshStandardMaterial color={DARK} roughness={0.6} /></mesh>)}
      <mesh position={[0, 0.072, 0.105]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.7, 0.13]} /><meshBasicMaterial map={tag} toneMapped={false} /></mesh>
    </group>
  );
}

/* ── A cartridge fuse in its holder ──────────────────────────────────────────────────────────── */
function FuseView({ d, useStore }) {
  const k = useStore((s) => s.p[d.id].k); const blown = useStore((s) => s.p[d.id].blown); const rating = d.ratings[k];
  const wire = useRef(); const label = useCanvas(256, 64, (g, w, h) => { g.fillStyle = '#f5f0e1'; g.fillRect(0, 0, w, h); g.fillStyle = '#111827'; g.textAlign = 'center'; g.font = 'bold 44px system-ui, sans-serif'; g.fillText(`${rating} A`, w / 2, 48); }, [rating]);
  useFrame(() => { const T = useStore.getState().p[d.id].T; if (wire.current) { wire.current.emissiveIntensity = Math.min(1.6, T * 1.6); wire.current.color.set(T > 0.5 ? '#ffb45a' : '#d1d5db'); } });
  return (
    <group>
      <mesh position={[0, 0.03, 0]}><boxGeometry args={[0.92, 0.06, 0.34]} /><meshStandardMaterial color="#e7e0d2" roughness={0.7} /></mesh>
      {[-0.3, 0.3].map((x) => <mesh key={x} position={[x, 0.09, 0]}><boxGeometry args={[0.1, 0.1, 0.22]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3} /></mesh>)}
      <mesh position={[0, 0.15, -0.02]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.052, 0.052, 0.5, 20]} /><meshPhysicalMaterial color={blown ? '#3a3632' : '#dbeafe'} transparent opacity={blown ? 0.75 : 0.35} roughness={0.08} depthWrite={false} /></mesh>
      {[-0.27, 0.27].map((x) => <mesh key={x} position={[x, 0.15, -0.02]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.056, 0.056, 0.08, 20]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3} /></mesh>)}
      {blown
        ? [-1, 1].map((sg) => <mesh key={sg} position={[sg * 0.1, 0.15, -0.02]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.004, 0.004, 0.14, 6]} /><meshStandardMaterial color="#555" /></mesh>)
        : <mesh position={[0, 0.15, -0.02]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.005, 0.005, 0.46, 6]} /><meshStandardMaterial ref={wire} color="#d1d5db" emissive="#ff6a1a" emissiveIntensity={0} metalness={0.8} roughness={0.3} /></mesh>}
      <mesh position={[0, 0.062, 0.12]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.3, 0.075]} /><meshBasicMaterial map={label} toneMapped={false} /></mesh>
    </group>
  );
}

/* ── A knife switch ──────────────────────────────────────────────────────────────────────────── */
function SwitchView({ d, useStore }) {
  const on = useStore((s) => s.p[d.id].on); const blade = useRef();
  const tag = useCanvas(128, 48, (g, w, h) => { g.fillStyle = '#f5f0e1'; g.fillRect(0, 0, w, h); g.fillStyle = '#111827'; g.textAlign = 'center'; g.font = 'bold 34px system-ui, sans-serif'; g.fillText(`S${d.id.slice(1)}`, w / 2, 37); }, [d.id]);
  useFrame(() => { if (blade.current) blade.current.rotation.z += ((on ? 0 : 0.62) - blade.current.rotation.z) * 0.3; });
  return (
    <group>
      <mesh position={[0, 0.03, 0]}><boxGeometry args={[0.56, 0.06, 0.34]} /><meshStandardMaterial color="#e7e0d2" roughness={0.7} /></mesh>
      {[-0.17, 0.17].map((x) => <mesh key={x} position={[x, 0.075, 0.1]}><boxGeometry args={[0.07, 0.05, 0.1]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3} /></mesh>)}
      <group position={[-0.17, 0.125, 0.1]}>
        <group ref={blade} rotation-z={on ? 0 : 0.62}>
          <mesh position={[0.17, 0, 0]}><boxGeometry args={[0.36, 0.014, 0.06]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.25} /></mesh>
          <mesh position={[0.3, 0.06, 0]} {...hover} onClick={(e) => { e.stopPropagation(); useStore.getState().toggleSwitch(d.id); }}><boxGeometry args={[0.07, 0.12, 0.08]} /><meshStandardMaterial color="#b91c1c" roughness={0.5} /></mesh>
        </group>
      </group>
      <mesh position={[0, 0.062, -0.08]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.2, 0.075]} /><meshBasicMaterial map={tag} toneMapped={false} /></mesh>
    </group>
  );
}

/* ── A bulb in its holder ────────────────────────────────────────────────────────────────────── */
function LampView({ d, useStore }) {
  const k = useStore((s) => s.p[d.id].k); const W = d.watts[k];
  const glass = useRef(); const fil = useRef(); const light = useRef(); const halo = useRef();
  const tag = useCanvas(256, 64, (g, w, h) => { g.fillStyle = '#f5f0e1'; g.fillRect(0, 0, w, h); g.fillStyle = '#111827'; g.textAlign = 'center'; g.font = 'bold 30px system-ui, sans-serif'; g.fillText(`L${d.id.slice(1)} · ${W} W · ${d.Vr} V`, w / 2, 42); }, [d.id, W]);
  const r = 0.085 + 0.015 * (k / Math.max(1, d.watts.length - 1));
  useFrame(() => {
    const L = useStore.getState().p[d.id].light; const lv = Math.min(1, L);
    if (glass.current) { glass.current.emissive.copy(warm(lv)); glass.current.emissiveIntensity = Math.min(1.2, 1.2 * lv ** 0.7); glass.current.opacity = 0.32 + 0.3 * lv; }
    if (fil.current) fil.current.color.copy(lv > 0.003 ? warm(lv) : new THREE.Color('#4b5563'));
    if (light.current) light.current.intensity = 1.6 * Math.min(1.3, L);
    if (halo.current) { halo.current.opacity = 0.42 * Math.min(1, lv ** 0.6); halo.current.color.copy(warm(lv)); }
  });
  return (
    <group>
      <mesh position={[0, 0.025, 0]}><boxGeometry args={[0.56, 0.05, 0.46]} /><meshStandardMaterial color="#8b6a4a" roughness={0.75} /></mesh>
      <mesh position={[0, 0.07, 0.19]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.5, 0.125]} /><meshBasicMaterial map={tag} toneMapped={false} /></mesh>
      <mesh position={[0, 0.1, -0.05]}><cylinderGeometry args={[0.07, 0.08, 0.12, 22]} /><meshStandardMaterial color="#2a2a30" roughness={0.6} /></mesh>
      <mesh position={[0, 0.17, -0.05]}><cylinderGeometry args={[0.05, 0.07, 0.04, 20]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3} /></mesh>
      <mesh position={[0, 0.3, -0.05]}><sphereGeometry args={[r, 24, 18]} /><meshPhysicalMaterial ref={glass} color="#eef6ff" transparent opacity={0.32} roughness={0.05} emissive="#000000" emissiveIntensity={0} depthWrite={false} /></mesh>
      <mesh position={[0, 0.3, -0.05]}><sphereGeometry args={[r * 1.7, 16, 12]} /><meshBasicMaterial ref={halo} color="#ffb45a" transparent opacity={0} depthWrite={false} toneMapped={false} /></mesh>
      <mesh position={[0, 0.22, -0.05]}><cylinderGeometry args={[0.034, 0.05, 0.08, 16]} /><meshPhysicalMaterial color="#eef6ff" transparent opacity={0.3} roughness={0.05} depthWrite={false} /></mesh>
      <mesh position={[0, 0.3, -0.05]} rotation-z={Math.PI / 2}><torusGeometry args={[0.022, 0.004, 6, 16]} /><meshBasicMaterial ref={fil} color="#4b5563" toneMapped={false} /></mesh>
      <pointLight ref={light} position={[0, 0.34, -0.05]} color="#ffb45a" intensity={0} distance={1.8} decay={2} />
    </group>
  );
}

/* ── The heater in its steel case ────────────────────────────────────────────────────────────── */
function HeaterView({ d, useStore }) {
  const k = useStore((s) => s.p[d.id].k); const W = d.watts[k]; const bars = useRef([]);
  const front = useCanvas(512, 256, (g, w, h) => {
    g.fillStyle = '#2b3240'; g.fillRect(0, 0, w, h); g.fillStyle = '#e5e7eb'; g.textAlign = 'center'; g.font = 'bold 34px system-ui, sans-serif'; g.fillText(`ROOM HEATER ${W} W`, w / 2, 48); g.font = '24px system-ui, sans-serif'; g.fillStyle = '#9ca3af'; g.fillText(`${d.Vr} V ~ 50 Hz  ·  metal case`, w / 2, 84);
  }, [W]);
  const earth = useCanvas(96, 96, (g) => { g.fillStyle = '#facc15'; g.fillRect(0, 0, 96, 96); g.strokeStyle = '#15803d'; g.lineWidth = 7; g.beginPath(); g.moveTo(48, 10); g.lineTo(48, 42); g.moveTo(18, 42); g.lineTo(78, 42); g.moveTo(28, 58); g.lineTo(68, 58); g.moveTo(38, 74); g.lineTo(58, 74); g.stroke(); });
  useFrame(() => { const gl = useStore.getState().p[d.id].glow; bars.current.forEach((m) => { if (m) { m.emissiveIntensity = 1.8 * Math.min(1, gl); m.color.set(gl > 0.05 ? '#ff6a1a' : '#6b7280'); } }); });
  return (
    <group>
      <mesh position={[0, 0.19, -0.05]}><boxGeometry args={[0.88, 0.38, 0.4]} /><meshStandardMaterial color="#8d97a6" metalness={0.85} roughness={0.32} /></mesh>
      <mesh position={[0, 0.3, 0.151]}><planeGeometry args={[0.8, 0.14]} /><meshBasicMaterial map={front} toneMapped={false} /></mesh>
      {[-0.28, -0.14, 0, 0.14, 0.28].map((x, i) => <mesh key={x} position={[x, 0.14, 0.153]}><boxGeometry args={[0.035, 0.14, 0.012]} /><meshStandardMaterial ref={(m) => { bars.current[i] = m; }} color="#6b7280" emissive="#ff4d12" emissiveIntensity={0} roughness={0.5} /></mesh>)}
      <mesh position={[0, 0.03, 0.3]}><boxGeometry args={[0.78, 0.06, 0.16]} /><meshStandardMaterial color="#2a2a30" roughness={0.6} /></mesh>
      <mesh position={[0, 0.062, 0.3]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.08, 0.08]} /><meshBasicMaterial map={earth} toneMapped={false} /></mesh>
    </group>
  );
}

export const HOUSEHOLD_VIEWS = { mains: MainsView, busbar: BusbarView, fuse: FuseView, switch: SwitchView, lamp: LampView, heater: HeaterView };
