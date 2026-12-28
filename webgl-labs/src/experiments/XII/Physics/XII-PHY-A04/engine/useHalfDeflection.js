/**
 * The store of XII-PHY-A04: the circuit kit's bench with the galvanometer kit's actions (the two boxes, the keys, the galvanometer and cell on the shelf, the notebook).
 * Nothing is worked out for the student: `analysis` is what their notebook comes to.
 */
import { createCircuitBench } from '../../../../../shared/circuit/createCircuitBench.js';
import { decR, LEAD_R } from '../../../../../shared/circuit/parts.js';
import { galvFresh, galvActions, halfActions, analyseHalf, EMPTY_HALF, GALVS, CELLS, RB, SB } from '../../../../../shared/galv/galvKit.js';
import { DEFS, CFG } from './halfdeflection.js';

const ctxOf = (s) => ({ gal: s.galv, cell: s.cellK, E: CELLS[s.cellK].nominal, bentAt: s.incidents.find((i) => i.key === 'bent-g')?.t ?? null });

export const BENCH = createCircuitBench({
  code: CFG.code, seed: 0x6a1f0004, defs: DEFS, speed: 4, keep: ['rows', 'zeroRows'],
  fresh: () => ({ ...galvFresh(), analysis: EMPTY_HALF }),
  extend: (api) => {
    const { set, get } = api;
    const renew = () => set((s) => ({ analysis: analyseHalf({ rows: s.rows, zeroRows: s.zeroRows }, ctxOf(s)) }));
    return {
      ...galvActions(api, { renew }),
      ...halfActions(api, { renew }),
      renew,
      /** What the bench really is. Never shown until `reveal`; the verifier and the results panel read it. */
      truth: () => {
        const s = get(); const g = s.p.g; const c = CELLS[s.cellK];
        return {
          G: g.Rg, perDiv: g.perDiv, k: g.perDiv / g.gain, E: c.e, nominal: c.nominal, rCell: c.r, zero: g.zero, gain: g.gain, which: GALVS[s.galv].label,
          rbExtra: decR(RB, [0, 0, 0, 0]), sbExtra: decR(SB, [0, 0, 0, 0]),
          /** the S that gives exactly a half at an R: from the circuit's own resistances in series with the box, as the solver has them. */
          halfS: (R) => { const Rs = R + decR(RB, [0, 0, 0, 0]) + c.r + 4 * LEAD_R + 0.02; return (g.Rg * Rs) / (Rs + g.Rg); },
        };
      },
      clearNotebook: () => get().clearRows(),
    };
  },
});

export const useHalfDeflection = BENCH.useStore;
export const machine = BENCH.machine;

/* A fresh bench puts the first galvanometer and cell back, and a burnt or bent needle is news to the notebook: what it comes to is worked out again. */
useHalfDeflection.subscribe((s, prev) => { if (s.bench !== prev.bench || s.incidents !== prev.incidents) s.renew(); });
