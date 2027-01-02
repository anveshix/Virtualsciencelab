/** The store of the LDR bench: the carriage, the lamp and its switch, the room, the cell (its lagging response and its temperature), the meter, and the notebook. */
import { createStation, parallaxOf } from '../../../../../shared/station/createStation.js';
import { DMM_MACHINES, dmmActions, dmmFresh, dmmHidden, dmmStep, shownValue } from '../../../../../shared/dmm/bench.js';
import { RANGE_NAMES } from '../../../../../shared/dmm/meter.js';
import { BULBS, CELLS, DISTANCE, PARALLAX, REFS, ROOMS, analyse, cellTarget, drawBench, judgeRow, offsetOf, pointerAt, restingState, stepBench } from './ldr.js';

const LAMP = { initial: 'off', states: { off: { on: { SWITCH_ON: 'on' } }, on: { on: { SWITCH_OFF: 'off' } } } };
const START = { cell: 'gl5528', bulb: 'lamp40', room: 'lit', ref: 'front', pos: 0.3, aim: 0.3 };
/** What the cell is put to: a resistor across the meter's leads. */
export const atOf = (s) => ({ test: { kind: 'res', R: s.Rcell }, connection: 'parallel' });

export const station = createStation({
  code: 'XII-PHY-ACT-B3', seed: 0xb3b3, speed: 1, minRows: 1, machines: { ...DMM_MACHINES, lamp: LAMP },
  hidden: (rnd, g) => ({ ...dmmHidden(rnd, g), ...drawBench(rnd, g) }),
  fresh: (h) => ({ ...dmmFresh(), ...START, fil: 0, mains: 0, ...restingState(h, { ...START, fil: 0, mains: 0 }), trace: [] }),
  step: (s, dt, api) => {
    const mine = stepBench(s, dt, api);
    const meter = dmmStep({ ...s, ...mine }, dt, api, atOf);
    if ('shown' in meter && s.probes === 'touching' && s.func === 'ohm') meter.trace = [...s.trace, shownValue(meter.shown)].slice(-12);
    return { ...mine, ...meter };
  },
  analyse,
  read: (s) => {
    if (s.func === 'off' || s.probes !== 'touching') return { refuse: ['not-on', 'The meter is not on the cell', 'Set it to an ohms range and clip it on the cell first.'] };
    if (s.func !== 'ohm') return { refuse: ['wrong-function', 'Read the cell on an ohms range', 'A light-dependent resistor is a resistor. The meter is not set to Ω.'] };
    if (s.lamp !== 'on') return { refuse: ['lamp-off', 'The lamp is off', 'With the lamp off the cell only sees the room: good to know, but it is not a point of the graph. Switch the lamp on.'] };
    if (Math.abs(s.aim - s.pos) > 1e-4) return { refuse: ['moving', 'The lamp is still sliding', 'Wait for the carriage to stop before you read the rule or the meter.'] };
    if (s.shown.overload) return { refuse: ['overload', 'OL: the range is too low', 'The resistance is above the top of this range. Turn the dial to a higher range.'] };
    const R = shownValue(s.shown); const d = Math.round((pointerAt(s) + parallaxOf(s.eye, PARALLAX)) * 10) / 10;
    const row = {
      n: s.rows.length + 1, cell: s.cell, bulb: s.bulb, room: s.room, ref: s.ref, range: s.range, rangeLabel: RANGE_NAMES.ohm[s.range],
      setup: `${CELLS[s.cell].label} · ${BULBS[s.bulb].label} · ${ROOMS[s.room].label} · ${s.ref === 'centre' ? 'bulb centre' : 'bulb front'}`,
      d, R, RText: `${s.shown.text} ${s.shown.unit}`, logD: Math.log10(d).toFixed(3), logR: Math.log10(R).toFixed(3),
    };
    row.truth = judgeRow(s, row);
    return { row, note: `d = ${d.toFixed(1)} cm, R = ${row.RText}.` };
  },
  extend: (api) => {
    const { get, set, act, say, fsm } = api; const dmm = dmmActions(api, atOf);
    /** A new cell out of its box: it has been sitting in the room light, and is at room temperature. */
    const reseat = (patch) => { const n = { ...get(), ...patch }; set({ ...patch, ...restingState(n.hidden, n), trace: [] }); };
    return {
      ...dmm,
      setDistance: (cm) => act({ aim: Math.min(DISTANCE.max, Math.max(DISTANCE.min, Math.round(cm / DISTANCE.step) * DISTANCE.step)) / 100 }),
      setCell: (cell) => { if (cell === get().cell) { act(); return; } act(); reseat({ cell }); },
      setBulb: (bulb) => {
        if (bulb === get().bulb) { act(); return; }
        if (get().lamp === 'on') { act(); say('hot', 'warn', 'Switch the lamp off first', 'The holder is live and the glass is hot: a bulb is changed with the lamp off.'); return; }
        act({ bulb });
      },
      setRoom: (room) => act({ room }),
      setRef: (ref) => act({ ref }),
      switchLamp: () => { fsm.lamp.send(get().lamp === 'on' ? 'SWITCH_OFF' : 'SWITCH_ON'); act(); },
    };
  },
});
export const useLab = station.useStore;
export { cellTarget, offsetOf, REFS };
