/** The bench of XII-PHY-ACT-A1: two supplies, a plug key, a rheostat, the coil on its board with its core, and two moving-iron meters. */
import { CircuitScene } from '../../../../../shared/circuit/CircuitScene.jsx';
import { useInductor } from '../engine/useInductor.js';
import { DEFS } from '../engine/coilbench.js';

export function CoilBench() {
  return <CircuitScene useStore={useInductor} defs={DEFS} />;
}

export default CoilBench;
