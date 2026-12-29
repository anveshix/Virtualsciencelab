/**
 * The store of XI-PHY-B02: a spring hung from a stand with a pointer on its lower end and a hanger below, a vertical scale beside it, and slotted weights on a tray. The spring itself is
 * solved every frame (spring.js: elastic, anelastic, ringing, yielding); what the student does with it is theirs — hang the hanger, put weights on it gently or let them drop, steady them
 * with a finger or wait, read the pointer against the scale from wherever their eye is. Nothing is decided for them: `analysis` is what their notebook comes to, and what the spring really
 * was is shown only after `reveal`.
 *
 * Two machines: LOAD (the bare spring → the hanger on it → weights on the hanger) and CONDITION (a sound spring, and one the load has stretched for good: only a new spring undoes it).
 */
import { create } from 'zustand';
import { mulberry32, gaussian } from '../../../../../shared/numerics.js';
import { createMachine } from '../../../../../shared/machine/machine.js';
import * as S from './spring.js';
import { EMPTY, analyseSpring, WEIGHT_G } from './helicalSpring.js';

export const LOAD = {
  id: 'spring-load',
  initial: 'hung',
  states: {
    bare: { on: { HANG: 'hung' } },
    hung: { on: { UNHANG: 'bare', ADD: 'loaded' } },
    loaded: { on: { ADD: {}, REMOVE: [{ target: 'hung', guard: (ctx, p) => p.left === 0 }, {}] } },
  },
  on: { RESET: 'hung' },
};
export const CONDITION = {
  id: 'spring-condition',
  initial: 'sound',
  states: {
    sound: { on: { YIELD: 'stretched' } },
    stretched: { on: { YIELD: {} } },
  },
  on: { REPLACE: 'sound' },
};

const SEED = 0x5b02;
let rng = mulberry32(SEED); const rnd = () => rng();
/** For tests: start the random stream again, so that the same session twice is the same notebook. */
export const reseed = (seed = SEED) => { rng = mulberry32(seed); };
export const loadMachine = createMachine(LOAD, { warn: () => {} });
export const conditionMachine = createMachine(CONDITION, { warn: () => {} });
const lim = (x, a, b) => Math.min(b, Math.max(a, x));
const BY_DIR = { true: 'up', false: 'down' };

/** The bench with a new spring of the kind `springId`: hung with the hanger, at rest, nothing in the notebook. */
function newBench(springId) {
  loadMachine.reset(); conditionMachine.reset();
  const hidden = S.freshHidden(rnd, gaussian); const sp = S.derive(springId, hidden);
  const st = S.newState(); st.y = (hidden.hanger * S.G) / sp.k1; st.q = st.y;
  return { t: 0, springId, hidden, sp, st, ptr: st.y, nW: 0, load: loadMachine.state, cond: conditionMachine.state, last: { t: 0, dir: 'start', style: 'gentle' }, rows: [], revealed: false, analysis: EMPTY };
}
const ready = () => ({ speed: 1, eye: 'level', style: 'gentle', message: null, acts: 0, bench: 0 });

export const useHelicalSpring = create((set, get) => {
  const say = (msg) => set((s) => ({ acts: s.acts + 1, message: { ...msg, at: s.acts + 1 } }));
  /** What hangs on the spring now: kg, the mass that moves (the spring's own third included), and the force beyond the bare spring's. */
  const massOf = (s) => { const kg = S.loadKg(s.hidden, s.nW, s.load !== 'bare'); return { kg, M: s.sp.Mbase + kg, F: kg * S.G }; };
  const integrate = (total) => {
    const s = get(); const { M, F } = massOf(s); S.advance(s.st, s.sp, M, F, total);
    if (s.st.yp > 1e-4 && conditionMachine.matches('sound')) conditionMachine.send('YIELD');
    set({ t: s.t + total, ptr: s.st.y, cond: conditionMachine.state });
  };
  /** A change of load: a hand lowers the weights until the spring has them (`gentle`, a little short of rest), or lets them go on the hanger and the spring takes them as it can. */
  const reload = (nNew, hangerOn, style, dir) => {
    const s = get(); const kg = S.loadKg(s.hidden, nNew, hangerOn);
    if (style === 'gentle') S.lower(s.st, s.sp, kg * S.G, 0.1 * gaussian(rnd));
    set({ nW: nNew, load: loadMachine.state, last: { t: s.t, dir, style }, ptr: s.st.y, acts: s.acts + 1, message: null });
  };

  return {
    ...newBench('steel'), ...ready(),

    /* ── time ───────────────────────────────────────────────────────────── */
    tick: (dt) => { const s = get(); if (s.speed) integrate(Math.min(dt, 0.1) * s.speed); },
    /** For scripts and tests: bench time forward, whatever the speed. */
    advance: (seconds) => integrate(seconds),
    setSpeed: (v) => { const n = Number(v); if (S.SPEEDS.includes(n)) set({ speed: n }); },
    setEye: (e) => { if (e in S.EYE_SIGN) set((s) => ({ eye: e, acts: s.acts + 1, message: null })); },
    setStyle: (st) => { if (st === 'gentle' || st === 'drop') set({ style: st }); },

    /* ── the bench ──────────────────────────────────────────────────────── */
    /** Another kind of spring on the stand: the notebook is of the spring that was there, so it starts again. */
    setSpring: (id) => {
      if (!S.SPRINGS[id]) return;
      set((s) => ({ ...newBench(id), bench: s.bench + 1, acts: s.acts + 1, message: { key: 'new-spring', tone: 'info', title: `${S.SPRINGS[id].label} on the stand`, detail: 'The notebook starts again: its readings were of another spring.', at: s.acts + 1 } }));
    },
    /** A new spring of the same kind: no permanent set, a little different from the last. */
    newSpring: () => get().setSpring(get().springId),
    hang: () => {
      const s = get(); if (!loadMachine.can('HANG')) return;
      loadMachine.send('HANG'); reload(s.nW, true, 'gentle', s.last.dir);
    },
    unhang: () => {
      const s = get();
      if (s.load === 'loaded') return say({ key: 'hanger-loaded', tone: 'warn', title: 'The weights are on the hanger', detail: 'Take the weights off before you take the hanger off the spring.' });
      if (!loadMachine.can('UNHANG')) return undefined;
      loadMachine.send('UNHANG'); reload(0, false, 'gentle', s.last.dir); return undefined;
    },
    /** The hanger on the spring, or off it (with no weights on it). */
    setHanger: (v) => (v === 'on' ? get().hang() : get().unhang()),
    /** One more weight of 50 g on the hanger, as the style says. */
    addWeight: () => (get().nW >= S.N_WEIGHTS ? say({ key: 'all-on', tone: 'info', title: 'All twelve weights are on', detail: 'There are no more on the tray: 600 g is the most this bench can load.' }) : get().setLoad((get().nW + 1) * WEIGHT_G)),
    removeWeight: () => (get().nW <= 0 ? say({ key: 'none-on', tone: 'info', title: 'No weights on the hanger', detail: 'There is nothing to take off.' }) : get().setLoad((get().nW - 1) * WEIGHT_G)),
    /** The weights on the hanger put at `g` grams (a multiple of 50): added or taken off together. */
    setLoad: (g) => {
      const s = get(); const nNew = lim(Math.round(Number(g) / WEIGHT_G), 0, S.N_WEIGHTS);
      if (nNew === s.nW) return undefined;
      if (s.load === 'bare') return say({ key: 'no-hanger', tone: 'warn', title: 'There is no hanger on the spring', detail: 'The weights hang from the hanger: hang it on the spring first.' });
      const up = nNew > s.nW; loadMachine.send(up ? 'ADD' : 'REMOVE', { left: nNew });
      reload(nNew, true, s.style, BY_DIR[up]); return undefined;
    },
    /** Every weight off at once, the way an impatient hand does. */
    unloadAll: () => {
      const s = get(); if (s.nW === 0) return say({ key: 'none-on', tone: 'info', title: 'No weights on the hanger', detail: 'There is nothing to take off.' });
      loadMachine.send('REMOVE', { left: 0 }); reload(0, true, 'drop', 'down'); return undefined;
    },
    /** A finger laid on the hanger for a moment: the swing is gone, a little unsteadiness stays. */
    steady: () => {
      const s = get(); const { M, F } = massOf(s); S.steady(s.st, s.sp, M, F, 0.0008 * gaussian(rnd));
      set({ t: s.t + 1.5, ptr: s.st.y, acts: s.acts + 1, message: null });
    },

    /* ── the notebook ───────────────────────────────────────────────────── */
    renew: () => set((s) => ({ analysis: analyseSpring({ rows: s.rows }, { revealed: s.revealed }) })),
    /** The pointer read against the scale, from where the eye is, now: wherever it happens to be, to half a millimetre. */
    read: () => {
      const s = get(); const { kg, M, F } = massOf(s); const { st, sp, hidden } = s;
      const reading = S.readingOf(sp, M, F, st, S.apparent(hidden, st.y, s.eye), gaussian(rnd), gaussian(rnd));
      const yRel = S.relaxedEq(sp, st, F); const n = s.rows.length + 1;
      const row = {
        id: `${n}`, n, bench: s.bench, springId: s.springId, loadG: s.nW * WEIGHT_G, hanger: s.load !== 'bare', dir: s.last.dir, wait: s.t - s.last.t, eye: s.eye, style: s.last.style, reading,
        hidden: { y: st.y, yRel, amp: S.swingMm(sp, M, F, st), creep: Math.abs(S.creepMm(sp, st, F)), yp: st.yp, kg, shift: S.EYE_SIGN[s.eye] * S.PARALLAX * 1000, dev: (reading - (hidden.r0 + yRel)) * 1000, P: sp, hanger: hidden.hanger, w: hidden.w },
      };
      set((x) => ({ rows: [...x.rows, row], acts: x.acts + 1, message: { key: 'read', tone: 'ok', title: `Reading ${n}: ${(reading * 100).toFixed(2)} cm`, detail: `${row.loadG} g on the hanger${row.hanger ? '' : ' (no hanger)'}, ${Math.round(row.wait)} s after the load last changed.`, at: x.acts + 1 } }));
    },
    dropRow: () => set((s) => (s.rows.length ? { rows: s.rows.slice(0, -1), acts: s.acts + 1, message: null } : {})),
    clearRows: () => set((s) => ({ rows: [], revealed: false, acts: s.acts + 1, message: null })),
    clearNotebook: () => get().clearRows(),
    reveal: () => {
      const s = get(); if (!s.rows.length) return say({ key: 'nothing-yet', tone: 'info', title: 'Nothing to compare yet', detail: 'Take some readings first.' });
      set({ revealed: true, acts: s.acts + 1, message: null }); return undefined;
    },
    /** What the bench really is: for the verifier (and the results panel, only after `reveal`). */
    truth: () => { const s = get(); return { sp: s.sp, hidden: s.hidden, st: s.st, ...massOf(s) }; },
    params: () => { const s = get(); return { sp: s.sp, ...massOf(s) }; },
    machines: () => ({ load: loadMachine.state, condition: conditionMachine.state }),
  };
});

/* The notebook is read again whenever what it is made of changes. */
useHelicalSpring.subscribe((s, prev) => {
  if (s.rows !== prev.rows || s.revealed !== prev.revealed || s.bench !== prev.bench) s.renew();
});
