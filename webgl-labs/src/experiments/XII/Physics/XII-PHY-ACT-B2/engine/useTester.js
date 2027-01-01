/** The store of the diode-tester bench: the meter, a part on the jig, which way round, fingers on the legs, the two readings noted, and the student's verdict. */
import { createStation } from '../../../../../shared/station/createStation.js';
import { DMM_MACHINES, dmmActions, dmmFresh, dmmHidden, dmmStep } from '../../../../../shared/dmm/bench.js';
import { RANGE_NAMES, FUNC_NAMES } from '../../../../../shared/dmm/meter.js';
import { LABEL, analyse, atOf, describe, drawParts, judgeRow, oneWay } from './parts.js';

const blankReads = () => ({ forward: null, reverse: null });
const blankClaim = () => ({ verdict: null, junction: 'unsaid' });

export const station = createStation({
  code: 'XII-PHY-ACT-B2', seed: 0xb2b2, speed: 1, minRows: 1, machines: DMM_MACHINES,
  hidden: (rnd, g) => ({ ...dmmHidden(rnd, g), ...drawParts(rnd) }),
  fresh: () => ({ ...dmmFresh(), comp: 'd1', polarity: 'forward', fingers: false, reads: blankReads(), claim: blankClaim() }),
  step: (s, dt, api) => dmmStep(s, dt, api, atOf),
  analyse,
  read: (s) => {
    const { forward: f, reverse: b } = s.reads;
    if (!f || !b) return { refuse: ['both-ways', 'Test it both ways round first', `${!f ? 'The forward' : 'The reverse'} reading is not noted yet: one direction cannot tell a junction from a resistor, or a break.`] };
    if (!s.claim.verdict) return { refuse: ['no-verdict', 'Give your verdict first', 'Working, open or short-circuited: say which from the two readings.'] };
    const val = (r) => (r.overload ? null : parseFloat(r.text));
    const row = {
      n: s.rows.length + 1, comp: s.comp, compLabel: LABEL[s.comp], forward: describe(f), reverse: describe(b), fwdFunc: f.func, fwdRange: f.range, revFunc: b.func, revRange: b.range, fwdVal: f.func === 'diode' ? val(f) : null,
      oneWay: oneWay(f, b), verdict: s.claim.verdict, verdictLabel: { good: 'working', open: 'open', short: 'shorted' }[s.claim.verdict], junction: s.claim.junction, junctionLabel: s.claim.junction === 'unsaid' ? '—' : { silicon: 'silicon', germanium: 'germanium', led: 'LED' }[s.claim.junction],
      fingers: f.fingers || b.fingers,
    };
    row.truth = judgeRow(s.hidden, row);
    return { row, note: `${LABEL[s.comp]} recorded.` };
  },
  extend: (api) => {
    const { get, act, say } = api; const dmm = dmmActions(api, atOf); const blank = { reads: blankReads(), claim: blankClaim() };
    return {
      ...dmm,
      setComp: (comp) => { if (comp === get().comp) act(); else get().dmmCommit({ comp, ...blank }); },
      setPolarity: (polarity) => { get().dmmCommit({ polarity }); },
      setFingers: (fingers) => { get().dmmCommit({ fingers }); },
      noteIt: () => {
        const s = get(); const sh = s.shown;
        if (s.func === 'off' || s.probes !== 'touching') { act(); say('not-on', 'warn', s.func === 'off' ? 'The meter is off' : 'The clips are not on the part', 'Set the meter, clip it on, and then note what the display shows.'); return; }
        const r = { text: sh.text, unit: sh.unit, overload: sh.overload, func: s.func, range: s.range, fingers: s.fingers };
        act({ reads: { ...s.reads, [s.polarity]: r } }); say('noted', 'ok', `${s.polarity === 'forward' ? 'Forward' : 'Reverse'} reading noted`, `${describe(r)} on ${FUNC_NAMES[s.func]} ${RANGE_NAMES[s.func][Math.min(s.range, RANGE_NAMES[s.func].length - 1)]}.`);
      },
      setVerdict: (verdict) => act({ claim: { ...get().claim, verdict } }),
      setJunction: (junction) => act({ claim: { ...get().claim, junction } }),
    };
  },
});
export const useLab = station.useStore;
