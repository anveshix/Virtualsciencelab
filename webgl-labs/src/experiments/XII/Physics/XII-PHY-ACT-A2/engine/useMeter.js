/** The store of the multimeter bench: the dial and sockets, the probes and the fuse as machines, the test point, the way the meter is put to it, and the notebook. */
import { createStation } from '../../../../../shared/station/createStation.js';
import { DMM_MACHINES, dmmActions, dmmFresh, dmmHidden, dmmReading, dmmStep } from '../../../../../shared/dmm/bench.js';
import { FUNC_NAMES, RANGE_NAMES } from '../../../../../shared/dmm/meter.js';
import { analyse, atOf, drawPoints, judgeRow, labelOf } from './points.js';

export const CONNECTIONS = { parallel: 'Across it', series: 'In line' };

export const station = createStation({
  code: 'XII-PHY-ACT-A2', seed: 0xa2a2, speed: 1, minRows: 1, machines: DMM_MACHINES,
  hidden: (rnd, g) => ({ ...dmmHidden(rnd, g), ...drawPoints(rnd) }),
  fresh: () => ({ ...dmmFresh(), target: 'resistor', connection: 'parallel' }),
  step: (s, dt, api) => dmmStep(s, dt, api, atOf),
  analyse,
  read: (s) => {
    if (s.func === 'off') return { refuse: ['off', 'The meter is off', 'Turn the dial to a function first.'] };
    if (s.probes !== 'touching') return { refuse: ['apart', 'The probes are not on anything', 'Touch them to the test point, then read the display.'] };
    const sh = s.shown; const out = dmmReading(s, atOf);
    const row = {
      n: s.rows.length + 1, target: s.target, targetLabel: labelOf(s.target), func: s.func, funcLabel: FUNC_NAMES[s.func], range: s.range, rangeLabel: RANGE_NAMES[s.func][Math.min(s.range, RANGE_NAMES[s.func].length - 1)],
      jack: s.jack, connection: s.connection, connLabel: CONNECTIONS[s.connection], text: sh.text, unit: sh.unit, reading: sh.overload ? 'OL' : `${sh.text} ${sh.unit}${sh.beep ? ' · buzzer' : ''}`, overload: sh.overload, beep: sh.beep, live: out.live, fuse: s.fuse,
    };
    row.truth = judgeRow(s.hidden, row);
    return { row, note: sh.overload ? 'OL is not a value: it means the range is too low.' : '' };
  },
  extend: (api) => {
    const { get } = api; const dmm = dmmActions(api, atOf);
    return {
      ...dmm,
      setTarget: (target) => { get().dmmCommit({ target, since: 0 }); },
      setConnection: (connection) => { get().dmmCommit({ connection }); },
    };
  },
});
export const useLab = station.useStore;
