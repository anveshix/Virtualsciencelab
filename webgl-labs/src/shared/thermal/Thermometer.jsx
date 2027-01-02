/** The thermometer seen close: its thread against the graduations. */
import { ScaleLens } from '../station/lens.jsx';
import { parallaxOf } from '../station/createStation.js';

export function makeThermometer(leastCount) {
  return function Thermometer({ useStore }) {
    const lc = useStore((s) => leastCount(s));
    const v = useStore((s) => s.reading + parallaxOf(s.eye, leastCount(s)));
    return <ScaleLens value={v} major={5} minor={lc === 0.01 ? 0.1 : lc} span={lc >= 1 ? 16 : lc >= 0.5 ? 8 : 3} unit="°C" title={`Thermometer (least count ${lc} °C)`} probe="thermometer" digits={0} />;
  };
}
