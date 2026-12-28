/**
 * The store of XI-PHY-A08: the pendulum bench (the swing solved every frame, the stopwatch, the rule, the callipers), an electronic balance, and the student's notebook — the rows they
 * record, the diameters, zero errors and weighings they write down. Nothing is decided for the student: `analysis` is what their notebook comes to, and what the bench really did is
 * shown only after `reveal`.
 */
import { createPendulumBench } from '../../../../../shared/pendulum/createPendulumBench.js';
import { G } from '../../../../../shared/pendulum/physics.js';
import { recordTimedRun } from '../../../../../shared/pendulum/record.js';
import { balanceFresh, balanceActions } from '../../../../../shared/pendulum/balanceKit.js';
import { CFG, BOBS_ON_SHELF, AMP_LIMIT, EMPTY, analyseMass } from './pendulumMass.js';

export const BENCH = createPendulumBench({
  code: CFG.code, seed: 0x7a080001, bobs: BOBS_ON_SHELF, defaultBob: 'steel28', knotDefault: 0.9, speed: 1, keep: ['rows', 'dias', 'zeros', 'weighs'],
  fresh: (rnd) => ({ rows: [], weighs: [], revealed: false, analysis: EMPTY, ...balanceFresh(rnd) }),
  extend: (api) => {
    const { set, get, say, swing, watch, paramsOf } = api;
    return {
      renew: () => set((s) => ({ analysis: analyseMass({ rows: s.rows, dias: s.dias, zeros: s.zeros, weighs: s.weighs }, { revealed: s.revealed }) })),
      ...balanceActions(api, BOBS_ON_SHELF),

      /** Write down the run just timed: the length noted, the time on the watch, the swings counted. What the bench really did goes in with it, out of sight. */
      recordRun: () => recordTimedRun(api, { ampLimit: AMP_LIMIT, extra: (s) => ({ standId: s.standId }) }),
      dropRow: () => set((s) => (s.rows.length ? { rows: s.rows.slice(0, -1), acts: s.acts + 1, message: null } : {})),
      clearRows: () => set((s) => ({ rows: [], dias: [], zeros: [], weighs: [], revealed: false, acts: s.acts + 1, message: null })),
      clearNotebook: () => get().clearRows(),
      reveal: () => {
        const s = get(); if (!s.rows.length) return say({ key: 'nothing-yet', tone: 'info', title: 'Nothing to compare yet', detail: 'Record some timings first.' });
        set({ revealed: true, acts: s.acts + 1, message: null }); return undefined;
      },
      /** What the bench really is: for the verifier and the results panel (the latter only after `reveal`). */
      truth: () => { const s = get(); const p = paramsOf(s); return { g: G, params: p, hidden: s.hidden, T0: p.T0 }; },
      /** For the verifier: the swing state of the machines. */
      machines: () => ({ swing: swing.state, watch: watch.state }),
    };
  },
});

export const usePendulumMass = BENCH.useStore;
export const { swing: swingMachine, watch: watchMachine } = BENCH;

/* The notebook is read again whenever what it is made of changes; a bob hung on the thread leaves the pan. */
usePendulumMass.subscribe((s, prev) => {
  if (s.bobId !== prev.bobId && s.pan === s.bobId) usePendulumMass.setState({ pan: null, panAt: s.t, panNoise: 0 });
  if (s.rows !== prev.rows || s.dias !== prev.dias || s.zeros !== prev.zeros || s.weighs !== prev.weighs || s.revealed !== prev.revealed || s.bench !== prev.bench) s.renew();
});
