import { createStation } from '../../../../../shared/station/createStation.js';
import { CFG, LCS, analyse, drawHidden, freshBench, readRow, ruleMarks, worstMark } from './paper.js';

export const station = createStation({
  code: CFG.code, seed: 0x9aa1, hidden: drawHidden, fresh: freshBench, analyse, read: readRow,
  extend: ({ get, act, say, g }) => ({
    setLc: (lc) => act({ lc, marks: null, checked: null }),
    setPoint: (point) => act({ point }),
    ruleScale: () => { const s = get(); act({ marks: ruleMarks(s.lc, s.point, g), checked: null }); say('ruled', 'ok', `Ruled: ${Math.round(CFG.strip / LCS[s.lc])} divisions of ${LCS[s.lc]} cm`, ''); },
    setObject: (object) => act({ object }),
    setStart: (start) => act({ start }),
    setFlat: (flat) => act({ flat, checked: null }),
    check: () => {
      const s = get();
      if (!s.marks) { act(); say('unruled', 'warn', 'There is nothing to check yet', 'Rule the strip first.'); return; }
      const w = worstMark(s); const d = LCS[s.lc];
      act({ checked: w });
      say('checked', w > d / 4 ? 'warn' : 'ok', `Beside the metre rule the worst mark is ${w.toFixed(2)} cm out`, w > d / 4 ? 'That is more than a quarter of a division: rule it again, flat, with a sharp point.' : 'Good enough for this least count.');
    },
  }),
});
export const usePaper = station.useStore;
