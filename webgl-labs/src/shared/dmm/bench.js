/**
 * dmm/bench.js — what a station bench needs to carry a multimeter: the two lifecycles (the probes on the test point or apart; the fuse whole or blown), the dial and
 * the red lead's socket, a display that is re-sampled every few tenths of a second, and the controls. A lab says what the probes touch (`at(state)` → { test, connection })
 * and gets the rest. Pure but for the actions, which take the store's api.
 */
import { FUNC_NAMES, RANGES, RANGE_NAMES, SAMPLE, drawCal, measure, topRange } from './meter.js';

export const DMM_MACHINES = {
  probes: { initial: 'apart', states: { apart: { on: { TOUCH: 'touching' } }, touching: { on: { LIFT: 'apart' } } } },
  fuse: { initial: 'intact', states: { intact: { on: { BLOW: 'blown' } }, blown: { on: { REPLACE: 'intact' } } } },
};
const DARK = Object.freeze({ text: '', unit: '', func: 'off', range: 0, beep: false, overload: false, live: false, breaks: false, off: true });
export const dmmHidden = (rnd, g) => ({ cal: drawCal(rnd, g) });
export const dmmFresh = () => ({ func: 'off', range: 0, jack: 'VΩ', noise: 0, clock: 0, since: 0, shown: DARK, blows: 0 });

/** The display as a number in the base unit (OL is beyond every range). */
const UNIT = { 'Ω': 1, 'kΩ': 1e3, 'MΩ': 1e6, V: 1, mV: 1e-3, A: 1, mA: 1e-3 };
export const shownValue = (sh) => (sh.overload ? Infinity : parseFloat(sh.text) * (UNIT[sh.unit] ?? 1));

const viewOf = (out, s) => ({ text: out.text, unit: out.unit, func: s.func, range: s.range, beep: out.beep, overload: out.overload, live: out.live, breaks: out.breaks, off: out.off });
const same = (a, b) => Object.keys(a).every((k) => a[k] === b[k]);

/** What the meter shows of the test point the probes are on (or of the air, when they are apart). */
export function dmmReading(s, at) {
  const { test, connection } = s.probes === 'touching' ? at(s) : { test: { kind: 'open' }, connection: 'parallel' };
  return measure({ func: s.func, range: s.range, jack: s.jack, cal: s.hidden.cal, noise: s.noise, blown: s.fuse === 'blown' }, test, connection);
}

/** One step of bench time: the clock of the probes' contact, and a new sample of the display every SAMPLE seconds. */
export function dmmStep(s, dt, api, at) {
  const since = s.probes === 'touching' ? s.since + dt : 0; const clock = s.clock + dt;
  if (clock < SAMPLE) return { since, clock };
  const noise = api.g(); const out = dmmReading({ ...s, since, noise }, at); const shown = viewOf(out, s);
  return { since, clock: clock - SAMPLE, noise, shown: same(shown, s.shown) ? s.shown : shown };
}

/** `lag`: when the probes touch, the display stays as it was until the next sample, as on a real meter: a reading that is over in less than a sample is never seen. */
export function dmmActions(api, at, { lag = false } = {}) {
  const { get, fsm, act, say } = api;
  /** Re-read the meter after a change; if the change put the meter's current path across a supply, the fuse goes. */
  const commit = (patch = {}) => {
    let s = { ...get(), ...patch }; let out = dmmReading(s, at); let blew = false;
    if (out.blow && get().fuse !== 'blown' && fsm.fuse.send('BLOW')) { blew = true; s = { ...s, fuse: 'blown' }; out = dmmReading(s, at); }
    const shown = viewOf(out, s);
    act({ ...patch, shown: same(shown, get().shown) ? get().shown : shown, ...(blew ? { blows: get().blows + 1 } : {}) });
    if (blew) say('blown', 'bad', 'The meter’s fuse has blown', 'The current socket is a short length of wire to the supply. It belongs in line with the load, never across a supply, and never with the dial on anything but A∼. The current ranges read nothing until a new fuse is fitted.');
    return out;
  };
  return {
    setFunc: (func) => { commit({ func, range: topRange(func) }); },
    setRange: (range) => { commit({ range }); },
    setJack: (jack) => { commit({ jack }); },
    touch: () => { if (fsm.probes.send('TOUCH')) { if (lag) act({ since: 0, clock: 0 }); else commit({ since: 0, clock: 0 }); } else act(); },
    lift: () => { if (fsm.probes.send('LIFT')) commit({ since: 0 }); else act(); },
    replaceFuse: () => { if (fsm.fuse.send('REPLACE')) { commit(); say('fuse', 'ok', 'A new fuse is in', 'The current ranges work again.'); } else act(); },
    /** Re-read the meter after a change of the lab's own (the test point, the way it is connected). */
    dmmCommit: commit,
  };
}

export const dmmControls = () => [
  { id: 'func', type: 'segmented', label: 'Dial · function', get: (s) => s.func, set: 'setFunc', options: Object.entries(FUNC_NAMES).map(([value, label]) => ({ value, label: value === 'cont' ? 'Cont.' : label, ...(value === 'cont' ? { hint: 'Continuity: the buzzer' } : {}) })) },
  {
    id: 'range', type: 'segmented', label: 'Dial · range', get: (s) => s.range, set: 'setRange', when: (s) => (RANGES[s.func]?.length ?? 0) > 1,
    options: (s) => (RANGES[s.func] ?? []).map((_, k) => ({ value: k, label: RANGE_NAMES[s.func][k] })), optionsKey: (s) => s.func,
  },
  { id: 'jack', type: 'segmented', label: 'Red lead in the', get: (s) => s.jack, set: 'setJack', options: [{ value: 'VΩ', label: 'VΩ socket' }, { value: 'A', label: 'A socket' }] },
];
export const dmmProbeActions = (touchLabel = 'Touch the probes to it') => ({
  id: 'probe-acts', type: 'actions', items: [
    { id: 'touch', label: touchLabel, run: 'touch', tone: 'primary', when: (s) => s.probes === 'apart' },
    { id: 'lift', label: 'Lift the probes', run: 'lift', tone: 'ghost', when: (s) => s.probes === 'touching' },
    { id: 'replace-fuse', label: 'Fit a new fuse', run: 'replaceFuse', tone: 'warn', when: (s) => s.fuse === 'blown' },
  ],
});
