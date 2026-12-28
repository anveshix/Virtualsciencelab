/**
 * The store of XII-PHY-A02: the circuit kit's bench with the bridge kit's actions (jockey, box, galvanometer, balance rows) and the wire kit's (screw gauge, board scale).
 * Nothing is worked out for the student: `analysis` is only what their own notebook comes to.
 */
import { createCircuitBench } from '../../../../../shared/circuit/createCircuitBench.js';
import { boxR, wireR } from '../../../../../shared/circuit/parts.js';
import { WIRES, wireKitFresh, wireKitActions, wireTruth } from '../../../../../shared/circuit/wireKit.js';
import { bridgeFresh, bridgeActions, gapOf, BOX, BR } from '../../../../../shared/bridge/bridgeKit.js';
import { DEFS, CFG, EMPTY_ANALYSIS, analyse } from './metrebridge.js';

const NOTEBOOK = ['rows', 'zeroRows', 'gaugeRows', 'lengthRows', 'analysis'];
const nb = (s) => ({ rows: s.rows, zeroRows: s.zeroRows, gaugeRows: s.gaugeRows, lengthRows: s.lengthRows });

export const BENCH = createCircuitBench({
  code: CFG.code, seed: 0x5ee0a022, defs: DEFS, speed: 4, keep: NOTEBOOK,
  fresh: () => ({ ...bridgeFresh(), ...wireKitFresh(), analysis: EMPTY_ANALYSIS }),
  extend: (api) => {
    const { set, get, commit, say, rnd } = api;
    const renew = () => set((s) => ({ analysis: analyse(nb(s), s.p.w.which) }));
    return {
      ...bridgeActions(api, {
        renew,
        unknown: (s) => ({ label: s.p.w.which, gap: gapOf(s.leads, 'w') }),
        truthOf: (s) => ({ S: wireR(WIRES[s.p.w.which], s.p.w.T), Tw: s.p.w.T, Rbox: boxR(BOX, s.p.box.plugs) }),
      }),
      ...wireKitActions({ set, get, say, rnd }, { which: (st) => st.p.w.which, renew }),
      setWire: (which) => {
        const s = get(); if (!WIRES[which] || s.p.w.which === which) return;
        if (s.p.key.closed) return say({ key: 'key-first', tone: 'warn', title: 'Take the plug out first', detail: 'Change the wire only with the key open.' });
        commit({ p: { ...s.p, w: { ...s.p.w, which, T: 25 } }, gauge: { ...s.gauge, inJaws: false, opening: 0, side: -1 } });
        return renew();
      },
      /** What the bench really is. Never shown until `reveal`; the verifier and the results panel read it. */
      truth: () => {
        const s = get(); const w = s.p.w.which; const t = wireTruth(w); const br = s.p.br;
        const Sbar = wireR(WIRES[w], 20);
        return { ...t, S20: Sbar, S: wireR(WIRES[w], s.p.w.T), endL: BR.endL, endR: BR.endR, Rw: BR.Rw, scaleZero: BR.scaleZero, scars: br.scars.length, Tbridge: br.T, boxErr: BOX.dirty };
      },
      clearNotebook: () => { set((s) => ({ rows: [], zeroRows: [], gaugeRows: [], lengthRows: [], revealed: false, acts: s.acts + 1, message: null })); renew(); },
    };
  },
});

export const useMetreBridge = BENCH.useStore;
export const machine = BENCH.machine;
