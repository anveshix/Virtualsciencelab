/**
 * The store of XI-PHY-A07: the pendulum bench (the swing solved every frame, the stopwatch, the rule, the callipers) and the student's notebook — the rows they record, the diameters
 * and zeros they read off the callipers. Nothing is decided for the student: `analysis` is what their notebook comes to, and what the bench really did is shown only after `reveal`.
 */
import { createPendulumBench } from '../../../../../shared/pendulum/createPendulumBench.js';
import { ALL_BOBS, watchText, meanPeriod, G } from '../../../../../shared/pendulum/physics.js';
import { CFG, BOBS_ON_SHELF, AMP_LIMIT, EMPTY, analysePendulum } from './pendulum.js';

export const BENCH = createPendulumBench({
  code: CFG.code, seed: 0x7a070001, bobs: BOBS_ON_SHELF, defaultBob: 'steel', knotDefault: 0.6, speed: 1, keep: ['rows', 'dias', 'zeros'],
  fresh: () => ({ rows: [], revealed: false, analysis: EMPTY }),
  extend: (api) => {
    const { set, get, say, swing, watch, paramsOf } = api;
    return {
      renew: () => set((s) => ({ analysis: analysePendulum({ rows: s.rows, dias: s.dias, zeros: s.zeros }, { revealed: s.revealed }) })),

      /** Write down the run just timed: the length noted, the time on the watch, the swings counted. What the bench really did goes in with it, out of sight. */
      recordRun: () => {
        const s = get(); const run = s.lastRun;
        if (s.watchRun !== 'stopped' || !run) return say({ key: 'no-time', tone: 'info', title: 'Time a run first', detail: 'Start the watch as the bob passes the middle, count the swings, stop it — then record.' });
        if (!s.noted) return say({ key: 'no-length', tone: 'info', title: 'Note the length first', detail: 'Read the rule against the top of the bob and note it; the callipers give the radius to add.' });
        if (s.tally < 1) return say({ key: 'no-count', tone: 'info', title: 'You have not counted any swings', detail: 'Count one each time the bob passes the middle the same way, then record.' });
        const p = paramsOf(s); const b = ALL_BOBS[s.bobId];
        const Treal = meanPeriod(s.log.cross, run.from - 0.5 * p.T0, run.to + 0.5 * p.T0);
        const th = Math.asin(Math.min(1, run.ampStart / p.L)) * (180 / Math.PI);
        const n = s.rows.length + 1; const t = Number(watchText(run.span));
        const row = {
          id: `${n}`, n, bob: s.bobId, bobLabel: b.label, ell: s.noted.ell, N: s.tally, t, pull: s.pull, speed: run.maxSpeed,
          hidden: {
            Ltrue: p.L, Treal: Number.isFinite(Treal) ? Treal : p.T0, span: run.span, crossings: run.crossings, ampStart: th, ampOver: th > AMP_LIMIT, side: run.side,
            stale: s.noted.knot !== s.knot || s.noted.bobId !== s.bobId, held: run.held, idle: !run.swinging && run.crossings < 2,
          },
        };
        watch.send('RESET');
        set((st) => ({ rows: [...st.rows, row], tally: 0, watchRun: watch.state, w0: 0, w1: 0, lastRun: null, acts: st.acts + 1, message: null }));
        return undefined;
      },
      dropRow: () => set((s) => (s.rows.length ? { rows: s.rows.slice(0, -1), acts: s.acts + 1, message: null } : {})),
      clearRows: () => set((s) => ({ rows: [], dias: [], zeros: [], revealed: false, acts: s.acts + 1, message: null })),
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

export const usePendulum = BENCH.useStore;
export const { swing: swingMachine, watch: watchMachine } = BENCH;

/* The notebook is read again whenever what it is made of changes. */
usePendulum.subscribe((s, prev) => {
  if (s.rows !== prev.rows || s.dias !== prev.dias || s.zeros !== prev.zeros || s.revealed !== prev.revealed || s.bench !== prev.bench) s.renew();
});
