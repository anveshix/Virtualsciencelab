/**
 * verify.mjs — the sonometer kit held to the laws it claims to obey: the wire's mass per unit length from its diameter, the modes of a stretched wire and of a stiff one, the resonant length as
 * the inverse of the mode formula, the width of a resonance (the half-power points sit at ±1/2Q), where and how widely a rider is thrown, the tension a dry pulley leaves in the wire, the
 * wire's unevenness averaged over the span, the fork's ringing down and its clang, the wander of the mains, what the two kinds of magnet drive, a stiff wire's law of length failing by the
 * amount stiffness says, the parallax of an edge stood above the scale — and the bench as a physical system (a rider that is thrown only after it has been shaken long enough, a wire that
 * creeps when it is loaded past its limit, a wire the mains burns, three machines that say what can happen next).
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { mulberry32, gaussian } from '../numerics.js';
import * as S from './physics.js';
import { createSonometerBench } from './createSonometerBench.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol * Math.abs(want), `${label}: got ${got}, wanted ${want} within ${tol * 100} %`);
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

/** A bench with nothing the sheet does not say: no unevenness, no edge effect, no pulley drag, forks exactly in tune. */
const NOMINAL = {
  dScale: 1, qScale: 1, phi: 0.008, edgeL: 0, edgeR: 0, hangDev: 0, wDev: Array(16).fill(0), forkErr: Object.fromEntries(S.FORK_IDS.map((i) => [i, 0])), hPhase: 0,
  uneven: [{ a: 0, p: 0 }, { a: 0, p: 0 }, { a: 0, p: 0 }], mainsMean: 50,
};
const steel = S.derive('steel', NOMINAL); const brass = S.derive('brass', NOMINAL); const thick = S.derive('steelThick', NOMINAL);
const limp = (P) => ({ ...P, EI: 0 });

/* ── 1 · μ = ρ π d² / 4, and the hanging mass is what was hung ────────────────────────────────── */
{
  for (const id of S.WIRE_IDS) {
    const w = S.WIRES[id]; const P = S.derive(id, NOMINAL);
    rel(P.mu0, (w.rho * Math.PI * w.d * w.d) / 4, 1e-12, `${id}: μ = ρπd²/4`);
    rel(P.Ty, (w.sy * Math.PI * w.d * w.d) / 4, 1e-12, `${id}: the elastic limit is σ_y × A`);
    rel(P.EI, (w.E * Math.PI * w.d ** 4) / 64, 1e-12, `${id}: EI of a round wire`);
  }
  rel(steel.mu0, 9.864e-4, 1e-3, 'a 0.40 mm steel wire is 0.986 g m⁻¹ (the sheet’s 9.8 × 10⁻⁴ kg m⁻¹)');
  const hid = { ...NOMINAL, hangDev: 0.001, wDev: [0.002, -0.001, 0, 0, 0, 0, 0, 0] };
  near(S.hungKg(hid, 3, 0.5, 0.5), 0.5 + 0.001 + 1.5 + 0.001, 1e-12, 'what hangs is the hanger and the weights, each a little off its mark');
  const big = S.freshHidden(mulberry32(7), gaussian, { maxWeights: 8 }); const P2 = S.derive('steel', big);
  rel(P2.mu0 / P2.muMarked, big.dScale ** 2, 1e-12, 'a wire a little off its marked diameter is off its mass per length as the square');
  ok.push('μ = ρπd²/4, σ_yA and EI = Eπd⁴/64 for three wires to 10⁻¹²; 0.40 mm steel is 0.986 g m⁻¹ (the sheet’s 9.8 × 10⁻⁴ kg m⁻¹); the mass on the hanger is the hanger plus the weights, each with its own error; a wire off its marked diameter is off its μ as the square.');
}

/* ── 2 · Modes of a limp wire, of a stiff one, and the inverse ────────────────────────────────── */
{
  const L = 0.3; const T = 9.79; const mu = steel.mu0; const v = Math.sqrt(T / mu);
  for (let n = 1; n <= 6; n += 1) rel(S.modeHz(limp(steel), n, L, T, mu), (n * v) / (2 * L), 1e-12, `a limp wire's mode ${n} is n v / 2L`);
  for (const P of [steel, brass, thick]) {
    for (let n = 1; n <= 4; n += 1) {
      for (const f of [256, 384, 512, 1200]) {
        const Lr = S.resonantL(P, n, f, T, P.mu0); rel(S.modeHz(P, n, Lr, T, P.mu0), f, 1e-9, `${P.id}: modeHz at resonantL is the frequency, mode ${n}, ${f} Hz`);
      }
    }
  }
  const B = S.stiffB(thick, T, 0.2); rel(S.modeHz(thick, 2, 0.2, T, thick.mu0) / S.modeHz(thick, 1, 0.2, T, thick.mu0), 2 * Math.sqrt((1 + 4 * B) / (1 + B)), 1e-12, 'a stiff wire’s second mode is a little more than twice its first');
  assert.ok(S.stiffB(steel, T, 0.1) > S.stiffB(steel, T, 0.2) && S.stiffB(thick, T, 0.2) > 5 * S.stiffB(steel, T, 0.2), 'stiffness matters more for a short wire and a thick one');
  ok.push('a limp wire’s modes are n v / 2L to 10⁻¹²; resonantL inverts modeHz to a part in 10⁹ for three wires, four modes, four frequencies; a stiff wire’s second mode is 2√((1+4B)/(1+B)) times its first, and B grows as the wire shortens and thickens.');
}

/* ── 3 · The law of length and where it fails ─────────────────────────────────────────────────── */
{
  const T = 1.0 * S.G; const prod = (P, f) => S.resonantL(P, 1, f, T, P.mu0) * f * 100;
  const v = Math.sqrt(T / steel.mu0); rel(prod(limp(steel), 256), (v / 2) * 100, 1e-9, 'with no stiffness f × l is v / 2 exactly, for any fork');
  rel(prod(limp(steel), 512), prod(limp(steel), 256), 1e-9, 'and the same for the 512 Hz fork as for the 256 Hz one');
  const rise = (P) => prod(P, 512) / prod(P, 256) - 1;
  assert.ok(rise(steel) > 0 && rise(steel) < 0.01, `a fine steel wire keeps f × l constant to under 1 % (${(100 * rise(steel)).toFixed(2)} %)`);
  assert.ok(rise(thick) > 0.04 && rise(thick) < 0.14, `a thick steel wire does not: f × l rises ${(100 * rise(thick)).toFixed(1)} % from 256 to 512 Hz`);
  rel(prod(steel, 256), 5000, 0.03, 'the sheet’s steel wire at 1 kg: f × l ≈ 5000 Hz cm');
  const T2 = 4 * T; rel(S.resonantL(limp(steel), 1, 320, T2, steel.mu0) / S.resonantL(limp(steel), 1, 320, T, steel.mu0), 2, 1e-9, 'four times the tension, twice the length (l ∝ √T)');
  ok.push('with no stiffness f × l is v/2 for every fork to 10⁻⁹ and l goes as √T exactly; the sheet’s steel wire gives f × l ≈ 5000 Hz cm at 1 kg; a fine wire keeps it to <1 % from 256 to 512 Hz and a thick one does not (4–14 % high at the top), which is what stiffness is.');
}

/* ── 4 · The width of a resonance, and where a rider is thrown ────────────────────────────────── */
{
  const T = 1.0 * S.G; const f = 320; const L0 = S.resonantL(steel, 1, f, T, steel.mu0);
  const at = (L, comps) => S.response(steel, { L, T, mu: steel.mu0, comps, xr: 0.5, coupling: S.endCoupling });
  const a0 = 1e-5; const peak = at(L0, [{ f, a: a0 }]);
  rel(peak.modes[0].a, a0 * S.modeQ(steel, 1), 1e-9, 'on resonance mode 1 moves Q times the drive');
  const Q = S.modeQ(steel, 1); const r1 = peak.modes[0].a;
  const wid = (sign) => { let lo = 0; let hi = 0.05; for (let i = 0; i < 80; i += 1) { const m = (lo + hi) / 2; if (at(L0 * (1 + sign * m), [{ f, a: a0 }]).modes[0].a > r1 / Math.SQRT2) lo = m; else hi = m; } return lo; };
  rel(wid(1), 1 / (2 * Q), 0.02, 'the half-power width of a resonance is ±1/2Q of the length (above)');
  rel(wid(-1), 1 / (2 * Q), 0.02, 'and below');
  rel(wid(1), wid(-1), 0.01, 'the resonance is symmetrical about the length that matches (to 1 %)');
  const aTop = peak.atRider; const half = Math.sqrt((aTop / S.A_THROW) ** 2 - 1) / (2 * Q);
  let seen = 0; for (let k = 1; k <= 3000; k += 1) { const d = k * 1e-5; if (at(L0 * (1 + d), [{ f, a: a0 }]).atRider > S.A_THROW) seen = d; }
  near(seen, half, 0.03 * half + 1e-5, 'the rider is thrown within ±√((A/A_throw)² − 1)/2Q of the right length');
  const r = at(L0, [{ f, a: a0 * Math.exp(-100 / S.FORK_TAU) }]); assert.ok(r.atRider < S.A_HOP, 'a fork that has rung for a hundred seconds no longer makes the rider dance');
  const quarter = S.response(steel, { L: L0 * 2, T, mu: steel.mu0, comps: [{ f, a: a0 }], xr: 0.5, coupling: S.endCoupling }); assert.ok(quarter.atRider < 0.02 * aTop, 'at twice the length the second mode rings, and the rider in the middle sits on its node');
  const q25 = S.response(steel, { L: L0 * 2, T, mu: steel.mu0, comps: [{ f, a: a0 }], xr: 0.25, coupling: S.endCoupling }); assert.ok(q25.atRider > 0.2 * aTop * 0.5 - 1e-12, 'a rider at the quarter point does feel it: the loops of a wire in two parts');
  ok.push('on resonance a mode moves Q times its drive; the half-power points sit at ±1/2Q of the length, on both sides, symmetrically to 1 %; the rider is thrown within ±√((A/A_throw)²−1)/2Q of the right length (measured against the response to 3 %), not at all once the fork has rung down, and a rider in the middle sits on the node of the second resonance but not a rider at the quarter point.');
}

/* ── 5 · The pulley, the unevenness, the fork, the mains, the magnets ─────────────────────────── */
{
  const m = 1.0; const phi = 0.01;
  near(S.tensionOf(m, phi, 1, false), m * S.G * 0.99, 1e-12, 'a pulley that held the wire back after weights went on leaves T = Mg(1 − φ)');
  near(S.tensionOf(m, phi, -1, false), m * S.G * 1.01, 1e-12, 'and after weights came off, Mg(1 + φ)');
  near(S.tensionOf(m, phi, 0, false), m * S.G, 1e-12, 'a tap leaves exactly Mg');
  near(S.tensionOf(m, phi, 1, true), m * S.G * (1 - 0.2 * phi), 1e-12, 'oil takes the drag to a fifth');
  const hid = { ...NOMINAL, uneven: [{ a: 0.004, p: 0.3 }, { a: -0.002, p: 1.9 }, { a: 0.0013, p: 4.1 }] };
  for (const [x0, x1] of [[0.15, 0.35], [0.15, 0.6], [0.15, 0.2]]) {
    let sum = 0; const N = 20000;
    for (let i = 0; i < N; i += 1) { const x = x0 + ((i + 0.5) * (x1 - x0)) / N; sum += 1 + hid.uneven.reduce((s, c, k) => s + c.a * Math.cos(((2 * Math.PI * (k + 1)) / 1.2) * x + c.p), 0); }
    rel(S.muOn(steel, hid, x0, x1) / steel.mu0, sum / N, 1e-9, `the wire’s mass per length averaged over ${x0}–${x1} m is the mean of its local value`);
  }
  rel(S.muOn(steel, NOMINAL, 0.15, 0.35, 0.01), steel.mu0 / 1.01, 1e-12, 'a wire that has crept 1 % longer is 1 % lighter per metre');
  /* the fork */
  const c0 = S.forkComps(320, NOMINAL, 'f320', 'pad', 0, 0); const c1 = S.forkComps(320, NOMINAL, 'f320', 'pad', 0, 25);
  rel(c1[0].a / c0[0].a, Math.exp(-25 / S.FORK_TAU), 1e-12, 'a fork rings down as e^(−t/τ)'); assert.equal(c0.length, 1, 'a fork struck on the pad has no clang');
  const h0 = S.forkComps(320, NOMINAL, 'f320', 'bench', 0, 0); const h1 = S.forkComps(320, NOMINAL, 'f320', 'bench', 0, 6);
  assert.equal(h0.length, 2, 'on the bench it has one'); rel(h0[1].f / h0[0].f, S.OVERTONE_RATIO, 1e-12, 'at 6.27 times its pitch'); rel(h0[1].a / h0[0].a, S.OVERTONE_REL, 1e-12, 'with the sheet’s weight');
  rel(h1[1].a / h0[1].a, Math.exp(-6 / S.OVERTONE_TAU), 1e-12, 'and it dies in seconds'); assert.ok(h0[0].a > c0[0].a, 'a hard strike is louder');
  /* the mains */
  const rng = mulberry32(11); const g = () => gaussian(rng); const m0 = { dev: 0 }; const dt = 0.2; const xs = [];
  for (let i = 0; i < 400000; i += 1) { S.mainsStep(m0, dt, g()); if (i > 500) xs.push(m0.dev); }
  const sdv = Math.sqrt(mean(xs.map((x) => x * x))); rel(sdv, S.MAINS.sd, 0.06, 'the mains wanders with the standard deviation it claims'); near(mean(xs), 0, 0.01, 'about its mean');
  const lag = Math.round(S.MAINS.tau / dt); let c = 0; for (let i = 0; i + lag < xs.length; i += 1) c += xs[i] * xs[i + lag]; c /= (xs.length - lag) * sdv * sdv;
  near(c, Math.exp(-1), 0.05, 'and forgets it over its correlation time (autocorrelation at τ is 1/e)');
  /* the magnets */
  const em = S.mainsComps(steel, 'electromagnet', 50, 1); assert.equal(em.length, 1); near(em[0].f, 100, 1e-12, 'an electromagnet pulls an iron wire on both half cycles: twice the mains');
  assert.equal(S.mainsComps(brass, 'electromagnet', 50, 1).length, 0, 'and a brass wire not at all'); near(S.mainsComps(brass, 'permanentMagnet', 50, 1)[0].f, 50, 1e-12, 'a horseshoe magnet and a wire carrying the current: the mains’ own');
  rel(S.mainsComps(steel, 'electromagnet', 50, 2)[0].a, 2 * S.mainsComps(steel, 'electromagnet', 50, 1)[0].a, 1e-12, 'the drive is proportional to the current');
  near(S.magnetCoupling(2, 0.5, 0.5), 0, 1e-9, 'a magnet at the middle drives nothing in the second mode'); assert.ok(S.magnetCoupling(1, 0.5, 0.5) > 0.98 && S.magnetCoupling(2, 0.5, 0.25) > 0.9, 'and nearly everything in the first, or in the second from its quarter point');
  ok.push('T = Mg(1 ∓ φ) for a dry pulley, Mg after a tap, a fifth of the drag when oiled; the wire’s unevenness averages over the span as the mean of its local value to 10⁻⁹; a creep of 1 % lightens a wire by 1 %; a fork decays as e^(−t/τ), its clang is 6.27× the pitch at the sheet’s weight and dies in seconds; the mains wanders with its standard deviation (6 %) and correlation time; an electromagnet drives iron at twice the mains and brass not at all; a magnet’s coupling is the mode’s sine under it.');
}

/* ── 6 · Parallax and the scale ───────────────────────────────────────────────────────────────── */
{
  assert.equal(S.parallax('each', 0.4), 0); assert.equal(S.parallax('fixed', S.HEAD_X), 0);
  const x0 = 0.15; const x1 = 0.55; const stretch = (S.parallax('fixed', x1) - S.parallax('fixed', x0)) / (x1 - x0);
  rel(stretch, S.EDGE_H / (S.EYE_H - S.EDGE_H), 1e-12, 'from one place the scale seems stretched by h / (D − h)');
  rel(S.EDGE_H / (S.EYE_H - S.EDGE_H), 0.0504, 0.01, 'about 5 % for an edge 2.4 cm high seen from 50 cm');
  ok.push('over each edge in turn there is no parallax; from one place the scale seems stretched by h/(D − h) = 5 % exactly, whatever the length, and nothing happens under the head itself.');
}

/* ── 7 · The bench ────────────────────────────────────────────────────────────────────────────── */
{
  const mk = (o = {}) => { const b = createSonometerBench({ code: 'T', seed: 5, analyse: () => ({}), empty: {}, register: false, ...o }); return { ...b, s: () => b.useStore.getState() }; };
  const b = mk();
  assert.equal(b.drive.state, 'idle'); assert.equal(b.rider.state, 'on'); assert.equal(b.wire.state, 'sound');
  b.s().setFork('f320'); b.s().setLoad(1); b.s().tap();
  const ph = b.s().truth(); const fd = 320 * (1 + b.s().hidden.forkErr.f320); const edges = b.s().hidden.edgeL + b.s().hidden.edgeR;
  const Lres = S.resonantL(ph.P, 1, fd, ph.T, ph.mu) - edges; b.s().strikeFork(); assert.equal(b.drive.state, 'driving');
  b.s().setSpan(Lres * 100 + 3); b.s().advance(5); assert.equal(b.rider.state, 'on', 'three centimetres off the resonance the rider stays on the wire');
  assert.ok(b.s().view.A < S.A_HOP, 'and does not so much as dance');
  b.s().setSpan(Lres * 100); b.s().advance(S.THROW_DWELL * 0.5); assert.equal(b.rider.state, 'on', 'at the resonance it takes a moment to be thrown: it has to be shaken for the dwell time');
  b.s().advance(1); assert.equal(b.rider.state, 'thrown', 'and then it is thrown'); assert.equal(b.s().riderState, 'thrown');
  b.s().setRider(0.3); assert.equal(b.s().message.key, 'rider-gone', 'a rider that is off cannot be moved'); b.s().centreRider(); assert.equal(b.rider.state, 'on', 'a new one goes on');
  assert.ok(b.s().view.throws.length >= 1 && [-1, 0, 1].includes(b.s().view.throws[0].approach), 'each throw is noted with the way the bridge was going');
  /* a long wait, and the fork stops by itself */
  b.s().advance(7 * S.FORK_TAU); assert.equal(b.drive.state, 'idle', 'a fork stops ringing after six time constants'); b.s().strikeFork(); b.s().setFork('f384'); assert.equal(b.drive.state, 'idle', 'another fork in the hand: the first is no longer ringing');
  /* determinism: the same seed and the same session give the same bench */
  const r1 = mk(); const r2 = mk(); assert.deepEqual(r1.s().hidden, r2.s().hidden, 'the same seed, the same bench');
  /* a wire loaded past its limit creeps, and it is not the same wire again until it is replaced */
  const c = mk({ maxWeights: 15 }); c.s().setWire('brass'); c.s().setLoad(15); c.s().tap(); const Ty = c.s().truth().P.Ty; const T = c.s().truth().T;
  if (T > Ty) { c.s().advance(60); assert.equal(c.wire.state, 'stretched', 'brass held beyond its elastic limit creeps and stays stretched'); assert.ok(c.s().creep > 5e-4); const k0 = c.s().creep; c.s().advance(30); assert.ok(c.s().creep > k0, 'and goes on creeping'); c.s().setLoad(0); c.s().advance(30); }
  else { assert.ok(false, 'the test load must be past the limit'); }
  c.s().newWire(); assert.equal(c.wire.state, 'sound', 'a new wire is sound'); assert.equal(c.s().creep, 0);
  const d = mk({ drive: 'mains', maxWeights: 8 }); d.s().setSource('mains'); d.s().switchOn(); assert.equal(d.wire.state, 'burnt', 'the wire on the mains melts through'); assert.equal(d.s().message.key, 'mains-direct');
  d.s().switchOn(); assert.equal(d.s().message.key, 'burnt', 'and a burnt wire cannot be driven'); d.s().setDriver('electromagnet'); d.s().setAmps(1.5); d.s().setMagnet(0.3); d.s().newWire(); assert.equal(d.wire.state, 'sound'); assert.equal(d.s().source, 'transformer', 'after a burn the lead goes back to the transformer'); assert.deepEqual([d.s().driver, d.s().amps, d.s().magnetX], ['electromagnet', 1.5, 0.3], 'and the magnet, the rheostat and the magnet’s place are as they were');
  d.s().setSource('transformer'); d.s().switchOn(); assert.equal(d.drive.state, 'driving', 'through the transformer it is safe'); d.s().switchOff(); assert.equal(d.drive.state, 'idle');
  const e = mk(); e.s().record(); assert.equal(e.s().rows[0].ringing, false, 'a row can be recorded with no fork ringing, and says so'); assert.equal(e.s().rows[0].rider, 'on');
  ok.push('a rider three centimetres off the resonance stays put and does not dance; at the resonance it is thrown only after the dwell time, and a thrown rider cannot be moved until a new one is put on; a fork stops by itself after six time constants and changing fork silences it; the same seed gives the same bench; brass loaded beyond its limit creeps without end and stays stretched until it is replaced; the wire connected to the mains burns through (and a burnt wire cannot be driven), through the transformer it does not; a row records whether anything was ringing.');
}

/* ── 8 · What a control may send ──────────────────────────────────────────────────────────────── */
{
  const mk = (o = {}) => { const b = createSonometerBench({ code: 'T', seed: 5, analyse: () => ({}), empty: {}, register: false, ...o }); return { ...b, s: () => b.useStore.getState() }; };
  const a = mk({ drive: 'mains', maxWeights: 8 }); const before = JSON.stringify([a.s().nW, a.s().amps, a.s().magnetX, a.s().riderX, a.s().span]);
  for (const bad of [NaN, Infinity, -Infinity, '', null, undefined, 'x']) {
    a.s().setLoad(bad); a.s().setAmps(bad); a.s().setMagnet(bad); a.s().setRider(bad); a.s().setSpan(bad); a.s().nudgeSpan(bad);
    assert.equal(JSON.stringify([a.s().nW, a.s().amps, a.s().magnetX, a.s().riderX, a.s().span]), before, `a load, a current, a magnet, a rider or a bridge sent ${String(bad)} leaves the bench as it was`);
  }
  a.s().setAmps(99); assert.equal(a.s().amps, 2, 'the rheostat is capped at 2 A'); a.s().setAmps(-1); assert.equal(a.s().amps, 0.1, 'and cannot go below 0.1 A'); a.s().setMagnet(7); assert.equal(a.s().magnetX, 0.95); a.s().setMagnet(-7); assert.equal(a.s().magnetX, 0.05); a.s().setLoad(99); assert.equal(a.s().nW, 8, 'the weights stop at the tray');
  const P = S.derive('steel', S.freshHidden(mulberry32(5), gaussian, { maxWeights: 8 })); const B = S.derive('brass', S.freshHidden(mulberry32(5), gaussian, { maxWeights: 8 }));
  const [m1, m2] = S.mainsComps(P, 'permanentMagnet', 50, 1); assert.equal(m1.f, 50); assert.equal(m2.f, 100); near(m2.a / m1.a, S.MIX_REL, 1e-12, 'an iron wire in a horseshoe magnet is driven at the mains and, a fraction as strongly, at twice it');
  assert.equal(S.mainsComps(B, 'permanentMagnet', 50, 1).length, 1, 'a brass wire only at the mains'); assert.equal(S.mainsComps(B, 'electromagnet', 50, 1).length, 0, 'an electromagnet does not move it'); assert.deepEqual(S.mainsComps(P, 'electromagnet', 50, 1).map((c) => c.f), [100], 'and drives iron at twice the mains alone');
  ok.push('a load, a current, a magnet, a rider or a bridge sent NaN, ±∞, an empty string, null, undefined or text leaves the bench as it was; the rheostat is held between 0.1 and 2 A and the magnet on the wire; an iron wire in a horseshoe magnet answers at the mains and at twice it (0.6 as strongly), brass only at the mains, and an electromagnet drives iron alone at twice the mains.');
}

console.log('shared/sonometer VERIFIED\n');
ok.forEach((l, i) => console.log(`  ${i + 1}. ${l}`));
console.log(`\n${ok.length} checks passed.`);
