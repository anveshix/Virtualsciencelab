/** The ceiling beam, the reference and experimental wires with their frames and weights, the spirit level across them and the micrometer screw. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../../../../../shared/three/Studio.jsx';
import { Box, Cyl, Rope, WeightStack } from '../../../../../shared/station/bench3d.jsx';
import { useSearle } from '../engine/useSearle.js';
import { CFG, WIRES, bubble } from '../engine/searle.js';

const TOP = 2.2; const FRAME = 0.86; const XR = -0.28; const XE = 0.28; const SAG = 0.012;          // world units per mm of extension

function Frame({ x }) {
  return (
    <group position={[x, 0, 0]}>
      <Box size={[0.24, 0.05, 0.1]} position={[0, 0.17, 0]} colour="#64748b" metal={0.8} rough={0.3} />
      <Box size={[0.24, 0.05, 0.1]} position={[0, -0.17, 0]} colour="#64748b" metal={0.8} rough={0.3} />
      <Box size={[0.03, 0.34, 0.08]} position={[-0.11, 0, 0]} colour="#64748b" metal={0.8} rough={0.3} />
      <Box size={[0.03, 0.34, 0.08]} position={[0.11, 0, 0]} colour="#64748b" metal={0.8} rough={0.3} />
    </group>
  );
}

export function SearleBench() {
  const exp = useRef(); const bub = useRef(); const thimble = useRef(); const level = useRef(); const load = useRef();
  const material = useSearle((s) => s.material); const snapped = useSearle((s) => s.wire === 'snapped');
  useFrame(() => {
    const s = useSearle.getState();
    const y = snapped ? 0.2 : FRAME - s.ext * SAG;
    exp.current.position.y = y; load.current.position.y = snapped ? 0.02 : y - 0.2;
    level.current.rotation.z = -Math.max(-0.08, Math.min(0.08, bubble(s) * 0.006));
    bub.current.position.x = bubble(s) * 0.009;
    thimble.current.rotation.y = (s.screw / 0.5) * Math.PI * 2;
  });
  return (
    <>
      <Studio benchRadius={2.4} />
      <Box size={[1.3, 0.12, 0.3]} position={[0, TOP + 0.06, -0.05]} colour="#475569" metal={0.6} />
      <Box size={[0.08, TOP, 0.12]} position={[-0.72, TOP / 2, -0.12]} colour="#334155" />
      <Box size={[0.08, TOP, 0.12]} position={[0.72, TOP / 2, -0.12]} colour="#334155" />
      <Rope points={() => [[XR, TOP, 0], [XR, FRAME + 0.17, 0]]} radius={0.004} colour="#aeb6c3" />
      {snapped ? <Rope points={() => [[XE, TOP, 0], [XE + 0.06, TOP - 0.45, 0.02]]} radius={0.004} colour={WIRES[material].colour} />
        : <Rope points={() => [[XE, TOP, 0], [XE, FRAME + 0.17 - useSearle.getState().ext * SAG, 0]]} radius={0.004} colour={WIRES[material].colour} />}
      <group position={[0, FRAME, 0]}><Frame x={XR} /></group>
      <group ref={exp} position={[0, FRAME, 0]}><Frame x={XE} /></group>
      <group ref={level} position={[0, FRAME + 0.23, 0.02]}>
        <mesh rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.035, 0.46, 8, 16]} /><meshPhysicalMaterial color="#86efac" transparent opacity={0.45} roughness={0.05} depthWrite={false} /></mesh>
        <mesh ref={bub} position={[0, 0.008, 0.02]} scale={[1.8, 1, 1]}><sphereGeometry args={[0.022, 16, 12]} /><meshStandardMaterial color="#ecfdf5" /></mesh>
        <Box size={[0.006, 0.09, 0.08]} position={[-0.05, 0, 0.01]} colour="#fbbf24" />
        <Box size={[0.006, 0.09, 0.08]} position={[0.05, 0, 0.01]} colour="#fbbf24" />
      </group>
      <group ref={thimble} position={[XE - 0.04, FRAME - 0.02, 0.05]}>
        <Cyl r={0.045} h={0.08} colour="#cbd5e1" metal={0.95} rough={0.25} />
        <Box size={[0.008, 0.08, 0.008]} position={[0, 0, 0.046]} colour="#111827" />
      </group>
      <Cyl r={0.012} h={0.26} position={[XE - 0.04, FRAME + 0.08, 0.05]} colour="#e5e7eb" metal={0.95} />
      <WeightStack count={() => 2} max={2} r={0.085} disc={0.03} position={[XR, FRAME - 0.2, 0]} />
      <group ref={load} position={[0, FRAME - 0.2, 0]}><WeightStack count={() => Math.round((useSearle.getState().load + CFG.dead) * 2)} max={14} r={0.085} disc={0.03} position={[XE, 0, 0]} /></group>
      <Box size={[0.5, 0.06, 0.4]} position={[XE, 0.03, 0]} colour="#a8794a" rough={1} />
    </>
  );
}
export default SearleBench;
