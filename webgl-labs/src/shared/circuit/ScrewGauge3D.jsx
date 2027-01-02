/** The screw gauge lying on the bench, drawn large enough to see the screw turn. Driven by the lab store's `gauge` state. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { canvasTexture } from './CircuitScene.jsx';
import { GAUGE } from './wireKit.js';

const STEEL = '#b4bcc8';
const SCALE = 0.16;                                    // scene units for a millimetre of the gauge's travel: the gauge is drawn large so that its screw can be seen to turn
const sleeveTex = canvasTexture(512, 64, (g, w, h) => {
  g.fillStyle = '#d8dce3'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.fillRect(0, h / 2 - 1, w, 2);
  for (let i = 0; i <= 24; i += 1) { const x = 8 + i * 20; g.fillRect(x, h / 2 - (i % 2 ? 0 : 16), 2, i % 2 ? 14 : 16); }
});
const thimbleTex = canvasTexture(256, 64, (g, w, h) => {
  g.fillStyle = '#9aa3ae'; g.fillRect(0, 0, w, h); g.fillStyle = '#111';
  for (let i = 0; i < GAUGE.n; i += 1) { const x = (i / GAUGE.n) * w; g.fillRect(x, 0, 1.4, i % 5 === 0 ? h * 0.45 : h * 0.25); }
});

export function ScrewGauge3D({ useStore, position = [-1.7, 0.09, -0.1], ry = 0.2 }) {
  const spindle = useRef(); const thimble = useRef();
  useFrame(() => {
    const s = useStore.getState(); const o = s.gauge.opening;
    if (spindle.current) spindle.current.position.x = 0.12 + o * SCALE;
    if (thimble.current) thimble.current.rotation.x = (o / GAUGE.pitch) * Math.PI * 2;
  });
  const inJaws = useStore((s) => s.gauge.inJaws);
  return (
    <group position={position} rotation-y={ry} scale={0.55}>
      <mesh position={[-0.22, 0, 0]}><boxGeometry args={[0.06, 0.34, 0.08]} /><meshStandardMaterial color="#26303f" metalness={0.5} roughness={0.5} /></mesh>
      <mesh position={[0.45, 0.17, 0]}><boxGeometry args={[1.34, 0.05, 0.08]} /><meshStandardMaterial color="#26303f" metalness={0.5} roughness={0.5} /></mesh>
      <mesh position={[-0.16, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.03, 0.03, 0.1, 18]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.2} /></mesh>
      <mesh ref={spindle} position={[0.12, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.028, 0.028, 0.22, 18]} /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.2} /></mesh>
      {inJaws ? <mesh position={[-0.06, 0, 0]} rotation-x={0.0}><cylinderGeometry args={[0.008, 0.008, 0.2, 8]} /><meshStandardMaterial color="#c58a5a" metalness={0.8} roughness={0.35} /></mesh> : null}
      <mesh position={[0.5, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.05, 0.05, 0.62, 24]} /><meshStandardMaterial map={sleeveTex} metalness={0.4} roughness={0.4} /></mesh>
      <group ref={thimble} position={[0.9, 0, 0]}>
        <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.075, 0.07, 0.32, 36]} /><meshStandardMaterial map={thimbleTex} metalness={0.5} roughness={0.35} /></mesh>
        <mesh position={[0.2, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.085, 0.085, 0.1, 24]} /><meshStandardMaterial color="#111827" roughness={0.6} /></mesh>
      </group>
    </group>
  );
}


export default ScrewGauge3D;
