/** The XI-PHY-ACT-A7 scene: the pendulum, and the metre scale laid horizontally below the bob (the strip of paper that other pendulum benches keep on the bench is left off). */
import { PendulumScene } from '../../../../../shared/pendulum/PendulumScene.jsx';
import { AmplitudeScale } from '../../../../../shared/pendulum/BenchProps.jsx';
import { usePendulumDamping } from '../engine/usePendulumDamping.js';

export function DampingBench() {
  return (
    <PendulumScene useStore={usePendulumDamping} paper={false}>
      <AmplitudeScale useStore={usePendulumDamping} />
    </PendulumScene>
  );
}

export default DampingBench;
