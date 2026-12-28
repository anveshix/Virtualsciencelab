/**
 * The store of XI-PHY-ACT-A7: the pendulum bench (the swing solved every frame, with the air's drag, the thread's and the stand's), the stopwatch, and a horizontal metre scale below the
 * bob that the student reads. A reading is the position of the bob against the scale, seen from where the eye is, with the judgement an eye can make of a bob that is turning back
 * (or of one that is moving); the rest position is read the same way with the bob hanging still. Nothing is decided for the student: `analysis` is what their notebook comes to, and
 * what the bench really did is shown only after `reveal`.
 */
import { gaussian } from '../../../../../shared/numerics.js';
import { createPendulumBench } from '../../../../../shared/pendulum/createPendulumBench.js';
import { ALL_BOBS, PARALLAX, scaleReading, watchText } from '../../../../../shared/pendulum/physics.js';
import { CFG, BOBS_USED, READ_SD, SCALE_LC, EMPTY, analyseDamping } from './pendulumDamping.js';

const clip = (x, a, b) => Math.min(b, Math.max(a, x));

export const BENCH = createPendulumBench({
  code: CFG.code, seed: 0x7a0a0007, bobs: BOBS_USED, defaultBob: 'brass', knotDefault: 0.9825, speed: 1, keep: ['rows', 'rest'],
  fresh: (rnd) => ({ rows: [], rest: [], revealed: false, analysis: EMPTY, place: 0.003 * clip(gaussian(rnd), -2.5, 2.5) }),
  extend: (api) => {
    const { set, get, say, rnd, swing, watch, paramsOf } = api;
    /** What the scale says with the bob `x` m from its rest position, seen from where the eye is: its middle mark is where it was laid (`place`), to half a millimetre. */
    const scaleRead = (x, sd) => scaleReading(0.5 + get().place + x, { eye: get().eye, par: PARALLAX.scale, noise: sd * gaussian(rnd), lc: SCALE_LC });

    /** Write a reading in the notebook: where the bob stood against the scale, when the watch said so, and — out of sight — how far from its end the bob really was. */
    const write = (how, x, tAt, turn) => {
      const s = get(); const p = paramsOf(s); const sw = s.sw; const w = Math.sqrt(p.w2);
      const Aenv = Math.hypot(x, sw.vx / w);                                          // the amplitude the swing has at that moment: where its end would be
      const xr = scaleRead(x, how === 'end' ? READ_SD.end : READ_SD.now);
      const t = Number(watchText(Math.max(0, tAt - s.w0 + READ_SD.time * gaussian(rnd))));
      const n = s.rows.length + 1;
      const row = {
        id: `${n}`, n, bench: s.bench, how, t, x: xr, side: x >= 0 ? 'right' : 'left', eye: s.eye, speed: s.speed, style: s.style, pull: s.pull,
        bob: s.bobId, bobLabel: ALL_BOBS[s.bobId].label, standId: s.standId, mediumId: s.mediumId,
        hidden: {
          Atrue: Aenv, xTrue: x, phase: Aenv > 0 ? Math.abs(x) / Aenv : 1, tRel: tAt - (s.releasedAt ?? tAt), place: s.place,
          sideFrac: turn ? turn.side / Math.max(1e-6, Math.abs(turn.x)) : Math.abs(sw.y) / Math.max(1e-6, Aenv),
          p: { cs: p.cs, cp: p.cp, cb: p.cb, ct: p.ct, mIn: p.mIn, w2: p.w2, L: p.L },
        },
      };
      set((st) => ({ rows: [...st.rows, row], acts: st.acts + 1, message: { key: 'read', tone: 'ok', title: `Reading ${n}: ${(xr * 100).toFixed(2)} cm at ${t.toFixed(2)} s`, detail: how === 'end' ? 'Read at the end of the swing.' : 'Read between the ends: this is not the amplitude.', at: st.acts + 1 } }));
    };
    const ready = () => {
      if (!swing.matches('swinging')) { say({ key: 'not-swinging', tone: 'info', title: 'The bob is not swinging', detail: 'Draw it aside, let it go gently, and start the watch as you let go.' }); return false; }
      if (get().watchRun !== 'running') { say({ key: 'no-watch', tone: 'info', title: 'Start the watch first', detail: 'Every reading needs its time: start the stopwatch as you let the bob go.' }); return false; }
      return true;
    };

    return {
      renew: () => set((s) => ({ analysis: analyseDamping({ rows: s.rows, rest: s.rest }, { revealed: s.revealed }) })),

      /** The length of the pendulum, cork to the centre of the bob: the thread drawn through the cork is what it takes for the bob that hangs. */
      setLen: (cm) => { const b = ALL_BOBS[get().bobId]; get().setKnot(Number(cm) - (b.dMm / 2 + b.eyeMm) / 10); },

      /** The scale read against the bob hanging still: the rest position, from which the amplitudes are measured. */
      noteRest: () => {
        const s = get();
        if (!swing.matches('still')) return say({ key: 'rest-moving', tone: 'info', title: 'The bob is not hanging still', detail: 'The rest position is where the bob hangs: catch it, let it hang, and read the scale against it.' });
        const x = scaleRead(s.sw.x, READ_SD.rest); const n = s.rest.filter((r) => r.bench === s.bench).length + 1;
        set({ rest: [...s.rest, { n, x, eye: s.eye, bench: s.bench }], acts: s.acts + 1, message: { key: 'rest', tone: 'ok', title: `Rest position noted: ${(x * 100).toFixed(2)} cm`, detail: 'Read with the eye where it is now: read the ends of the swing from the same place.', at: s.acts + 1 } });
        return undefined;
      },
      /** Wait for the bob to turn back at the end of its swing, and read the scale there: what an eye does, which finds the end only to a millimetre or so, since the bob lingers. */
      readEnd: () => {
        if (!ready()) return undefined;
        const turn = get().waitTurn(8);
        if (!turn) return say({ key: 'no-end', tone: 'warn', title: 'The bob has hardly any swing left', detail: 'It did not turn back within eight seconds: there is nothing left to read.' });
        write('end', turn.x, turn.t, turn); return undefined;
      },
      /** Read the scale this instant, wherever the bob is. */
      readNow: () => {
        if (!ready()) return undefined;
        const s = get(); write('now', s.sw.x, s.t, null); return undefined;
      },
      dropRow: () => set((s) => (s.rows.length ? { rows: s.rows.slice(0, -1), acts: s.acts + 1, message: null } : {})),
      clearRows: () => set((s) => ({ rows: [], rest: [], revealed: false, acts: s.acts + 1, message: null })),
      clearNotebook: () => get().clearRows(),
      reveal: () => {
        const s = get(); if (!s.rows.length) return say({ key: 'nothing-yet', tone: 'info', title: 'Nothing to compare yet', detail: 'Take some readings first.' });
        set({ revealed: true, acts: s.acts + 1, message: null }); return undefined;
      },
      /** What the bench really is: for the verifier (and the results panel, only after `reveal`). */
      truth: () => { const s = get(); return { params: paramsOf(s), place: s.place, hidden: s.hidden }; },
      machines: () => ({ swing: swing.state, watch: watch.state }),
    };
  },
});

export const usePendulumDamping = BENCH.useStore;
export const { swing: swingMachine, watch: watchMachine } = BENCH;

/* The notebook is read again whenever what it is made of changes. */
usePendulumDamping.subscribe((s, prev) => {
  if (s.rows !== prev.rows || s.rest !== prev.rest || s.revealed !== prev.revealed || s.bench !== prev.bench) s.renew();
});
