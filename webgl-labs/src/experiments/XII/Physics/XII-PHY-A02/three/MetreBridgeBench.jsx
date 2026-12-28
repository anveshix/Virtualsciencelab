/** The bench of XII-PHY-A02: the circuit kit's parts and leads, and a screw gauge lying on the table between the bridge and the wire's board. */
import { CircuitScene } from '../../../../../shared/circuit/CircuitScene.jsx';
import { ScrewGauge3D } from '../../../../../shared/circuit/ScrewGauge3D.jsx';
import { useMetreBridge } from '../engine/useMetreBridge.js';
import { DEFS } from '../engine/metrebridge.js';

export function MetreBridgeBench() {
  return (
    <CircuitScene useStore={useMetreBridge} defs={DEFS}>
      <ScrewGauge3D useStore={useMetreBridge} position={[-0.25, 0.09, 0.12]} ry={0.1} />
    </CircuitScene>
  );
}

export default MetreBridgeBench;
