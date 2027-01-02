/**
 * The bench of XII-PHY-B07 drawn from the state the light is traced from. Two places to work: the needle stand over a plane mirror on a block, with the lens
 * lying on it (or lifted off to the side) and the drops of liquid under it, and the spherometer on the lens's face. The needle, its image and the light paths
 * are the needle stand's; the spherometer is the measuring kit's. One scene unit at the needle stand is 18.2 cm, as in every needle bench.
 */
import { useMemo } from 'react';
import * as THREE from 'three';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { SpherometerScene } from '../../../../../shared/measure/SpherometerScene.jsx';
import { c, POLE_Y, StandUnit, Ghost, Rays } from '../../../../../shared/needlestand/StandScene.jsx';
import { LENSES, sagOf, upperFace, thickness, liftOf, wetRadius, fullVolume, DROPS } from '../engine/liquidlens.js';
import { useLiquidLens } from '../engine/useLiquidLens.js';

const COLOUR = { water: '#7cc4f2', glycerine: '#e8d9a0', kerosene: '#e9b660', turpentine: '#d8e29a' };
const R_MIRROR = 4.6;                                            // cm: the radius of the mirror plate

/** The glass of the lens as a solid of revolution; heights in cm above the mirror, the lower face resting on it (lifted by `lift` if it floats). */
function lensGeometry(L, down, lift) {
  const Rl = L.faces[down]; const Ru = L.faces[upperFace(down)]; const t = thickness(L); const pts = [];
  for (let i = 0; i <= 32; i += 1) { const r = (L.ap * i) / 32; pts.push(new THREE.Vector2(c(r), c(lift + sagOf(Rl, r)))); }
  for (let i = 32; i >= 0; i -= 1) { const r = (L.ap * i) / 32; pts.push(new THREE.Vector2(c(r), c(lift + t - sagOf(Ru, r)))); }
  return new THREE.LatheGeometry(pts, 72);
}

function Lens({ id, down, lift = 0, position }) {
  const geo = useMemo(() => lensGeometry(LENSES[id], down, lift), [id, down, lift]);
  return (
    <group position={position}>
      <mesh geometry={geo}><meshPhysicalMaterial color="#d6ecf7" transparent opacity={0.38} roughness={0.02} metalness={0} clearcoat={1} envMapIntensity={2} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <mesh position={[0, c(lift + thickness(LENSES[id]) / 2), 0]} rotation-x={-Math.PI / 2}><ringGeometry args={[c(LENSES[id].ap - 0.07), c(LENSES[id].ap), 72]} /><meshBasicMaterial color="#9fd0ea" transparent opacity={0.8} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

/** The drops under the lens, out to where that volume reaches (and round it if there is more than the gap holds). */
function Liquid({ useStore }) {
  const id = useStore((s) => s.lensId); const down = useStore((s) => s.down); const V = useStore((s) => s.V); const lid = useStore((s) => s.liquidId);
  const L = LENSES[id]; const R = L.faces[down]; const lift = liftOf(L, down, V); const rs = wetRadius(R, V, L.ap);
  const geo = useMemo(() => {
    if (rs <= 0) return null;
    const pts = [new THREE.Vector2(0, c(0.012)), new THREE.Vector2(c(rs), c(0.012))];
    for (let i = 24; i >= 0; i -= 1) { const r = (rs * i) / 24; pts.push(new THREE.Vector2(c(r), c(Math.max(0.018, lift + sagOf(R, r) - 0.004)))); }
    return new THREE.LatheGeometry(pts, 72);
  }, [R, rs, lift]);
  if (!geo) return null;
  const spill = V > fullVolume(R, L.ap) + DROPS;
  return (
    <group position={[0, c(POLE_Y), 0]}>
      <mesh geometry={geo}><meshPhysicalMaterial color={COLOUR[lid]} transparent opacity={0.62} roughness={0.04} clearcoat={1} depthWrite={false} side={THREE.DoubleSide} /></mesh>
      {spill ? <mesh position={[0, c(0.03), 0]} rotation-x={-Math.PI / 2}><ringGeometry args={[c(L.ap), c(L.ap + 1.1), 64]} /><meshPhysicalMaterial color={COLOUR[lid]} transparent opacity={0.6} roughness={0.03} side={THREE.DoubleSide} depthWrite={false} /></mesh> : null}
    </group>
  );
}

function MirrorBlock() {
  return (
    <group>
      <mesh position={[0, c((POLE_Y - 0.5) / 2), 0]}><boxGeometry args={[c(11), c(POLE_Y - 0.5), c(11)]} /><meshStandardMaterial color="#6b4a2f" roughness={0.7} metalness={0.05} /></mesh>
      <mesh position={[0, c(POLE_Y - 0.25), 0]}><cylinderGeometry args={[c(R_MIRROR), c(R_MIRROR), c(0.5), 72]} /><meshStandardMaterial color="#28374d" metalness={0.6} roughness={0.2} /></mesh>
      <mesh position={[0, c(POLE_Y) + 0.001, 0]} rotation-x={-Math.PI / 2}><circleGeometry args={[c(R_MIRROR - 0.25), 72]} /><meshStandardMaterial color="#e9eef6" metalness={1} roughness={0.04} envMapIntensity={2.2} emissive="#22405e" emissiveIntensity={0.45} /></mesh>
    </group>
  );
}

function Bottle({ liquidId }) {
  return (
    <group position={[c(5), 0, c(-10)]}>
      <mesh position={[0, c(2.6), 0]}><cylinderGeometry args={[c(1.7), c(1.9), c(5.2), 32, 1, true]} /><meshPhysicalMaterial color="#cfe8f2" transparent opacity={0.28} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <mesh position={[0, c(1.7), 0]}><cylinderGeometry args={[c(1.62), c(1.8), c(3.2), 32]} /><meshStandardMaterial color={COLOUR[liquidId]} transparent opacity={0.75} roughness={0.15} /></mesh>
      <mesh position={[0, c(6), 0]}><cylinderGeometry args={[c(0.8), c(0.8), c(1.6), 24]} /><meshStandardMaterial color="#1f2937" roughness={0.6} /></mesh>
      <mesh position={[0, c(7.4), 0]}><sphereGeometry args={[c(0.75), 20, 14]} /><meshStandardMaterial color="#111827" roughness={0.75} /></mesh>
    </group>
  );
}

function NeedleBench({ useStore }) {
  const lensOn = useStore((s) => s.lensOn); const id = useStore((s) => s.lensId); const down = useStore((s) => s.down); const V = useStore((s) => s.V); const liquidId = useStore((s) => s.liquidId);
  const L = LENSES[id]; const lift = liftOf(L, down, V);
  return (
    <>
      <MirrorBlock />
      {lensOn ? <Lens id={id} down={down} lift={lift} position={[0, c(POLE_Y), 0]} /> : (
        <group position={[c(6), c(0.35), c(9)]}>
          <mesh position={[0, -c(0.2), 0]}><boxGeometry args={[c(8), c(0.3), c(8)]} /><meshStandardMaterial color="#3a4660" roughness={0.95} /></mesh>
          <Lens id={id} down={down} position={[0, 0, 0]} />
        </group>
      )}
      <Liquid useStore={useStore} />
      <Bottle liquidId={liquidId} />
      <StandUnit useStore={useStore} />
      <Ghost useStore={useStore} />
      <Ghost useStore={useStore} which="second" tint="#f0abfc" />
      <Rays useStore={useStore} />
    </>
  );
}

export function LiquidLensBench() {
  const station = useLiquidLens((s) => s.station);
  return (
    <>
      <Studio benchRadius={4.4} shadowScale={9} benchColour="#161e33" />
      {station === 'sphero' ? <group position={[-0.5, 0.25, 0]} scale={0.6}><SpherometerScene useStore={useLiquidLens} studio={false} /></group> : <NeedleBench useStore={useLiquidLens} />}
    </>
  );
}

export default LiquidLensBench;
