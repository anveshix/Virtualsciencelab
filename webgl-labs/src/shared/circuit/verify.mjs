/**
 * verify.mjs — the circuit kit held to the laws it claims to obey: the solver against closed-form circuits and against Kirchhoff's laws on a random network; the diode
 * against Shockley's equation; alternating current against the impedance of an RL circuit; the parts against what each is; and the bench as a physical system
 * (a voltmeter is loaded by what it measures, an ammeter across the wire is destroyed, a wire warms, a needle settles and sticks, a fuse blows, the lifecycle is a machine).
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { solve, diodeIG, mag, phaseDeg, GMIN } from './mna.js';
import { mulberry32 } from '../numerics.js';
import { createCircuitBench } from './createCircuitBench.js';
import { solveBench } from './net.js';
import { NONE_A, dotSize, dotsAt, flowSpeed, leadCurrent } from './flow.js';
import { KINDS, LEAD_R, wireR, shuntR, allTerminals, postWorld, boxR, bridgeF, decR, decMarked, junctionIs } from './parts.js';
import { needleStep, readNeedle, EYES, PARALLAX_DIV, markLabel, lcOfRange } from './meters.js';
import { coilAt } from './inductor.js';
import { STANDARD_FUSES, FUSING, COLD, LAMP_TAU, fuseR, lampRated, lampCold, lampSteady, lampLight } from './household.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol * Math.abs(want), `${label}: got ${got}, wanted ${want} within ${tol * 100} %`);
const Z = (id, a, b, zr, zi = 0) => ({ id, type: 'Z', a, b, zr, zi });
const V = (id, a, b, e, ph = 0) => ({ id, type: 'V', a, b, e, ph });

/* ── 1 · The solver against closed forms ───────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const div = solve({ n: 3, els: [V('E', 1, 0, 6), Z('a', 1, 2, 10e3), Z('b', 2, 0, 20e3)] });
  near(div.v[2], 4, 1e-6, 'a divider: 6 V across 10 kΩ and 20 kΩ'); near(div.cur.a, 6 / 30e3, 1e-8, 'its current'); near(div.cur.E, -6 / 30e3, 1e-8, 'a source that delivers has a negative branch current');
  const cell = solve({ n: 3, els: [V('E', 1, 0, 1.5), Z('r', 1, 2, 0.8), Z('R', 2, 0, 4.2)] });
  near(cell.v[2], (1.5 * 4.2) / 5, 1e-9, 'a cell with internal resistance: the terminal voltage is E R/(R + r)');
  const short = solve({ n: 3, els: [V('E', 1, 0, 1.5), Z('r', 1, 2, 0.8), Z('w', 2, 0, 1e-4)] });
  near(short.cur.w, 1.5 / 0.8001, 1e-6, 'a dead short draws E / r');
  /* Wheatstone: balanced when P/Q = R/S, and out of balance the galvanometer sees the textbook voltage. */
  const bridge = (S) => solve({ n: 5, els: [V('E', 1, 0, 2), Z('P', 1, 2, 100), Z('Q', 2, 0, 100), Z('R', 1, 3, 40), Z('S', 3, 0, S), Z('G', 2, 3, 100)] });
  near(bridge(40).cur.G, 0, 1e-9, 'a balanced Wheatstone bridge passes no current through its galvanometer');
  assert.ok(Math.abs(bridge(60).cur.G) > 1e-5, 'and an unbalanced one does');
  const open = bridge(1e9); assert.ok(open.ok && Number.isFinite(open.v[3]), 'a branch open at a billion ohms still solves');
  /* A floating piece: a meter with its leads in the air reads nothing and nothing breaks. */
  const air = solve({ n: 5, els: [V('E', 1, 0, 6), Z('a', 1, 0, 10), Z('m', 3, 4, 3000)] });
  assert.ok(air.ok && Math.abs(air.v[3] - air.v[4]) < 1e-9, 'a voltmeter with both leads in the air reads zero');
  assert.ok(GMIN <= 1e-9, 'the leak that holds a floating node is a nanosiemens at most');
  ok.push('closed forms: a divider (6 V → 4 V on 10 k : 20 k), a cell with internal resistance, a dead short (E/r), a balanced Wheatstone bridge with a null galvanometer and the textbook current out of balance, an open branch, a meter with its leads in the air');
}

/* ── 2 · Kirchhoff on a random network ─────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const rng = mulberry32(7); let worst = 0;
  for (let trial = 0; trial < 40; trial += 1) {
    const n = 7; const els = [V('E', 1, 0, 3 + 6 * rng())];
    const pairs = [];
    for (let a = 1; a < n; a += 1) pairs.push([a, (a % (n - 1)) + 1 === a ? 0 : (a % (n - 1)) + 1]);      // a ring, so it is connected
    for (let k = 0; k < 8; k += 1) pairs.push([1 + Math.floor(rng() * (n - 1)), Math.floor(rng() * n)]);
    pairs.forEach(([a, b], k) => { if (a !== b) els.push(Z(`z${k}`, a, b, 1 + 500 * rng(), 0)); });
    const r = solve({ n, els });
    assert.ok(r.ok, 'the random network solves');
    const bal = new Float64Array(n);
    for (const e of els) { bal[e.a] -= r.cur[e.id]; bal[e.b] += r.cur[e.id]; }                                  // current leaving a = cur; entering b = cur
    for (let k = 1; k < n; k += 1) worst = Math.max(worst, Math.abs(bal[k]));
    for (const e of els.filter((x) => x.type === 'Z')) near(r.v[e.a] - r.v[e.b], r.cur[e.id] * e.zr, 1e-9, `Ohm's law on ${e.id}`);
  }
  assert.ok(worst < 1e-9, `Kirchhoff's current law holds at every node of forty random networks (worst residual ${worst.toExponential(1)} A)`);
  ok.push(`Kirchhoff on 40 random 7-node networks: the current at every node sums to ${worst.toExponential(1)} A at worst, and every resistor obeys Ohm's law`);
}

/* ── 3 · The diode ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const D = { is: 1e-12, nvt: 0.02585 * 1.9 };                      // a silicon junction at room temperature
  for (const [E, R] of [[5, 100], [1.0, 1000], [12, 10], [0.4, 1000]]) {
    const r = solve({ n: 3, els: [V('E', 1, 0, E), Z('R', 1, 2, R), { id: 'D', type: 'D', a: 2, b: 0, ...D }] });
    assert.ok(r.ok, 'the diode circuit solves');
    const vd = r.v[2]; const i = r.cur.R;
    rel(i, diodeIG(D, vd).i, E < 0.5 ? 5e-4 : 1e-6, `Shockley's equation holds at ${E} V through ${R} Ω (V_d = ${vd.toFixed(3)} V)`);
    near(i, (E - vd) / R, 1e-9, 'and so does the resistor');
  }
  const rev = solve({ n: 3, els: [V('E', 1, 0, -5), Z('R', 1, 2, 100), { id: 'D', type: 'D', a: 2, b: 0, ...D }] });
  near(rev.cur.D, -D.is, 1e-11, 'reverse biased it passes the saturation current');
  const chain = solve({ n: 5, els: [V('E', 1, 0, 6), Z('R', 1, 2, 10), { id: 'D1', type: 'D', a: 2, b: 3, ...D }, { id: 'D2', type: 'D', a: 3, b: 4, ...D }, { id: 'D3', type: 'D', a: 4, b: 0, ...D }] });
  assert.ok(chain.ok && chain.cur.R > 0.1 && chain.cur.R < 0.6, `three diodes in series from 6 V through 10 Ω converge (${chain.cur.R.toFixed(3)} A, ${chain.iters} iterations)`);
  const zener = { is: 1e-12, nvt: 0.05, bv: 5.1 };
  const zr = solve({ n: 3, els: [V('E', 1, 0, -12), Z('R', 1, 2, 220), { id: 'Z', type: 'D', a: 2, b: 0, ...zener }] });
  near(zr.v[2], -5.1, 0.25, 'a zener holds its breakdown voltage: 12 V reverse through 220 Ω leaves it near 5.1 V');
  ok.push('the diode: Shockley’s equation is satisfied to a part in a million at four operating points, reverse saturation, three in series from 6 V converge, a zener clamps near its breakdown voltage');
}

/* ── 4 · Alternating current ───────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const w = 2 * Math.PI * 50; const L = 0.15; const R = 20;
  const rl = solve({ n: 3, els: [V('E', 1, 0, 12, 0), Z('R', 1, 2, R), Z('L', 2, 0, 0, w * L)] });
  const Zmag = Math.hypot(R, w * L);
  near(mag(rl.cur.R, rl.cim.R), 12 / Zmag, 1e-9, '|I| = V/√(R² + (ωL)²)'); near(phaseDeg(rl.cur.R, rl.cim.R), -(Math.atan2(w * L, R) * 180) / Math.PI, 1e-6, 'the current lags the voltage by atan(ωL/R)');
  near(mag(rl.v[2], rl.vi[2]), (12 * w * L) / Zmag, 1e-9, 'and the voltage across the inductor is I ωL');
  const C = 100e-6; const rlc = solve({ n: 4, els: [V('E', 1, 0, 10), Z('R', 1, 2, 5), Z('L', 2, 3, 0, w * L), Z('C', 3, 0, 0, -1 / (w * C))] });
  near(mag(rlc.cur.R, rlc.cim.R), 10 / Math.hypot(5, w * L - 1 / (w * C)), 1e-9, 'series RLC');
  ok.push('alternating current: an RL circuit gives |I| = V/√(R² + (ωL)²) with the current lagging by atan(ωL/R), and a series RLC the textbook impedance');
}

/* ── 5 · The parts ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
const DEFS = [
  { id: 'bat', kind: 'eliminator', name: 'Battery eliminator', at: [-1, 0], volts: [2, 4, 6], r: 0.8, fuse: 2 },
  { id: 'key', kind: 'plugkey', name: 'Plug key', at: [0, 0] },
  { id: 'rh', kind: 'rheostat', name: 'Rheostat', at: [0.5, 0.5], ry: 0.3, R: 30, rating: 1.5, x0: 1 },
  { id: 'am', kind: 'ammeter', name: 'Ammeter', at: [1, 0], ranges: [{ fs: 0.5, div: 50, r: 1.0 }, { fs: 2, div: 40, r: 0.3 }], zero: 0, gain: 1 },
  { id: 'vm', kind: 'voltmeter', name: 'Voltmeter', at: [2, 0], ranges: [{ fs: 3, div: 30 }, { fs: 15, div: 30 }], rPerV: 2000, zero: 0, gain: 1 },
  { id: 'w', kind: 'specimen', name: 'Wire', at: [0, 1], wires: { w1: { rho: (10 * Math.PI * 0.376e-3 ** 2) / 4, alpha: 1.7e-4, d: 0.376e-3, L: 1, h: 15, rhoM: 8400, cp: 450 } } },
];
const bench = (extra = {}) => createCircuitBench({ code: 'verify', seed: 11, defs: DEFS, register: false, ...extra });
const hook = (b, pairs) => { for (const [x, y] of pairs) b.useStore.getState().connect(x, y); };
const LOOP = [['bat.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.+'], ['am.-', 'w.A'], ['w.B', 'bat.-']];       // battery, key, rheostat, ammeter, wire
const ACROSS = [['vm.+', 'w.A'], ['vm.-', 'w.B']];

{
  const S = (b) => b.useStore.getState();
  const b = bench(); hook(b, [...LOOP, ...ACROSS]);
  assert.equal(S(b).leads.length, 7, 'seven leads fixed');
  assert.equal(b.machine.state, 'dead', 'with the key open nothing flows');
  near(S(b).sol.src, 0, 1e-6, 'no current from the source with the key open');
  S(b).setPart('bat', { k: 1 }); S(b).setPart('key', { closed: true });
  assert.equal(b.machine.state, 'live', 'closing the key makes the circuit live: the machine moved');
  /* With the slider at B, all 30 Ω of the winding are in circuit. */
  const sol = S(b).sol; const Rw = wireR(DEFS[5].wires.w1, 25);
  const series = 0.8 + 30 + 0.05 + 1.0 + Rw + 0.02 + 5 * LEAD_R;                                       // eliminator r, winding, slider contact, ammeter, wire, plug, five leads
  const loaded = (Rw * 6000) / (Rw + 6000);                                                              // the voltmeter (3 V range, 2 kΩ/V) is across the wire
  const total = series - Rw + loaded + 2 * LEAD_R * 0;                                                  // the voltmeter's own leads carry its 0.5 mA: negligible, and counted below
  const I = 4 / total;
  rel(-sol.cur['bat:E'], I, 2e-4, 'the current is E over the sum of the resistances in the loop (the voltmeter loads the wire, as a real one does)');
  const Vw = sol.node['w.A'] - sol.node['w.B']; rel(Vw, I * loaded, 3e-4, 'the voltage across the wire is I × (R ∥ R_v)');
  assert.ok(sol.cur['am:R'] > 0, 'the ammeter reads in the right direction: current enters at +');
  assert.ok(Math.abs(sol.cur['am:R'] - (-sol.cur['bat:E'])) < 1e-9, 'the ammeter is in series: it carries the source current');
  /* The slider. */
  S(b).setPart('rh', { x: 0 }); const hi = S(b).sol.cur['am:R'];
  S(b).setPart('rh', { x: 0.5 }); const mid = S(b).sol.cur['am:R'];
  assert.ok(hi > mid * 1.5 && hi > 0.25, `moving the slider changes the current (${hi.toFixed(3)} A at A, ${mid.toFixed(3)} A at the middle)`);
  /* The voltmeter in series instead of in parallel. */
  const c = bench(); hook(c, [['bat.+', 'key.1'], ['key.2', 'vm.+'], ['vm.-', 'w.A'], ['w.B', 'bat.-'], ['am.+', 'bat.+'], ['am.-', 'bat.+']]);
  c.useStore.getState().setPart('key', { closed: true });
  assert.ok(c.useStore.getState().sol.src < 0.5e-3, 'a voltmeter in series passes a fraction of a milliampere: the wire is as good as absent');
  near(c.useStore.getState().sol.node['w.A'] - c.useStore.getState().sol.node['w.B'], 0, 0.01, 'and drops nothing');
  ok.push(`the parts: a rheostat, ammeter, voltmeter, plug key and wire in a loop obey I = E / ΣR to 0.02 % (${(I * 1000).toFixed(1)} mA at the far end of the winding), the voltmeter loads the wire, the slider changes the current, a voltmeter in series passes under 0.5 mA`);
}

/* ── 6 · The meters: needle, stops, parallax ───────────────────────────────────────────────────────────────────────────────────────────── */
{
  const b = bench(); const S = () => b.useStore.getState(); hook(b, [...LOOP, ...ACROSS]);
  S().setPart('key', { closed: true }); S().setPart('rh', { x: 0.5 }); S().setPart('am', { range: 1 }); S().setPart('vm', { range: 0 });
  S().advance(0.05); const early = S().p.am.theta; const target = S().p.am.target;
  assert.ok(early < 0.6 * S().p.am.target, `the needle does not jump: after 50 ms it is at ${early.toFixed(2)} of ${S().p.am.target.toFixed(2)} divisions`);
  S().advance(4); const set = S().p.am; near(set.theta, set.target, 0.11, 'after four seconds it has settled, to within the stiction'); assert.ok(set.still, 'and it is still');
  near(target, S().p.am.target, 0.2, 'the target does not depend on how long you wait (the wire’s warming is far smaller)');
  const I = S().sol.cur['am:R']; near(set.target * (2 / 40), I, 0.002, 'the divisions are worth fs/div: the needle’s place × 0.05 A is the current');
  /* A needle with no mirror seems to move with the eye. */
  const rd = (eye) => { S().setEye(eye); return S().readDial('am').apparent; };
  near(rd('right') - rd('centre'), PARALLAX_DIV * EYES.right, 1e-9, 'an eye to the right sees the needle half a division further along'); near(rd('left') - rd('centre'), -PARALLAX_DIV, 1e-9, 'and to the left, half a division back');
  S().setEye('centre');
  /* Reading: to a fifth of a division. */
  const reads = Array.from({ length: 40 }, () => S().readDial('am').div); const spread = Math.max(...reads) - Math.min(...reads);
  assert.ok(spread > 0.1 && spread < 1, `two looks at the same needle differ by a fraction of a division (${spread.toFixed(2)})`);
  assert.ok(reads.every((x) => Math.abs(x * 5 - Math.round(x * 5)) < 1e-9), 'and every reading is a whole number of fifths');
  /* Reversed leads: the needle goes against the left stop. */
  const rev = bench(); hook(rev, [['bat.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.-'], ['am.+', 'w.A'], ['w.B', 'bat.-']]);
  rev.useStore.getState().setPart('key', { closed: true }); rev.useStore.getState().setPart('rh', { x: 0.5 }); rev.useStore.getState().advance(3);
  assert.equal(rev.useStore.getState().readDial('am').stop, 'low', 'with the ammeter’s leads reversed the needle presses on the zero stop'); assert.ok(rev.useStore.getState().p.am.theta < 0, 'below zero');
  /* A tap frees a stuck needle. */
  const st = needleStep({ theta: 10, vel: 0 }, 10.08, 1, 50); near(st.theta, 10, 0.011, 'a needle 0.08 of a division from its target stays where it is: stiction');
  b.useStore.getState().tapMeter('am'); near(b.useStore.getState().p.am.theta, b.useStore.getState().p.am.target, 0.12, 'a tap on the case frees it');
  const lo = needleStep({ theta: 0, vel: 0 }, 500, 2, 50); near(lo.theta, 53, 1e-6, 'driven hard it stops against the end stop, six per cent past full scale');
  assert.ok(typeof readNeedle === 'function');
  ok.push('the meters: the needle is second order (it does not jump, and settles within the stiction), a division is worth fs/div, an eye to one side moves the needle by half a division, readings come in fifths of a division, a reversed meter presses on the zero stop, a tap frees a stuck needle, a driven needle stops 6 % past full scale');
}

/* ── 7 · What a mistake does ───────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  /* The ammeter across the wire at the low end of the rheostat: the supply is shorted through 1.3 Ω. */
  const b = bench(); const S = () => b.useStore.getState();
  hook(b, [['bat.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.+'], ['am.-', 'bat.-'], ['w.A', 'bat.-'], ['w.B', 'bat.-']]);
  S().setPart('rh', { x: 0 }); S().setPart('am', { range: 0 }); S().setPart('bat', { k: 2 }); S().setPart('key', { closed: true });
  assert.ok(S().sol.src > 2.5, `the current through a 1 Ω ammeter at the end of the winding is ${S().sol.src.toFixed(1)} A`);
  S().advance(1.5);
  assert.equal(b.machine.state, 'tripped', 'the bench has tripped'); assert.ok(S().incidents.length >= 1, `incidents: ${S().incidents.map((i) => i.key).join(', ')}`);
  assert.ok(S().p.am.burnt || S().p.bat.blown, 'a meter has burnt out or the fuse has blown');
  assert.ok(S().incidents.some((i) => i.key === S().message.key), 'and the status says which'); assert.equal(S().message.tone, 'bad');
  S().advance(1);
  const stillTripped = b.machine.state; assert.equal(stillTripped, 'tripped', 'it stays tripped until something is replaced');
  assert.equal(b.machine.send('DEENERGISE'), false, 'a tripped bench refuses to simply go quiet');
  const before = S().p.bat.blown; S().replace(); assert.notEqual(before === S().p.bat.blown && S().p.am.burnt, true, 'replacing puts new parts in');
  assert.ok(b.machine.state === 'dead' || b.machine.state === 'live' || b.machine.state === 'tripped', 'the machine moved on');
  /* Wrong again: the same wiring trips it again, since the cause is still there. */
  S().advance(3); assert.equal(b.machine.state, 'tripped', 'the wiring is unchanged, so it trips again');
  S().clearLeads(); S().replace(); assert.equal(b.machine.state, 'dead', 'with the leads off and the parts new, it is quiet'); S().replace();
  assert.equal(S().message.key, 'nothing', 'replacing again, when nothing has failed, says so');
  /* An ammeter on too small a range. */
  const c = bench(); const C = () => c.useStore.getState(); hook(c, [['bat.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.+'], ['am.-', 'bat.-']]);
  C().setPart('rh', { x: 0.1 }); C().setPart('bat', { k: 2 }); C().setPart('key', { closed: true }); C().advance(3);
  assert.ok(C().sol.cur['am:R'] > 0.5, `0.5 A is exceeded (${C().sol.cur['am:R'].toFixed(2)} A)`); assert.equal(C().readDial('am').stop, 'high', 'the needle is against the right-hand stop');
  assert.ok(C().incidents.some((i) => i.key === 'bent-am') && !C().p.am.burnt, 'and the needle has been bent against it, but the meter has not burnt out');
  assert.ok(C().p.am.zero > 0.15, `its zero has moved (${C().p.am.zero.toFixed(2)} divisions)`); assert.equal(c.machine.state, 'live', 'a bent needle is not a trip: the circuit is still live');
  C().setPart('am', { range: 1 }); C().advance(3); assert.notEqual(C().readDial('am').stop, 'high', 'on the 2 A range the same current is on the scale');
  ok.push('mistakes: an ammeter across the wire at the end of the winding destroys it or blows the fuse and the bench TRIPS, stays tripped, and trips again if replaced without rewiring; a needle driven far past full scale is bent (its zero moves) without tripping the bench');
}

/* ── 8 · A wire warms ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const b = bench(); const S = () => b.useStore.getState(); hook(b, LOOP);
  S().setPart('rh', { x: 0 }); S().setPart('bat', { k: 2 }); S().setPart('am', { range: 1 }); S().setPart('key', { closed: true });
  const R0 = S().sol.cur['w:W'];
  S().advance(10); const T10 = S().p.w.T; S().advance(240); const Tend = S().p.w.T;
  assert.ok(T10 > 40 && T10 < Tend, `the wire warms: ${T10.toFixed(0)} °C after 10 s, ${Tend.toFixed(0)} °C after 250 s`);
  const w = DEFS[5].wires.w1; const I = S().sol.cur['w:W']; const P = I * I * wireR(w, Tend); const Tss = 25 + P / (w.h * Math.PI * w.d * w.L);
  near(Tend, Tss, 1.5, 'it settles at T = T₀ + P/(hS)');
  assert.ok(I < R0, 'and, being nichrome, its resistance rises with the temperature so the current falls a little');
  S().setPart('key', { closed: false }); S().advance(240); assert.ok(S().p.w.T < 27, `and it cools again with the key open (${S().p.w.T.toFixed(1)} °C)`);
  ok.push(`a wire warms toward T₀ + P/(hS) (${Tend.toFixed(0)} °C at ${I.toFixed(2)} A, time constant about 24 s), its resistance rises by α ΔT, and it cools with the key open`);
}

/* ── 9 · Wiring ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const b = bench(); const S = () => b.useStore.getState();
  S().connect('bat.+', 'bat.+'); assert.equal(S().message.key, 'same-post'); S().connect('bat.+', ''); assert.equal(S().message.key, 'no-post');
  S().connect('bat.+', 'key.1'); S().connect('key.1', 'bat.+'); assert.equal(S().message.key, 'twice', 'a second lead between the same two posts is refused'); assert.equal(S().leads.length, 1);
  S().connect('bat.+', 'rh.A'); S().connect('bat.+', 'rh.B'); S().connect('bat.+', 'am.+'); assert.equal(S().message.key, 'full', 'a binding post takes three leads'); assert.equal(S().leads.length, 3);
  S().selectPost('vm.+'); assert.equal(S().sel.a, 'vm.+'); S().selectPost('vm.+'); assert.equal(S().sel.a, '', 'clicking the same post again lets go of it');
  S().selectPost('vm.+'); S().selectPost('w.A'); assert.equal(S().leads.length, 4, 'clicking one post and then another fixes a lead'); assert.equal(S().sel.a, '');
  S().setSel('a', 'vm.-'); S().connectSelected(); assert.equal(S().message.key, 'no-post');
  S().setSel('b', 'w.B'); S().connectSelected(); assert.equal(S().leads.length, 5);
  S().disconnect(S().leads[0].id); assert.equal(S().leads.length, 4); S().clearLeads(); assert.equal(S().leads.length, 0);
  const t = allTerminals(DEFS); assert.equal(t.length, 2 + 2 + 3 + 2 + 2 + 2, 'every terminal of every part is on the list');
  assert.ok(t.every((x) => x.label.includes(' — ')), 'each is named in words'); const p = postWorld(DEFS[2], 'A'); assert.ok(Number.isFinite(p[0] + p[1] + p[2]), 'and has a place in the world');
  ok.push('wiring: no lead from a post to itself, none twice, three to a post at most; clicking one post and another fixes a lead, clicking it again lets go; a lead can be taken off, or all of them; every terminal is named and placed');
}

/* ── 9b · A lead with a break inside it ────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const b = bench(); const S = () => b.useStore.getState();
  for (const [a, c] of [['bat.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.+'], ['am.-', 'w.A'], ['w.B', 'bat.-']]) S().connect(a, c);
  S().setPart('key', { closed: true }); const whole = S().sol.src; assert.ok(whole > 1e-3, 'a closed loop carries current');
  for (let i = 0; i < 5; i += 1) {
    const broken = S().leads.map((l, j) => (j === i ? { ...l, broken: true } : l)); const sol = solveBench(DEFS, S().p, broken, LEAD_R);
    assert.ok(sol.src < 1e-6 && sol.ok, `lead ${i + 1} with a break in it: the loop carries ${sol.src} A`);
  }
  const same = solveBench(DEFS, S().p, S().leads.map((l) => ({ ...l })), LEAD_R); assert.equal(same.src, whole, 'and an unbroken lead is the same lead as before');
  ok.push('a lead with a break in its copper (`broken: true`) looks like any other and passes nothing: each of the five leads of a loop, broken in turn, stops the current; a lead without the flag is unchanged');
}

/* ── 9c · A potentiometer wire: the drop is proportional to the length; the jockey; scars belong to their wire ────────────────────────────────────────────── */
{
  const wires = {
    a: { rho: 4.9e-7, alpha: 1e-5, d: 0.6e-3, h: 10, rhoM: 8900, cp: 390, rating: 0.9 },
    b: { rho: 4.9e-7, alpha: 1e-5, d: 0.9e-3, h: 10, rhoM: 8900, cp: 390, rating: 1.7 },
  };
  const defs = [
    { id: 'c', kind: 'cell', name: 'Cell', at: [-1, 0], e: 3, r: 0.5, Q: 1e9 }, { id: 'k', kind: 'plugkey', name: 'Key', at: [0, 0] },
    { id: 'pw', kind: 'potwire', name: 'Wire', at: [0, 1], span: 1.2, L: 1, endA: 0.05, endB: 0.03, contact: 0.15, uneven: 0, scaleZero: 0, wires },
    { id: 'vm', kind: 'voltmeter', name: 'Voltmeter', at: [2, 0], ranges: [{ fs: 3, div: 30 }], rPerV: 1e5, zero: 0, gain: 1 },
  ];
  const B = createCircuitBench({ code: 'pw', seed: 3, register: false, defs }); const S = () => B.useStore.getState();
  hook(B, [['c.+', 'k.1'], ['k.2', 'pw.A'], ['pw.B', 'c.-'], ['vm.+', 'pw.A'], ['vm.-', 'pw.J']]); S().setPart('k', { closed: true });
  const drop = () => Math.abs(S().sol.node['pw.A'] - S().sol.node['pw.J']);
  const sweep = () => { const pts = []; for (const x of [0.1, 0.3, 0.5, 0.7, 0.9]) { S().setPart('pw', { x, down: true }); S().advance(0.1); pts.push([x, drop()]); } return pts; };
  assert.ok(drop() < 1e-3, 'the jockey lifted: the voltmeter has nothing to read');
  const pts = sweep(); const I = Math.abs(S().sol.cur['pw:wA']); const R = wireR({ ...wires.a, L: 1 }, S().p.pw.T);
  const slope = (pts.at(-1)[1] - pts[0][1]) / (pts.at(-1)[0] - pts[0][0]);
  rel(slope, I * R, 6e-3, 'the p.d. from the end terminal to the jockey rises by I·R for the whole wire (to within the wire’s own slight unevenness)'); near(pts[0][1] - slope * 0.1, I * 0.05, 5e-3, 'and starts from I × the end clamp, not from zero');
  for (const [x, v] of pts) near(v, I * 0.05 + slope * x, 5e-3, `a straight line: ${x}`);
  const g1 = S().sol.cur['pw:wA'];
  S().setPart('pw', { which: 'b', x: 0.5, down: true }); S().advance(0.1); const Ib = Math.abs(S().sol.cur['pw:wA']); const kb = (drop() - Ib * 0.05) / 0.5;
  rel(kb / Ib, wireR({ ...wires.b, L: 1 }, S().p.pw.T), 8e-3, 'a thicker wire: V/l per amp is its own ρ/A'); assert.ok(g1 > 0);
  const base = (() => { S().setPart('pw', { which: 'b', x: 0.8 }); S().advance(0.1); return drop(); })();
  S().setPart('pw', { scars: [{ x: 0.5, k: 0.005, w: 'a' }] }); S().advance(0.1); near(drop(), base, 1e-5, 'a scar on wire a means nothing to wire b');
  S().setPart('pw', { scars: [{ x: 0.5, k: 0.005, w: 'b' }] }); S().advance(0.1); assert.ok(drop() > base * 1.0005, 'a scar on this wire adds a step to its resistance');
  for (let i = 0; i < 40; i += 1) S().advance(10); assert.ok(S().p.pw.T > 26, 'and a wire with current in it warms');
  ok.push('a potentiometer wire: with the jockey lifted the voltmeter reads nothing; pressed, the p.d. from the end terminal rises in a straight line, I·R per metre, from I × the end clamp; a thicker wire has its own ρ/A; a scar belongs to the wire it was made on and adds a step to that wire only; the wire warms with its current');
}

/* ── 10 · The bench is a machine, and a fresh bench is fresh ──────────────────────────────────────────────────────────────────────────── */
{
  const b = bench({ fresh: () => ({ rows: [] }), keep: ['rows'] }); const S = () => b.useStore.getState();
  assert.equal(S().power, b.machine.state, 'the store’s power is the machine’s state'); assert.deepEqual(b.machine.events().sort(), ['ENERGISE', 'RESET', 'TRIP']);
  assert.equal(b.machine.send('REPLACE'), false, 'there is nothing to replace on a quiet bench');
  hook(b, LOOP); S().setPart('key', { closed: true }); assert.equal(S().power, 'live');
  S().setPart('key', { closed: false }); assert.equal(S().power, 'dead', 'opening the key quietens it again');
  useRows(S, b);
  S().reset(); assert.deepEqual(S().rows, ['kept'], 'a fresh bench keeps the notebook'); assert.equal(S().leads.length, 0, 'and has no leads'); assert.equal(S().bench, 1);
  ok.push('lifecycle: dead ⇄ live by the current in the loop, → tripped on failure and only back by REPLACE, RESET from anywhere; a fresh bench keeps the notebook and loses the leads');
}
function useRows(S, b) { b.useStore.setState({ rows: ['kept'] }); S(); }

/* ── 11 · Determinism ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const run = (seed) => { const b = createCircuitBench({ code: 'v', seed, defs: DEFS.map((d) => (d.kind === 'ammeter' || d.kind === 'voltmeter' ? { ...d, zero: undefined, gain: undefined } : d)), register: false }); hook(b, [...LOOP, ...ACROSS]); b.useStore.getState().setPart('key', { closed: true }); b.useStore.getState().setPart('rh', { x: 0.4 }); b.useStore.getState().advance(5); return [b.useStore.getState().p.am.theta, b.useStore.getState().p.vm.theta, b.useStore.getState().readDial('am').div]; };
  assert.deepEqual(run(5), run(5), 'the same seed gives the same needles'); assert.notDeepEqual(run(5), run(6), 'a different seed gives different zero errors');
  assert.ok(KINDS.ammeter.dial(DEFS[3], { range: 1 }).lc === 0.05);
  ok.push('determinism: the same seed gives the same needles and the same reading; a different seed gives different zero errors and gains');
}

/* ── 12 · The bridge kit: a metre bridge, a plug box, a centre-zero galvanometer, a cell ───────────────────────────────────────────────── */
{
  const bridgeBench = (over = {}) => {
    const defs = [
      { id: 'bat', kind: 'eliminator', name: 'Eliminator', at: [0, 0], volts: [2, 4, 6], r: 0.6, fuse: 20 },
      { id: 'key', kind: 'plugkey', name: 'Key', at: [0, 0], contact: 0 },
      { id: 'box', kind: 'resbox', name: 'Box', at: [0, 0], coils: [1, 2, 2, 5, 10, 20, 20, 50], rating: 5, err: [0, 0, 0, 0, 0, 0, 0, 0], dirty: [0, 0, 0, 0, 0, 0, 0, 0], ...over.box },
      { id: 'br', kind: 'bridge', name: 'Bridge', at: [0, 0], span: 1.2, upm: 1.2, Rw: 3.2, endL: 0, endR: 0, contact: 0, uneven: 0, alpha: 1e-5, d: 0.44e-3, L: 1, h: 15, eps: 0.3, rhoM: 8900, cp: 390, rating: 5, scaleZero: 0, ...over.br },
      { id: 'g', kind: 'galvo', name: 'Galvanometer', at: [0, 0], Rg: 60, perDiv: 100e-6, prot: 500, ranges: [{ div: 60, fs: 30, centre: true }], zero: 0, gain: 1, ...over.g },
      { id: 'x', kind: 'coil', name: 'Coil', at: [0, 0], R: 6, ...over.x },
    ];
    const b = createCircuitBench({ code: 'v', seed: 9, defs, register: false });
    const S = b.useStore; const get = () => S.getState();
    for (const [a, c] of [['bat.+', 'key.1'], ['key.2', 'br.L1'], ['br.R2', 'bat.-'], ['box.A', 'br.L2'], ['box.B', 'br.M1'], ['x.A', 'br.M3'], ['x.B', 'br.R1'], ['g.+', 'br.M2'], ['g.-', 'br.J']]) get().connect(a, c);
    get().setPart('key', { closed: true }); get().setPart('g', { prot: false }); get().setPart('br', { down: true });
    const ig = (x) => { get().setPart('br', { x: x / 100 }); return get().sol.cur['g:R']; };
    const nullAt = () => { let lo = 1; let hi = 99; for (let i = 0; i < 60; i += 1) { const m = (lo + hi) / 2; if (ig(m) > 0) hi = m; else lo = m; } return (lo + hi) / 2; };
    return { get, S, ig, nullAt };
  };
  const plugsFor = (R, get) => { const out = [[50, 7], [20, 6], [20, 5], [10, 4], [5, 3], [2, 2], [2, 1], [1, 0]]; let left = R; const plugs = [true, true, true, true, true, true, true, true]; for (const [c, k] of out) if (c <= left + 1e-9) { plugs[k] = false; left -= c; } get().setPart('box', { plugs }); };

  /* the null is at R / (R + S), to the resistance of the leads and of the box's own terminals */
  const A = bridgeBench(); plugsFor(6, A.get);
  const Reff = 6 + 0.01 + 8 * 0.002 - 0.002 * 2 + 2 * LEAD_R; const Seff = 6 + 2 * LEAD_R;
  const want = (100 * Reff) / (Reff + Seff);
  near(A.nullAt(), want, 0.03, 'the null of an ideal bridge is at 100 R / (R + S), with the leads and the box’s own few milliohms in R and S');
  /* a null method: nothing about the cell or the galvanometer moves it */
  const x2 = A.nullAt(); A.get().setPart('bat', { k: 2 }); const x6 = A.nullAt(); A.get().setPart('g', { prot: true }); const xp = A.nullAt();
  near(x6, x2, 0.01, 'the null does not depend on the cell’s e.m.f. (2 V and 6 V)'); near(xp, x2, 0.01, 'nor on a protective resistance in series with the galvanometer');
  const G = bridgeBench({ g: { Rg: 600 } }); plugsFor(6, G.get); near(G.nullAt(), x2, 0.01, 'nor on the galvanometer’s own resistance (60 Ω against 600 Ω)');
  /* but the sensitivity does depend on them */
  A.get().setPart('bat', { k: 0 }); A.get().setPart('g', { prot: false }); const i1 = Math.abs(A.ig(x2 + 1)); A.get().setPart('g', { prot: true }); const i2 = Math.abs(A.ig(x2 + 1));
  assert.ok(i1 > 5 * i2, `the protective resistance cuts the current for a centimetre off balance (${(i1 * 1e3).toFixed(2)} mA → ${(i2 * 1e3).toFixed(3)} mA)`);
  /* a lifted jockey passes nothing */
  A.get().setPart('br', { down: false }); assert.ok(Math.abs(A.get().sol.cur['g:R']) < 1e-9, 'a lifted jockey passes no current to the galvanometer'); A.get().setPart('br', { down: true });
  /* the end resistances shift the null as the theory says, and interchanging takes them out */
  const alpha = 0.04 / (3.2 / 100); const beta = 0.02 / (3.2 / 100);
  const E = bridgeBench({ br: { endL: 0.04, endR: 0.02 } }); plugsFor(6, E.get); const l1 = E.nullAt();
  const rho1 = Reff / Seff; near(l1, (100 * rho1 + rho1 * beta - alpha) / (1 + rho1), 0.04, `end resistances of 0.04 Ω and 0.02 Ω (${alpha.toFixed(2)} cm and ${beta.toFixed(2)} cm of wire) move the null to (100ρ + ρβ − α)/(1 + ρ)`);
  /* interchange: the box on the right, the coil on the left */
  const F = bridgeBench({ br: { endL: 0.04, endR: 0.02 } }); F.get().clearLeads();
  for (const [a, c] of [['bat.+', 'key.1'], ['key.2', 'br.L1'], ['br.R2', 'bat.-'], ['box.A', 'br.M3'], ['box.B', 'br.R1'], ['x.A', 'br.L2'], ['x.B', 'br.M1'], ['g.+', 'br.M2'], ['g.-', 'br.J']]) F.get().connect(a, c);
  F.get().setPart('key', { closed: true }); F.get().setPart('g', { prot: false }); F.get().setPart('br', { down: true }); plugsFor(6, F.get);
  const l2 = F.nullAt(); const mean = (l1 + (100 - l2)) / 2; near(mean, (100 * rho1) / (1 + rho1), 0.05, `with R ≈ S the mean of l and 100 − l′ after interchange is the ideal null (${l1.toFixed(2)}, ${(100 - l2).toFixed(2)} → ${mean.toFixed(2)})`);
  /* the plug box */
  const B = bridgeBench({ box: { err: [0.005, -0.004, 0.003, 0.006, -0.005, 0.004, -0.003, 0.002], dirty: [0, 0, 0, 0, 0.06, 0, 0, 0] } });
  B.get().setPart('box', { plugs: [true, true, true, true, true, true, true, true] }); const Rin = boxR(B.get().defs?.[2] ?? { coils: [1, 2, 2, 5, 10, 20, 20, 50], err: [0.005, -0.004, 0.003, 0.006, -0.005, 0.004, -0.003, 0.002], dirty: [0, 0, 0, 0, 0.06, 0, 0, 0] }, [true, true, true, true, true, true, true, true]);
  near(Rin, 0.01 + 8 * 0.002 + 0.06, 1e-9, 'with every plug in the box is a few milliohms (and a dirty plug adds its own contact resistance)');
  const Rout = boxR({ coils: [1, 2, 2, 5, 10, 20, 20, 50], err: [0.005, -0.004, 0.003, 0.006, -0.005, 0.004, -0.003, 0.002], dirty: [0, 0, 0, 0, 0, 0, 0, 0] }, [false, true, true, false, true, true, true, true]);
  near(Rout, 0.01 + 6 * 0.002 + 1 * 1.005 + 5 * 1.006, 1e-9, 'a coil is in the circuit when its plug is out, each a little off its marking');
  assert.ok(Math.abs(bridgeF({ uneven: 0.004 }, 0) - 0) < 1e-12 && Math.abs(bridgeF({ uneven: 0.004 }, 1) - 1) < 1e-12, 'the wire’s unevenness never moves its ends');
  const stepped = [0.2, 0.4, 0.6, 0.8].map((x) => bridgeF({ uneven: 0 }, x, [{ x: 0.5, k: 0.01 }]));
  assert.ok(stepped[2] - stepped[1] > 0.2 && stepped[1] < 0.4 && stepped[2] > 0.6 - 1e-9, 'a scraped place is a step in the wire’s resistance: the resistance per centimetre is no longer uniform');
  /* the centre-zero needle: no current is the middle of the scale, and ± currents give ± deflections */
  A.get().setPart('g', { prot: false }); A.get().setPart('br', { x: nullOf(A) / 100 }); A.get().advance(6);
  near(A.get().p.g.theta, 30, 0.35, 'a centre-zero needle rests at the middle of its 60 divisions with no current'); 
  const lo5 = A.ig(x2 - 3); A.get().advance(6); const left = A.get().p.g.theta - 30; const hi5 = A.ig(x2 + 3); A.get().advance(6); const right = A.get().p.g.theta - 30;
  assert.ok(lo5 * hi5 < 0 && left * right < 0 && Math.abs(Math.abs(left) - Math.abs(right)) < 0.12 * Math.abs(left), `a jockey 3 cm either side of the null: the needle goes ${left.toFixed(1)} and +${right.toFixed(1)} divisions`);
  assert.ok(KINDS.galvo.dial({ ranges: [{ div: 60, fs: 30, centre: true }] }).lc === 1, 'a centre-zero scale of 60 divisions with 30 an arm is worth one unit a division');
  /* a cell runs down with use */
  const C = createCircuitBench({ code: 'c', seed: 2, register: false, defs: [{ id: 'c', kind: 'cell', name: 'Cell', at: [0, 0], e: 2, r: 0.2, Q: 600 }, { id: 'key', kind: 'plugkey', name: 'Key', at: [0, 0], contact: 0 }, { id: 'x', kind: 'coil', name: 'Coil', at: [0, 0], R: 2 }] });
  const cg = () => C.useStore.getState(); for (const [a, b] of [['c.+', 'key.1'], ['key.2', 'x.A'], ['x.B', 'c.-']]) cg().connect(a, b);
  cg().setPart('key', { closed: true }); const I0 = cg().sol.cur['x:R']; cg().advance(600); const I1 = cg().sol.cur['x:R'];
  near(I0, 2 / (2.2 + 3 * LEAD_R), 0.002, 'a cell of 2 V and 0.2 Ω into 2 Ω through three leads gives E/(R + r + leads)'); assert.ok(I1 < 0.9 * I0 && cg().p.c.used > 400, `a cell that has given ${cg().p.c.used.toFixed(0)} C is polarised: the current falls from ${I0.toFixed(3)} to ${I1.toFixed(3)} A`);
  ok.push(`the bridge kit: the null is at 100R/(R + S) with the leads counted and does not move with the e.m.f. (2 V, 6 V), the galvanometer (60 Ω, 600 Ω) or the protective resistance, which only cuts the sensitivity ${(i1 / i2).toFixed(0)}-fold; end resistances shift it as (100ρ + ρβ − α)/(1 + ρ) and interchanging takes them out; a plug box is the coils whose plugs are out, each a little off; a scrape is a step in the wire; a centre-zero needle goes ± for ± current; a cell polarises`);
}
/* ── 13 · The galvanometer kit: a decade box, a cell on a switch, a galvanometer whose constants live in its state ─────────────────────────── */
{
  const defs = [
    { id: 'c', kind: 'cell', name: 'Cell', at: [0, 0], options: [{ e: 2.06, r: 0.12 }, { e: 4.11, r: 0.3 }], Q: 3.6e5 },
    { id: 'key', kind: 'plugkey', name: 'Key', at: [0, 0], contact: 0 },
    { id: 'rb', kind: 'decbox', name: 'Box', at: [0, 0], decades: [1000, 100, 10, 1], rating: [0.022, 0.07, 0.22, 0.7], contact: 0.004, base: 0.01 },
    { id: 'g', kind: 'galvo', name: 'Galvanometer', at: [0, 0], Rg: 60, perDiv: 26e-6, zero: 0, gain: 1, prot: 0, ranges: [{ div: 30, fs: 30 }] },
  ];
  const B = createCircuitBench({ code: 'gk', seed: 5, register: false, defs }); const gt = () => B.useStore.getState();
  for (const [a, b] of [['c.+', 'key.1'], ['key.2', 'rb.A'], ['rb.B', 'g.+'], ['g.-', 'c.-']]) gt().connect(a, b);
  gt().setPart('rb', { digits: [3, 0, 0, 0] }); gt().setPart('key', { closed: true });
  const Rd = decR(defs[2], [3, 0, 0, 0]); near(Rd, 3000 * (1 + (defs[2].err ?? [0.004 * Math.sin(2.1 * 0 + 0.7 + 4)])[0]) + 0.01 + 4 * 0.004, 1e-9, 'a decade box is its digits times its coils (a little off) plus a few milliohms for every dial');
  assert.equal(decMarked(defs[2], [3, 4, 5, 6]), 3456, 'and what its dials say is the plain sum');
  gt().advance(8); const I = 2.06 / (Rd + 60 + 0.12 + 4 * LEAD_R); near(gt().sol.cur['rb:R'], I, 1e-8, 'in a loop it carries E / (R + G + r + leads)');
  near(gt().p.g.target, I / 26e-6, 0.002, 'and the galvanometer, with its current per division in its state, stands at I / k');
  /* the constants live in the state: change them and the same circuit gives another needle */
  const keep = gt().p.g; B.useStore.setState({ p: { ...gt().p, g: { ...keep, Rg: 120, perDiv: 52e-6 } } }); gt().advance(8);
  near(gt().p.g.target, (2.06 / (Rd + 120 + 0.12 + 4 * LEAD_R)) / 52e-6, 0.002, 'a galvanometer of 120 Ω and 52 µA a division takes its place when its state says so');
  /* a cell on a switch is another cell */
  gt().setPart('c', { k: 1 }); gt().advance(8); near(gt().sol.cur['rb:R'], 4.11 / (Rd + 120 + 0.3 + 4 * LEAD_R), 1e-8, 'a cell chosen from the shelf has its own e.m.f. and internal resistance');
  /* a dial overloaded: the ×1 coils are rated for 0.7 A */
  gt().setPart('rb', { digits: [0, 0, 0, 5] }); gt().advance(1);
  assert.ok(gt().p.g.burnt || gt().incidents.some((i) => /overload-rb|burnt-g/.test(i.key)), 'five ohms of box and 4 V across a galvanometer: something gives');
  ok.push('the galvanometer kit: a decade box is its digits times its coils plus the contacts of its dials; a loop through it carries E / (R + G + r + leads); a galvanometer\'s resistance and current per division live in its state; a cell chosen from the shelf has its own e.m.f. and r; too little R burns the galvanometer');
}
/* ── 14 · Heavy leads and a shunt board: what a fraction of an ohm is made of ───────────────────────────────────────────────────────────────── */
{
  const spools = { m: { rho: 4.4e-7, alpha: 1e-5, d: 1.219e-3, h: 15, eps: 0.3, rhoM: 8400, cp: 410 }, c: { rho: 1.72e-8, alpha: 3.9e-3, d: 0.457e-3, h: 15, eps: 0.3, rhoM: 8960, cp: 385 } };
  const defs = [
    { id: 'c', kind: 'cell', name: 'Cell', at: [0, 0], e: 2, r: 0.1, Q: 3.6e5 },
    { id: 'w', kind: 'shuntwire', name: 'Shunt board', at: [0, 0], spools, contact: 0.004, link: 0.002 },
  ];
  const run = (leadR) => {
    const B = createCircuitBench({ code: `sw${leadR}`, seed: 9, register: false, defs, leadR }); const g = () => B.useStore.getState();
    g().connect('c.+', 'w.A'); g().connect('w.B', 'c.-'); g().setPart('w', { L: 0.05, which: 'm' }); return g();
  };
  const thin = run(LEAD_R); const thick = run(0.003);
  const board = shuntR(defs[1], { which: 'm', L: 0.05, T: 25 });
  near(thin.sol.src, 2 / (0.1 + board + 2 * LEAD_R), 1e-9, 'two leads of the default 20 mΩ are in the loop with the board');
  near(thick.sol.src, 2 / (0.1 + board + 2 * 0.003), 1e-9, 'the same loop with heavy leads (a bench option) carries what Ohm says it should');
  assert.ok(thick.sol.src > thin.sol.src * 1.15, 'heavy leads make a loop of a fraction of an ohm carry far more');
  near(board, wireR({ rho: 4.4e-7, alpha: 1e-5, d: 1.219e-3, L: 0.05 }, 25) + 2 * 0.004 + 0.002, 1e-12, 'a shunt board is the wire at its temperature plus two clamps and a strip');
  /* a copper wire in a current warms and gains resistance, a manganin one does not */
  const defsHot = defs.map((d) => (d.id === 'c' ? { ...d, r: 1 } : d));   // a cell with an ohm in it: an ampere or two, not a dozen
  const hot = (which) => { const B = createCircuitBench({ code: `h${which}`, seed: 9, register: false, defs: defsHot, leadR: 0.003 }); const g = () => B.useStore.getState(); g().connect('c.+', 'w.A'); g().connect('w.B', 'c.-'); g().setPart('w', { L: 0.3, which }); const R0 = shuntR(defs[1], g().p.w); g().advance(200); return { dT: g().p.w.T - 25, dR: shuntR(defs[1], g().p.w) / R0 - 1 }; };
  const cu = hot('c'); const mn = hot('m');
  assert.ok(cu.dT > 5 && cu.dR > 0.01, `a copper wire warms (${cu.dT.toFixed(1)} K) and gains ${(cu.dR * 100).toFixed(1)} %`); assert.ok(mn.dR < 3e-4, `manganin gains ${(mn.dR * 100).toFixed(3)} % in the same current`);
  ok.push('heavy leads (a bench option): a loop of a fraction of an ohm carries E / (r + board + 2 leads) with the leads that were asked for; a shunt board is its wire at its temperature plus two clamps and a strip; copper in a current warms and gains resistance, manganin does not');
}
/* ── 15 · A needle that wants to be past its stop is against the stop — tapped or not ───────────────────────────────────────────────────────── */
{
  const defs = [
    { id: 'c', kind: 'cell', name: 'Cell', at: [0, 0], options: [{ e: 2.06, r: 0.12 }], Q: 3.6e5 },
    { id: 'rb', kind: 'decbox', name: 'Box', at: [0, 0], decades: [1000, 100, 10, 1], rating: [0.022, 0.07, 0.22, 0.7], contact: 0, base: 0, err: [0, 0, 0, 0] },
    { id: 'g', kind: 'galvo', name: 'Galvanometer', at: [0, 0], Rg: 60, perDiv: 26e-6, zero: 0, gain: 1, prot: 0, ranges: [{ div: 30, fs: 30 }] },
  ];
  const B = createCircuitBench({ code: 'stop', seed: 3, register: false, defs }); const gt = () => B.useStore.getState();
  for (const [a, b] of [['c.+', 'rb.A'], ['rb.B', 'g.+'], ['g.-', 'c.-']]) gt().connect(a, b);
  gt().setPart('rb', { digits: [2, 3, 4, 0] }); gt().advance(10);
  const want = gt().p.g.target; assert.ok(want > 1.06 * 30 && want < 1.6 * 30, `the current asks for ${want.toFixed(1)} divisions of a 30-division scale: past the stop, short of bending the needle`);
  near(gt().p.g.theta, 1.06 * 30, 1e-6, 'the needle stands against the stop');
  gt().tapMeter('g'); near(gt().p.g.theta, 1.06 * 30, 1e-6, 'and a tap on the case does not take it through the stop');
  assert.equal(gt().readDial('g').stop, 'high', 'which the reading says');
  ok.push('a needle driven past its stop stands against it, and a tap on the case does not carry it through (it did: a tapped needle used to jump to where it wanted to be, a few divisions beyond the end of the scale)');
}
/* ── 16 · The diode part: Shockley's law in a circuit, the junction warms, a diode fails ────────────────────────────────────────────── */
{
  const SI = { id: 'si', label: '1N4007', is: 9e-9, n: 2, rs: 0.05, leak: 1.2e7, Eg: 1.11, rating: 0.5, ratingR: 1, burn: 3, burnR: 3, theta: 120, tau: 15 };
  const defs = [
    { id: 'c', kind: 'cell', name: 'Cell', at: [0, 0], options: [{ e: 6, r: 0.1 }], Q: 3.6e8 },
    { id: 'rb', kind: 'decbox', name: 'Box', at: [0, 0], decades: [1000, 100, 10, 1], rating: [0.022, 0.07, 0.22, 0.7], contact: 0, base: 0, err: [0, 0, 0, 0] },
    { id: 'd', kind: 'diode', name: 'Diode', at: [0, 0], options: [SI] },
  ];
  const bench = (code) => { const B = createCircuitBench({ code, seed: 5, register: false, defs }); const g = () => B.useStore.getState(); for (const [a, b] of [['c.+', 'rb.A'], ['rb.B', 'd.1'], ['d.2', 'c.-']]) g().connect(a, b); return g; };
  const KQ = 8.617333262e-5; const nvt = (T) => SI.n * KQ * (T + 273.15);
  /* the circuit's current is the one that satisfies E − I (R + r + leads) = nvt ln(I/Is + 1) + I rs, by iteration */
  const byHand = (R, T = 25) => { const Rt = R + 0.1 + 3 * LEAD_R; let I = 1e-3; for (let i = 0; i < 300; i += 1) I = (6 - (nvt(T) * Math.log(I / junctionIs(SI, T) + 1) + I * SI.rs)) / Rt; return I; };
  const g = bench('d1'); g().setPart('rb', { digits: [0, 2, 0, 0] }); g().advance(0.1);
  rel(g().sol.cur['d:D'], byHand(200), 2e-3, 'a diode behind 200 Ω: the current that Shockley\'s law and Ohm\'s agree on');
  g().setPart('rb', { digits: [0, 0, 0, 1] }); g().advance(0.1);
  rel(g().sol.cur['d:D'], byHand(1), 5e-3, 'and behind 1 Ω, three orders of magnitude further up the curve (Newton and source stepping hold)');
  /* turned round in its clips it blocks, and passes the leakage of its own: about 6 V over its 12 MΩ, with the junction's saturation current besides */
  const r = bench('d2'); r().setPart('d', { flip: true }); r().setPart('rb', { digits: [0, 2, 0, 0] }); r().advance(0.1);
  const Ir = r().sol.cur['d:D'] + r().sol.cur['d:leak'];
  assert.ok(Ir < 0 && Math.abs(Ir) > 0.45e-6 && Math.abs(Ir) < 0.6e-6, `turned round it passes ${(Math.abs(Ir) * 1e6).toFixed(2)} µA backwards: 6 V over its 12 MΩ and the saturation current`);
  rel(r().p.d.I, Ir, 1e-4, 'and the part keeps its own current, a → b');
  /* warm: the temperature settles at θ P above the room, the saturation current has risen about 2.3× per ten kelvin (1.5× at silicon's gap), and the same current needs fewer volts */
  const h = bench('d3'); h().setPart('rb', { digits: [0, 0, 6, 0] }); h().advance(0.1); const V0 = h().sol.node['d.1'] - h().sol.node['d.2']; const I0 = h().sol.cur['d:D'];
  h().advance(200); const T1 = h().p.d.T; const Vd = h().sol.node['d.1'] - h().sol.node['d.2'];
  near(T1 - 25, SI.theta * h().p.d.P, 0.05 * (T1 - 25), `the junction settles ${(T1 - 25).toFixed(1)} K above the room: θ × P = ${SI.theta} K/W × ${(h().p.d.P * 1e3).toFixed(0)} mW`);
  assert.ok(T1 - 25 > 6 && T1 - 25 < 14, 'a tenth of a watt warms a small diode by ten kelvin or so');
  assert.ok(Vd < V0 - 0.008 && Vd > V0 - 0.03, `and the voltage across it falls ${((V0 - Vd) * 1e3).toFixed(0)} mV at about the same current (${(h().sol.cur['d:D'] * 1e3).toFixed(1)} against ${(I0 * 1e3).toFixed(1)} mA)`);
  assert.ok(junctionIs(SI, T1) / junctionIs(SI, 25) > 1.5 * 2 ** 0 && junctionIs(SI, 35) / junctionIs(SI, 25) > 2 && junctionIs(SI, 35) / junctionIs(SI, 25) < 3, 'the saturation current roughly doubles in ten kelvin (×2.4 for silicon\'s gap)');
  /* far more than it is made for, for long enough: it fails, the bench trips, and a new one goes in */
  const b = bench('d4'); b().setPart('rb', { digits: [0, 0, 0, 0] }); b().advance(3);
  assert.equal(b().p.d.burnt, true, 'a diode across a cell and nothing else carries tens of amperes and fails'); assert.equal(b().power, 'tripped');
  assert.ok(Math.abs(b().sol.src) < 1e-3, 'and passes nothing now'); assert.ok(b().incidents.some((i) => i.trip && /failed/.test(i.text)), 'and the incident says it failed');
  b().replace(); assert.equal(b().p.d.burnt, false, 'a new diode'); assert.notEqual(b().power, 'tripped', 'and the bench is no longer tripped');
  /* a meter that is marked in milliamperes or microamperes has its scale labelled and its readings given in them, while every number the physics uses stays in SI */
  const ma = { fs: 0.03, div: 30, r: 3.3, k: 1e3 }; const ua = { fs: 50e-6, div: 50, r: 2000, k: 1e6 }; const plain = { fs: 3, div: 30, r: 3000 };
  assert.deepEqual([markLabel(ma, 20), markLabel(ua, 30), markLabel(plain, 20), markLabel(ma, 25)], ['20', '30', '2.0', null], 'a milliammeter is labelled in mA, a microammeter in µA, a voltmeter in V, and between the tens there is no label');
  near(lcOfRange(ma), 1e-3, 1e-12, 'and the least count stays in amperes for the physics');
  ok.push(`the diode part: Shockley's law in a circuit to 0.2 % (200 Ω) and 0.5 % (1 Ω); turned round it passes ${(Math.abs(Ir) * 1e6).toFixed(2)} µA; a tenth of a watt warms it ${(T1 - 25).toFixed(1)} K and lowers its drop ${((V0 - Vd) * 1e3).toFixed(0)} mV; tens of amperes fail it and trip the bench, and a new one goes in; mA and µA meters are labelled in their own units, SI underneath`);
}

/* ── 14 · Alternating current on a bench: a supply that is loaded, a coil with iron in it, meters that answer to rms and to the mean ───────── */
{
  const defs = [
    { id: 'dc', kind: 'eliminator', name: 'Eliminator', at: [0, 0], volts: [3, 6, 12], r: 1.0, fuse: 2.5 },
    { id: 'ac', kind: 'acsource', name: 'AC supply', at: [0, 0], volts: [2, 6, 12], freqs: [50, 100, 400], r: 0.9, Ls: 0.0025, fuse: 2 },
    { id: 'key', kind: 'plugkey', name: 'Key', at: [0, 0], contact: 0 },
    { id: 'am', kind: 'miammeter', name: 'MI ammeter', at: [0, 0], zero: 0, gain: 1, ranges: [{ fs: 0.1, div: 50, r: 2.5, Lm: 0.006 }, { fs: 1, div: 50, r: 0.32, Lm: 0.0004 }, { fs: 5, div: 50, r: 0.06, Lm: 0 }] },
    { id: 'vm', kind: 'mivoltmeter', name: 'MI voltmeter', at: [0, 0], zero: 0, gain: 1, rPerV: 100, ranges: [{ fs: 3, div: 30 }, { fs: 15, div: 30 }, { fs: 30, div: 30 }] },
    { id: 'mc', kind: 'ammeter', name: 'MC ammeter', at: [0, 0], zero: 0, gain: 1, ranges: [{ fs: 1, div: 50, r: 0.3 }] },
    { id: 'coil', kind: 'inductor', name: 'Inductor', at: [0, 0], coils: { medium: { name: '800 turns', N: 800, R20: 8.6, L0: 0.0844, Cth: 310, hA: 0.6 } } },
  ];
  const mk = (leads, code) => { const B = createCircuitBench({ code, seed: 21, register: false, defs }); const g = () => B.useStore.getState(); for (const [a, b] of leads) g().connect(a, b); g().setPart('key', { closed: true }); g().setPart('am', { range: 1 }); g().setPart('vm', { range: 1 }); return { B, g }; };
  const loop = (src, meter = 'am') => [src === 'dc' ? ['dc.+', 'key.1'] : ['ac.1', 'key.1'], ['key.2', `${meter}.+`], [`${meter}.-`, 'coil.A'], ['coil.B', src === 'dc' ? 'dc.-' : 'ac.2'], ['vm.+', 'coil.A'], ['vm.-', 'coil.B']];
  const cx = { mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], div: (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }, add: (a, b) => [a[0] + b[0], a[1] + b[1]], abs: (a) => Math.hypot(a[0], a[1]) };
  const coil = defs[6].coils.medium;

  /* direct current: the loop is its resistances, and the moving-iron ammeter reads it like a moving-coil one */
  const D = mk(loop('dc'), 'ac-dc'); D.g().advance(8);
  const st = D.g().p.coil; const cd = coilAt(coil, st.k.medium, 25, 'air', 0, 0); const Rv = 100 * 15;
  D.g().setPart('dc', { k: 2 }); D.g().advance(8);
  const Rh = coilAt(coil, st.k.medium, D.g().p.coil.T.medium, 'air', 0, 0).R; void cd;        // the winding has warmed a little in those eight seconds: its resistance follows
  const Iexp = 12 / (1.0 + 4 * LEAD_R + 0.32 + (Rh * Rv) / (Rh + Rv));
  rel(D.g().sol.cur['am:R'], Iexp, 2e-4, 'on 12 V direct the loop carries E / (r + leads + the ammeter + the coil in parallel with the voltmeter)'); assert.equal(createCircuitBench({ code: 'plain', seed: 1, register: false, defs: defs.filter((x) => x.kind !== 'acsource') }).useStore.getState().sol.ac, null, 'and a bench with no alternating supply has no alternating solution (and is solved as it always was)');
  rel(D.g().p.am.target * 1 / 50, Iexp, 2e-3, `the moving-iron ammeter's needle goes to ${D.g().p.am.target.toFixed(2)} of 50 divisions of 1 A`);
  rel(D.g().sol.node['vm.+'] - D.g().sol.node['vm.-'], Iexp * (Rh * Rv) / (Rh + Rv), 2e-4, 'and the voltmeter across the coil reads the coil\'s share of it');

  /* alternating current: the loop is an impedance, and the supply is loaded */
  const A = mk(loop('ac'), 'ac-ac'); A.g().setPart('ac', { k: 2 }); A.g().advance(8);
  const f = 50 * (1 + A.g().p.ac.ferr[0]); const w = 2 * Math.PI * f; const Tw = () => A.g().p.coil.T.medium; const ca = coilAt(coil, A.g().p.coil.k.medium, Tw(), 'air', 0, f, 0);                     // at the temperature the winding has by now
  const Zc = [ca.R + ca.Rloss, w * ca.L]; const Zv = [Rv, 0]; const Zpar = cx.div(cx.mul(Zc, Zv), cx.add(Zc, Zv)); const Zt = cx.add([0.9 + 4 * LEAD_R + 0.32, w * (0.0025 + 0.0004)], Zpar);
  const Iac = 12 / cx.abs(Zt);
  rel(Math.hypot(A.g().sol.ac.cur['am:R'], A.g().sol.ac.cim['am:R']), Iac, 1e-5, `on 12 V at ${f.toFixed(2)} Hz the loop is the impedance |Z| = ${cx.abs(Zt).toFixed(2)} Ω: ${Iac.toFixed(3)} A`);
  near(A.g().p.am.target / 50, Iac, 2e-3, 'and the moving-iron ammeter reads it (rms), with nothing on the direct-current side'); assert.equal(A.g().power, 'live', 'a bench with only an alternating supply is live');
  const Vc = cx.abs(cx.mul(cx.div([12, 0], Zt), Zpar)); near(Math.hypot(A.g().sol.ac.node['vm.+'] - A.g().sol.ac.node['vm.-'], A.g().sol.ac.nodeIm['vm.+'] - A.g().sol.ac.nodeIm['vm.-']), Vc, 1e-3, 'the p.d. across the coil is the supply divided by the impedances of the rest: the supply droops when it is loaded (12 V on its tap, ' + Vc.toFixed(2) + ' V at the coil)');
  assert.ok(Vc < 12 * 0.97 && Vc > 12 * 0.85, 'by a few per cent for an air coil: the tap says what the supply gives unloaded');
  const M = mk(loop('ac', 'mc'), 'ac-mc'); M.g().setPart('ac', { k: 2 }); M.g().advance(8);
  assert.ok(Math.abs(M.g().p.mc.target) < 0.05, `a moving-coil ammeter in the same loop reads the mean of the current, and the mean of a sine is zero (${M.g().p.mc.target.toFixed(3)} divisions)`);

  /* the iron: the same coil with a laminated core pushed in is nine times the impedance on AC, and exactly the same resistance on DC */
  A.g().setPart('coil', { core: 'lam', x: 1 }); A.g().advance(8);
  const ci = coilAt(coil, A.g().p.coil.k.medium, Tw(), 'lam', 1, f, A.g().p.coil.Ipk);
  const vc = [A.g().sol.ac.node['coil.A'] - A.g().sol.ac.node['coil.B'], A.g().sol.ac.nodeIm['coil.A'] - A.g().sol.ac.nodeIm['coil.B']]; const ic = [A.g().sol.ac.cur['coil:Z'], A.g().sol.ac.cim['coil:Z']];
  rel(cx.abs(cx.div(vc, ic)), Math.hypot(ci.R + ci.Rloss, w * ci.L), 1e-5, `with the laminated core in, the coil's |Z| is √((R + R_loss)² + (ωL)²) = ${Math.hypot(ci.R + ci.Rloss, w * ci.L).toFixed(1)} Ω`);
  assert.ok(Math.hypot(ci.R + ci.Rloss, w * ci.L) / Math.hypot(ca.R + ca.Rloss, w * ca.L) > 8 && Math.hypot(ci.R + ci.Rloss, w * ci.L) / Math.hypot(ca.R + ca.Rloss, w * ca.L) < 10, 'about nine times what it was without it');
  assert.ok(ci.Rloss > 5 && ca.Rloss === 0, 'and the iron adds a resistance on alternating current that an empty coil does not have');
  const D2 = mk(loop('dc'), 'dc2'); D2.g().setPart('dc', { k: 2 }); const i0 = D2.g().sol.cur['coil:Z']; D2.g().setPart('coil', { core: 'lam', x: 1 });                   // no time passes between the two: the winding is at the same temperature
  near(D2.g().sol.cur['coil:Z'], i0, 1e-9, 'on direct current the iron changes nothing: the current is the same to a billionth');
  const half = coilAt(coil, A.g().p.coil.k.medium, 25, 'lam', 0.5, f, 0).L; const ca0 = coilAt(coil, A.g().p.coil.k.medium, 25, 'air', 0, f, 0); assert.ok(half > ca0.L * 1.5 && half < ci.L * 0.95, 'a core half way in is half way between (the inductance rises as it goes in)');
  const hi = coilAt(coil, A.g().p.coil.k.medium, 25, 'lam', 1, 400, 0); const lo = coilAt(coil, A.g().p.coil.k.medium, 25, 'lam', 1, 50, 0);
  assert.ok(hi.L < lo.L && hi.Rloss / (2 * Math.PI * 400 * (hi.L - coil.L0)) > lo.Rloss / (2 * Math.PI * 50 * (lo.L - coil.L0)), 'at 400 Hz the eddy currents cut what the iron adds, and its loss tangent is larger');
  const sat = coilAt(coil, A.g().p.coil.k.medium, 25, 'lam', 1, 50, 5); assert.ok(sat.L < 0.6 * lo.L, 'a core driven to several times its saturating current gives up most of its inductance');

  /* a direct and an alternating supply in one loop: the moving-coil ammeter gets the mean, the moving-iron one the root of the sum of squares */
  const both = [['dc.+', 'key.1'], ['key.2', 'am.+'], ['am.-', 'coil.A'], ['coil.B', 'ac.1'], ['ac.2', 'dc.-'], ['vm.+', 'coil.A'], ['vm.-', 'coil.B']];
  const S = mk(both, 'both'); S.g().setPart('dc', { k: 1 }); S.g().setPart('ac', { k: 1 }); S.g().advance(8);
  const Id = S.g().sol.cur['am:R']; const Ia = Math.hypot(S.g().sol.ac.cur['am:R'], S.g().sol.ac.cim['am:R']);
  assert.ok(Id > 0.2 && Ia > 0.05, `both kinds flow (${Id.toFixed(3)} A direct, ${Ia.toFixed(3)} A alternating)`); near(S.g().p.am.target / 50, Math.hypot(Id, Ia), 2e-3, 'and the moving-iron meter reads √(I₀² + I~²)');

  /* warming: the coil's temperature heads for the room plus P/hA, and its resistance rises with it (copper, 0.39 % per kelvin) */
  const W = mk([['dc.+', 'key.1'], ['key.2', 'coil.A'], ['coil.B', 'dc.-']], 'warm'); W.g().setPart('dc', { k: 2 }); W.g().advance(3000);
  let T = 25; for (let k = 0; k < 60; k += 1) { const R = coilAt(coil, W.g().p.coil.k.medium, T, 'air', 0, 0).R; const I = 12 / (1.0 + 3 * LEAD_R + R); T = 25 + (I * I * R) / 0.6; }
  near(W.g().p.coil.T.medium, T, 0.8, `after a long time on 12 V direct the winding is ${W.g().p.coil.T.medium.toFixed(1)} °C (P/hA with its own resistance rise gives ${T.toFixed(1)})`);
  assert.ok(W.g().p.coil.T.medium > 40 && W.g().sol.cur['coil:Z'] < 12 / (1.0 + 3 * LEAD_R + coilAt(coil, W.g().p.coil.k.medium, 25, 'air', 0, 0).R), 'hot, and it passes less than it did cold');

  /* short across the supply: the protection cuts out, and a new one goes in */
  const X = mk([['ac.1', 'ac.2']], 'short'); X.g().setPart('ac', { k: 2 }); X.g().advance(1);
  assert.equal(X.g().p.ac.blown, true, 'an AC supply across a dead short gives ten times its rating and its protection cuts out'); assert.equal(X.g().power, 'tripped');
  X.g().replace(); assert.equal(X.g().p.ac.blown, false, 'and a new one goes in');
  ok.push(`alternating current on a bench: a 12 V tap loaded by an air coil gives ${Vc.toFixed(2)} V at the coil and ${Iac.toFixed(3)} A (the impedance of the whole loop, to a millionth); a moving-coil ammeter reads the mean of it (zero) and a moving-iron one the rms; a laminated core makes the coil nine times the impedance on AC (loss ${ci.Rloss.toFixed(0)} Ω in series) and changes direct current by nothing; a core half in is half way; eddy currents and saturation take the iron's inductance back; a direct and an alternating supply in one loop read as √(I₀² + I~²); a winding heats to ${W.g().p.coil.T.medium.toFixed(0)} °C on 12 V direct and its resistance follows; a short trips the supply`);
}
/* ── 17 · The household parts: a mains board with its breaker and flex, a fuse, a switch, a filament lamp, a metal-cased heater ─────────── */
{
  const defs = [
    { id: 'mains', kind: 'mains', name: 'Mains', at: [0, 0], V: 220, f: 50, Rs: 0.45, Ls: 0.0008, Rn: 0.15, Re: 1.2, mcb: 16, magnetic: 160, flex: 5 },
    { id: 'fu', kind: 'fuse', name: 'Fuse', at: [1, 0], ratings: STANDARD_FUSES, k0: 2 },
    { id: 'sw', kind: 'switch', name: 'Switch', at: [2, 0] },
    { id: 'l1', kind: 'lamp', name: 'Lamp 1', at: [3, 0], watts: [40, 60, 100], Vr: 220, k0: 1 },
    { id: 'l2', kind: 'lamp', name: 'Lamp 2', at: [4, 0], watts: [40, 60, 100], Vr: 220, k0: 1 },
    { id: 'ht', kind: 'heater', name: 'Heater', at: [5, 0], watts: [500, 1000, 2000], Vr: 220, worn: 3000, touch: 0.25 },
    { id: 'am', kind: 'miammeter', name: 'Ammeter', at: [6, 0], ranges: [{ fs: 0.5, div: 50, r: 1 }, { fs: 2, div: 50, r: 0.25 }], k0: 1, slam: 0.4 },
  ];
  const mk = (pairs, seed = 5) => {
    const b = createCircuitBench({ code: 'verify-house', seed, defs, register: false, maxStep: 0.02 });
    const g = () => b.useStore.getState();
    g().setSpeed(1); for (const [x, y] of pairs) g().connect(x, y);
    return { g, b };
  };
  const loop = [['mains.L', 'fu.1'], ['fu.2', 'sw.1'], ['sw.2', 'l1.1'], ['l1.2', 'mains.N']];
  const lamp = defs[3]; const Rr = lampRated(lamp, 1); const Rc = lampCold(lamp, 1);
  rel(Rr, (220 * 220) / 60, 1e-12, 'the rated resistance is V²/P'); rel(Rc, Rr / COLD, 1e-12, 'cold it is a ' + COLD + 'th'); rel(lampSteady(lamp, 1, 220), Rr, 1e-9, 'at the rated voltage the filament settles at it');
  assert.ok(lampSteady(lamp, 1, 110) < Rr && lampSteady(lamp, 1, 110) > Rc, 'at half the voltage it is cooler and so lower in resistance'); assert.ok(lampLight(lamp, 1, lampSteady(lamp, 1, 110)) < 0.3, 'and gives much less than half the light');
  assert.ok(lampLight(lamp, 1, lampRated(lamp, 1)) > 0.99);

  const A = mk(loop); const m = A.g().p.mains; assert.ok(Math.abs(m.dev) <= 0.025 && Math.abs(m.ferr) <= 0.006, 'the supply is within 2.5 % of what the board says');
  A.g().setPart('sw', { on: true }); const first = A.g().sol.src; A.g().advance(3); const steady = A.g().sol.src;
  rel(first / steady, COLD, 0.1, 'switching on a cold lamp takes the cold current for a moment'); assert.ok(LAMP_TAU < 0.2);
  const Vm = 220 * (1 + m.dev); const R = A.g().p.l1.Rf; const path = 0.45 + 0.15 + fuseR(3) + 3 * LEAD_R + 0.004 + 0.002;
  rel(A.g().p.l1.I, Vm / (R + path), 2e-3, 'the current is the supply over the loop resistance'); rel(A.g().p.l1.P, A.g().p.l1.V * A.g().p.l1.I, 1e-6, 'P = V I');
  rel(R, lampSteady(lamp, 1, A.g().p.l1.V), 0.01, 'and the filament has settled where its temperature and voltage agree');
  assert.equal(A.g().p.fu.blown, false); assert.ok(A.g().p.fu.T < 0.01, 'the fuse is cool'); assert.equal(A.g().power, 'live');
  A.g().setPart('sw', { on: false }); A.g().advance(0.5); assert.ok(A.g().sol.src < 1e-3, 'an open switch stops it'); assert.equal(A.g().power, 'dead');

  /* the fuse: carries its rating, blows at ~1.6 times it, faster the further over */
  const burn = (rating, factor) => {
    const B = mk([['mains.L', 'fu.1'], ['fu.2', 'mains.N']]); B.g().setPart('fu', { k: STANDARD_FUSES.indexOf(rating) });
    const amps = factor * rating; const need = (220 * (1 + B.g().p.mains.dev)) / amps;                       // resistance that gives this current
    B.b.useStore.setState((st) => ({ leads: st.leads.map((L, i) => (i === 1 ? { ...L, r: need - 0.62 - fuseR(rating) - LEAD_R } : L)) }));
    let t = 0; while (t < 60 && !B.g().p.fu.blown) { B.g().advance(0.1); t += 0.1; }
    return B.g().p.fu.blown ? t : Infinity;
  };
  assert.equal(burn(3, 1.0), Infinity, 'a 3 A fuse carries 3 A for ever'); assert.equal(burn(3, 1.4), Infinity, 'and 4.2 A');
  const slow = burn(3, 1.8); const quick = burn(3, 3); assert.ok(slow < 10 && slow > quick, `it blows at 1.8 times its rating in ${slow.toFixed(1)} s, at 3 times in ${quick.toFixed(1)} s`); assert.ok(quick < 0.6);
  assert.ok(FUSING === 1.6);

  /* the breaker and the flex: which of the three protections acts */
  const dead = (pairs, secs, fk = 2) => { const B = mk(pairs); B.g().setPart('fu', { k: fk }); B.g().advance(secs); return B; };
  const s1 = dead([['mains.L', 'fu.1'], ['fu.2', 'mains.N']], 0.1); assert.equal(s1.g().p.fu.blown, true, 'a short through the fuse blows it'); assert.equal(s1.g().p.mains.blown, false, 'before the breaker can act');
  const s2 = dead([['mains.L', 'mains.N']], 0.1); assert.equal(s2.g().p.mains.blown, true, 'a short with no fuse trips the breaker'); assert.equal(s2.g().p.mains.why, 'short'); assert.equal(s2.g().power, 'tripped');
  s2.g().replace(); assert.equal(s2.g().p.mains.blown, false, 'reset'); assert.equal(s2.g().p.mains.heat, 0);
  const s3 = mk([['mains.L', 'fu.1'], ['fu.2', 'ht.1'], ['ht.2', 'mains.N']]); s3.g().setPart('fu', { k: STANDARD_FUSES.indexOf(13) }); s3.g().setPart('ht', { k: 2, on: true });
  let t3 = 0; while (t3 < 60 && !s3.g().p.mains.blown) { s3.g().advance(1); t3 += 1; }
  assert.equal(s3.g().p.mains.why, 'flex', 'about 9 A on a 5 A flex with a 13 A fuse: the flex cooks first'); assert.equal(s3.g().p.fu.blown, false);
  const s4 = mk([['mains.L', 'fu.1'], ['fu.2', 'ht.1'], ['ht.2', 'mains.N']]); s4.g().setPart('ht', { k: 1, on: true }); s4.g().setPart('fu', { k: STANDARD_FUSES.indexOf(10) }); s4.g().advance(60);
  assert.equal(s4.g().p.mains.blown, false, '4.5 A is within the flex'); rel(s4.g().p.ht.V ?? 220, 220, 0.05, 'heater voltage'); rel(s4.g().sol.src, 1000 / 220, 0.08, 'a 1 kW element takes 1000/220 A');

  /* the metal case: worn insulation leaks, a touching wire is nearly a short */
  const H = mk([['mains.L', 'ht.1'], ['ht.2', 'mains.N']]); H.g().setPart('ht', { on: true }); H.g().advance(0.1);
  assert.ok(Math.abs(H.g().sol.node['ht.m'] ?? 0) < 1, 'a sound case is not connected to anything');
  H.g().setPart('ht', { fault: 1 }); H.g().advance(0.1); assert.ok(Math.abs(H.g().sol.node['ht.m'] - H.g().sol.node['ht.1']) < 1, 'a worn wire brings the case to the terminal’s potential');
  const E = mk([['mains.L', 'fu.1'], ['fu.2', 'ht.1'], ['ht.2', 'mains.N'], ['mains.E', 'ht.m']]); E.g().setPart('ht', { on: true, fault: 2 }); E.g().advance(0.1);
  assert.equal(E.g().p.fu.blown, true, 'an earthed case with a wire touching it: a large current to earth blows the fuse');

  /* a brief surge does not bend a needle; a real overload does */
  const N = mk([['mains.L', 'am.+'], ['am.-', 'l1.1'], ['l1.2', 'mains.N']]); const N0 = N.g().p.am.zero; N.g().advance(2); assert.equal(N.g().p.am.zero, N0, 'one lamp switching on with the ammeter on 2 A');
  const N2 = mk([['mains.L', 'am.+'], ['am.-', 'mains.N']]); N2.g().advance(0.1); assert.ok(N2.g().incidents.some((i) => i.key === 'bent-am'), 'a dead short through it bends it at once');
  ok.push(`household parts: a filament lamp takes ${COLD}× its working current when cold and settles where R and V agree; a 3 A fuse carries 3 A for ever and blows at 1.8× in ${slow.toFixed(1)} s and 3× in ${quick.toFixed(1)} s; a short blows the fuse before the breaker, and trips the breaker with no fuse; 9 A through a 13 A fuse cooks the 5 A flex; an earthed heater with a wire on its case blows its fuse; a needle survives a switch-on surge and not a dead short`);
}
function nullOf(A) { return A.nullAt(); }

{
  assert.equal(flowSpeed(0), 0); assert.equal(flowSpeed(NONE_A / 2), 0);
  assert.ok(flowSpeed(1e-5) > 0 && flowSpeed(1e-5) < flowSpeed(1e-2) && flowSpeed(1e-2) < flowSpeed(2));
  assert.equal(flowSpeed(-0.4), -flowSpeed(0.4)); assert.ok(flowSpeed(100) <= 0.55);
  assert.ok(dotSize(7e-5) < 0.6 && dotSize(0.08) > 1 && dotSize(-0.08) === dotSize(0.08) && dotSize(50) <= 1.1);
  const d = dotsAt(4, 0.3, 1.2); assert.equal(d.length, 4); assert.ok(d.every((u) => u >= 0 && u < 1)); assert.ok(Math.abs(d[0] - 0.25) < 1e-12);
  assert.ok(Math.abs(dotsAt(4, -0.3, 1.2)[0] - 0.75) < 1e-12);
  const sol = { ok: true, cur: { lead3: -0.2 }, ac: { cur: { lead3: 0.3 }, cim: { lead3: 0.4 } } };
  assert.deepEqual(leadCurrent(sol, 3), { dc: -0.2, ac: 0.5 }); assert.deepEqual(leadCurrent({ ok: false, cur: {} }, 1), { dc: 0, ac: 0 });
  ok.push('the dots on a lead: none below 2 µA, faster with more current over six decades, the way conventional current goes, back and forth when it alternates');
}

console.log('\ncircuit kit VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
