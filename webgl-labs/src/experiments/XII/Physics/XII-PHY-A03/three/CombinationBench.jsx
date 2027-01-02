/** The bench of XII-PHY-A03: the circuit kit's parts and leads — a metre bridge, a plug box, a galvanometer, and two coils on their boards. */
import { CircuitScene } from '../../../../../shared/circuit/CircuitScene.jsx';
import { useCombination } from '../engine/useCombination.js';
import { DEFS } from '../engine/combination.js';

export function CombinationBench() {
  return <CircuitScene useStore={useCombination} defs={DEFS} />;
}

export default CombinationBench;
