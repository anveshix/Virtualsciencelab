/** The bench of XII-PHY-A01: the circuit kit's parts and leads, and a screw gauge lying on the table in front of the board. */
import { CircuitScene } from '../../../../../shared/circuit/CircuitScene.jsx';
import { ScrewGauge3D } from '../../../../../shared/circuit/ScrewGauge3D.jsx';
import { useResistivity } from '../engine/useResistivity.js';
import { DEFS } from '../engine/resistivity.js';

export function ResistivityBench() {
  return (
    <CircuitScene useStore={useResistivity} defs={DEFS}>
      <ScrewGauge3D useStore={useResistivity} />
    </CircuitScene>
  );
}

export default ResistivityBench;
