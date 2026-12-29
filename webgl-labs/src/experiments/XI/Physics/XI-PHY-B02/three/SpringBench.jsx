/**
 * The XI-PHY-B02 bench, drawn from the state the spring is solved in: a stand with an arm that reaches out over the spring, the spring hung from a clamp on it (its coils open as it
 * stretches; its pointer, hanger and weights go where the equation has put them), a metre scale hung beside it with its zero at the top, and the slotted weights that are not on the
 * hanger on a tray. One scene unit is a metre. The spring is drawn with fewer, thicker coils than it has and its wire thicker than it is, or it could not be seen from across the room.
 */
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { SPRINGS, N_WEIGHTS, bareLength } from '../engine/spring.js';
import { useHelicalSpring } from '../engine/useHelicalSpring.js';

const TOP = 1.0;                                      // the clamp, and the top of the spring, above the bench, m
const SCALE_X = 0.085;                                // the scale hangs this far to the side of the spring
const STEEL = '#b4bcc8'; const BRASS = '#c9a24b';
const NC = 36; const SEG = 14; const RAD = 6;         // coils drawn, rings per coil, sides of the wire
const REACH = 0.12;                                   // the hanger's plate hangs this far below the pointer
const DISC = 0.0055;                                  // one weight's thickness as drawn

function useCanvas(w, h, draw) {
  return useMemo(() => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); if (g) draw(g, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
/** Where the scale's zero mark hangs: the scale was clamped so that the bare pointer reads `r0`. */
const zeroOf = (s) => TOP - bareLength(s.springId, s.sp) + s.hidden.r0;

function Stand() {
  return (
    <group>
      <mesh position={[-0.4, 0.015, -0.04]} castShadow receiveShadow><boxGeometry args={[0.36, 0.03, 0.28]} /><meshStandardMaterial color="#2b3340" metalness={0.7} roughness={0.45} /></mesh>
      <mesh position={[-0.4, 0.64, -0.04]} castShadow><cylinderGeometry args={[0.011, 0.011, 1.28, 24]} /><meshStandardMaterial color="#cfd5de" metalness={0.9} roughness={0.25} /></mesh>
      <mesh position={[-0.4, TOP + 0.05, -0.04]}><boxGeometry args={[0.05, 0.045, 0.05]} /><meshStandardMaterial color="#2b3340" metalness={0.7} roughness={0.4} /></mesh>
      <mesh position={[-0.13, TOP + 0.05, -0.04]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.008, 0.008, 0.54, 20]} /><meshStandardMaterial color="#cfd5de" metalness={0.9} roughness={0.25} /></mesh>
      <mesh position={[0.0, TOP + 0.024, -0.02]}><boxGeometry args={[0.03, 0.028, 0.045]} /><meshStandardMaterial color="#2b3340" metalness={0.7} roughness={0.4} /></mesh>
    </group>
  );
}

/** A metre scale with its zero at the top, ticks to the millimetre and a number at every ten centimetres, hung from the arm. */
function Scale({ useStore }) {
  const grp = useRef();
  const tex = useCanvas(70, 2000, (g, w, h) => {
    g.fillStyle = '#e8dcb8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1b1b'; g.strokeStyle = '#1b1b1b'; g.font = '600 22px sans-serif'; g.textAlign = 'left';
    for (let mm = 0; mm <= 1000; mm += 1) {
      const len = mm % 100 === 0 ? 34 : mm % 10 === 0 ? 24 : mm % 5 === 0 ? 17 : 10;
      g.lineWidth = mm % 10 === 0 ? 2.4 : 1.2; g.beginPath(); g.moveTo(0, mm * 2 + 1); g.lineTo(len, mm * 2 + 1); g.stroke();
      if (mm % 100 === 0) g.fillText(String(mm / 10), 38, mm * 2 + 20);
    }
  });
  useFrame(() => { grp.current.position.y = zeroOf(useStore.getState()); });
  return (
    <group ref={grp} position={[SCALE_X, TOP, -0.006]}>
      <mesh position={[0, -0.5, 0]}><planeGeometry args={[0.035, 1.0]} /><meshStandardMaterial map={tex} roughness={0.7} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.012, -0.004]}><boxGeometry args={[0.045, 0.03, 0.012]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.3} /></mesh>
    </group>
  );
}

/** The helix, rebuilt from the pointer's height each frame: the rings keep their angles and the wire's section, and only their heights change. */
function useHelix(spring) {
  return useMemo(() => {
    const R = (spring.D / 2) * 1.5; const rt = 0.0021; const rings = NC * SEG + 1; const per = RAD + 1;
    const pos = new Float32Array(rings * per * 3); const nor = new Float32Array(rings * per * 3); const yOff = new Float32Array(rings * per); const u = new Float32Array(rings);
    for (let i = 0; i < rings; i += 1) {
      const th = (2 * Math.PI * NC * i) / (rings - 1); u[i] = i / (rings - 1);
      for (let j = 0; j < per; j += 1) {
        const ph = (2 * Math.PI * j) / RAD; const k = i * per + j;
        pos[3 * k] = (R + rt * Math.cos(ph)) * Math.cos(th); pos[3 * k + 2] = (R + rt * Math.cos(ph)) * Math.sin(th); yOff[k] = rt * Math.sin(ph);
        nor[3 * k] = Math.cos(ph) * Math.cos(th); nor[3 * k + 1] = Math.sin(ph); nor[3 * k + 2] = Math.cos(ph) * Math.sin(th);
      }
    }
    const idx = [];
    for (let i = 0; i < rings - 1; i += 1) for (let j = 0; j < RAD; j += 1) { const a = i * per + j; const b = a + per; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(idx);
    return { geo, pos, yOff, u, rings, per };
  }, [spring]);
}

function Spring({ useStore }) {
  const id = useStore((s) => s.springId); const spring = SPRINGS[id];
  const h = useHelix(spring); const mesh = useRef();
  const lead = 0.012;
  useFrame(() => {
    const s = useStore.getState(); const ptr = zeroOf(s) - (s.hidden.r0 + s.st.y);            // the pointer's height, from the scale
    const top = TOP - lead; const bottom = ptr + lead; const len = Math.max(0.02, top - bottom);
    const { pos, yOff, u, rings, per } = h;
    for (let i = 0; i < rings; i += 1) { const yc = top - len * u[i]; for (let j = 0; j < per; j += 1) { const k = i * per + j; pos[3 * k + 1] = yc + yOff[k]; } }
    h.geo.attributes.position.needsUpdate = true;
    if (mesh.current) mesh.current.position.set(0, 0, 0);
  });
  return (
    <group>
      <mesh ref={mesh} geometry={h.geo} frustumCulled={false} castShadow><meshStandardMaterial color={spring.hex} metalness={spring.metal} roughness={spring.rough} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, TOP - lead / 2, 0]}><cylinderGeometry args={[0.0017, 0.0017, lead, 8]} /><meshStandardMaterial color={spring.hex} metalness={spring.metal} roughness={spring.rough} /></mesh>
    </group>
  );
}

/** The pointer, the hanger hung from it and the weights on the hanger; they ride with the spring's end. */
function Hanging({ useStore }) {
  const grp = useRef(); const n = useStore((s) => s.nW); const on = useStore((s) => s.load !== 'bare');
  useFrame(() => { const s = useStore.getState(); grp.current.position.y = zeroOf(s) - (s.hidden.r0 + s.st.y); });
  const discs = useMemo(() => Array.from({ length: N_WEIGHTS }, (_, i) => i), []);
  return (
    <group ref={grp} position={[0, TOP - 0.3, 0]}>
      {/* the pointer: a needle that runs out to the scale and stands a little off its face */}
      <mesh position={[SCALE_X / 2, 0, 0.0115]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.0011, 0.0003, SCALE_X, 10]} /><meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.3} /></mesh>
      <mesh position={[0, 0, 0.0055]}><boxGeometry args={[0.012, 0.004, 0.012]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.3} /></mesh>
      {on ? (
        <group>
          <mesh position={[0, -0.012, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[0.005, 0.0014, 8, 16]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.3} /></mesh>
          <mesh position={[0, -REACH / 2 - 0.006, 0]}><cylinderGeometry args={[0.0022, 0.0022, REACH, 10]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.3} /></mesh>
          <mesh position={[0, -REACH - 0.006, 0]} castShadow><cylinderGeometry args={[0.034, 0.034, 0.004, 32]} /><meshStandardMaterial color="#7e8794" metalness={0.8} roughness={0.4} /></mesh>
          {discs.map((i) => (i < n ? (
            <mesh key={i} position={[0, -REACH - 0.006 + 0.002 + DISC * (i + 0.5), 0]} castShadow>
              <cylinderGeometry args={[0.026, 0.026, DISC * 0.92, 32]} /><meshStandardMaterial color={BRASS} metalness={0.8} roughness={0.35} />
            </mesh>
          ) : null))}
        </group>
      ) : null}
    </group>
  );
}

/** The tray of weights not on the hanger, and the hanger itself when it is off the spring. */
function Tray({ useStore }) {
  const n = useStore((s) => s.nW); const on = useStore((s) => s.load !== 'bare');
  const left = Array.from({ length: N_WEIGHTS - n }, (_, i) => i);
  return (
    <group position={[0.34, 0, -0.1]}>
      <mesh position={[0, 0.006, 0]} receiveShadow><boxGeometry args={[0.2, 0.012, 0.15]} /><meshStandardMaterial color="#3b4252" roughness={0.8} /></mesh>
      {left.map((i) => (
        <mesh key={i} position={[-0.04 + (i % 2) * 0.0, 0.012 + 0.0055 * (i + 0.5) * 0.92, 0]} castShadow>
          <cylinderGeometry args={[0.026, 0.026, 0.005, 32]} /><meshStandardMaterial color={BRASS} metalness={0.8} roughness={0.35} />
        </mesh>
      ))}
      {on ? null : (
        <group position={[0.06, 0.012, 0]}>
          <mesh position={[0, 0.002, 0]}><cylinderGeometry args={[0.034, 0.034, 0.004, 32]} /><meshStandardMaterial color="#7e8794" metalness={0.8} roughness={0.4} /></mesh>
          <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.0022, 0.0022, 0.12, 10]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.3} /></mesh>
        </group>
      )}
    </group>
  );
}

export function SpringBench() {
  const useStore = useHelicalSpring;
  return (
    <>
      <Studio benchRadius={2.6} shadowScale={4} />
      <Stand />
      <Scale useStore={useStore} />
      <Spring useStore={useStore} />
      <Hanging useStore={useStore} />
      <Tray useStore={useStore} />
    </>
  );
}

export default SpringBench;
