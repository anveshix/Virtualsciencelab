/** The XI-PHY-A08 scene: the pendulum, the tray of bobs and the electronic balance. */
import { PendulumScene } from '../../../../../shared/pendulum/PendulumScene.jsx';
import { BobShelf, BalanceProp } from '../../../../../shared/pendulum/BenchProps.jsx';
import { usePendulumMass } from '../engine/usePendulumMass.js';
import { BOBS_ON_SHELF } from '../engine/pendulumMass.js';

export function MassBench() {
  return (
    <PendulumScene useStore={usePendulumMass}>
      <BobShelf useStore={usePendulumMass} bobs={BOBS_ON_SHELF} />
      <BalanceProp useStore={usePendulumMass} />
    </PendulumScene>
  );
}

export default MassBench;
