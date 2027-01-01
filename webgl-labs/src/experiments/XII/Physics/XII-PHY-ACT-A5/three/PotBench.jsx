/** The bench of XII-PHY-ACT-A5: a battery, a plug key, a rheostat, an ammeter, a voltmeter and a metre of wire on a board with its jockey. */
import { CircuitScene } from '../../../../../shared/circuit/CircuitScene.jsx';
import { usePotential } from '../engine/usePotential.js';
import { DEFS } from '../engine/potential.js';

export function PotBench() {
  return <CircuitScene useStore={usePotential} defs={DEFS} />;
}

export default PotBench;
