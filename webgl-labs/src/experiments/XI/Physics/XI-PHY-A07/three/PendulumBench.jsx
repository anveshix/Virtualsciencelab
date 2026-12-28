/** The XI-PHY-A07 scene: the stand, the cork, the thread and the bob — the shared pendulum scene. */
import { PendulumScene } from '../../../../../shared/pendulum/PendulumScene.jsx';
import { usePendulum } from '../engine/usePendulum.js';

export function PendulumBench() {
  return <PendulumScene useStore={usePendulum} />;
}

export default PendulumBench;
