/**
 * XI-CHE-B02 · Determination of the boiling point of an organic compound.
 * Siwoloboff's method. Canvas underneath, DOM on top.
 */
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { exposeForProbe } from '../../../../shared/probe.js';
import { BenchStage } from '../../../../shared/ui/BenchStage.jsx';
import { FitView } from '../../../../shared/three/FitView.jsx';
import { Realism } from '../../../../shared/three/Realism.jsx';
import { Backdrop } from '../../../../shared/three/Backdrop.jsx';
import { useBoilingPointEngine } from './engine/useBoilingPointEngine.js';
import { SiwoloboffSimulation } from './three/SiwoloboffSimulation.jsx';
import { BoilingPointHUD } from './ui/BoilingPointHUD.jsx';

/* Opt-in only: /?probe=1#/XI-CHE-B02 */
exposeForProbe('XI-CHE-B02', useBoilingPointEngine);

export default function BoilingPointLab() {
  return (
    <BenchStage
      title="Boiling point of a volatile liquid"
      glow="radial-gradient(circle at 50% 30%,rgba(56,189,248,0.08),transparent 62%)"
      hud={<BoilingPointHUD />}
      view={(
      <Canvas
        shadows dpr={[1, 2]}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.toneMapping = ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
          gl.outputColorSpace = SRGBColorSpace;
        }}
      >
        <Backdrop base="#070b14" />
        <fog attach="fog" args={['#070b14', 5, 16]} />
        <PerspectiveCamera makeDefault position={[0.16, 0.18, 2.6]} fov={34} near={0.05} far={50} />
        <OrbitControls
          makeDefault enablePan
          minDistance={0.4} maxDistance={7}
          minPolarAngle={0.25} maxPolarAngle={Math.PI / 1.95}
          target={[-0.14, -0.22, 0]} enableDamping dampingFactor={0.08}
        />
        <SiwoloboffSimulation />
        <FitView />
        <Realism />
      </Canvas>
      )}
    />
  );
}
