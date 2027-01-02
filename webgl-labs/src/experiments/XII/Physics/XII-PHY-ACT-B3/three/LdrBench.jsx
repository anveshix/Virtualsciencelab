/** The LDR bench: a metre rule along a rail, the cell in its holder at the zero end, a lamp on a sliding carriage with two pointers, and the meter in front with two leads to the holder. World units are metres. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Box, Cyl, Rule, useCanvasTexture } from '../../../../../shared/station/bench3d.jsx';
import { Dmm3D } from '../../../../../shared/dmm/Dmm3D.jsx';
import { BULBS } from '../engine/ldr.js';

const SC = 0.74;                      // the rail is drawn at this scale so that its whole length fits the middle of the screen
const X0 = -0.65;                     // the zero of the rule: the front face of the cell's holder
const AXIS = 0.115;                   // height of the cell and of the filament above the floor of the scene
const RAIL = 0.03;                    // the top of the rail
/** How much of the scene is lit for the eye (k) in each room state: the physics of the room light is in the store; this only keeps the apparatus readable when it is blacked out. */
const ROOM = { lit: { k: 1, bg: '#161e2b' }, dim: { k: 0.5, bg: '#0d131d' }, dark: { k: 0.24, bg: '#05070c' } };

/** Where each probe goes: onto the holder's two posts, or back on the bench (world coordinates). */
const POSTS = { red: [X0 - 0.02, AXIS + 0.036, 0.015].map((c) => c * SC), black: [X0 - 0.02, AXIS + 0.036, -0.015].map((c) => c * SC) };
const REST = { red: [-0.2, 0.006, 0.5], black: [-0.12, 0.006, 0.47] };
const tipRed = (s) => (s.probes === 'touching' ? POSTS.red : REST.red);
const tipBlack = (s) => (s.probes === 'touching' ? POSTS.black : REST.black);

function Light({ useStore }) {
  const room = useStore((s) => s.room); const r = ROOM[room];
  return (
    <>
      <color attach="background" args={[r.bg]} />
      <ambientLight intensity={0.9 * r.k} /><directionalLight position={[1.2, 2.4, 1.8]} intensity={1.1 * r.k} /><directionalLight position={[-1.2, 1.2, 1]} intensity={0.45 * r.k} />
      {room === 'dark' ? (
        <group>{/* the blackout cloth over the back of the rail and along its ends */}
          <Box size={[1.5, 0.42, 0.012]} position={[0, 0.24, -0.12]} colour="#060608" rough={1} metal={0} />
          <Box size={[0.012, 0.42, 0.26]} position={[-0.72, 0.24, 0.0]} colour="#060608" rough={1} metal={0} />
          <Box size={[0.012, 0.42, 0.26]} position={[0.72, 0.24, 0.0]} colour="#060608" rough={1} metal={0} />
        </group>
      ) : room === 'dim' ? (
        <Box size={[1.5, 0.5, 0.01]} position={[0, 0.27, -0.13]} colour="#1f2a3d" rough={1} metal={0} />
      ) : null}
    </>
  );
}

function CellFace() {
  const tex = useCanvasTexture(128, 128, (x, w, h) => {
    x.fillStyle = '#cfc8b8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#a2480f'; x.lineWidth = 7; x.lineJoin = 'round';
    x.beginPath(); for (let k = 0; k < 7; k += 1) { const y = 22 + k * 14; x.moveTo(k % 2 ? 106 : 22, y); x.lineTo(k % 2 ? 22 : 106, y); if (k < 6) x.lineTo(k % 2 ? 22 : 106, y + 14); } x.stroke();
    x.strokeStyle = '#2b2b2b'; x.lineWidth = 6; x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.stroke();
  }, []);
  return <mesh position={[X0 + 0.0012, AXIS, 0]} rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[0.0085, 32]} /><meshStandardMaterial map={tex} roughness={0.5} /></mesh>;
}

function Holder() {
  return (
    <group>
      <Box size={[0.03, RAIL + 0.0, 0.05]} position={[X0 - 0.03, RAIL / 2, 0]} colour="#3b2f24" rough={0.85} metal={0} />
      <Box size={[0.026, AXIS - 0.02 - RAIL, 0.026]} position={[X0 - 0.02, (RAIL + AXIS - 0.02) / 2, 0]} colour="#1f2937" rough={0.6} metal={0.2} />
      <Box size={[0.04, 0.04, 0.05]} position={[X0 - 0.02, AXIS, 0]} colour="#111827" rough={0.6} metal={0.2} />
      <CellFace />
      <Cyl r={0.004} h={0.012} position={[X0 - 0.02, AXIS + 0.026, 0.015]} colour="#b91c1c" rough={0.4} metal={0.7} seg={14} />
      <Cyl r={0.004} h={0.012} position={[X0 - 0.02, AXIS + 0.026, -0.015]} colour="#111111" rough={0.4} metal={0.7} seg={14} />
    </group>
  );
}

/** The carriage, the bulb and its filament, and the two pointers. Its position, the glow and the light follow the store every frame. */
function Lamp({ useStore }) {
  const bulb = useStore((s) => s.bulb); const eps = useStore((s) => s.hidden.bulbs[s.bulb].eps); const ref = useStore((s) => s.ref);
  const g = useRef(); const glass = useRef(); const fil = useRef(); const light = useRef();
  const B = BULBS[bulb]; const r = B.radius / 100; const len = 2 * r + 0.07;
  useFrame(() => {
    const s = useStore.getState(); const f = s.fil; if (g.current) g.current.position.x = X0 + s.pos;
    if (glass.current) { glass.current.emissiveIntensity = 0.02 + 1.6 * f; glass.current.opacity = 0.3 + 0.35 * f; }
    if (fil.current) fil.current.emissiveIntensity = 0.05 + 4 * f;
    if (light.current) light.current.intensity = f * (0.25 + B.watts / 120);
  });
  return (
    <group ref={g}>
      <Box size={[len, 0.018, 0.09]} position={[len / 2, RAIL + 0.009, 0]} colour="#4b5563" rough={0.6} metal={0.3} />
      <Box size={[0.02, AXIS - 0.04 - RAIL, 0.02]} position={[2 * r + 0.02, (RAIL + 0.018 + AXIS - 0.02) / 2, 0]} colour="#374151" rough={0.6} metal={0.3} />
      <Cyl r={0.014} h={0.03} position={[2 * r + 0.02, AXIS, 0]} rotation={[0, 0, Math.PI / 2]} colour="#9ca3af" rough={0.4} metal={0.7} seg={18} />
      <mesh position={[r, AXIS, 0]}><sphereGeometry args={[r, 32, 22]} /><meshStandardMaterial ref={glass} color="#dbe4ee" emissive="#ffc46b" emissiveIntensity={0.02} transparent opacity={0.3} roughness={0.12} /></mesh>
      <mesh position={[r + eps / 100, AXIS, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.0022, 0.0022, 0.016, 10]} /><meshStandardMaterial ref={fil} color="#8a7a5a" emissive="#ffd28a" emissiveIntensity={0.05} /></mesh>
      <pointLight ref={light} position={[r + eps / 100 - 0.012, AXIS, 0]} color="#ffd9a0" distance={1.9} intensity={0.3} />
      {/* two pointers on arms over the rule: red at the front of the bulb, green above its centre */}
      <Box size={[0.0035, 0.0035, 0.07]} position={[0, RAIL + 0.03, 0.05]} colour={ref === 'front' ? '#ef4444' : '#7f1d1d'} rough={0.5} metal={0.1} />
      <Box size={[0.0012, 0.017, 0.0012]} position={[0, RAIL + 0.0235, 0.0845]} colour="#ef4444" rough={0.5} metal={0.1} />
      <Box size={[0.0035, 0.0035, 0.07]} position={[r, RAIL + 0.03, 0.05]} colour={ref === 'centre' ? '#22c55e' : '#14532d'} rough={0.5} metal={0.1} />
      <Box size={[0.0012, 0.017, 0.0012]} position={[r, RAIL + 0.0235, 0.0845]} colour="#22c55e" rough={0.5} metal={0.1} />
    </group>
  );
}

export function LdrBench({ useStore }) {
  return (
    <>
      <Light useStore={useStore} />
      <Box userData={{ scenery: true }} size={[1.5, 0.04, 0.9]} position={[0, -0.02, 0.15]} colour="#3b2f24" rough={0.85} metal={0} />
      <group scale={SC}>
        <Box size={[1.4, RAIL, 0.2]} position={[0, RAIL / 2, 0]} colour="#6b5536" rough={0.8} metal={0} />
        <Rule length={1.3} units={130} major={10} minor={1} position={[0, RAIL + 0.004, 0.075]} width={0.045} thickness={0.008} />
        <Holder />
        <Lamp useStore={useStore} />
      </group>
      <Dmm3D useStore={useStore} position={[-0.02, 0.1, 0.44]} rotation={[-0.95, 0, 0]} scale={1.5} tips={{ red: tipRed, black: tipBlack }} />
    </>
  );
}
