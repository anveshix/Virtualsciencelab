/** An optical rail: laser, slit holder, screen at the rail's D. 1 m = 0.5 world unit. The screen carries the pattern as the student would see it in this room. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Box, Cyl, useCanvasTexture } from '../../../../../shared/station/bench3d.jsx';
import { N_PIX, ROOMS, SOURCES, profile } from '../engine/slit.js';

const M = 0.3; const X0 = 0.12;
export function SlitBench({ useStore }) {
  const screen = useRef(); const beam = useRef(); const amb = useRef(); const sun = useRef(); const holder = useRef(); const glow = useRef();
  const sig = useStore((s) => `${s.source}|${s.slit}|${s.dist}|${s.room}`);
  const tex = useCanvasTexture(N_PIX * 2, 64, (x, w, h) => {
    const s = useStore.getState(); const src = SOURCES[s.source]; const p = profile(s);
    for (let i = 0; i < N_PIX; i += 1) { x.fillStyle = `rgb(${src.rgb.map((c) => Math.round(c * p[i])).join(',')})`; x.fillRect((i * w) / N_PIX, 0, w / N_PIX + 1, h); }
  }, [sig]);
  useFrame(() => {
    const s = useStore.getState(); const X = X0 + s.dist * M; const rgb = SOURCES[s.source].rgb; const lit = ROOMS[s.room].floor;
    if (screen.current) screen.current.position.x = X;
    if (beam.current) { beam.current.scale.y = Math.max(0.01, X - 0.02); beam.current.position.x = (X + 0.02) / 2; beam.current.material.color.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255); beam.current.material.opacity = s.room === 'lit' ? 0.25 : 0.7; }
    if (amb.current) amb.current.intensity = 0.9 + lit * 3; if (sun.current) sun.current.intensity = 0.9 + lit * 4;
    if (glow.current) glow.current.material.color.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
  });
  return (
    <>
      <ambientLight ref={amb} intensity={0.8} /><directionalLight ref={sun} position={[2, 3, 2]} intensity={1} />
      <color attach="background" args={['#05070c']} />
      <Box size={[1.5, 0.03, 0.12]} position={[0.5, -0.015, 0]} colour="#4b5567" metal={0.6} rough={0.4} />
      <Box size={[0.16, 0.06, 0.07]} position={[-0.09, 0.03, 0]} colour="#222a36" metal={0.5} />
      <mesh ref={glow} position={[-0.008, 0.04, 0]}><sphereGeometry args={[0.008, 12, 8]} /><meshBasicMaterial color="#ff4040" /></mesh>
      <mesh ref={beam} rotation-z={Math.PI / 2} position={[0.75, 0.04, 0]}><cylinderGeometry args={[0.003, 0.003, 1, 8]} /><meshBasicMaterial color="#ff4040" transparent opacity={0.7} depthWrite={false} /></mesh>
      <group ref={holder} position={[X0, 0, 0]}>
        <Box size={[0.01, 0.1, 0.07]} position={[0, 0.05, 0]} colour="#4b5563" metal={0.5} />
        <Cyl r={0.008} h={0.04} position={[0, 0.02, 0]} colour="#9aa3b2" />
      </group>
      <group ref={screen} position={[0.75, 0, 0]}>
        <Box size={[0.008, 0.2, 0.26]} position={[0, 0.12, 0]} colour="#d8d8d0" rough={0.9} metal={0} />
        <mesh position={[-0.0046, 0.04, 0]} rotation-y={-Math.PI / 2}><planeGeometry args={[0.24, 0.055]} /><meshBasicMaterial map={tex} /></mesh>
        <Cyl r={0.008} h={0.04} position={[0, 0.02, 0]} colour="#9aa3b2" />
      </group>
    </>
  );
}
export default SlitBench;
