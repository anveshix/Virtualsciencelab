/** The bench of XII-PHY-ACT-A6: the circuit kit's parts, with whichever board has been put on it already wired. */
import { CircuitScene } from '../../../../../shared/circuit/CircuitScene.jsx';
import { useFaults } from '../engine/useFaults.js';
import { DEFS } from '../engine/faults.js';

export function FaultBench() {
  return <CircuitScene useStore={useFaults} defs={DEFS} />;
}

export default FaultBench;
