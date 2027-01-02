/** Head tank, the Venturi with dyed particles running through it, the two standpipes and the measuring cylinder at the outlet. */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Cyl, Rule } from '../../../../../shared/station/bench3d.jsx';
import { useVenturi } from '../engine/useVenturi.js';
import { UPRIGHT } from '../../../../../shared/station/orient.js';
import { CFG, THROATS, flow, shown, velocity } from '../engine/venturi.js';

const Y = 0.52; const R1 = 0.085; const MM = 0.0042;                       // world units per mm of head
const X = { in: -0.85, c0: -0.28, c1: -0.1, c2: 0.1, c3: 0.28, out: 0.85 };
const radiusAt = (x, r2) => {
  if (x < X.c0 || x > X.c3) return R1;
  if (x < X.c1) return R1 + ((x - X.c0) / (X.c1 - X.c0)) * (r2 - R1);
  if (x < X.c2) return r2;
  return r2 + ((x - X.c2) / (X.c3 - X.c2)) * (R1 - r2);
};
const WATER = '#38bdf8';

function Segment({ a, b, ra, rb }) {
  return (
    <mesh position={[(a + b) / 2, Y, 0]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[ra, rb, b - a, 32, 1, true]} />
      <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.22} roughness={0.05} metalness={0} side={2} depthWrite={false} />
    </mesh>
  );
}

function Particles({ r2 }) {
  const N = 90; const refs = useRef([]); const pos = useMemo(() => Array.from({ length: N }, (_, i) => ({ x: X.in + ((i * 0.6180339) % 1) * (X.out - X.in), a: i * 2.399, f: Math.sqrt((i * 0.7548776) % 1) })), []);
  useFrame((_, dt) => {
    const s = useVenturi.getState(); const q = flow(s); const a2 = THROATS[s.throat].a;
    pos.forEach((p, i) => {
      const r = radiusAt(p.x, r2); const area = (a2 / CFG.wideCm2 >= 1 ? 1 : (r / R1) ** 2) * CFG.wideCm2;
      p.x += velocity(q, Math.max(a2, area)) * Math.min(dt, 0.05) * (s.speed ? 1 : 0) * 1.6;
      if (p.x > X.out) p.x = X.in + (p.x - X.out);
      const m = refs.current[i]; if (!m) return;
      const rr = radiusAt(p.x, r2) * 0.82 * p.f;
      m.position.set(p.x, Y + Math.sin(p.a) * rr, Math.cos(p.a) * rr);
    });
  });
  return pos.map((_, i) => <mesh key={i} ref={(m) => { refs.current[i] = m; }}><sphereGeometry args={[0.009, 8, 6]} /><meshStandardMaterial color={WATER} emissive="#0369a1" emissiveIntensity={0.6} /></mesh>);
}

function Standpipe({ x, r, pick }) {
  const water = useRef();
  useFrame(() => {
    const s = useVenturi.getState(); const h = Math.max(0.001, pick(shown(s)) * MM);
    water.current.scale.y = h; water.current.position.y = Y + r + h / 2;
  });
  return (
    <group>
      <mesh position={[x, Y + r + 0.58, 0]}><cylinderGeometry args={[0.028, 0.028, 1.16, 20, 1, true]} /><meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.2} roughness={0.05} side={2} depthWrite={false} /></mesh>
      <mesh ref={water} position={[x, Y + r, 0]}><cylinderGeometry args={[0.022, 0.022, 1, 16]} /><meshStandardMaterial color={WATER} transparent opacity={0.85} /></mesh>
    </group>
  );
}

function Catcher() {
  const water = useRef();
  useFrame(() => { const v = useVenturi.getState().volume; const h = Math.max(0.001, Math.min(0.5, v / 900)); water.current.scale.y = h; water.current.position.y = 0.02 + h / 2; });
  return (
    <group position={[X.out + 0.17, 0, 0]}>
      <mesh position={[0, 0.27, 0]}><cylinderGeometry args={[0.1, 0.1, 0.54, 24, 1, true]} /><meshPhysicalMaterial color="#f1f5f9" transparent opacity={0.2} side={2} depthWrite={false} /></mesh>
      <mesh ref={water}><cylinderGeometry args={[0.094, 0.094, 1, 24]} /><meshStandardMaterial color={WATER} transparent opacity={0.75} /></mesh>
    </group>
  );
}

export function VenturiBench() {
  const key = useVenturi((s) => s.throat); const r2 = R1 * Math.sqrt(Math.min(1, THROATS[key].a / CFG.wideCm2));
  return (
    <>
      <Studio benchRadius={2.6} />
      <Box size={[0.34, 1.62, 0.34]} position={[X.in - 0.24, 0.81, 0]} colour="#334155" rough={0.6} />
      <mesh position={[X.in - 0.24, Y + CFG.head * MM * 0.5 + 0.05, 0.18]}><boxGeometry args={[0.28, CFG.head * MM - 0.02, 0.02]} /><meshStandardMaterial color={WATER} transparent opacity={0.6} /></mesh>
      <Segment a={X.in - 0.1} b={X.c0} ra={R1} rb={R1} />
      <Segment a={X.c0} b={X.c1} ra={r2} rb={R1} />
      <Segment a={X.c1} b={X.c2} ra={r2} rb={r2} />
      <Segment a={X.c2} b={X.c3} ra={R1} rb={r2} />
      <Segment a={X.c3} b={X.out} ra={R1} rb={R1} />
      <Particles r2={r2} />
      <Standpipe x={-0.52} r={R1} pick={(h) => h.hw} />
      <Standpipe x={0} r={r2} pick={(h) => h.ht} />
      <group position={[-0.26, Y + R1 + (250 * MM) / 2, -0.06]} rotation={UPRIGHT}><Rule length={250 * MM} units={250} major={50} minor={10} width={0.08} thickness={0.008} /></group>
      <Cyl r={0.04} h={0.42} position={[-0.6, 0.21, 0]} colour="#475569" />
      <Cyl r={0.04} h={0.42} position={[0.6, 0.21, 0]} colour="#475569" />
      <Catcher />
    </>
  );
}
export default VenturiBench;
