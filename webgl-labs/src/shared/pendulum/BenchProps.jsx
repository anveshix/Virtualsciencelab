/**
 * Things to put on a pendulum bench besides the pendulum: the tray of bobs that are not on the thread, and an electronic balance with its pan and its little display. Drawn from the state,
 * one scene unit a metre; bobs at the same enlargement as the one on the thread (VIS), or they would look like pebbles beside it.
 */
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ALL_BOBS } from './physics.js';
import { balanceOf } from './balanceKit.js';
import { VIS } from './PendulumScene.jsx';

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
