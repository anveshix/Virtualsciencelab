/**
 * The store of XII-PHY-A03: the circuit kit's bench with the bridge kit's actions (jockey, box, galvanometer, balance rows). What the student writes above a row — coil A, coil B,
 * series, parallel — is theirs; what the leads on the bench really make is found beside it. Nothing is worked out for the student: `analysis` is what their notebook comes to.
 */
import { createCircuitBench } from '../../../../../shared/circuit/createCircuitBench.js';
import { LEAD_R, boxR } from '../../../../../shared/circuit/parts.js';
import { bridgeFresh, bridgeActions, BOX, BR } from '../../../../../shared/bridge/bridgeKit.js';
import { DEFS, CFG, PAIRS, LABELS, EMPTY_ANALYSIS, analyse, arrangementOf } from './combination.js';

const NOTEBOOK = ['rows', 'zeroRows'];
const par = (a, b) => (a * b) / (a + b);

export const BENCH = createCircuitBench({
  code: CFG.code, seed: 0x5ee0a033, defs: DEFS, speed: 4, keep: NOTEBOOK,
  fresh: () => ({ ...bridgeFresh(), label: 'A', pair: 0, analysis: EMPTY_ANALYSIS }),
  extend: (api) => {
    const { set, get, commit, say } = api;
    const renew = () => set((s) => ({ analysis: analyse({ rows: s.rows, zeroRows: s.zeroRows }, s.pair) }));
    return {
      ...bridgeActions(api, {
        renew,
        unknown: (s) => {
          const { arr, gap } = arrangementOf(s.leads);
          return {
            label: s.label, gap, none: 'no coil, or no pair of coils the sheet names, stands across a gap',
            note: arr && arr !== s.label ? `written as ${s.label}, but the leads make ${arr}` : '', extra: { arr, pair: s.pair, set: PAIRS[s.pair].label },
          };
        },
        truthOf: (s) => ({ R: boxR(BOX, s.p.box.plugs), arr: arrangementOf(s.leads).arr }),
      }),
      renew,
      /** What the next row is written under. */
      setLabel: (v) => { if (LABELS.includes(v)) set((s) => ({ label: v, acts: s.acts + 1 })); },
      /** Fit another pair of coils (plug out). The rows already written stay, under their pair; the analysis takes the pair on the bench. */
      setPair: (k) => {
        const s = get(); const P = PAIRS[Number(k)]; if (!P || s.pair === Number(k)) return;
        if (s.p.key.closed) return say({ key: 'key-first', tone: 'warn', title: 'Take the plug out first', detail: 'Change the coils only with the key open.' });
        commit({ p: { ...s.p, ca: { ...s.p.ca, R: P.A }, cb: { ...s.p.cb, R: P.B } }, pair: Number(k) });
        return renew();
      },
      /** What the bench really is. Never shown until `reveal`; the verifier and the results panel read it. */
      truth: () => {
        const s = get(); const A = s.p.ca.R; const B = s.p.cb.R; const lead = 2 * LEAD_R; const br = s.p.br;
        return {
          A, B, series: A + B, parallel: par(A, B), leads: lead, seriesGap: A + B + 3 * LEAD_R, parallelGap: par(A + lead, B + lead), aGap: A + lead, bGap: B + lead,
          endL: BR.endL, endR: BR.endR, Rw: BR.Rw, scaleZero: BR.scaleZero, scars: br.scars.length, Tbridge: br.T, boxErr: BOX.dirty,
        };
      },
      clearNotebook: () => { set((s) => ({ rows: [], zeroRows: [], revealed: false, acts: s.acts + 1, message: null })); renew(); },
    };
  },
});

export const useCombination = BENCH.useStore;
export const machine = BENCH.machine;

/* A fresh bench puts the first pair of coils back; the notebook stays, so what it comes to is worked out again for that pair. */
useCombination.subscribe((s, prev) => { if (s.bench !== prev.bench) s.renew(); });
