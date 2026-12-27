/**
 * PrepBalance — the top-pan balance of every preparation bench, with the weighing boat and the watch glass that go on it. It draws a store and nothing else:
 * `bal` (shared/balance state), `pan` (ids of what stands on the pan), `objects` (the parts of each, as shared/balance/objects.js has them) and `onGlass`.
 * The LCD is a texture redrawn when the number changes; pressing the TARE key on the front tares.
 */
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { BALANCES, readout } from '../balance/balance.js';
import { sampleOf } from '../balance/objects.js';

export const PAN_Y = 0.3;

function useLcd() {
  return useMemo(() => {
    const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 112;
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
    let last = '';
    const draw = (text, stable, net) => {
      const key = `${text}|${stable}|${net}`;
      if (key === last) return; last = key;
      const c = canvas.getContext('2d'); if (!c) return;
      c.fillStyle = '#0a1a10'; c.fillRect(0, 0, 320, 112);
      c.fillStyle = '#86ffb4'; c.textBaseline = 'middle';
      c.font = 'bold 62px monospace'; c.textAlign = 'right'; c.fillText(text, 262, 54);
      c.font = 'bold 28px monospace'; c.textAlign = 'left'; c.fillText('g', 272, 70);
      c.font = 'bold 26px monospace'; c.fillText(stable ? '*' : '', 14, 24);
      c.fillStyle = net ? '#86ffb4' : '#1c3a28'; c.font = 'bold 20px monospace'; c.fillText('NET', 14, 92);
      tex.needsUpdate = true;
    };
    draw('0.00', false, false);
    return { tex, draw };
  }, []);
}

/** A weighing boat: a shallow tray of white plastic, with the salt heaped in it. */
function Boat({ group, heap }) {
  return (
    <group ref={group}>
      <mesh position={[0, 0.02, 0]} scale={[1, 0.28, 0.62]}><sphereGeometry args={[0.22, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshStandardMaterial color="#eef2f7" roughness={0.45} side={THREE.DoubleSide} /></mesh>
      <mesh ref={heap} position={[0, 0.03, 0]} visible={false}><sphereGeometry args={[1, 18, 10]} /><meshStandardMaterial color="#cfe8d0" roughness={0.85} /></mesh>
    </group>
  );
}

/** A watch glass: a shallow dome of glass lying face up, with crystals spread on it. */
function WatchGlass({ group, heap }) {
  return (
    <group ref={group}>
      <mesh position={[0, 0.0, 0]} rotation-x={Math.PI}><sphereGeometry args={[0.55, 40, 10, 0, Math.PI * 2, 0, 0.42]} /><meshStandardMaterial color="#dbe9f6" transparent opacity={0.4} roughness={0.08} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <mesh ref={heap} position={[0, 0.02, 0]} visible={false}><sphereGeometry args={[1, 18, 10]} /><meshStandardMaterial color="#b9dcc6" roughness={0.6} /></mesh>
    </group>
  );
}

const mound = (g, rho) => 0.02 + 0.07 * Math.cbrt(Math.max(g, 0) / (rho * 0.9));

export function PrepBalance({ useStore, x = -1.7, z = 0.2, parkBoat = [0.65, 0.5], parkGlass = [0.7, -0.15], reagentHex = () => '#cfe8d0', productHex = () => '#b9dcc6' }) {
  const root = useRef(); const led = useRef();
  const boat = useRef(); const boatHeap = useRef(); const glass = useRef(); const glassHeap = useRef();
  const lcd = useLcd();
  const pos = useMemo(() => ({ b: { x: parkBoat[0], y: 0, z: parkBoat[1] }, g: { x: parkGlass[0], y: 0, z: parkGlass[1] } }), [parkBoat, parkGlass]);
  useEffect(() => () => lcd.tex.dispose(), [lcd]);

  useFrame((_, dtRaw) => {
    const s = useStore.getState(); const dt = Math.min(dtRaw, 1 / 20);
    const sp = BALANCES[s.bal.kind]; const r = readout(s.bal);
    lcd.draw(r.text, r.stable, Math.abs(s.bal.tareG) > 0.5 * sp.d);
    if (led.current) led.current.material.emissiveIntensity = r.stable ? 2.2 : 0.1;
    const k = 1 - Math.exp(-dt * 7);
    const move = (p, want, ref) => {
      p.x += (want.x - p.x) * k; p.y += (want.y - p.y) * k; p.z += (want.z - p.z) * k;
      if (ref.current) ref.current.position.set(p.x, p.y, p.z);
    };
    const onB = s.pan.includes('boat'); const onG = s.pan.includes('glass');
    move(pos.b, onB ? { x: 0, y: PAN_Y, z: 0 } : { x: parkBoat[0], y: 0, z: parkBoat[1] }, boat);
    move(pos.g, onG ? { x: 0, y: PAN_Y, z: 0 } : { x: parkGlass[0], y: 0, z: parkGlass[1] }, glass);
    const bs = s.objects.boat; const sample = bs.parts.find((p) => p.id === 'sample');
    if (boatHeap.current) {
      boatHeap.current.visible = Boolean(sample) && sample.m > 0.01;
      if (sample) { const m = mound(sample.m, sample.rho); boatHeap.current.scale.set(m * 1.5, m * 0.5, m * 1.1); boatHeap.current.material.color.set(reagentHex(sample.reagent)); }
    }
    const gs = sampleOf(s.objects.glass);
    if (glassHeap.current) {
      glassHeap.current.visible = s.onGlass && gs > 0.01;
      if (gs > 0) { const m = mound(gs, 1.9); glassHeap.current.scale.set(m * 2.2, m * 0.35, m * 2.2); glassHeap.current.material.color.set(productHex(s)); }
    }
  });

  return (
    <group ref={root} position={[x, 0, z]}>
      <mesh position={[0, 0.1, 0]}><boxGeometry args={[1.3, 0.2, 1.1]} /><meshStandardMaterial color="#d3d8e1" roughness={0.45} metalness={0.2} /></mesh>
      {[[-0.55, 0.45], [0.55, 0.45], [-0.55, -0.45], [0.55, -0.45]].map(([fx, fz]) => (
        <mesh key={`${fx}${fz}`} position={[fx, 0.01, fz]}><cylinderGeometry args={[0.05, 0.06, 0.02, 14]} /><meshStandardMaterial color="#222a38" roughness={0.7} /></mesh>
      ))}
      <mesh position={[0, 0.235, 0]}><cylinderGeometry args={[0.05, 0.07, 0.07, 18]} /><meshStandardMaterial color="#7f8898" metalness={0.6} roughness={0.35} /></mesh>
      <mesh position={[0, PAN_Y - 0.01, 0]}><cylinderGeometry args={[0.42, 0.42, 0.02, 48]} /><meshStandardMaterial color="#a3acba" metalness={0.75} roughness={0.28} /></mesh>
      <mesh position={[0, 0.112, 0.552]}><planeGeometry args={[0.78, 0.16]} /><meshBasicMaterial map={lcd.tex} toneMapped={false} /></mesh>
      <mesh position={[0.5, 0.1, 0.553]} onClick={(e) => { e.stopPropagation(); useStore.getState().tare(); }}>
        <boxGeometry args={[0.13, 0.07, 0.02]} /><meshStandardMaterial color="#2f8f5b" roughness={0.5} />
      </mesh>
      <mesh position={[-0.5, 0.1, 0.553]}><boxGeometry args={[0.13, 0.07, 0.02]} /><meshStandardMaterial color="#556070" roughness={0.5} /></mesh>
      <mesh ref={led} position={[0.38, 0.17, 0.552]}><sphereGeometry args={[0.014, 10, 10]} /><meshStandardMaterial color="#86ffb4" emissive="#86ffb4" emissiveIntensity={0.1} /></mesh>
      <Boat group={boat} heap={boatHeap} />
      <WatchGlass group={glass} heap={glassHeap} />
    </group>
  );
}

export default PrepBalance;
