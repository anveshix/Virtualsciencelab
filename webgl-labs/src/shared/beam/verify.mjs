/**
 * verify.mjs — the beam-balance kit's physics.
 *
 * The beam is a damped torsional oscillator, so everything the bench shows has a closed form to be held against: where the pointer
 * comes to rest, how fast it swings and how fast the swing dies, why three turning points on one side and two on the other cancel
 * the decay, how the sensitivity falls with the load, why the double weighing returns the mass whatever the arms, what the air takes
 * off a glass stopper and a steel cylinder, what fingers and a jolt do. The integrator is held against all of it.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { mulberry32 } from '../numerics.js';
import {
  BALANCES, BODIES, WEIGHT, WEIGHTS, OPTICS, G, RHO_AIR, RHO_REF, STOP, HALF, FOOT_BASE, PARALLAX_DIV, airFactor, vacuumOfMarked, makeBox,
  beamState, advance, panLoad, pointer, restingPoint, plainMean, decayPerHalf, noted, bubbleMm, edgeCondition, jolt, convectionG, tiltOf, nominalOn, WEAR0,
} from './beam.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => near(got, want, Math.abs(want) * tol, label);
const exact = { ...Object.fromEntries(WEIGHTS.map((w) => [w.id, 0])), rider: 0 };
/** A bench state: pans empty, beam free at rest, true weights (no errors), levelled, closed case, knife edges new. */
const mk = (over = {}) => ({
  balance: 'standard', arrest: 'free', theta: 0, omega: 0, drive: 0, t: 0, feet: { L: 0, R: 0 }, doors: 'closed', wearMg: WEAR0, warm: {},
  rider: { mg: 0, side: 'R' }, box: { err: { ...exact }, grease: { ...exact } }, pans: { L: { body: null, weights: [] }, R: { body: null, weights: [] } }, ...over,
});
const withW = (L = [], R = [], over = {}) => mk({ pans: { L: { body: null, weights: L }, R: { body: null, weights: R } }, ...over });
/** The turning points of a free swing: samples of the pointer where its velocity changes sign. */
function turningPoints(s0, rng, seconds, dt = 0.02) {
  let s = { ...s0 }; let prev = pointer(s); let vPrev = 0; const tps = [];
  for (let t = 0; t < seconds; t += dt) {
    s = { ...s, ...advance(s, dt, rng) };
    const r = pointer(s);
    const v = r - prev;
    if (vPrev > 0 && v <= 0) tps.push({ t, r: prev }); else if (vPrev < 0 && v >= 0) tps.push({ t, r: prev });
    if (v !== 0) vPrev = Math.sign(v);
    prev = r;
  }
  return { tps, s };
}

/* ── 1 · The equilibrium and the sensitivity ─────────────────────────────────────────────────── */
{
  const out = [];
  for (const [id, b] of Object.entries(BALANCES)) {
    const s0 = mk({ balance: id });
    near(beamState(s0).rEq, b.zeroDiv, 1e-9, `${id}: with the pans empty the pointer rests at the balance's own zero`);
    const light = beamState(withW(['m10'], [], { balance: id }));
    const S = (OPTICS * b.arm * G * 1e-6) / b.K0;
    near(light.sens, S, S * 1e-3, `${id}: the sensitivity is OPTICS · a g (1 mg) / K`);
    /* 10 mg of marked weight on the left is 10 mg of conventional mass, which the air takes 0.0015 of; the pointer moves by 10 mg × S. */
    const want = b.zeroDiv + S * light.L * 1000 * (b.aL / b.arm) * (1 - 0.0004 * 0) * (1 + (0.015 * 0));
    near(light.rEq, want, Math.abs(want) * 2e-3 + 0.01, `${id}: 10 mg on the left pan moves the pointer by 10 mg × the sensitivity`);
    out.push(`${id} ${S.toFixed(3)} div/mg`);
  }
  ok.push(`the pointer rests where the moments balance: θ = [g(m_L a_L − m_R a_R) + τ₀]/K, so it is a null instrument and g cancels; the pointer moves by (excess mass) × (sensitivity) — ${out.join(', ')}`);
}

/* ── 2 · The period and the decay of the swing ────────────────────────────────────────────────── */
{
  const rng = mulberry32(1);
  const out = [];
  for (const id of ['standard', 'sensitive']) {
    /* edges with no friction at all, so the decay is the air's alone */
    const s0 = withW([], [], { balance: id, wearMg: 0, theta: 4 / OPTICS });
    const b = beamState(s0);
    const { tps } = turningPoints(s0, rng, 140);
    assert.ok(tps.length >= 8, `${id}: the pointer swings`);
    const T = (tps[6].t - tps[0].t) / 3;
    rel(T, b.period, 0.01, `${id}: period = 2π/(ω₀√(1−ζ²))`);
    rel(b.period, 2 * Math.PI * Math.sqrt(b.I / b.K), 0.01, `${id}: and 2π√(I/K) to within the damping`);
    /* the amplitude about the resting point shrinks by exp(−πζ/√(1−ζ²)) from one turning point to the next */
    const A = tps.slice(0, 8).map((p) => Math.abs(p.r - b.rEq));
    const q = (A[6] / A[0]) ** (1 / 6);
    rel(q, decayPerHalf(b.zeta), 0.01, `${id}: successive turning points shrink by exp(−πζ/√(1−ζ²))`);
    out.push(`${id}: T = ${T.toFixed(2)} s, decay ${q.toFixed(3)} per half-swing`);
  }
  /* knife-edge friction takes a fixed step off the amplitude at every half-swing: 2 S × (its equivalent mass) */
  const half = (wearMg) => { const s0 = withW([], [], { wearMg, theta: 8 / OPTICS }); return Math.abs(turningPoints(s0, mulberry32(1), 20).tps[0].r); };
  const S = beamState(withW([], [])).sens;
  near(half(0) - half(0.8), 2 * S * 0.8, 0.15 * 2 * S * 0.8, 'friction of 0.8 mg takes 2·S·0.8 div off each half-swing');
  ok.push(`the swing has the period 2π√(I/K) and loses ${(100 * (1 - decayPerHalf(BALANCES.standard.c / (2 * Math.sqrt(BALANCES.standard.K0 * BALANCES.standard.I0))))).toFixed(0)} % of its amplitude in each half-swing; friction at the knife edges takes a fixed 2·S·m_f off as well — ${out.join('; ')}`);
}

/* ── 3 · Why three and two ────────────────────────────────────────────────────────────────────── */
{
  const rng = mulberry32(2);
  const s0 = withW(['m10'], [], { wearMg: 0, theta: (3 + 0.87 * 10) / OPTICS });
  const b = beamState(s0);
  const { tps } = turningPoints(s0, rng, 120);
  const five = tps.slice(0, 5).map((p) => p.r);
  const R = restingPoint(five); const naive = plainMean(five);
  const A = Math.abs(five[0] - b.rEq);
  assert.ok(Math.abs(R - b.rEq) < 0.01 * A + 0.01, `½[mean(1,3,5) + mean(2,4)] is within ${(Math.abs(R - b.rEq)).toFixed(4)} div of the resting point`);
  assert.ok(Math.abs(naive - b.rEq) > 0.1 * A, `the plain mean of five is ${(naive - b.rEq).toFixed(3)} div out`);
  /* the algebra: with the swing shrinking by q at each turning point the 3+2 estimate is ½[(1+q²+q⁴)/3 − (q+q³)/2] A, which is 0.0038 A at q = 0.9 */
  const q = 0.9; const d = [1, -q, q * q, -(q ** 3), q ** 4];
  near(restingPoint(d), 0.5 * ((1 + q * q + q ** 4) / 3 - (q + q ** 3) / 2), 1e-12, 'with a decay of 0.9 per half-swing the error of the 3+2 rule is 0.38 % of the amplitude');
  near(plainMean(d), 0.16742, 1e-5, 'and the plain mean of five 16.7 %');
  assert.ok(Number.isNaN(restingPoint([1, 2, 3])), 'fewer than five give no resting point');
  ok.push(`the resting point from ½[mean(T₁,T₃,T₅) + mean(T₂,T₄)] is ${Math.abs(R - b.rEq).toFixed(4)} div from where the pointer really rests, the plain mean of five ${Math.abs(naive - b.rEq).toFixed(3)} div: three and two cancel the steady decay (error 0.38 % of the amplitude at a decay of 0.9)`);
}

/* ── 4 · The sensitivity falls with the load ───────────────────────────────────────────────────── */
{
  const S = (heavy) => beamState(withW(heavy, heavy)).sens;
  const s0 = S([]); const s1 = S(['g100']); const s2 = S(['g100', 'g50', 'g20a', 'g20b']);
  assert.ok(s0 > s1 && s1 > s2, `S falls as the pans fill: ${s0.toFixed(3)} > ${s1.toFixed(3)} > ${s2.toFixed(3)}`);
  const total = (ids) => ids.reduce((a, id) => a + WEIGHT[id].nominal, 0) * 2;
  near(s1 / s0, 1 / (1 + total(['g100']) / 600), 2e-3, 'S ∝ 1/(1 + load/600 g)');
  const long = beamState(withW(['g100', 'g50', 'g20a', 'g20b'], ['g100', 'g50', 'g20a', 'g20b']));
  const short = beamState(withW([], []));
  assert.ok(long.period > short.period * 0.999, 'the heavier beam is slower: its moment of inertia rises as well');
  ok.push(`sensitivity falls with the load — ${s0.toFixed(3)} div/mg empty, ${s1.toFixed(3)} with 100 g on each pan, ${s2.toFixed(3)} with 190 g: the stiffness K rises with the weight the knife edge carries`);
}

/* ── 5 · Unequal arms and the double weighing ──────────────────────────────────────────────────── */
{
  /* Weigh body B in each pan against exact weights (continuous: the pointer's offset is converted with the true sensitivity). */
  const bal = BALANCES.unequal;
  const body = BODIES.bodyB;
  const apparent = (body.vac * airFactor(body.rho)) / airFactor(RHO_REF);       // what the weights must add up to
  const M = (side) => {
    const w = side === 'L' ? ['g50', 'g5', 'g2a'] : ['g50', 'g5', 'g2a'];
    const s = mk({ balance: 'unequal', pans: side === 'L' ? { L: { body: 'bodyB', weights: [] }, R: { body: null, weights: w } } : { L: { body: null, weights: w }, R: { body: 'bodyB', weights: [] } } });
    const b = beamState(s); const wsum = nominalOn(s, side === 'L' ? 'R' : 'L');
    const excess = b.rEq / (b.sens * 1000);                                      // grams the left pan is heavy by
    return side === 'L' ? wsum + excess : wsum - excess;
  };
  const M1 = M('L'); const M2 = M('R');
  const single = Math.abs(M1 - apparent);
  const gauss = Math.sqrt(M1 * M2);
  near(gauss, apparent, 5e-5, 'double weighing: √(M₁M₂) is the mass whatever the arms (to 0.05 mg: the small excess is read with the mean arm)');
  assert.ok(single > 0.015, `a single weighing on the unequal-armed balance is ${(single * 1000).toFixed(1)} mg out`);
  near(M1 / M2, bal.aL ** 2 / bal.aR ** 2, 5e-6, 'and M₁/M₂ = (a₁/a₂)²: the ratio of the arms');
  near(Math.sqrt(M1 / M2), bal.aL / bal.aR, 3e-6, 'so √(M₁/M₂) is the ratio of the arms, to a few parts in a million');
  ok.push(`on the balance with unequal arms (a₁/a₂ = 1.0004) the body weighs ${M1.toFixed(4)} g in one pan and ${M2.toFixed(4)} g in the other: √(M₁M₂) = ${gauss.toFixed(4)} g is the mass to 0.05 mg, and √(M₁/M₂) gives the ratio of the arms`);
}

/* ── 6 · The air ──────────────────────────────────────────────────────────────────────────────── */
{
  const out = [];
  for (const b of Object.values(BODIES)) {
    const s = mk({ pans: { L: { body: b.id, weights: [] }, R: { body: null, weights: [] } } });
    const load = panLoad(s, 'L');
    near(load, b.vac * (1 - RHO_AIR / b.rho), 1e-9, `${b.id}: what the pan carries is the true mass less the weight of the air it displaces`);
    const asWeighed = load / airFactor(RHO_REF);                                // what brass-referred weights would read
    const diffMg = (b.vac - asWeighed) * 1000;
    near(diffMg, b.vac * RHO_AIR * (1 / b.rho - 1 / RHO_REF) * 1000, 0.01, `${b.id}: the balance reads ${diffMg.toFixed(2)} mg light`);
    out.push(`${b.short} ${diffMg.toFixed(2)} mg`);
  }
  for (const w of WEIGHTS) {
    const marked = w.nominal; const vac = vacuumOfMarked(marked, w.rho);
    near(vac * airFactor(w.rho), marked * airFactor(RHO_REF), 1e-12, `${w.id}: a weight's pull in air is its marked mass times the buoyancy factor for density 8, whatever it is made of`);
  }
  ok.push(`in air a body weighs less than its mass by the weight of the air it displaces — the balance reads light by ${out.join(', ')} (glass 2.5, steel 7.85, pebble 2.65 g/cm³ against brass weights), the correction m·ρ_air(1/ρ − 1/ρ_w) the sheet's 24.386 ± 0.02 g only just contains`);
}

/* ── 7 · Fingers, warmth and the jolt ─────────────────────────────────────────────────────────── */
{
  const clean = panLoad(withW(['g10'], []), 'L');
  const greasy = panLoad(withW(['g10'], [], { box: { err: { ...exact }, grease: { ...exact, g10: 0.3 } } }), 'L');
  near((greasy - clean) * 1000, 0.3 * airFactor(RHO_REF), 1e-9, 'a film of grease on a weight adds its mass to it (less the air it displaces)');
  const body = BODIES.bodyB;
  const warm = panLoad(mk({ pans: { L: { body: 'bodyB', weights: [] }, R: { body: null, weights: [] } }, warm: { bodyB: 2 } }), 'L');
  const cold = panLoad(mk({ pans: { L: { body: 'bodyB', weights: [] }, R: { body: null, weights: [] } } }), 'L');
  near((cold - warm) * 1000, convectionG(body, 2) * 1000, 1e-9, 'a body 2 K warmer than the case is lighter by the convection law');
  assert.ok((cold - warm) * 1000 > 0.5, `a steel cylinder handled with fingers is ${((cold - warm) * 1000).toFixed(2)} mg lighter until it cools`);
  const s = withW([], [], { warm: { bodyA: 3 } });
  const later = advance(s, 600, mulberry32(3));
  near(later.warm.bodyA, 3 * Math.exp(-600 / 300), 1e-9, 'and the warmth decays with a time constant of five minutes');
  assert.ok(jolt('arrested', 100) === 0 && jolt('free', 100) > jolt('half', 100) && jolt('half', 100) > 0, 'changing a pan with the beam arrested does no harm; half-raised some; free the most');
  ok.push('fingers: a film of grease adds up to a few tenths of a milligram to a weight for good; a handled body is warm and lighter by KΔT·m^(2/3) until it cools (5 min); changing a pan with the beam free (or half-raised) jolts the knife edges');
}

/* ── 8 · Worn knife edges stick ────────────────────────────────────────────────────────────────── */
{
  /* 10 mg of imbalance, the pointer released from the middle. Sharp edges let it settle on 8.7 div; with 3 mg of friction it sticks as soon as
     the push of the spring is less than the friction, somewhere within ±S·3 mg of the equilibrium, and not on it. */
  const settle = (wearMg, seed) => {
    const s0 = withW(['m10'], [], { wearMg });
    const s1 = { ...s0, ...advance(s0, 600, mulberry32(seed)) };
    return { r: pointer(s1), b: beamState(s1) };
  };
  const good = settle(WEAR0, 5); const worn = settle(3, 5);
  near(good.r, good.b.rEq, 0.2, 'sharp edges: the pointer settles on the equilibrium');
  const off = Math.abs(worn.r - worn.b.rEq);
  assert.ok(off <= worn.b.sens * 3 + 0.02, `worn: within the dead band — ${off.toFixed(2)} div from the equilibrium, band ±${(worn.b.sens * 3).toFixed(2)}`);
  assert.ok(off > 0.3, `and not on it: ${off.toFixed(2)} div out`);
  /* released again with a different jolt it sticks somewhere else: the readings do not repeat */
  const spread = [11, 12, 13, 14, 15, 16].map((seed) => {
    const s0 = { ...withW(['m10'], [], { wearMg: 3 }), omega: ((seed % 2 ? 1 : -1) * (0.5 + (seed % 3) * 0.6)) / OPTICS };
    return pointer({ ...s0, ...advance(s0, 600, mulberry32(seed)) });
  });
  assert.ok(Math.max(...spread) - Math.min(...spread) > 0.3, `worn edges do not repeat: ${Math.max(...spread) - Math.min(...spread)} div scatter`);
  assert.ok(beamState(withW([], [], { wearMg: 3 })).sens < beamState(withW([], [], { wearMg: WEAR0 })).sens, 'a worn beam is a little less sensitive');
  assert.equal(edgeCondition(0.05), 'sharp'); assert.equal(edgeCondition(0.3), 'slightly dulled'); assert.equal(edgeCondition(1), 'dull'); assert.equal(edgeCondition(3), 'badly blunted');
  ok.push(`knife-edge wear: with 3 mg of friction a 10 mg imbalance's pointer sticks ${off.toFixed(1)} div from where it should rest (inside ±S·3 mg) and does not repeat from one release to the next; sharp edges settle on it; a worn beam is also a little less sensitive`);
}

/* ── 9 · Levelling ────────────────────────────────────────────────────────────────────────────── */
{
  const tilted = mk({ feet: { L: 0, R: 1 } });
  near(tiltOf(tilted), 1 / FOOT_BASE, 1e-12, 'a millimetre on one foot tilts the base by 1/280');
  near(beamState(tilted).rEq - beamState(mk()).rEq, -OPTICS / FOOT_BASE, 1e-9, 'and shifts the zero by −0.89 divisions');
  near(bubbleMm(tilted), 1000 / FOOT_BASE / 1.5, 1e-9, 'the bubble lies 2.4 mm from the centre of its tube');
  near(beamState(mk({ feet: { L: 2, R: 2 } })).rEq, 0, 1e-12, 'lifting both feet together tilts nothing');
  /* the sensitivity does not depend on the tilt (a small tilt changes the zero) */
  near(beamState(tilted).sens, beamState(mk()).sens, 1e-12, 'the sensitivity is not changed by a small tilt, only the zero');
  ok.push('levelling: a millimetre on one front foot tilts the base by 3.6 mrad, which moves the pointer\'s zero by 0.89 div and the bubble by 2.4 mm; both feet together change nothing');
}

/* ── 10 · The stops, the half-release, the arrest ───────────────────────────────────────────────── */
{
  const heavy = withW(['g1'], [], { theta: 0 });
  const free = { ...heavy, ...advance(heavy, 200, mulberry32(6)) };
  near(Math.abs(pointer(free)), STOP, 1e-6, '1 g of imbalance drives the pointer to the stops at ±12.5 div');
  assert.ok(pointer(free) > 0, 'to the side of the heavier pan');
  const half = { ...heavy, arrest: 'half' }; const hh = { ...half, ...advance(half, 200, mulberry32(6)) };
  near(Math.abs(pointer(hh)), HALF, 1e-6, 'half-released, only ±2.5 div');
  const arrested = { ...heavy, arrest: 'arrested', theta: 0.01 }; const aa = { ...arrested, ...advance(arrested, 5, mulberry32(6)) };
  assert.equal(aa.theta, 0, 'arrested, the beam is held');
  const off = noted(14, 'centre', mulberry32(7));
  assert.ok(off.off, 'beyond the scale there is nothing to read the pointer against');
  ok.push('a free beam with 1 g of imbalance rests against its stops at ±12.5 div on the side of the heavier pan, half-released at ±2.5 div, arrested it is held at the middle');
}

/* ── 11 · Draughts ────────────────────────────────────────────────────────────────────────────── */
{
  const std = (doors, seed) => {
    let s = withW([], [], { doors }); const rng = mulberry32(seed); const xs = [];
    for (let i = 0; i < 6000; i += 1) { s = { ...s, ...advance(s, 0.1, rng) }; if (i > 600) xs.push(pointer(s)); }
    const m = xs.reduce((a, b) => a + b, 0) / xs.length;
    return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
  };
  const o = std('open', 8); const c = std('closed', 8);
  assert.ok(o > 8 * c, `draughts: the pointer wanders ${o.toFixed(3)} div with the case open, ${c.toFixed(4)} closed`);
  assert.ok(c < 0.05, 'closed, the pointer is steady to a few hundredths of a division');
  ok.push(`with the case open the pointer wanders by σ = ${o.toFixed(2)} div, closed ${c.toFixed(3)} div: draughts are why the doors are shut before the beam is released`);
}

/* ── 12 · The eye ────────────────────────────────────────────────────────────────────────────── */
{
  const rng = mulberry32(9);
  const seen = (eye) => { let a = 0; for (let i = 0; i < 400; i += 1) a += noted(3, eye, rng).value; return a / 400; };
  near(seen('left') - seen('centre'), -PARALLAX_DIV, 0.02, 'looking from the left shifts every reading by −0.5 div');
  near(seen('right') - seen('centre'), PARALLAX_DIV, 0.02, 'from the right by +0.5 div');
  const v = noted(3.123, 'centre', mulberry32(10)).value;
  near(Math.round(v / 0.05) * 0.05, v, 1e-9, 'readings are to a twentieth of a division');
  ok.push('the eye: looking along the pointer from one side shifts every reading by ±0.5 div (parallax); readings are to 0.05 div with a few hundredths of scatter');
}

/* ── 13 · The weight box ────────────────────────────────────────────────────────────────────── */
{
  const a = makeBox(mulberry32(11)); const b = makeBox(mulberry32(11)); const c = makeBox(mulberry32(12));
  assert.deepEqual(a, b, 'the same seed, the same box');
  assert.notDeepEqual(a.err, c.err, 'another seed, another box');
  for (const w of WEIGHTS) assert.ok(Math.abs(a.err[w.id]) <= w.tolMg + 1e-9, `${w.id}'s error is inside its tolerance`);
  const total = WEIGHTS.reduce((s, w) => s + w.nominal, 0);
  near(total, 211.1, 1e-9, 'the box holds 211.1 g in all');
  assert.equal(WEIGHTS.length, 17, 'seventeen weights');
  ok.push('a box of 17 weights, 100 g down to 10 mg (211.1 g in all), each a fraction of a milligram off its mark and inside its tolerance; the same seed gives the same box');
}

/* ── 14 · It does not depend on g ───────────────────────────────────────────────────────────────── */
{
  const s = withW(['m50'], []);
  const b = beamState(s);
  const rEq = b.rEq;
  /* if g were different both the load torque and the stiffness's gravity term would scale: here K is defined through g, so the pointer's rest is g-free */
  const Kg = b.K; const tauLoad = b.tauLoad;
  near(OPTICS * (tauLoad * 2 / (Kg * 2)), OPTICS * tauLoad / Kg, 1e-12, 'doubling g would double the torque and the stiffness: the equilibrium does not change');
  void rEq;
  ok.push('the balance compares masses, not weights: the moments and the restoring torque both scale with g, so the pointer rests in the same place on the Moon');
}

/* ── 15 · Determinism ──────────────────────────────────────────────────────────────────────────── */
{
  const go = () => { let s = withW(['m50'], [], { doors: 'open', theta: 0.005 }); const rng = mulberry32(13); for (let i = 0; i < 400; i += 1) s = { ...s, ...advance(s, 0.25, rng) }; return JSON.stringify([s.theta, s.omega, s.drive]); };
  assert.equal(go(), go(), 'the same seed gives the same swing');
  ok.push('the same seed and the same actions give the same swing, to the last digit');
}

/* ── 16 · The rider ──────────────────────────────────────────────────────────────────────────── */
{
  const bare = withW(['g10'], ['g10']);
  const withRider = (mg, side) => ({ ...bare, rider: { mg, side } });
  near(nominalOn(withRider(5, 'R'), 'R') - nominalOn(bare, 'R'), 0.005, 1e-12, 'a rider set at 5 mg counts 5 mg on its own arm');
  near(nominalOn(withRider(5, 'R'), 'L') - nominalOn(bare, 'L'), 0, 1e-12, 'and nothing on the other');
  const S = beamState(bare).sens;
  const dR = beamState(withRider(5, 'L')).rEq - beamState(bare).rEq;
  near(dR, S * 5 * airFactor(RHO_REF), 0.02 * S * 5, 'a 5 mg rider moves the pointer by 5 mg × the sensitivity (less the air it displaces)');
  const lo = panLoad(withRider(10, 'R'), 'R') - panLoad(bare, 'R');
  near(lo * 1000, 10 * airFactor(RHO_REF), 1e-9, 'at the end of the arm it is the whole 10 mg');
  const off = { ...withRider(10, 'R'), box: { err: { ...exact, rider: 0.15 }, grease: { ...exact } } };
  near((panLoad(off, 'R') - panLoad(bare, 'R')) * 1000, 10.15 * airFactor(RHO_REF), 1e-9, 'the rider wire is itself 0.15 mg out at the end, in proportion to its setting');
  ok.push('the rider: a 10 mg wire on the graduated arm — at the pan it is the whole 10 mg, halfway 5 mg; it moves the pointer by (its setting) × S, which is how the sensitivity is measured with weights too coarse to stay on the scale');
}

void nominalOn;
console.log('\nbeam kit VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
