/** The bench of XII-PHY-ACT-A3: the mains board, two meters, the fuse, the live and neutral bars, three switches, three lamps and a heater. */
import { CircuitScene } from '../../../../../shared/circuit/CircuitScene.jsx';
import { useHousehold } from '../engine/useHousehold.js';
import { DEFS } from '../engine/house.js';

export function HouseBench() {
  return <CircuitScene useStore={useHousehold} defs={DEFS} table={[6.0, 6.2]} />;
}

export default HouseBench;
