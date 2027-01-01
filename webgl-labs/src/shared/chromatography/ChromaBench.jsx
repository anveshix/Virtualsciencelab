/** The jar with its solvent and lid, the strip hanging in it or clipped up to dry. 1 cm = 0.1 world units. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Studio } from '../three/Studio.jsx';
import { Box, useCanvasTexture } from '../station/bench3d.jsx';
import { PAPER, bands, seenFront } from './physics.js';

const K = 0.1; const H = PAPER * K;

export function ChromaBench({ useStore }) {
  const strip = useRef(); const pool = useRef(); const lid = useRef();
  const sig = useStore((s) => `${s.strip}|${s.spotLine}|${s.level}|${s.sample}|${s.solvent}|${s.spotting}|${Math.round(s.runS / 5)}|${s.pencil}|${Math.round(s.outS / 5)}|${s.dry}|${s.sprays.join()}|${s.smear}`);
  const out = useStore((s) => s.strip === 'out');
  const tex = useCanvasTexture(128, 960, (x, w, h) => {
    const s = useStore.getState(); const px = h / PAPER; const y = (cm) => h - cm * px;
    x.fillStyle = '#faf7ef'; x.fillRect(0, 0, w, h);
    if ((s.strip === 'running' || s.strip === 'out') && !s.dry) { x.fillStyle = 'rgba(96,165,250,0.18)'; x.fillRect(0, y(seenFront(s)), w, h - y(seenFront(s))); }
    x.strokeStyle = '#475569'; x.setLineDash([6, 4]); x.beginPath(); x.moveTo(6, y(s.spotLine)); x.lineTo(w - 6, y(s.spotLine)); x.stroke(); x.setLineDash([]);
    if (s.pencil !== null) { x.strokeStyle = '#1e293b'; x.lineWidth = 3; x.beginPath(); x.moveTo(10, y(s.pencil)); x.lineTo(w - 10, y(s.pencil)); x.stroke(); x.lineWidth = 1; }
    for (const b of bands(s)) { x.globalAlpha = b.opacity; x.fillStyle = b.colour; x.beginPath(); x.ellipse(w / 2, y(b.y), w * 0.24, Math.max(4, (b.width * px) / 2), 0, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1; }
  }, [sig]);
  useFrame(() => {
    const s = useStore.getState();
    pool.current.scale.y = s.level * K; pool.current.position.y = 0.02 + (s.level * K) / 2;
    strip.current.visible = s.strip !== 'plain';
    const aside = s.lidOpen || s.strip === 'out';
    lid.current.position.set(aside ? -0.52 : 0, aside ? 0.03 : H + 0.14, aside ? 0.34 : 0);
  });
  const pos = out ? [0.72, H / 2 + 0.06, 0.1] : [0, H / 2 + 0.02, 0];
  return (
    <>
      <Studio benchRadius={2.4} />
      <mesh position={[0, (H + 0.12) / 2, 0]}><cylinderGeometry args={[0.34, 0.34, H + 0.12, 40, 1, true]} /><meshStandardMaterial color="#e2e8f0" transparent opacity={0.13} roughness={0.03} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <mesh ref={pool}><cylinderGeometry args={[0.33, 0.33, 1, 40]} /><meshStandardMaterial color="#fde68a" transparent opacity={0.3} depthWrite={false} /></mesh>
      <group ref={lid}><mesh><cylinderGeometry args={[0.37, 0.37, 0.05, 40]} /><meshStandardMaterial color="#a8a29e" /></mesh></group>
      <group ref={strip} position={pos}><mesh><planeGeometry args={[0.2, H]} /><meshStandardMaterial map={tex} side={THREE.DoubleSide} roughness={0.9} /></mesh></group>
      {out ? <><Box size={[0.03, H + 0.2, 0.03]} position={[0.9, (H + 0.2) / 2, 0.1]} colour="#475569" metal={0.6} /><Box size={[0.22, 0.04, 0.04]} position={[0.8, H + 0.1, 0.1]} colour="#475569" metal={0.6} /></> : null}
    </>
  );
}
export default ChromaBench;
