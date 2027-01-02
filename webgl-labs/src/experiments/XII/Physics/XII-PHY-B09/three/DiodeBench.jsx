/** The bench of XII-PHY-B09: the circuit kit's parts and leads — a battery eliminator, a key, a rheostat, a box of protective resistance, a diode in its holder, two ammeters and two voltmeters. */
import { CircuitScene } from '../../../../../shared/circuit/CircuitScene.jsx';
import { useDiode } from '../engine/useDiode.js';
import { DEFS } from '../engine/diode.js';

export function DiodeBench() {
  return <CircuitScene useStore={useDiode} defs={DEFS} />;
}

export default DiodeBench;
