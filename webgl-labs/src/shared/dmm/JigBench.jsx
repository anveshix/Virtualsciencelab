/**
 * JigBench — a tray of small parts, a jig with two clips, and the meter. The part the lab names goes from its slot to the jig when the probes are clipped on, and turns
 * round when the polarity is reversed; an LED glows by what the lab says flows through it. World units are metres.
 *   ids       the slots, in order                                  visualOf(s, id) → a descriptor (see Part3D)
 *   selected(s) → id            polarity(s) → 'forward' | 'reverse'    glow(s) → 0…1 (the selected LED)    fingers(s) → bool
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Box, Cyl, Label } from '../station/bench3d.jsx';
import { Dmm3D } from './Dmm3D.jsx';

const TOP = 0.012; const FLAT = [-Math.PI / 2, 0, 0];
export const BANDS = { black: '#111', brown: '#7c4a1d', red: '#dc2626', orange: '#f97316', yellow: '#eab308', green: '#16a34a', blue: '#2563eb', violet: '#7c3aed', grey: '#9ca3af', white: '#f3f4f6', gold: '#ca8a04', silver: '#cbd5e1' };
const JIG = { x: 0.08, z: 0.04 };
const REST = { red: [0.0, 0.006, 0.3], black: [0.07, 0.006, 0.28] };
const Leg = ({ x0, x1, y = 0, z = 0 }) => <Cyl r={0.0013} h={Math.abs(x1 - x0)} position={[(x0 + x1) / 2, y, z]} rotation={[0, 0, Math.PI / 2]} colour="#cfd3d8" metal={0.9} rough={0.3} seg={6} />;

/** A part drawn along x: its legs reach ±0.05; the end at +x is the cathode, or the marked (negative) lead. */
export function Part3D({ v, glowRef }) {
  switch (v.kind) {
    case 'resistor': return (
      <group>
        <Leg x0={-0.05} x1={0.05} />
        <Cyl r={0.0072} h={0.03} rotation={[0, 0, Math.PI / 2]} colour="#d9c8a0" rough={0.7} metal={0} seg={16} />
        {v.bands.map((b, k) => <Cyl key={k} r={0.0078} h={0.003} position={[-0.0105 + k * 0.007, 0, 0]} rotation={[0, 0, Math.PI / 2]} colour={BANDS[b]} rough={0.6} metal={0} seg={16} />)}
      </group>
    );
    case 'diode': return (
      <group>
        <Leg x0={-0.05} x1={0.05} />
        <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.0068, 0.0068, 0.026, 18]} /><meshStandardMaterial color={v.body ?? (v.glass ? '#e0a060' : '#161616')} roughness={v.glass ? 0.15 : 0.6} transparent={Boolean(v.glass)} opacity={v.glass ? 0.82 : 1} /></mesh>
        <Cyl r={0.0072} h={0.004} position={[0.0105, 0, 0]} rotation={[0, 0, Math.PI / 2]} colour={v.glass ? '#0a0a0a' : '#e5e7eb'} rough={0.5} metal={0.1} seg={18} />
      </group>
    );
    case 'led': return (
      <group>
        <Leg x0={-0.05} x1={-0.004} y={-0.012} /><Leg x0={0.004} x1={0.05} y={-0.012} />
        <Cyl r={0.0035} h={0.012} position={[-0.004, -0.006, 0]} colour="#cfd3d8" metal={0.9} rough={0.3} seg={6} /><Cyl r={0.0035} h={0.012} position={[0.004, -0.006, 0]} colour="#cfd3d8" metal={0.9} rough={0.3} seg={6} />
        <mesh><cylinderGeometry args={[0.0085, 0.0085, 0.011, 20]} /><meshStandardMaterial ref={glowRef} color={v.colour} emissive={v.colour} emissiveIntensity={0.08} transparent opacity={0.88} roughness={0.2} /></mesh>
        <mesh position={[0, 0.0055, 0]}><sphereGeometry args={[0.0085, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={v.colour} emissive={v.colour} emissiveIntensity={0.08} transparent opacity={0.88} roughness={0.2} /></mesh>
        <Box size={[0.002, 0.011, 0.018]} position={[0.0086, 0, 0]} colour={v.colour} rough={0.4} metal={0} />
      </group>
    );
    default: return (                                                                                         // an electrolytic capacitor on its side; the stripe marks the negative lead
      <group>
        <Leg x0={-0.05} x1={0.05} />
        <Cyl r={v.big ? 0.0125 : 0.0085} h={v.big ? 0.034 : 0.022} rotation={[0, 0, Math.PI / 2]} colour="#1d4ed8" rough={0.45} metal={0.2} seg={20} />
        <Cyl r={v.big ? 0.0129 : 0.0089} h={0.006} position={[v.big ? 0.0115 : 0.0075, 0, 0]} rotation={[0, 0, Math.PI / 2]} colour="#e5e7eb" rough={0.5} metal={0} seg={20} />
      </group>
    );
  }
}

function Slot({ id, index, n, useStore, visualOf, selected, polarity, glow }) {
  const g = useRef(); const mat = useRef(); const light = useRef(); const cols = Math.ceil(n / 2);
  const sx = (index % cols - (cols - 1) / 2) * 0.1; const sz = -0.27 + Math.floor(index / cols) * 0.085;
  useFrame((_, dt) => {
    const s = useStore.getState(); const on = selected(s) === id && s.probes === 'touching'; const k = 1 - Math.exp(-Math.min(dt, 0.1) * 8);
    const tx = on ? JIG.x : sx; const tz = on ? JIG.z : sz; const ty = TOP + (on ? 0.03 : 0.012); const ts = on ? 1 : 0.5; const tr = on && polarity(s) === 'reverse' ? Math.PI : 0;
    if (g.current) { g.current.position.x += (tx - g.current.position.x) * k; g.current.position.z += (tz - g.current.position.z) * k; g.current.position.y += (ty - g.current.position.y) * k; const sc = g.current.scale.x + (ts - g.current.scale.x) * k; g.current.scale.setScalar(sc); g.current.rotation.y += (tr - g.current.rotation.y) * k; }
    const lv = on ? glow(s) : 0; if (mat.current) mat.current.emissiveIntensity = 0.08 + 2.6 * lv; if (light.current) light.current.intensity = 0.5 * lv;
  });
  const v = visualOf(useStore.getState(), id);
  return (
    <>
      <Box size={[0.09, 0.004, 0.07]} position={[sx, TOP + 0.002, sz]} colour="#293548" rough={0.8} metal={0} />
      <Label text={id.toUpperCase()} position={[sx, TOP + 0.005, sz + 0.027]} size={0.02} rotation={FLAT} />
      <group ref={g} position={[sx, TOP + 0.012, sz]} scale={0.5}>
        <Part3D v={v} glowRef={mat} />
        <pointLight ref={light} color={v.colour ?? '#ff4030'} distance={0.4} intensity={0} position={[0, 0.02, 0]} />
      </group>
    </>
  );
}

export function JigBench({ useStore, ids, visualOf, selected, polarity, glow = () => 0, fingers = () => false }) {
  const tips = {
    red: (s) => (s.probes === 'touching' ? [JIG.x - 0.05, TOP + 0.05, JIG.z] : REST.red),
    black: (s) => (s.probes === 'touching' ? [JIG.x + 0.05, TOP + 0.05, JIG.z] : REST.black),
  };
  const fing = useRef(); const fing2 = useRef();
  useFrame(() => { const on = fingers(useStore.getState()); if (fing.current) fing.current.visible = on; if (fing2.current) fing2.current.visible = on; });
  return (
    <>
      <color attach="background" args={['#0a0c12']} />
      <ambientLight intensity={0.85} /><directionalLight position={[1.2, 2.4, 1.8]} intensity={1.1} /><directionalLight position={[-1.2, 1.2, 1]} intensity={0.45} />
      <Box userData={{ scenery: true }} size={[1.0, 0.04, 0.8]} position={[0, -0.02, 0.1]} colour="#3b2f24" rough={0.85} metal={0} />
      {ids.map((id, i) => <Slot key={id} id={id} index={i} n={ids.length} useStore={useStore} visualOf={visualOf} selected={selected} polarity={polarity} glow={glow} />)}
      <Box size={[0.17, TOP, 0.07]} position={[JIG.x, TOP / 2, JIG.z]} colour="#1f2937" rough={0.7} metal={0.1} />
      <Cyl r={0.007} h={0.03} position={[JIG.x - 0.05, TOP + 0.015, JIG.z]} colour="#b91c1c" rough={0.4} metal={0.7} seg={14} />
      <Cyl r={0.007} h={0.03} position={[JIG.x + 0.05, TOP + 0.015, JIG.z]} colour="#111827" rough={0.4} metal={0.7} seg={14} />
      <Label text="clip  +        −" position={[JIG.x, TOP + 0.001, JIG.z + 0.045]} size={0.018} rotation={FLAT} />
      <mesh ref={fing} position={[JIG.x - 0.05, TOP + 0.042, JIG.z + 0.012]} rotation={[0.5, 0, 0]} visible={false}><capsuleGeometry args={[0.009, 0.03, 6, 12]} /><meshStandardMaterial color="#e8a98f" roughness={0.7} /></mesh>
      <mesh ref={fing2} position={[JIG.x + 0.05, TOP + 0.042, JIG.z + 0.012]} rotation={[0.5, 0, 0]} visible={false}><capsuleGeometry args={[0.009, 0.03, 6, 12]} /><meshStandardMaterial color="#e8a98f" roughness={0.7} /></mesh>
      <Dmm3D useStore={useStore} position={[-0.17, 0.07, 0.2]} rotation={[-0.95, 0, 0]} scale={1.15} tips={tips} />
    </>
  );
}
