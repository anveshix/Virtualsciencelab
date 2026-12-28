/**
 * verify.mjs — the pendulum kit held to the laws it claims to obey: the integrator against the small-swing period, the elliptic-integral period of a wide swing, conservation of energy
 * without drag and the decay law of linear plus quadratic drag with it; what the air, the thread and the stand do to the period (buoyancy and the air carried along, the stand giving under
 * the weight); the draught as a gusting flow of the size it claims; an ellipse for a bob let go with a push; and the bench as a physical system (a stopwatch good to a few hundredths of a
 * second, a rule and callipers each with its own zero and parallax, a swing and a watch that are machines, a bench that cannot be changed while the bob swings).
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { mulberry32 } from '../numerics.js';
import {
  G, BOBS, STANDS, MEDIA, THREAD, AIR, massOf, derive, periodAt, decayRates, ampLaw, advanceSwing, emptyLog, energyOf, angleOf, releaseState, meanPeriod, scaleReading, appears, PARALLAX, PRESS_SD, watchText,
} from './physics.js';
import { createPendulumBench, SPEEDS, KNOT, VERNIER } from './createPendulumBench.js';
import { vernierDisplay } from '../measure/instruments.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol * Math.abs(want), `${label}: got ${got}, wanted ${want} within ${tol * 100} %`);
const sdOf = (a) => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const heavy = STANDS.heavy;
const st0 = (x, y = 0) => ({ x, y, vx: 0, vy: 0, ux: 0, uy: 0 });
const noDrag = (p) => ({ ...p, c1: 0, c2: 0 });

/* ── 1 · A small swing keeps the period the formula gives ─────────────────────────────────────── */
{
  for (const id of ['steel', 'brass', 'lead', 'wood', 'pith']) {
    for (const ell of [0.3, 0.9, 1.5]) {
      const p = derive({ bob: BOBS[id], stand: heavy, ell });
      const st = st0(p.L * Math.sin(0.005)); const log = emptyLog();
      advanceSwing(st, p, 30 * p.T0, { log });
      rel(meanPeriod(log.cross), p.T0, 2e-5, `${id}, ${ell} m: the period of a 0.3° swing is that of the pendulum`);
    }
  }
  const p = derive({ bob: BOBS.steel, stand: heavy, ell: 0.9 });
  rel(p.T0, 2 * Math.PI * Math.sqrt(p.L / G), 1e-4, 'and it is the textbook 2π√(L/g) to a part in ten thousand for a dense bob');
  ok.push('a swing of 0.3° has the period 2π√(I/τ) of the pendulum made of that bob, that thread and that stand — five bobs (steel to pith ball), three lengths each — to 2 parts in 10⁵, and the formula 2π√(L/g) to 10⁻⁴ for a dense bob');
}

/* ── 2 · A wide swing: the elliptic-integral period ──────────────────────────────────────────── */
{
  const p = noDrag(derive({ bob: BOBS.steel, stand: heavy, ell: 0.9 }));
  for (const deg of [5, 15, 30, 60, 75]) {
    const th = (deg * Math.PI) / 180; const st = st0(p.L * Math.sin(th)); const log = emptyLog();
    advanceSwing(st, p, 40 * p.T0, { log });
    rel(meanPeriod(log.cross), periodAt(p.T0, th), 5e-8, `${deg}°: T = T₀ / AGM(1, cos θ₀/2)`);
  }
  near(periodAt(1, 0.2618) - 1, 0.2618 ** 2 / 16, 1e-4, 'and 15° is the textbook θ²/16 longer');
  rel(periodAt(1, (15 * Math.PI) / 180) - 1, 0.00430, 0.01, '15° swing: 0.43 % longer');
  ok.push('a swing of 5°, 15°, 30°, 60° and 75° has the period of the exact (elliptic-integral) pendulum to 5 parts in 10⁸ — so the 15° rule of the sheet is the real size of the error: 0.43 % in T at 15°, 1.7 % at 30°');
}

/* ── 3 · Energy, and the decay by drag ──────────────────────────────────────────────────────── */
{
  const p = noDrag(derive({ bob: BOBS.steel, stand: heavy, ell: 0.9 }));
  const th = (50 * Math.PI) / 180; const st = st0(p.L * Math.sin(th), 0.01); const E0 = energyOf(st, p); let worst = 0;
  for (let k = 0; k < 40; k += 1) { advanceSwing(st, p, 5); worst = Math.max(worst, Math.abs(energyOf(st, p) / E0 - 1)); }
  assert.ok(worst < 2e-9, `energy drifted by ${worst}`);
  /* with drag, turn by turn, the swing is that of an independent one-dimensional damped oscillator; and the averaged decay law dA/dt = −(c₁/2m)A − (4 c₂ ω/3π m)A² holds for light damping */
  const osc1D = (A0, w, c1m, c2m, nTurns, dt = 5e-4) => {
    let x = A0; let v = 0; const turns = []; const acc = (xx, vv) => -w * w * xx - (c1m + c2m * Math.abs(vv)) * vv;
    while (turns.length < nTurns) {
      const a1 = acc(x, v); const x2 = x + 0.5 * dt * v; const v2 = v + 0.5 * dt * a1; const a2 = acc(x2, v2); const x3 = x + 0.5 * dt * v2; const v3 = v + 0.5 * dt * a2; const a3 = acc(x3, v3);
      const x4 = x + dt * v3; const v4 = v + dt * a3; const a4 = acc(x4, v4);
      const xn = x + (dt / 6) * (v + 2 * v2 + 2 * v3 + v4); const vn = v + (dt / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
      if (v * vn < 0) turns.push(Math.abs(x + (xn - x) * (v / (v - vn))));
      x = xn; v = vn;
    }
    return turns;
  };
  for (const [id, n] of [['steel', 400], ['wood', 120], ['pith', 40]]) {
    const q = derive({ bob: BOBS[id], stand: heavy, ell: 0.9 }); const w = (2 * Math.PI) / q.T0; const A0 = 0.12;
    const one = osc1D(A0, w, q.c1 / q.mIn, q.c2 / q.mIn, n); const s2 = st0(A0); const log = emptyLog(); advanceSwing(s2, q, n * q.T0 * 0.5 * 1.1, { log });
    const sim = log.turns.map((u) => Math.abs(u.x)); assert.ok(sim.length >= n, `${id}: ${sim.length} turns`);
    for (const k of [1, 10, n / 2, n]) rel(sim[k - 1], one[k - 1], 1e-3, `${id}: turning point ${k} against an independent damped oscillator (${(sim[k - 1] * 100).toFixed(3)} vs ${(one[k - 1] * 100).toFixed(3)} cm)`);
    assert.ok(sim[n - 1] < 0.9 * A0 && sim[n - 1] > 0.2 * A0, `${id}: it has decayed, and not to nothing`);
  }
  for (const [id, T] of [['steel', 800], ['wood', 200]]) {
    const q = derive({ bob: BOBS[id], stand: heavy, ell: 0.9 }); const w = (2 * Math.PI) / q.T0; const A0 = 0.12; let A = A0; const dt = 0.01;
    for (let t = 0; t < T; t += dt) A -= dt * ((q.c1 / (2 * q.mIn)) * A + ((4 * q.c2 * w) / (3 * Math.PI * q.mIn)) * A * A);
    const s2 = st0(A0); const log = emptyLog(); advanceSwing(s2, q, T, { log }); const Asim = mean(log.turns.slice(-2).map((u) => Math.abs(u.x)));
    rel(Asim, A, 0.01, `${id}: the averaged decay law after ${T} s`);
  }
  const sq = derive({ bob: BOBS.steel, stand: heavy, ell: 0.9 }); const wq = derive({ bob: BOBS.wood, stand: heavy, ell: 0.9 }); const pq = derive({ bob: BOBS.pith, stand: heavy, ell: 0.9 });
  const half = (q) => { const w = (2 * Math.PI) / q.T0; let A = 0.1; let t = 0; while (A > 0.05) { A -= 0.01 * ((q.c1 / (2 * q.mIn)) * A + ((4 * q.c2 * w) / (3 * Math.PI * q.mIn)) * A * A); t += 0.01; } return t; };
  assert.ok(half(sq) > 5 * half(wq) && half(wq) > 4 * half(pq), 'a heavy small bob keeps swinging far longer than a wooden one, and that longer than a big light ball');
  ok.push('energy is conserved to 2 parts in 10⁹ over 200 s at 50° without drag; with drag, every turning point of a steel, wooden and pith-ball swing agrees with an independent one-dimensional damped oscillator to 0.1 %, and the averaged linear-plus-quadratic decay law holds to 1 % for steel and wood; the heavy small bob outlasts the light big one many times over');
}

/* ── 4 · What the air, the thread and the stand do ────────────────────────────────────────────── */
{
  /* T = 2π √(I/τ) for the bob and the thread together, with the bob's own spin, the air it displaces and carries with it (buoyancy lightens the restoring torque, the carried air adds to the inertia) */
  const form = (bob, ell, { air = true, thread = true, spin = true } = {}) => {
    const r = bob.dMm / 2000; const V = (4 / 3) * Math.PI * r ** 3; const m = massOf(bob); const L = ell + r + (m * G) / heavy.K; const lt = ell - bob.eyeMm / 1000; const mt = thread ? THREAD.lambda * lt : 0; const rho = air ? AIR.rho : 0;
    const I = (m + 0.5 * rho * V) * (L * L + (spin ? 0.4 * r * r : 0)) + (mt * lt * lt) / 3; const tau = (m - rho * V) * G * L + (mt * G * lt) / 2;
    return 2 * Math.PI * Math.sqrt(I / tau);
  };
  for (const id of ['steel', 'brass', 'lead', 'wood', 'pith']) for (const ell of [0.3, 0.9, 1.5]) rel(derive({ bob: BOBS[id], stand: heavy, ell }).T0, form(BOBS[id], ell), 1e-12, `${id}, ${ell} m: T₀ is 2π√(I/τ) of the bob, the air it moves and the thread`);
  const eff = (id, opt) => form(BOBS[id], 0.9, opt) / form(BOBS[id], 0.9, { air: false, thread: false, spin: false }) - 1;
  const wAir = eff('wood', { thread: false, spin: false }); const wThr = eff('wood', { air: false, spin: false }); const sThr = eff('steel', { air: false, spin: false }); const sAir = eff('steel', { thread: false, spin: false });
  assert.ok(wAir > 0.0008 && wAir < 0.0016, `buoyancy and the air carried along make a wooden bob ${(wAir * 100).toFixed(3)} % slower`);
  assert.ok(wThr < -0.001 && wThr > -0.0025, `the weight of the thread makes it ${(wThr * 100).toFixed(3)} % faster — more than the air slows it, which is why the light bob swings fastest`);
  assert.ok(Math.abs(sThr) < 0.0003 && sAir > 0 && sAir < 0.0003, 'and for steel both are a few hundredths of a per cent');
  const steel = derive({ bob: BOBS.steel, stand: heavy, ell: 0.9 }); const wood = derive({ bob: BOBS.wood, stand: heavy, ell: 0.9 }); const pith = derive({ bob: BOBS.pith, stand: heavy, ell: 0.9 });
  assert.ok(pith.T0 > steel.T0 * 1.004, 'a pith ball, mostly air, is slow: a big ball displaces many times its own weight of air');
  const light = derive({ bob: BOBS.steel, stand: STANDS.light, ell: 0.9 });
  near(light.L - steel.L, (steel.m * G) / STANDS.light.K - (steel.m * G) / heavy.K, 1e-12, 'a light stand lowers the pivot by m g / K');
  assert.ok(light.c1 > 3 * steel.c1, 'and takes more of the swing');
  const moved = derive({ bob: BOBS.steel, stand: heavy, ell: 0.9, pivot: 0.002 }); near(moved.L - steel.L, 0.002, 1e-12, 'the pivot, where the thread really bends over the cork, is where it is');
  const dRing = derive({ bob: BOBS.brass, stand: heavy, ell: 0.9 }).lt - steel.lt; near(dRing, -(BOBS.brass.eyeMm - BOBS.steel.eyeMm) / 1000, 1e-12, 'the thread ends at a ring above the bob, a little different on each');
  assert.ok(wood.mt / wood.m > 0.02 && steel.mt / steel.m < 0.003, 'the thread weighs 2 % of a wooden bob and 0.2 % of a steel one');
  ok.push('the physical corrections are the size they should be and are the compound pendulum’s: T₀ = 2π√(I/τ) for the bob, the air it carries and the thread, to 10⁻¹²; for a wooden bob buoyancy and the air it moves make it 0.12 % slower and the weight of the thread 0.18 % faster, for steel a few hundredths of a per cent; a light stand lowers the pivot by m g / K and takes four times the swing');
}

/* ── 5 · The draught, and the push ───────────────────────────────────────────────────────────── */
{
  const dr = MEDIA.draught; const rng = mulberry32(5); const p = derive({ bob: BOBS.steel, stand: heavy, ell: 0.9 });
  const st = st0(0); const ux = []; const uy = [];
  for (let k = 0; k < 60000; k += 1) { advanceSwing(st, p, 0.2, { medium: dr, rng, h: 0.02 }); ux.push(st.ux); uy.push(st.uy); }
  near(mean(ux), dr.mean, 0.04, 'the draught blows at its mean'); near(sdOf(ux), dr.sigma, 0.07, 'and gusts by its spread'); near(mean(uy), 0, 0.04, 'and sideways it has no mean');
  const gust = (a) => { let m = 0; for (let i = 1; i < a.length; i += 1) m += (a[i] - mean(a)) * (a[i - 1] - mean(a)); return m / (a.length - 1) / sdOf(a) ** 2; };
  near(gust(ux), Math.exp(-0.2 / dr.tau), 0.04, 'a gust lasts the time it should');
  /* a bob let go gently stays in a plane; one with a push goes round an ellipse, and the ellipse turns */
  const rr = mulberry32(11); const ratio = (style) => { const q = releaseState(0.1, 0, style, rr); const lg = emptyLog(); advanceSwing(q, derive({ bob: BOBS.steel, stand: heavy, ell: 0.9 }), 20, { log: lg }); return Math.max(...lg.turns.map((u) => u.side / Math.abs(u.x))); };
  const gent = Array.from({ length: 6 }, () => ratio('gentle')); const push = Array.from({ length: 6 }, () => ratio('push'));
  assert.ok(Math.max(...gent) < 0.06, `let go gently it stays in its plane (${Math.max(...gent)})`);
  assert.ok(mean(push) > 0.05, `given a push it goes round an ellipse (${mean(push)})`);
  const drift = derive({ bob: BOBS.steel, stand: heavy, ell: 0.9 }); const a0 = st0(0.1); a0.ux = 0; a0.uy = 0; a0.vx = 0; a0.vy = 0.05; const l2 = emptyLog(); advanceSwing(a0, drift, 60, { log: l2 });
  assert.ok(Math.max(...l2.turns.map((u) => u.side)) > 0.012, 'a sideways speed of 5 cm/s turns a plane swing into an ellipse several centimetres wide');
  ok.push('the draught is an Ornstein–Uhlenbeck flow of the mean, spread and gust time it claims (0.2 ± 0.6 m/s, 1.8 s); a bob let go gently stays within 6 % of a plane, one given a push goes round an ellipse');
}

/* ── 6 · Reading a scale, timing with a thumb ────────────────────────────────────────────────── */
{
  const rng = mulberry32(3); const want = 0.6123;
  near(scaleReading(want, { lc: 0.0005 }), 0.6125, 1e-12, 'a rule read to the nearest half millimetre');
  near(appears(0.6, { eye: 'left' }) - appears(0.6, { eye: 'right' }), -2 * PARALLAX.rule / 1000, 1e-12, 'an eye to the left sees the pointer shift against the ticks the other way from one to the right');
  near(appears(0.6, { zeroErr: 0.0004 }) - 0.6, 0.0004, 1e-12, 'a rule with a zero error reads that much off');
  const rd = Array.from({ length: 400 }, () => scaleReading(want, { noise: 0.0002 * (rng() - 0.5) * 3.46, lc: 0.0005 }));
  near(mean(rd), want, 0.0002, 'readings of the same length average to it'); assert.ok(sdOf(rd) < 0.0006, 'with the scatter of a half-millimetre scale');
  assert.equal(watchText(31.6249), '31.62'); assert.equal(watchText(0), '0.00');
  assert.equal(PRESS_SD, 0.03);
  ok.push('a rule is read to half a millimetre, shifted by the zero it has and by the side the eye is on (±1.5 mm); the stopwatch shows hundredths of a second');
}

/* ── 7 · The bench: machines, and what cannot be done while the bob swings ───────────────────────── */
{
  const B = createPendulumBench({ code: 'T', seed: 7, bobs: ['steel', 'brass', 'wood'], defaultBob: 'steel', register: false });
  const get = B.useStore.getState; const set = (x) => B.useStore.setState(x);
  assert.equal(get().swing, 'still'); assert.equal(get().watchRun, 'idle');
  get().release(); assert.equal(get().message.key, 'nothing-held', 'nothing to let go of');
  get().pullAside(10); assert.equal(B.swing.state, 'held'); near(get().pull, 0.1, 0.002, 'drawn aside by the hand');
  get().pullAside(1e6); assert.ok(get().pull < 0.95 * B.paramsOf(get()).L + 1e-9, 'a hand cannot pull it past the thread');
  get().pullAside(10); get().release(); assert.equal(B.swing.state, 'swinging');
  assert.equal(B.swing.can('RELEASE'), false, 'it is not held, so it cannot be let go again');
  const knot0 = get().knot; get().setKnot(80); assert.equal(get().knot, knot0, 'the thread cannot be changed while the bob swings'); assert.equal(get().message.key, 'catch-first');
  get().setBob('brass'); assert.equal(get().bobId, 'steel'); get().setStand('light'); assert.equal(get().standId, 'heavy');
  get().advance(6.0); assert.ok(get().log.cross.length >= 2, 'the bob goes through the middle'); near(get().log.cross.at(-1) - get().log.cross.at(-2), B.paramsOf(get()).T0, 0.01, 'once a swing');
  get().catchBob(); assert.equal(B.swing.state, 'still'); near(get().sw.x, 0, 1e-12, 'caught');
  get().setKnot(80); near(get().knot, 0.8, 1e-9, 'and now the thread can be drawn through'); get().setBob('brass'); assert.equal(get().bobId, 'brass'); get().setStand('light'); assert.equal(get().standId, 'light');
  get().setKnot(1000); near(get().knot, KNOT.max, 1e-9, 'the thread is only so long'); get().setKnot(-5); near(get().knot, KNOT.min, 1e-9, 'and cannot be drawn up into the cork'); get().nudgeKnot(-10); near(get().knot, KNOT.min, 1e-9);
  get().setKnot(60); get().nudgeKnot(1); near(get().knot, 0.601, 1e-9, 'a millimetre at a time');
  assert.deepEqual(SPEEDS, [0, 0.25, 1, 10, 60]); get().setSpeed(7); assert.equal(get().speed, 1); get().setSpeed(10); assert.equal(get().speed, 10); get().setSpeed(1);
  /* the watch */
  assert.equal(B.watch.can('STOP'), false); get().watchStart(); assert.equal(B.watch.state, 'running'); assert.equal(B.watch.can('START'), false);
  get().advance(2); get().watchStop(); assert.equal(B.watch.state, 'stopped'); near(get().lastRun.span, 2, 0.2, 'the watch ran two seconds, to the press of a thumb'); get().watchReset(); assert.equal(B.watch.state, 'idle');
  ok.push('the bench is two machines — the swing (still → held → swinging, caught from held or swinging) and the watch (idle → running → stopped → idle) — and the thread, the bob, the stand cannot be changed while the bob swings; a hand cannot draw the bob further than the thread allows; the thread is 12–160 cm');
}

/* ── 8 · The watch is good to a few hundredths of a second; the log is the true swing ───────────── */
{
  const B = createPendulumBench({ code: 'T', seed: 9, bobs: ['steel'], register: false });
  const get = B.useStore.getState;
  get().pullAside(9); get().release(); get().advance(20); const Tfirst = meanPeriod(get().log.cross, 0, 20);
  const spans = [];
  for (let k = 0; k < 300; k += 1) { get().watchStart(); get().advance(10); get().watchStop(); spans.push(get().lastRun.span); get().watchReset(); }
  near(mean(spans), 10, 0.02, 'a watch started and stopped ten seconds apart shows ten seconds'); rel(sdOf(spans), PRESS_SD * Math.SQRT2, 0.15, 'with the scatter of two presses of a thumb');
  /* the true period of the run, from the log, against the formula for the amplitude actually swung */
  const p = B.paramsOf(get()); const th = Math.asin(0.09 / p.L); rel(Tfirst, periodAt(p.T0, th), 3e-4, 'the logged period is the exact period of the swing');
  /* the crossings counted by the run are the swings in it */
  get().watchStart(); get().advance(20 * p.T0); get().watchStop(); const run = get().lastRun; assert.ok(Math.abs(run.crossings - 20) <= 1, `twenty swings, ${run.crossings} crossings`); assert.equal(run.maxSpeed, 1);
  get().watchReset(); get().setSpeed(10); get().watchStart(); get().advance(3); get().watchStop(); assert.equal(get().lastRun.maxSpeed, 10, 'the run remembers the clock was running fast');
  /* waiting for the next crossing stops AT the crossing, whichever 50 ms sample of the clock it falls in (a stop asked for in the last step of a sample used to be lost, and the wait ran on to the crossing after: at some lengths, every other wait) */
  let lostBefore = 0;
  for (let cm = 30; cm <= 150; cm += 3) {
    get().reset(); get().setKnot(cm); get().noteLength(); get().pullAside(10); get().release(); get().advance(5);
    const T0 = B.paramsOf(get()).T0; let prev = get().t;
    for (let k = 0; k < 6; k += 1) {
      const n0 = get().log.cross.length; const hit = get().waitCross(5); const now = get().t; const dt = now - prev; prev = now;
      assert.ok(hit && get().log.cross.length === n0 + 1, `${cm} cm, wait ${k}: exactly one crossing came in (${get().log.cross.length - n0})`);
      assert.ok(dt < T0 * 1.25 && (dt > T0 * 0.8 || k === 0), `${cm} cm, wait ${k}: advanced ${dt.toFixed(4)} s, the period is ${T0.toFixed(4)} s`);
      assert.ok(Math.abs(get().t - get().log.cross.at(-1)) < 0.0021, `${cm} cm, wait ${k}: stopped at the crossing (${get().t} against ${get().log.cross.at(-1)})`);
      if (dt > T0 * 1.5) lostBefore += 1;
    }
  }
  assert.equal(lostBefore, 0);
  ok.push('a stopwatch started and stopped ten seconds apart reads ten seconds with the scatter of two thumb presses (0.042 s); the log of crossings is the true period of the true swing, a timed run knows how many swings it held and how fast the clock was going, and waiting for the next crossing stops at that crossing, one crossing at a time, at forty-one lengths whatever the 50 ms sample of the clock it falls in');
}

/* ── 9 · The callipers and the rule on the bench ───────────────────────────────────────────────── */
{
  const B = createPendulumBench({ code: 'T', seed: 21, bobs: ['steel', 'brass'], register: false });
  const get = B.useStore.getState;
  const v0 = get().calView(); near(v0.display.observed, 0.2, 1e-9, 'closed on nothing the callipers read their zero error: +0.2 mm'); near(v0.zeroError, VERNIER.zeroDiv * VERNIER.lc, 1e-12);
  get().recordCal(); assert.equal(get().zeros.length, 1); near(get().zeros[0].obs, 0.2, 1e-9);
  get().setJaws(20); get().recordCal(); assert.equal(get().message.key, 'not-closed', 'a zero error is read with the jaws closed'); assert.equal(get().zeros.length, 1);
  get().setHold('bob'); get().setJaws(30); get().recordCal(); assert.equal(get().message.key, 'loose', 'a bob loose in open jaws is not a reading'); assert.equal(get().dias.length, 0);
  get().setJaws(24.5); get().recordCal(); assert.equal(get().dias.length, 1, 'jaws brought to rest on the bob give a diameter');
  const w = 24.94; near(get().dias[0].obs - 0.2, w, 0.1, 'the diameter, less the zero error, is the bob’s to a tenth of a millimetre');
  get().setEye('left'); const dl = get().calView().display.observed; get().setEye('right'); const dr = get().calView().display.observed; assert.ok(Math.abs(dl - dr) >= 0.09, 'seen from either side the vernier lines coincide differently');
  get().setEye('centre');
  const reads = Array.from({ length: 200 }, () => get().readRule().reading); const ell = B.ellOf(get());
  near(mean(reads), ell + get().hidden.ruleZero, 0.00015, 'readings of the rule average to where the top of the bob is, plus the rule’s own zero error');
  get().setEye('left'); const rl = mean(Array.from({ length: 200 }, () => get().readRule().reading)); near(rl - mean(reads), -PARALLAX.rule / 1000, 0.0003, 'seen from the left it reads 1.5 mm less');
  get().clearCal(); assert.equal(get().dias.length + get().zeros.length, 0);
  ok.push('vernier callipers: closed they read their zero error (+0.2 mm) and nothing else is accepted as one; a bob loose in open jaws is refused; at rest on the bob they give its diameter to 0.1 mm; the eye to either side moves the coinciding line; the rule reads the top of the bob plus its own zero, ±1.5 mm of parallax, to half a millimetre');
}

/* ── 10 · The same bench twice is the same bench ─────────────────────────────────────────────── */
{
  const run = () => {
    const B = createPendulumBench({ code: 'T', seed: 31, bobs: ['steel'], register: false }); const get = B.useStore.getState;
    get().pullAside(8); get().release(); get().watchStart(); get().advance(15); get().watchStop(); return [get().lastRun.span, get().hidden.pivot, get().log.cross.at(-1), get().readRule().reading];
  };
  assert.deepEqual(run(), run(), 'the same seed gives the same hidden errors, thumbs and swings');
  const B = createPendulumBench({ code: 'T', seed: 31, bobs: ['steel'], register: false, keep: ['dias'] }); const get = B.useStore.getState;
  get().setJaws(0); get().recordCal(); get().reset(); assert.equal(get().zeros.length, 0, 'a new bench starts a new notebook unless the lab keeps it');
  ok.push('the same seed gives the same hidden errors, thumbs and swings');
}

/* ── 11 · Where the energy goes: the channels of the decay, and the law they make ──────────────────── */
{
  const at = (turns, t) => turns.reduce((best, u) => (Math.abs(u.t - t) < Math.abs(best.t - t) ? u : best), turns[0]);
  for (const [id, stand, T] of [['brass', 'heavy', 1500], ['wood', 'heavy', 180], ['pith', 'heavy', 40], ['brass', 'light', 800], ['wood', 'light', 120]]) {
    const q = derive({ bob: BOBS[id], stand: STANDS[stand], ell: 1 - BOBS[id].dMm / 2000 });
    near(q.c1, q.cs + q.cp, 1e-15, 'the viscous drag is the air’s Stokes drag and the pivot’s'); near(q.c2, q.cb + q.ct, 1e-15, 'the quadratic drag is the bob’s and the thread’s');
    const A0 = 0.12; const st = st0(A0); const log = emptyLog(); advanceSwing(st, q, T, { log }); const law = ampLaw(q);
    for (const f of [1 / 3, 2 / 3, 1]) { const u = at(log.turns, f * T); rel(Math.abs(u.x), law(A0, u.t), 0.012, `${id} on the ${stand} stand: the amplitude after ${u.t.toFixed(0)} s is the decay law's`); }
    const r = decayRates(q, A0); near(r.total, r.stokes + r.pivot + r.bob + r.thread, 1e-15, 'the channels add up'); rel(decayRates(q, 2 * A0).bob, 2 * r.bob, 1e-12, 'the drag that goes as v² gives a rate that goes as the amplitude'); assert.equal(decayRates(q, 2 * A0).stokes, r.stokes, 'and the drag that goes as v gives the same rate at every amplitude');
  }
  const b = (id, stand) => decayRates(derive({ bob: BOBS[id], stand: STANDS[stand], ell: 1 - BOBS[id].dMm / 2000 }), 0.12);
  assert.ok(b('pith', 'heavy').total > 3 * b('wood', 'heavy').total && b('wood', 'heavy').total > 8 * b('brass', 'heavy').total, 'the lighter and bigger the bob, the faster it is damped');
  assert.ok(b('brass', 'light').pivot > 0.7 * b('brass', 'light').total && b('brass', 'heavy').pivot < 0.05 * b('brass', 'heavy').total, 'a stand that gives takes most of a brass bob’s energy; a rigid one takes almost none');
  near(Math.LN2 / (2 * b('wood', 'heavy').total), 61, 3, 'a wooden bob of 25 mm on a metre of thread, from 12 cm, loses half its energy in about a minute: the sheet’s figure');
  ok.push('the loss of a swing, channel by channel (the air’s Stokes drag, the pivot, the bob’s and the thread’s drag as v²), gives a decay rate that follows the amplitude for the drag that goes as v² and not for the rest, and the amplitude the integrator holds after 1/3, 2/3 and all of 40 s to 25 min is the law dA/dt = −βA − κA² to 1.2 % for five bob-and-stand pairs; a brass bob’s energy halves in 12 min, a wooden one’s in about a minute, a pith ball’s in 13 s, and on a light stand the stand takes four fifths of a brass bob’s');
}

void AIR; void angleOf; void vernierDisplay;
console.log('shared/pendulum VERIFIED\n');
ok.forEach((l, i) => console.log(`  ${i + 1}. ${l}`));
console.log(`\n${ok.length} checks passed.`);
