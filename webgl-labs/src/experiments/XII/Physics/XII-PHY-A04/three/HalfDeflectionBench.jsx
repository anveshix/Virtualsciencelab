/** The bench of XII-PHY-A04: the circuit kit's parts and leads — a cell, two plug keys, two decade boxes and a galvanometer. */
import { CircuitScene } from '../../../../../shared/circuit/CircuitScene.jsx';
import { useHalfDeflection } from '../engine/useHalfDeflection.js';
import { DEFS } from '../engine/halfdeflection.js';

export function HalfDeflectionBench() {
  return <CircuitScene useStore={useHalfDeflection} defs={DEFS} />;
}

export default HalfDeflectionBench;
