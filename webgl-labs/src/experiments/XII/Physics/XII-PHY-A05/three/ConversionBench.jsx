/** The bench of XII-PHY-A05: the circuit kit's parts and leads — a cell, a key, a protective resistor, a rheostat, two standard meters, a galvanometer, a decade box and a shunt board. */
import { CircuitScene } from '../../../../../shared/circuit/CircuitScene.jsx';
import { useConversion } from '../engine/useConversion.js';
import { DEFS } from '../engine/conversion.js';

export function ConversionBench() {
  return <CircuitScene useStore={useConversion} defs={DEFS} />;
}

export default ConversionBench;
