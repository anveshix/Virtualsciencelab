/**
 * XI-CHE-B01 · Determination of the melting point of an organic compound.
 * Canvas underneath, DOM on top, one source of truth underneath both.
 */
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { exposeForProbe } from '../../../../shared/probe.js';
import { BenchStage } from '../../../../shared/ui/BenchStage.jsx';
import { FitView } from '../../../../shared/three/FitView.jsx';
import { Realism } from '../../../../shared/three/Realism.jsx';
import { Backdrop } from '../../../../shared/three/Backdrop.jsx';
import { useMeltingPointEngine } from './engine/useMeltingPointEngine.js';
import { ThieleTubeSimulation } from './three/ThieleTubeSimulation.jsx';
import { MeltingPointHUD } from './ui/MeltingPointHUD.jsx';

/* Opt-in only: /?probe=1#/XI-CHE-B01 */
exposeForProbe('XI-CHE-B01', useMeltingPointEngine);

export default function MeltingPointLab() {
  return (
    <BenchStage
      title="Melting point of an organic compound"
      glow="radial-gradient(circle at 50% 30%,rgba(251,191,36,0.08),transparent 62%)"
      hud={<MeltingPointHUD />}
      view={(
      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.toneMapping = ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
          gl.outputColorSpace = SRGBColorSpace;
        }}
      >
        <Backdrop base="#070b14" />
        <fog attach="fog" args={['#070b14', 5, 16]} />
        <PerspectiveCamera makeDefault position={[0.21, 0.2, 3.3]} fov={36} near={0.05} far={50} />
        <OrbitControls
          makeDefault enablePan
          minDistance={0.5} maxDistance={7}
          minPolarAngle={0.25} maxPolarAngle={Math.PI / 1.95}
          target={[-0.14, -0.18, 0]} enableDamping dampingFactor={0.08}
        />
        <ThieleTubeSimulation />
        <FitView />
        <Realism />
      </Canvas>
      )}
    />
  );
}
