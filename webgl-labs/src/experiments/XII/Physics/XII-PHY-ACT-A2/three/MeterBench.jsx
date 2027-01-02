/** The multimeter bench: eight test points on a row of boards at the back, the meter tilted towards the student, and two leads whose probes go where the store says. World units are metres. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Box, Cyl, Label } from '../../../../../shared/station/bench3d.jsx';
import { Dmm3D } from '../../../../../shared/dmm/Dmm3D.jsx';
import { POINTS, TILE, lampLevel } from '../engine/points.js';

const SC = 0.82;                                                   // the boards are drawn at this scale so that two rows of four fit the middle of the screen
const COL = (i) => i % 4; const ROW = (i) => Math.floor(i / 4);
const X = (i) => -0.255 + COL(i) * 0.17; const ZZ = (i) => -0.32 + ROW(i) * 0.15; const TOP = 0.012;
const BAND = { yellow: '#eab308', violet: '#7c3aed', brown: '#7c4a1d', orange: '#f97316', gold: '#ca8a04' };
const FLAT = [-Math.PI / 2, 0, 0];

/** Where each probe's tip goes for the test point the meter is put to (world). */
function tipsFor(s) {
  const i = TILE[s.target]; const x = X(i); const y = TOP + 0.034; const z = ZZ(i) + 0.03;
  const w = (p) => p.map((c) => c * SC);
  if (s.target === 'lampCircuit') return s.connection === 'series' ? { red: w([x + 0.06, y, z]), black: w([x + 0.02, y, z]) } : { red: w([x - 0.01, y, z]), black: w([x - 0.05, y, z]) };
  return { red: w([x + 0.045, y, z]), black: w([x - 0.045, y, z]) };
}
const REST = { red: [0.13, 0.006, 0.28], black: [0.2, 0.006, 0.25] };
const tipRed = (s) => (s.probes === 'touching' ? tipsFor(s).red : REST.red);
const tipBlack = (s) => (s.probes === 'touching' ? tipsFor(s).black : REST.black);

const Post = ({ position, colour = '#b45309' }) => <Cyl r={0.007} h={0.03} position={position} colour={colour} rough={0.4} metal={0.7} seg={14} />;

function Tile({ id, index }) {
  const x = X(index); const z = ZZ(index); const P = POINTS[index];
  return (
    <group>
      <Box size={[0.155, TOP, 0.11]} position={[x, TOP / 2, z]} colour="#1f2937" rough={0.7} metal={0.1} />
      <Label text={P.short} position={[x, TOP + 0.001, z + 0.065]} size={0.026} rotation={FLAT} />
      <Content id={id} x={x} Z={z} />
    </group>
  );
}

function Resistor({ x, Z, bands }) {
  return (
    <group>
      <Cyl r={0.0085} h={0.05} position={[x, TOP + 0.02, Z - 0.01]} rotation={[0, 0, Math.PI / 2]} colour="#d9c8a0" rough={0.7} metal={0} />
      {bands.map((b, k) => <Cyl key={k} r={0.0092} h={0.004} position={[x - 0.015 + k * 0.01, TOP + 0.02, Z - 0.01]} rotation={[0, 0, Math.PI / 2]} colour={BAND[b]} rough={0.6} metal={0} />)}
      <Box size={[0.036, 0.0025, 0.0025]} position={[x - 0.045 + 0.0, TOP + 0.02, Z - 0.01]} colour="#c0c0c0" />
      <Post position={[x - 0.045, TOP + 0.015, Z + 0.03]} /><Post position={[x + 0.045, TOP + 0.015, Z + 0.03]} colour="#b91c1c" />
    </group>
  );
}

function Content({ id, x, Z }) {
  switch (id) {
    case 'resistor': return <Resistor x={x} Z={Z} bands={['yellow', 'violet', 'brown', 'gold']} />;
    case 'resistorHigh': return <Resistor x={x} Z={Z} bands={['yellow', 'violet', 'orange', 'gold']} />;
    case 'battery': return (
      <group>
        <Cyl r={0.019} h={0.06} position={[x, TOP + 0.03, Z - 0.015]} colour="#cbd5e1" rough={0.4} metal={0.6} />
        <Cyl r={0.019} h={0.036} position={[x, TOP + 0.03, Z - 0.015]} colour="#15803d" rough={0.6} metal={0.1} />
        <Cyl r={0.008} h={0.006} position={[x, TOP + 0.063, Z - 0.015]} colour="#e5e7eb" rough={0.3} metal={0.8} />
        <Post position={[x - 0.045, TOP + 0.015, Z + 0.03]} /><Post position={[x + 0.045, TOP + 0.015, Z + 0.03]} colour="#b91c1c" />
      </group>
    );
    case 'supplyDc': return (
      <group>
        <Box size={[0.11, 0.04, 0.06]} position={[x, TOP + 0.02, Z - 0.012]} colour="#1d4ed8" rough={0.5} />
        <Label text="9 V ⎓" position={[x, TOP + 0.0415, Z - 0.012]} size={0.024} rotation={FLAT} />
        <Post position={[x - 0.045, TOP + 0.015, Z + 0.03]} /><Post position={[x + 0.045, TOP + 0.015, Z + 0.03]} colour="#b91c1c" />
      </group>
    );
    case 'supplyAc': return (
      <group>
        <Box size={[0.11, 0.05, 0.06]} position={[x, TOP + 0.025, Z - 0.012]} colour="#4b5563" rough={0.5} />
        <Label text="12 V ∼" position={[x, TOP + 0.0515, Z - 0.012]} size={0.024} rotation={FLAT} />
        <Post position={[x - 0.045, TOP + 0.015, Z + 0.03]} /><Post position={[x + 0.045, TOP + 0.015, Z + 0.03]} colour="#b91c1c" />
      </group>
    );
    case 'lampCircuit': return <LampTile x={x} Z={Z} />;
    default: return (
      <group>
        <mesh position={[x, TOP + 0.01, Z - 0.005]} rotation={FLAT}><torusGeometry args={[0.03, 0.0065, 10, 32]} /><meshStandardMaterial color={id === 'goodWire' ? '#b91c1c' : '#b91c1c'} roughness={0.6} /></mesh>
        <Post position={[x - 0.045, TOP + 0.015, Z + 0.03]} /><Post position={[x + 0.045, TOP + 0.015, Z + 0.03]} colour="#b91c1c" />
      </group>
    );
  }
}

function LampTile({ x, Z }) {
  return (
    <group>
      <Box size={[0.05, 0.035, 0.05]} position={[x - 0.07, TOP + 0.0175, Z - 0.02]} colour="#4b5563" rough={0.5} />
      <Post position={[x - 0.05, TOP + 0.015, Z + 0.03]} /><Post position={[x - 0.01, TOP + 0.015, Z + 0.03]} colour="#b91c1c" />
      <Post position={[x + 0.02, TOP + 0.015, Z + 0.03]} /><Post position={[x + 0.06, TOP + 0.015, Z + 0.03]} colour="#b91c1c" />
    </group>
  );
}

/** The bulb and the link of the lamp circuit: they follow the store every frame. */
function LampParts({ useStore }) {
  const bulb = useRef(); const link = useRef(); const light = useRef(); const x = X(TILE.lampCircuit); const Z = ZZ(TILE.lampCircuit);
  useFrame(() => {
    const s = useStore.getState(); const lv = lampLevel(s);
    if (bulb.current) { bulb.current.emissiveIntensity = 0.05 + 2.4 * lv; bulb.current.color.set(lv > 0 ? '#fff4c2' : '#9ca3af'); }
    if (light.current) light.current.intensity = 0.7 * lv;
    if (link.current) link.current.visible = !(s.connection === 'series');
  });
  return (
    <group>
      <mesh position={[x - 0.03, TOP + 0.062, Z + 0.0]}><sphereGeometry args={[0.025, 24, 16]} /><meshStandardMaterial ref={bulb} color="#9ca3af" emissive="#ffcf5a" emissiveIntensity={0.1} transparent opacity={0.92} roughness={0.2} /></mesh>
      <mesh position={[x - 0.03, TOP + 0.04, Z + 0.0]}><cylinderGeometry args={[0.009, 0.012, 0.014, 14]} /><meshStandardMaterial color="#9ca3af" metalness={0.7} roughness={0.4} /></mesh>
      <pointLight ref={light} position={[x - 0.03, TOP + 0.07, Z + 0.0]} color="#ffd98a" distance={0.7} intensity={0.7} />
      <mesh ref={link} position={[x + 0.04, TOP + 0.03, Z + 0.03]}><boxGeometry args={[0.052, 0.004, 0.006]} /><meshStandardMaterial color="#c2410c" metalness={0.8} roughness={0.35} /></mesh>
    </group>
  );
}

export function MeterBench({ useStore }) {
  return (
    <>
      <color attach="background" args={['#0a0c12']} />
      <ambientLight intensity={0.9} /><directionalLight position={[1.2, 2.4, 1.8]} intensity={1.1} /><directionalLight position={[-1.2, 1.2, 1]} intensity={0.45} />
      <Box userData={{ scenery: true }} size={[1.2, 0.04, 0.9]} position={[0, -0.02, 0.1]} colour="#3b2f24" rough={0.85} metal={0} />
      <group scale={SC}>{POINTS.map((p, i) => <Tile key={p.id} id={p.id} index={i} />)}<LampParts useStore={useStore} /></group>
      <Dmm3D useStore={useStore} position={[-0.03, 0.075, 0.19]} rotation={[-0.95, 0, 0]} scale={1.25} tips={{ red: tipRed, black: tipBlack }} />
    </>
  );
}
