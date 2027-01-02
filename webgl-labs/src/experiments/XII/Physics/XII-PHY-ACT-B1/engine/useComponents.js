/** The store of the component-identification bench: the meter, the part on the jig and which way round, the charge each capacitor holds, the history of the display since the clips went on, and the notebook. */
import { createStation } from '../../../../../shared/station/createStation.js';
import { DMM_MACHINES, dmmActions, dmmFresh, dmmHidden, dmmStep } from '../../../../../shared/dmm/bench.js';
import { FUNC_NAMES, RANGE_NAMES, capVoltage } from '../../../../../shared/dmm/meter.js';
import { KINDS, KIND_SHORT, LABEL, SLOTS, analyse, atOf, describe, drawSpecimens, judgeRow, kicked, valueOf } from './specimens.js';

const blankReads = () => ({ forward: null, reverse: null });
const noCharge = () => Object.fromEntries(SLOTS.map((id) => [id, 0]));

export const station = createStation({
  code: 'XII-PHY-ACT-B1', seed: 0xb1b1, speed: 1, minRows: 1, machines: DMM_MACHINES,
  hidden: (rnd, g) => ({ ...dmmHidden(rnd, g), ...drawSpecimens(rnd) }),
  fresh: () => ({ ...dmmFresh(), spec: 's1', polarity: 'forward', fingers: false, reads: blankReads(), claim: null, charge: noCharge(), contact: { vc0: 0 }, trace: [] }),
  step: (s, dt, api) => {
    const p = dmmStep(s, dt, api, atOf);
    if ('noise' in p && s.probes === 'touching') p.trace = [...s.trace, valueOf(p.shown ?? s.shown)].slice(-16);
    return p;
  },
  analyse,
  read: (s) => {
    const { forward: f, reverse: b } = s.reads;
    if (!f || !b) return { refuse: ['both-ways', 'Test it both ways round first', `${!f ? 'Way 1' : 'Way 2'} is not noted yet: a reading one way cannot tell a junction from a resistor.`] };
    if (!s.claim) return { refuse: ['no-id', 'Say what it is first', 'Resistor, diode, LED or capacitor: decide from both readings, not from the look of it.'] };
    const row = { n: s.rows.length + 1, spec: s.spec, specLabel: LABEL[s.spec], f, b, way1: describe(f), way2: describe(b), kick: f.kick || b.kick ? 'yes' : 'no', identification: s.claim, idLabel: KIND_SHORT[s.claim] };
    row.truth = judgeRow(s.hidden, row);
    return { row, note: `${LABEL[s.spec]}: ${KIND_SHORT[s.claim]}.` };
  },
  extend: (api) => {
    const { get, set, act, say } = api; const dmm = dmmActions(api, atOf, { lag: true }); const blank = { reads: blankReads(), claim: null, trace: [] };
    const lift = () => {
      const s = get(); if (s.probes !== 'touching') { act(); return; }
      if (s.hidden.specs[s.spec].kind === 'capacitor') { const v = capVoltage(s.func, s.range, atOf(s).test); set({ charge: { ...s.charge, [s.spec]: s.polarity === 'forward' ? v : -v } }); }
      dmm.lift();
    };
    const touch = () => {
      const s = get(); if (s.probes === 'touching') { act(); return; }
      const cap = s.hidden.specs[s.spec].kind === 'capacitor'; set({ contact: { vc0: cap ? (s.polarity === 'forward' ? 1 : -1) * s.charge[s.spec] : 0 } });
      dmm.touch(); set({ trace: [] });
    };
    /** Any change made with the clips on is, for a capacitor, a lift and a touch: what it holds goes with it, and the clock of the contact starts again. */
    const rewire = (change) => { const on = get().probes === 'touching'; if (on) lift(); change(); if (on) touch(); };
    return {
      ...dmm, touch, lift,
      setFunc: (func) => rewire(() => dmm.setFunc(func)), setRange: (range) => rewire(() => dmm.setRange(range)), setJack: (jack) => rewire(() => dmm.setJack(jack)),
      setSpec: (spec) => { if (spec === get().spec) { act(); return; } rewire(() => get().dmmCommit({ spec, ...blank })); },
      setPolarity: (polarity) => { if (polarity === get().polarity) { act(); return; } rewire(() => get().dmmCommit({ polarity })); },
      setFingers: (fingers) => rewire(() => get().dmmCommit({ fingers })),
      setIdentification: (claim) => act({ claim }),
      discharge: () => { rewire(() => set({ charge: { ...get().charge, [get().spec]: 0 } })); say('discharged', 'ok', `${LABEL[get().spec]} discharged`, 'Its legs were shorted together: whatever charge it held is gone.'); },
      noteIt: () => {
        const s = get(); const sh = s.shown;
        if (s.func === 'off' || s.probes !== 'touching') { act(); say('not-on', 'warn', s.func === 'off' ? 'The meter is off' : 'The clips are not on the part', 'Set the meter, clip it on, watch the display for a few seconds, and then note it.'); return; }
        if (!s.trace.length) { act(); say('settling', 'warn', 'The display has not settled yet', 'It still shows what it showed before the clips went on. Give it a moment, and watch whether it moves.'); return; }
        const r = { text: sh.text, unit: sh.unit, overload: sh.overload, func: s.func, range: s.range, fingers: s.fingers, kick: kicked(s.trace) };
        const way = s.polarity === 'forward' ? 'Way 1' : 'Way 2';
        act({ reads: { ...s.reads, [s.polarity]: r } }); say('noted', 'ok', `${way} noted`, `${describe(r)} on ${FUNC_NAMES[s.func]} ${RANGE_NAMES[s.func][Math.min(s.range, RANGE_NAMES[s.func].length - 1)]}.`);
      },
    };
  },
});
export const useLab = station.useStore;
export { KINDS };
