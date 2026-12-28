/**
 * createPendulumBench — the store of a pendulum bench. The state is physical: which bob hangs on the thread, how much thread has been drawn through the cork, which stand holds it,
 * what the air is doing, and the swing itself (physics.js, integrated every frame): where the bob is and how fast it is going, and a log of every time it went through the middle
 * and every end of its swing. What the student does with it is theirs: pull the bob aside and let it go, start and stop a watch with a thumb that is good to a few hundredths of a
 * second, count the swings, measure the thread against a rule and the bob between the jaws of vernier callipers, each with its own zero error and its own parallax.
 *
 * The life of the bench is two machines: the SWING (the bob hangs still → is held aside by a hand → swings, and back by catching it) and the WATCH (idle → running → stopped).
 * A lab gives the store its bobs (`bobs`), its own notebook (`fresh`, `keep`) and its own actions (`extend`); this supplies the pendulum, the clock and the instruments.
 *
 *   const { useStore, swing, watch } = createPendulumBench({ code, seed, bobs, fresh, extend, keep });
 */
import { create } from 'zustand';
import { mulberry32, gaussian } from '../numerics.js';
import { createMachine } from '../machine/machine.js';
import { VERNIERS, vernierDisplay, restGap } from '../measure/instruments.js';
import { ALL_BOBS, STANDS, MEDIA, derive, advanceSwing, emptyLog, releaseState, angleOf, scaleReading, PRESS_SD, PARALLAX, G } from './physics.js';

export const SWING = {
  id: 'swing',
  initial: 'still',
  states: {
    still: { on: { PULL: 'held' } },
    held: { on: { PULL: {}, RELEASE: 'swinging', CATCH: 'still' } },
    swinging: { on: { PULL: 'held', CATCH: 'still' } },
  },
  on: { RESET: 'still' },
};
export const WATCH = {
  id: 'watch',
  initial: 'idle',
  states: {
    idle: { on: { START: 'running' } },
    running: { on: { STOP: 'stopped', RESET: 'idle' } },
    stopped: { on: { RESET: 'idle' } },
  },
  on: { CLEAR: 'idle' },
};
/** Bench time against the clock on the wall: paused, slow motion, real time, and two ways of getting through a long wait. */
export const SPEEDS = [0, 0.25, 1, 10, 60];
export const KNOT = { min: 0.12, max: 1.6 };
const TRAIL = 130; const SAMPLE = 0.05;
export const VERNIER = VERNIERS.vc10;
export const VERN_EYE = { left: -0.5, centre: 0, right: 0.5 };
const lim = (x, a, b) => Math.min(b, Math.max(a, x));

export function createPendulumBench({
  code, seed, bobs, defaultBob = bobs[0], standDefault = 'heavy', knotDefault = 0.6, speed = 1, register = true, fresh = () => ({}), extend = () => ({}), keep = [],
}) {
  let rng = mulberry32(seed);
  const rnd = () => rng();
  const swing = createMachine(SWING, { register, warn: () => {} });
  const watch = createMachine(WATCH, { register, warn: () => {} });
  let memoKey = ''; let memo = null;
  const ellOf = (s) => s.knot + ALL_BOBS[s.bobId].eyeMm / 1000;                   // from the cork's face to the top of the sphere
  const paramsOf = (s) => {
    const key = `${s.bobId}|${s.standId}|${s.knot}|${s.hidden.pivot}`;
    if (key !== memoKey) { memo = derive({ bob: ALL_BOBS[s.bobId], stand: STANDS[s.standId], ell: ellOf(s), pivot: s.hidden.pivot }); memoKey = key; }
    return memo;
  };

  const useStore = create((set, get) => {
    const say = (msg) => set((s) => ({ acts: s.acts + 1, message: { ...msg, at: s.acts + 1 } }));
    const baseState = () => {
      swing.reset(); watch.reset(); memoKey = '';
      const g3 = () => lim(gaussian(rnd), -2.5, 2.5);
      const hidden = { pivot: 0.0015 * g3(), ruleZero: 0.0004 * g3(), scaleZero: 0.0005 * g3() };
      return {
        t: 0, bobId: defaultBob, standId: standDefault, mediumId: 'still', knot: knotDefault, hidden,
        sw: { x: 0, y: 0, vx: 0, vy: 0, ux: 0, uy: 0 }, trail: [], trailAcc: 0, snapAcc: 0, trailSnap: [], swing: swing.state, pull: 0, theta0: 0, style: 'gentle', releasedAt: null, log: emptyLog(),
        watchRun: watch.state, w0: 0, w1: 0, wMaxSpeed: 0, lastRun: null, tally: 0, eye: 'centre',
        cal: { opening: 0, hold: 'none', turn: 0 }, dias: [], zeros: [], noted: null,
        message: null, acts: 0, bench: 0, ...fresh(rnd),
      };
    };

    /** Bench time forward by `total` seconds, stopping early if `until(kind)` says so; the bob is integrated only while it swings. Returns the time it took. */
    const integrate = (total, until = null) => {
      const s = get(); const p = paramsOf(s); const st = s.sw; const trail = s.trail; const medium = MEDIA[s.mediumId];
      const swinging = swing.matches('swinging'); let t = s.t; let left = total; let acc = s.trailAcc;
      let hit = false; const stopAt = until ? (kind) => { const r = until(kind); if (r) hit = true; return r; } : null;
      while (left > 1e-12) {
        const k = Math.min(SAMPLE, left); let done = k;
        if (swinging) done = advanceSwing(st, p, k, { t0: t, log: s.log, medium, rng, until: stopAt });
        t += done; left -= done; acc += done;
        if (acc >= SAMPLE - 1e-12) { acc -= SAMPLE; trail.push([st.x * 100, st.y * 100]); if (trail.length > TRAIL) trail.shift(); }
        if (hit || done < k - 1e-12) break;
      }
      set({ t, trailAcc: acc });
      return t - s.t;
    };
    const snap = () => set((s) => ({ trailSnap: [...s.trail, [s.sw.x * 100, s.sw.y * 100]] }));
    const wValue = (s) => (s.watchRun === 'running' ? Math.max(0, s.t - s.w0) : s.watchRun === 'stopped' ? Math.max(0, s.w1 - s.w0) : 0);
    const stillOnly = (what) => {
      if (!swing.matches('still')) { say({ key: 'catch-first', tone: 'warn', title: 'Catch the bob first', detail: `Change ${what} only with the bob hanging still: take it in your hand.` }); return false; }
      return true;
    };
    const api = { set, get, say, rnd, integrate, paramsOf, ellOf, swing, watch, snap };

    return {
      ...baseState(), speed,

      /* ── time ───────────────────────────────────────────────────────────── */
      tick: (dt) => {
        const s = get(); if (!s.speed) return;
        integrate(Math.min(dt, 0.1) * s.speed);
        if (s.watchRun === 'running' && s.speed > s.wMaxSpeed) set({ wMaxSpeed: s.speed });
        const acc = s.snapAcc + dt; if (acc >= 0.12) { set({ snapAcc: 0 }); snap(); } else set({ snapAcc: acc });
        const sw = swing.state; if (sw !== s.swing) set({ swing: sw });
      },
      /** For scripts and tests: bench time forward, whatever the speed. */
      advance: (seconds) => { integrate(seconds); snap(); },
      setSpeed: (v) => { const n = Number(v); if (SPEEDS.includes(n)) set({ speed: n }); },
      setEye: (e) => set((s) => ({ eye: e, acts: s.acts + 1, message: null })),

      /* ── the bench ──────────────────────────────────────────────────────── */
      setBob: (id) => { if (!bobs.includes(id) || get().bobId === id || !stillOnly('the bob')) return; set((s) => ({ bobId: id, noted: s.noted, acts: s.acts + 1, message: null, cal: { ...s.cal, hold: 'none' } })); },
      setStand: (id) => { if (!STANDS[id] || get().standId === id || !stillOnly('the stand')) return; set((s) => ({ standId: id, acts: s.acts + 1, message: null })); },
      setMedium: (id) => { if (!MEDIA[id] || get().mediumId === id) return; set((s) => ({ mediumId: id, sw: { ...s.sw, ux: 0, uy: 0 }, acts: s.acts + 1, message: null })); },
      /** Draw thread through the cork until `cm` of it hangs below. */
      setKnot: (cm) => { const v = lim(Math.round(Number(cm) * 20) / 20, KNOT.min * 100, KNOT.max * 100); if (get().knot * 100 === v || !stillOnly('the length of the thread')) return; set((s) => ({ knot: v / 100, acts: s.acts + 1, message: null })); },
      nudgeKnot: (mm) => get().setKnot(get().knot * 100 + Number(mm) / 10),
      setStyle: (st) => { if (st === 'gentle' || st === 'push') set({ style: st }); },

      /* ── the swing ──────────────────────────────────────────────────────── */
      /** The bob taken in the hand and drawn aside to `cm` along x (a hand is not quite steady sideways). */
      pullAside: (cm) => {
        const s = get(); const p = paramsOf(s); const x = lim(Number(cm) / 100, 0, 0.95 * p.L);
        swing.send('PULL');
        set({ sw: { x, y: 0.0008 * gaussian(rnd), vx: 0, vy: 0, ux: s.sw.ux, uy: s.sw.uy }, pull: x, swing: swing.state, acts: s.acts + 1, message: null });
        snap();
      },
      /** Let go. `gentle`: the hand opens and moves away; `push`: a quick flick as it lets go. */
      release: () => {
        const s = get(); if (!swing.matches('held')) return say({ key: 'nothing-held', tone: 'info', title: 'Pull the bob aside first', detail: 'The bob is hanging still: draw it aside with the slider, then let it go.' });
        if (s.pull < 0.003) return say({ key: 'no-pull', tone: 'info', title: 'It is hardly aside', detail: 'Draw the bob aside by a few centimetres, or there is nothing to swing.' });
        const p = paramsOf(s); const sw = releaseState(s.sw.x, s.sw.y, s.style, rnd, s.sw.ux, s.sw.uy);
        swing.send('RELEASE');
        set({ sw, theta0: angleOf(sw, p), log: emptyLog(), releasedAt: s.t, swing: swing.state, acts: s.acts + 1, message: null });
        return undefined;
      },
      /** The bob stopped by a hand. */
      catchBob: () => {
        const s = get(); if (swing.matches('still')) return;
        swing.send('CATCH'); set({ sw: { x: 0, y: 0, vx: 0, vy: 0, ux: s.sw.ux, uy: s.sw.uy }, pull: 0, swing: swing.state, acts: s.acts + 1, message: null }); snap();
      },
      /** Wait, bench time, for the bob to go through the middle the next time heading the same way (what a student watching for the crossing does); true if it did within `limit` s. */
      waitCross: (limit = 8) => {
        const s = get(); if (!swing.matches('swinging')) return false;
        const n0 = s.log.cross.length; integrate(limit, (kind) => kind === 'cross'); snap();
        return get().log.cross.length > n0;
      },
      /** Wait, bench time, for the next end of the swing, and say where the bob was: the way an eye finds the end of a swing (the bob lingers there). */
      waitTurn: (limit = 8) => {
        const s = get(); if (!swing.matches('swinging')) return null;
        const n0 = s.log.turns.length; integrate(limit, (kind) => kind === 'turn'); snap();
        const g = get(); return g.log.turns.length > n0 ? g.log.turns.at(-1) : null;
      },

      /* ── the watch and the tally ────────────────────────────────────────── */
      /** The thumb: the watch starts a few hundredths of a second either side of the instant the thumb meant. */
      watchStart: () => {
        const s = get(); if (!watch.can('START')) return;
        watch.send('START'); set({ watchRun: watch.state, w0: s.t + PRESS_SD * gaussian(rnd), w1: 0, wMaxSpeed: s.speed, lastRun: null, acts: s.acts + 1, message: null });
      },
      watchStop: () => {
        const s = get(); if (!watch.can('STOP')) return;
        const w1 = s.t + PRESS_SD * gaussian(rnd); watch.send('STOP');
        const cr = s.log.cross.filter((c) => c > s.w0 && c <= w1); const tr = s.log.turns.filter((u) => u.t > s.w0 && u.t <= w1);
        const last = {
          span: Math.max(0, w1 - s.w0), crossings: cr.length, swinging: swing.matches('swinging'), maxSpeed: s.wMaxSpeed, from: s.w0, to: w1,
          amp: tr.length ? tr.reduce((a, u) => a + Math.abs(u.x), 0) / tr.length : 0, ampStart: tr.length ? Math.abs(tr[0].x) : 0, ampEnd: tr.length ? Math.abs(tr.at(-1).x) : 0,
          side: tr.length ? Math.max(...tr.map((u) => u.side / Math.max(1e-6, Math.abs(u.x)))) : 0,
          held: s.releasedAt === null || s.releasedAt > s.w0,
        };
        set({ watchRun: watch.state, w1, lastRun: last, acts: s.acts + 1, message: null });
      },
      watchReset: () => { const s = get(); if (!watch.can('RESET')) return; watch.send('RESET'); set({ watchRun: watch.state, w0: 0, w1: 0, lastRun: null, acts: s.acts + 1, message: null }); },
      tallyUp: () => set((s) => ({ tally: Math.min(999, s.tally + 1), acts: s.acts + 1, message: null })),
      tallyReset: () => set((s) => ({ tally: 0, acts: s.acts + 1, message: null })),

      /* ── the metre rule ─────────────────────────────────────────────────── */
      /** The length from the cork's face to the top of the bob, read against the rule hung beside the thread: to half a millimetre, seen from where the eye is. */
      readRule: () => {
        const s = get(); const moving = Math.hypot(s.sw.x, s.sw.y) > 0.004;
        return { reading: scaleReading(ellOf(s), { zeroErr: s.hidden.ruleZero, eye: s.eye, par: PARALLAX.rule, noise: 0.0002 * gaussian(rnd) }), moving };
      },
      noteLength: () => {
        const s = get(); const r = get().readRule();
        if (r.moving) return say({ key: 'moving', tone: 'warn', title: 'The bob is not hanging still', detail: 'Catch it before you read the rule against its top.' });
        set({ noted: { ell: r.reading, knot: s.knot, bobId: s.bobId, standId: s.standId, at: s.t, eye: s.eye }, acts: s.acts + 1, message: { key: 'noted', tone: 'info', title: 'Length noted', detail: `${(r.reading * 100).toFixed(2)} cm, cork to the top of the bob.`, at: s.acts + 1 } });
        return undefined;
      },

      /* ── the vernier callipers ─────────────────────────────────────────── */
      setJaws: (mm) => set((s) => ({ cal: { ...s.cal, opening: Math.round(lim(Number(mm), 0, 70) * 20) / 20 }, acts: s.acts + 1, message: null })),
      setHold: (h) => { if (h === 'bob' || h === 'none') set((s) => ({ cal: { ...s.cal, hold: h }, acts: s.acts + 1, message: null })); },
      turnBob: (deg) => set((s) => ({ cal: { ...s.cal, turn: Number(deg) }, acts: s.acts + 1, message: null })),
      /** What is between the jaws and what the scales say. */
      calView: () => calViewOf(get()),
      /** Write down what the scales say: a diameter with the bob in the jaws, or the zero error with the jaws closed. */
      recordCal: () => {
        const s = get(); const v = calViewOf(s);
        if (s.cal.hold === 'bob') {
          if (!v.gripped) return say({ key: 'loose', tone: 'warn', title: 'The jaws are not on the bob', detail: 'Close the jaws until they just grip the bob, then read the scales.' });
          set({ dias: [...s.dias, { n: s.dias.length + 1, bob: s.bobId, obs: v.display.observed }], acts: s.acts + 1, message: null }); return undefined;
        }
        if (s.cal.opening > 0.6) return say({ key: 'not-closed', tone: 'warn', title: 'Close the jaws', detail: 'The zero error is what the scales say with nothing in the jaws and the jaws shut.' });
        set({ zeros: [...s.zeros, { n: s.zeros.length + 1, obs: v.display.observed }], acts: s.acts + 1, message: null }); return undefined;
      },
      clearCal: () => set((s) => ({ dias: [], zeros: [], acts: s.acts + 1, message: null })),

      /** Everything, for the verifier and the reveal: never shown. */
      peek: () => { const s = get(); return { p: paramsOf(s), sw: s.sw, log: s.log, hidden: s.hidden, t: s.t }; },
      params: () => paramsOf(get()),
      ell: () => ellOf(get()),
      reset: () => {
        rng = mulberry32(seed);
        set((s) => { const next = baseState(); for (const k of keep) next[k] = s[k]; return { ...next, speed: s.speed, bench: s.bench + 1 }; });
      },

      ...extend({ ...api, wValue }),
    };
  });

  /** What is between the jaws now, and what the two scales say, from the physical state. */
  function calViewOf(s) {
    const bob = ALL_BOBS[s.bobId]; const e = VERNIER.zeroDiv * VERNIER.lc;
    const w = s.cal.hold === 'bob' ? bob.dMm + 0.012 * Math.cos((2 * (s.cal.turn - 20) * Math.PI) / 180) : 0;
    const rest = s.cal.hold === 'bob' ? restGap(s.cal.opening, w, 0) : { gap: Math.max(0, s.cal.opening), gripped: s.cal.opening <= 0.05, loose: s.cal.opening > 0.05 };
    const parallax = VERN_EYE[s.eye] ?? 0;
    const display = vernierDisplay(VERNIER, rest.gap, e, { parallax });
    return { w, gap: rest.gap, gripped: s.cal.hold === 'bob' ? rest.gripped : s.cal.opening <= 0.6, zeroError: e, pos: rest.gap + e, parallax, display };
  }
  return { useStore, swing, watch, bobs, calViewOf, ellOf, paramsOf };
}

/** The time on the watch now, s. */
export const watchValue = (s) => (s.watchRun === 'running' ? Math.max(0, s.t - s.w0) : s.watchRun === 'stopped' ? Math.max(0, s.w1 - s.w0) : 0);
export { G };
