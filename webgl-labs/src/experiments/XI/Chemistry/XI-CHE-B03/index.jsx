/**
 * XI-CHE-B03 · Crystallisation of an impure sample.
 * Canvas underneath, DOM on top, one source of truth beneath both.
 */
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { exposeForProbe } from '../../../../shared/probe.js';
import { BenchStage } from '../../../../shared/ui/BenchStage.jsx';
import { FitView } from '../../../../shared/three/FitView.jsx';
import { Realism } from '../../../../shared/three/Realism.jsx';
import { Backdrop } from '../../../../shared/three/Backdrop.jsx';
import { useCrystallisationEngine } from './engine/useCrystallisationEngine.js';
import { CrystallisationSimulation } from './three/CrystallisationSimulation.jsx';
import { CrystallisationHUD } from './ui/CrystallisationHUD.jsx';

/* Opt-in only: /?probe=1#/XI-CHE-B03 */
exposeForProbe('XI-CHE-B03', useCrystallisationEngine);

export default function CrystallisationLab() {
  return (
    <BenchStage
      title="Purification by crystallisation"
      glow="radial-gradient(circle at 50% 32%,rgba(56,189,248,0.09),transparent 62%)"
      hud={<CrystallisationHUD />}
      view={(
      <Canvas
        shadows dpr={[1, 2]}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.toneMapping = ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
          gl.outputColorSpace = SRGBColorSpace;
          if ('transmissionResolutionScale' in gl) gl.transmissionResolutionScale = 0.5;
        }}
      >
        <Backdrop base="#070b14" />
        <fog attach="fog" args={['#070b14', 3, 9]} />
        <PerspectiveCamera makeDefault position={[0.17, 0.36, 1.6]} fov={36} near={0.02} far={30} />
        <OrbitControls
          makeDefault enablePan
          minDistance={0.25} maxDistance={4}
          minPolarAngle={0.2} maxPolarAngle={Math.PI / 2.05}
          target={[0, 0.02, 0]} enableDamping dampingFactor={0.08}
        />
        <CrystallisationSimulation />
        <FitView />
        <Realism />
      </Canvas>
      )}
    />
  );
}
