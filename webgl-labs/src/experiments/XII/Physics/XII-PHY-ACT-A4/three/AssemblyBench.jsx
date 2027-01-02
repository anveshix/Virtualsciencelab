/** The bench of XII-PHY-ACT-A4: the circuit kit's parts and leads — a battery, a plug key, a rheostat, an ammeter, a voltmeter and a resistor. */
import { CircuitScene } from '../../../../../shared/circuit/CircuitScene.jsx';
import { useAssembly } from '../engine/useAssembly.js';
import { DEFS } from '../engine/assembly.js';

export function AssemblyBench() {
  return <CircuitScene useStore={useAssembly} defs={DEFS} />;
}

export default AssemblyBench;
