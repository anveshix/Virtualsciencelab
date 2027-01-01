/**
 * Dmm3D — the meter on the bench: a body with a liquid-crystal display repainted when the display changes, a dial that turns to the position the store says, three sockets,
 * and two leads whose probes walk to where the lab says they are. Reads the store every frame: the scene never re-renders to animate.
 *   tips  { red: (s) => [x, y, z], black: (s) => [x, y, z] }   where each probe's tip should be (world)
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Box, Cyl, Rope, useCanvasTexture } from '../station/bench3d.jsx';
import { CELL, GLYPHS, SEG, lcdCells } from './face.js';
import { POSITIONS, positionOf } from './meter.js';

const W = 0.078; const H = 0.155; const D = 0.032;
const LCD = { w: 512, h: 190 };
const JACK = { A: [-0.022, -0.0675], COM: [0, -0.0675], 'VΩ': [0.022, -0.0675] };

function paintLcd(g, shown) {
  g.fillStyle = '#b9c7a5'; g.fillRect(0, 0, LCD.w, LCD.h);
  if (!shown || shown.func === 'off') return;
  const step = CELL.w + CELL.gap; const sc = 2.05;
  lcdCells(shown.text, 5).forEach((c, i) => {
    for (const [k, poly] of Object.entries(SEG)) {
      g.fillStyle = GLYPHS[c.ch].includes(k) ? '#162018' : '#aebc9a'; g.beginPath();
      poly.forEach(([x, y], j) => { const X = 60 + (i * step + x) * sc; const Y = 28 + y * sc; if (j) g.lineTo(X, Y); else g.moveTo(X, Y); });
      g.closePath(); g.fill();
    }
    g.fillStyle = c.dot ? '#162018' : '#aebc9a'; g.beginPath(); g.arc(60 + (i * step + CELL.w + 1) * sc, 28 + (CELL.h - 5) * sc, 6, 0, 7); g.fill();
  });
  g.fillStyle = '#162018'; g.font = 'bold 34px system-ui, sans-serif'; g.fillText(shown.unit ?? '', 14, 176);
  if (shown.func === 'vac' || shown.func === 'aac') g.fillText('AC', 14, 46); else if (shown.func === 'vdc') g.fillText('DC', 14, 46);
  if (shown.beep) g.fillText('•))', 430, 176);
}

const curve = (a, b, n, sag) => Array.from({ length: n + 1 }, (_, i) => { const s = i / n; return [a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s - sag * 4 * s * (1 - s), a.z + (b.z - a.z) * s]; });

function Probe({ useStore, group, jackOf, tip, colour, lagRef }) {
  const holder = useRef(); const cur = useRef(new THREE.Vector3()); const placed = useRef(false);
  const a = useMemo(() => new THREE.Vector3(), []); const b = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const s = useStore.getState(); const t = tip(s);
    if (!placed.current) { cur.current.set(...t); placed.current = true; } else cur.current.lerp(new THREE.Vector3(...t), 1 - Math.exp(-Math.min(dt, 0.1) * 7));
    if (holder.current) holder.current.position.copy(cur.current);
  });
  const points = () => {
    const g = group.current; if (!g) return curve(a.set(0, 0, 0), b.set(0, 0.1, 0), 12, 0);
    g.updateWorldMatrix(true, false);
    const [jx, jy] = JACK[jackOf(useStore.getState())]; a.set(jx, jy, D / 2 + 0.004); g.localToWorld(a);
    b.copy(cur.current); b.y += 0.13;
    return curve(a, b, 12, 0.07);
  };
  return (
    <>
      <group ref={holder}>
        <Cyl r={0.0065} h={0.1} position={[0, 0.07, 0]} colour={colour} rough={0.5} metal={0.05} seg={12} />
        <Cyl r={0.0032} r2={0.0008} h={0.022} position={[0, 0.011, 0]} colour="#d1d5db" metal={0.9} seg={10} />
      </group>
      <Rope points={points} radius={0.0022} colour={colour} />
    </>
  );
}

export function Dmm3D({ useStore, position = [0, 0, 0], rotation = [-0.5, 0, 0], scale = 1.7, tips }) {
  const group = useRef(); const knob = useRef(); const mat = useRef(); const last = useRef('');
  const canvas = useMemo(() => { const c = document.createElement('canvas'); c.width = LCD.w; c.height = LCD.h; return c; }, []);
  const tex = useMemo(() => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }, [canvas]);
  useEffect(() => () => tex.dispose(), [tex]);
  const dial = useCanvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#111827'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
    POSITIONS.forEach((p) => {
      const a = (p.angle * Math.PI) / 180; const flip = p.angle > 90 && p.angle < 270 ? Math.PI : 0;
      g.save(); g.translate(128 + 103 * Math.sin(a), 128 - 103 * Math.cos(a)); g.rotate(a + flip); g.fillStyle = '#e5e7eb'; g.font = 'bold 17px system-ui, sans-serif'; g.fillText(p.label, 0, 0); g.restore();
    });
    [['V⎓', 2], ['V∼', 5], ['A∼', 7.5], ['Ω', 11]].forEach(([n, k]) => { const a = (k * 22.5 * Math.PI) / 180; g.fillStyle = '#7dd3fc'; g.font = 'bold 22px system-ui, sans-serif'; g.fillText(n, 128 + 76 * Math.sin(a), 128 - 76 * Math.cos(a)); });
  });
  const lastFunc = useRef('');
  useFrame(() => {
    const s = useStore.getState(); const sh = s.shown;
    const key = `${sh.text}|${sh.func}|${sh.unit}|${sh.beep}`;
    if (key !== last.current) { paintLcd(canvas.getContext('2d'), sh); tex.needsUpdate = true; last.current = key; }
    if (knob.current) { const target = -(POSITIONS[positionOf(s.func, s.range)].angle * Math.PI) / 180; knob.current.rotation.z += (target - knob.current.rotation.z) * 0.35; }
    lastFunc.current = s.func;
  });
  return (
    <>
      <group ref={group} position={position} rotation={rotation} scale={scale}>
        <Box size={[W, H, D]} colour="#d59a1f" rough={0.55} metal={0.05} />
        <Box size={[W + 0.004, 0.026, D + 0.004]} position={[0, -0.0645, 0]} colour="#1f2937" rough={0.8} metal={0} />
        <Box size={[0.064, 0.027, 0.004]} position={[0, 0.05, D / 2 + 0.0005]} colour="#0b1220" rough={0.4} metal={0.2} />
        <mesh position={[0, 0.05, D / 2 + 0.0027]}><planeGeometry args={[0.06, 0.0223]} /><meshBasicMaterial ref={mat} map={tex} toneMapped={false} /></mesh>
        <mesh position={[0, -0.02, D / 2 + 0.0004]}><planeGeometry args={[0.07, 0.07]} /><meshBasicMaterial map={dial} toneMapped={false} /></mesh>
        <group position={[0, -0.02, D / 2 + 0.0055]} ref={knob}>
          <Cyl r={0.0155} h={0.009} rotation={[Math.PI / 2, 0, 0]} colour="#0b1220" rough={0.5} metal={0.4} />
          <Box size={[0.0026, 0.017, 0.0022]} position={[0, 0.0105, 0.0052]} colour="#fbbf24" rough={0.4} metal={0} />
        </group>
        {Object.entries(JACK).map(([name, [x, y]]) => (
          <Cyl key={name} r={0.0055} h={0.003} position={[x, y, D / 2 + 0.0008]} rotation={[Math.PI / 2, 0, 0]} colour={name === 'COM' ? '#111' : '#b91c1c'} rough={0.5} metal={0.3} />
        ))}
      </group>
      <Probe useStore={useStore} group={group} jackOf={() => 'COM'} tip={tips.black} colour="#111827" />
      <Probe useStore={useStore} group={group} jackOf={(s) => s.jack} tip={tips.red} colour="#b91c1c" />
    </>
  );
}
