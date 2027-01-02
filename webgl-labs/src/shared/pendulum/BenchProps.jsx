/**
 * Things to put on a pendulum bench besides the pendulum: the tray of bobs that are not on the thread, and an electronic balance with its pan and its little display. Drawn from the state,
 * one scene unit a metre; bobs at the same enlargement as the one on the thread (VIS), or they would look like pebbles beside it.
 */
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ALL_BOBS } from './physics.js';
import { balanceOf } from './balanceKit.js';
import { VIS, H } from './PendulumScene.jsx';

function Bob({ id, position }) {
  const b = ALL_BOBS[id]; const r = (b.dMm / 2000) * VIS; const hook = (b.eyeMm / 1000) * VIS;
  return (
    <group position={position}>
      <mesh position={[0, r, 0]} castShadow><sphereGeometry args={[r, 40, 28]} /><meshStandardMaterial color={b.hex} metalness={b.metal} roughness={b.rough} /></mesh>
      <mesh position={[0, 2 * r + hook / 2, 0]}><cylinderGeometry args={[0.0018, 0.0018, hook, 8]} /><meshStandardMaterial color="#cfd5de" metalness={0.9} roughness={0.3} /></mesh>
      <mesh position={[0, 2 * r + hook, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[0.005, 0.0016, 8, 16]} /><meshStandardMaterial color="#cfd5de" metalness={0.9} roughness={0.3} /></mesh>
    </group>
  );
}

/** A wooden tray of cups, one for each bob; a bob that is on the thread or on the pan is not in its cup. */
export function BobShelf({ useStore, bobs, position = [-0.05, 0, -0.8] }) {
  const hung = useStore((s) => s.bobId); const pan = useStore((s) => s.pan);
  const slot = 0.15; const w = bobs.length * slot + 0.06;
  const xs = useMemo(() => bobs.map((_, i) => -w / 2 + 0.03 + slot * (i + 0.5)), [bobs, w]);
  return (
    <group position={position}>
      <mesh position={[0, 0.012, 0]} receiveShadow castShadow><boxGeometry args={[w, 0.024, 0.17]} /><meshStandardMaterial color="#8a5a33" roughness={0.85} /></mesh>
      {bobs.map((id, i) => (
        <group key={id} position={[xs[i], 0.024, 0]}>
          <mesh rotation-x={-Math.PI / 2} position={[0, 0.0015, 0]}><ringGeometry args={[0.03, 0.062, 28]} /><meshStandardMaterial color="#5c3a1f" roughness={0.9} side={THREE.DoubleSide} /></mesh>
          {id !== hung && id !== pan ? <Bob id={id} position={[0, 0, 0]} /> : null}
        </group>
      ))}
    </group>
  );
}

/** The balance: a body with its display, a pan, and the bob on the pan when there is one. The figure on the display is the one the panel shows. */
export function BalanceProp({ useStore, position = [0.95, 0, -0.4] }) {
  const pan = useStore((s) => s.pan);
  const canvas = useMemo(() => { const c = document.createElement('canvas'); c.width = 256; c.height = 96; return c; }, []);
  const tex = useMemo(() => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; return t; }, [canvas]);
  const last = useRef('');
  useFrame(() => {
    const d = balanceOf(useStore.getState()); const key = `${d.text}|${d.stable}`;
    if (key === last.current) return; last.current = key;
    const g = canvas.getContext('2d'); if (!g) return;
    g.fillStyle = '#0c1710'; g.fillRect(0, 0, 256, 96);
    g.fillStyle = d.stable ? '#6ee7b7' : '#3f7d62'; g.font = '700 54px monospace'; g.textAlign = 'right'; g.fillText(d.text, 226, 66);
    g.font = '600 20px sans-serif'; g.textAlign = 'left'; g.fillText('g', 232, 66);
    if (d.stable) { g.beginPath(); g.arc(18, 18, 6, 0, 2 * Math.PI); g.fill(); }
    tex.needsUpdate = true;
  });
  return (
    <group position={position}>
      <mesh position={[0, 0.03, 0]} castShadow receiveShadow><boxGeometry args={[0.34, 0.06, 0.3]} /><meshStandardMaterial color="#d7dbe2" roughness={0.5} metalness={0.2} /></mesh>
      <mesh position={[0, 0.062, 0.12]} rotation-x={-0.5}><planeGeometry args={[0.2, 0.075]} /><meshBasicMaterial map={tex} /></mesh>
      <mesh position={[0, 0.07, -0.03]}><cylinderGeometry args={[0.012, 0.012, 0.02, 16]} /><meshStandardMaterial color="#9aa3b2" metalness={0.8} roughness={0.35} /></mesh>
      <mesh position={[0, 0.085, -0.03]} castShadow><cylinderGeometry args={[0.095, 0.095, 0.008, 40]} /><meshStandardMaterial color="#c4cad4" metalness={0.9} roughness={0.28} /></mesh>
      {pan ? <Bob id={pan} position={[0, 0.089, -0.03]} /> : null}
    </group>
  );
}

/**
 * A metre scale laid horizontally just below the bob's rest position, on its edge so that its ticks face the room, held at its two ends on little stands: the scale the amplitude is read
 * against. Its 50 cm mark is where the student put it, which is not exactly under the bob (`place`, m, never shown): the rest position reads 50 cm + place. It rides up and down with the
 * thread, so that it always clears the bob by a few centimetres.
 */
export function AmplitudeScale({ useStore }) {
  const body = useRef(); const postA = useRef(); const postB = useRef();
  const tex = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 2000; c.height = 60;
    const g = c.getContext('2d');
    if (g) {
      g.fillStyle = '#efe6c8'; g.fillRect(0, 0, 2000, 60);
      g.fillStyle = '#1b1b1b'; g.strokeStyle = '#1b1b1b'; g.font = '600 22px sans-serif'; g.textAlign = 'center';
      for (let mm = 0; mm <= 1000; mm += 1) {
        const x = mm * 2 + 1; const len = mm % 100 === 0 ? 30 : mm % 10 === 0 ? 22 : mm % 5 === 0 ? 15 : 9;
        g.lineWidth = mm % 10 === 0 ? 2 : 1; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, len); g.stroke();
        if (mm % 100 === 0 && mm > 0 && mm < 1000) g.fillText(String(mm / 10), x, 54);
      }
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }, []);
  useFrame(() => {
    const s = useStore.getState(); const p = s.params(); const b = ALL_BOBS[s.bobId];
    const top = H - p.L - (b.dMm / 2000) * VIS - 0.03;                      // the scale's upper edge: three centimetres below the bottom of the bob as drawn
    const place = s.place ?? 0;
    if (body.current) { body.current.position.set(-place, top - 0.015, 0.03); }
    for (const [ref, x] of [[postA, -0.47], [postB, 0.47]]) {
      if (!ref.current) continue;
      ref.current.position.set(x - place, (top - 0.03) / 2, 0.03); ref.current.scale.set(1, Math.max(0.01, top - 0.03), 1);
    }
  });
  return (
    <group>
      <mesh ref={body}><planeGeometry args={[1, 0.03]} /><meshStandardMaterial map={tex} roughness={0.8} side={THREE.DoubleSide} /></mesh>
      <mesh ref={postA}><cylinderGeometry args={[0.006, 0.006, 1, 10]} /><meshStandardMaterial color="#8d97a8" metalness={0.8} roughness={0.35} /></mesh>
      <mesh ref={postB}><cylinderGeometry args={[0.006, 0.006, 1, 10]} /><meshStandardMaterial color="#8d97a8" metalness={0.8} roughness={0.35} /></mesh>
    </group>
  );
}
