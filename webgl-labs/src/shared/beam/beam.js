/**
 * beam.js — the equal-arm beam balance, as physics. Pure: no React, no clock, no Math.random; randomness comes in as an rng.
 *
 * A beam hangs on a central knife edge with its centre of gravity a few tens of micrometres below the edge; a pointer is fixed to it
 * and moves over a scale; a pan hangs from a knife edge at each end. Taking moments about the central edge (angle θ, counter-clockwise
 * = the left end down, which carries the pointer's tip to the right):
 *
 *     I θ'' = g (m_L a_L − m_R a_R) + τ₀ − K (θ + φ) − c θ' − τ_f sgn θ' + noise
 *
 * m are what the pans really carry — the mass less the weight of the air it displaces — a the arm lengths, K = M_b g h the restoring
 * stiffness of the beam (it rises with the load, so the sensitivity falls), τ₀ a built-in asymmetry (the zero error), φ the tilt of the
 * base, c the air damping of the pans and τ_f the friction of the knife edges (it grows if they are knocked). In equilibrium
 *
 *     θ_eq = [g (m_L a_L − m_R a_R) + τ₀] / K − φ       the pointer reads r = OPTICS · θ divisions
 *
 * so the balance is a NULL instrument: g cancels, and with equal arms it is the masses that are compared. The beam does not stop —
 * the damping is a few percent per swing — so the resting point is found from the turning points: three on one side and two on the
 * other, R = ½ [mean(1,3,5) + mean(2,4)], which cancels the steady decay of the swing.
 */
import { gaussian } from '../numerics.js';

export const G = 9.80665;               // m s⁻². It cancels out of the balance condition, which is why a balance reads the same on the Moon.
export const RHO_AIR = 1.2e-3;          // g cm⁻³
export const RHO_REF = 8.0;             // g cm⁻³: the density a conventional ("marked") mass is referred to
export const OPTICS = 250;              // scale divisions per radian: a pointer 0.25 m long over a scale divided in millimetres, read through a lens
export const SCALE_END = 10;            // the scale runs from −10 to +10 divisions
export const STOP = 12.5;               // divisions: where the beam meets the stops of the case
export const HALF = 2.5;                // divisions: all the half-release lets the beam move
export const LOAD_HALF = 600;           // g on both pans at which the beam's stiffness has doubled
export const FOOT_BASE = 280;           // mm between the two front levelling feet
export const RIDER_MAX = 10;           // mg: a rider of 10 mg rides on the graduated arm; at the pan's end it counts for all of it
export const RIDER_TOL = 0.15;          // mg: how far off its mark the rider wire is
export const PARALLAX_DIV = 0.5;        // divisions the pointer seems to move when the eye is to one side of it
export const READ_STEP = 0.05;          // the pointer is read to a twentieth of a division
export const READ_SIGMA = 0.03;         // and the eye is no steadier than this
export const WEAR0 = 0.05;              // mg: friction of knife edges in good order, as the equivalent mass
export const KCONV = 0.06;              // mg per kelvin per g^(2/3): air rising from a warm body lightens the pan
export const T_COOL = 300;              // s: how long a handled body takes to come back to the temperature of the case
export const SUBSTEP = 0.02;            // s
const STOP_E = 0.2;                     // coefficient of restitution at the end stops

/* ── The balances on the bench ───────────────────────────────────────────────────────────────────── */
const DESIGN = {
  standard: { label: 'Physical balance, 200 g', short: 'Standard', sens0: 0.87, period0: 14, zeta0: 0.034, zeroDiv: 0, ratio: 1 },
  sensitive: { label: 'Sensitive balance, 200 g', short: 'Sensitive', sens0: 1.4, period0: 18, zeta0: 0.03, zeroDiv: 0, ratio: 1 },
  offset: { label: 'Balance with a zero error', short: 'Zero error', sens0: 0.87, period0: 14, zeta0: 0.034, zeroDiv: 1.8, ratio: 1 },
  unequal: { label: 'Balance with unequal arms', short: 'Unequal arms', sens0: 0.87, period0: 14, zeta0: 0.034, zeroDiv: 0, ratio: 1.0004 },
};
const ARM = 0.1;                         // m: the mean arm length

/** Each balance: what was designed (sensitivity, period, damping) and what that makes of the beam (K, I, c, the arms). */
export const BALANCES = Object.fromEntries(Object.entries(DESIGN).map(([id, d]) => {
  const K0 = (OPTICS * ARM * G * 1e-6) / d.sens0;            // N m rad⁻¹: from S = OPTICS · a g (1 mg) / K
  const I0 = K0 * (d.period0 / (2 * Math.PI)) ** 2;           // kg m²: from T = 2π √(I/K)
  return [id, {
    id, ...d, arm: ARM, aL: ARM * Math.sqrt(d.ratio), aR: ARM / Math.sqrt(d.ratio), K0, I0,
    c: 2 * d.zeta0 * Math.sqrt(K0 * I0), tau0: (K0 * d.zeroDiv) / OPTICS,
  }];
}));

/* ── The weight box: marked mass (conventional, referred to ρ = 8 g cm⁻³), density, tolerance (OIML class M1) ──────────── */
const W = [['g100', 100, 8.4, 5], ['g50', 50, 8.4, 3], ['g20a', 20, 8.4, 2.5], ['g20b', 20, 8.4, 2.5], ['g10', 10, 8.4, 2], ['g5', 5, 8.4, 1.5], ['g2a', 2, 8.4, 1], ['g2b', 2, 8.4, 1], ['g1', 1, 8.4, 0.8],
  ['m500', 0.5, 2.7, 0.6], ['m200a', 0.2, 2.7, 0.5], ['m200b', 0.2, 2.7, 0.5], ['m100', 0.1, 2.7, 0.4], ['m50', 0.05, 2.7, 0.3], ['m20a', 0.02, 2.7, 0.25], ['m20b', 0.02, 2.7, 0.25], ['m10', 0.01, 2.7, 0.2]];
export const WEIGHTS = W.map(([id, nominal, rho, tolMg]) => ({ id, nominal, rho, tolMg, label: nominal >= 1 ? `${nominal} g` : `${Math.round(nominal * 1000)} mg` }));
export const WEIGHT = Object.fromEntries(WEIGHTS.map((w) => [w.id, w]));

/** The bodies: their true (vacuum) masses and densities. What the balance reports is less, by the air they displace. */
export const BODIES = {
  bodyA: { id: 'bodyA', short: 'A', label: 'Body A — glass stopper', vac: 24.386, rho: 2.5 },
  bodyB: { id: 'bodyB', short: 'B', label: 'Body B — steel cylinder', vac: 57.142, rho: 7.85 },
  bodyC: { id: 'bodyC', short: 'C', label: 'Body C — pebble', vac: 9.735, rho: 2.65 },
};

export const airFactor = (rho) => 1 - RHO_AIR / rho;
/** The mass a weight really has, given its marked (conventional) mass. */
export const vacuumOfMarked = (marked, rho) => (marked * airFactor(RHO_REF)) / airFactor(rho);

/** This box's weights: each is a little off its marked value, within its tolerance. */
export function makeBox(rng) {
  const err = {}; const grease = {};
  for (const w of WEIGHTS) { err[w.id] = Number((w.tolMg * (2 * rng() - 1)).toFixed(3)); grease[w.id] = 0; }
  err.rider = Number((RIDER_TOL * (2 * rng() - 1)).toFixed(3));
  return { err, grease };
}

/* ── The beam ────────────────────────────────────────────────────────────────────────────────────── */
const sumNominal = (ids) => ids.reduce((a, id) => a + WEIGHT[id].nominal, 0);
/** The weights on a pan, in grams as marked — and the rider, if it is on that arm. */
export const nominalOn = (s, side) => sumNominal(s.pans[side].weights) + (s.rider && s.rider.side === side ? s.rider.mg / 1000 : 0);
export const tiltOf = (s) => (s.feet.R - s.feet.L) / FOOT_BASE;

/** The rise of warm air round a body that has been handled makes it seem lighter, in grams. */
export const convectionG = (body, dT) => (KCONV * dT * body.vac ** (2 / 3)) / 1000;

/** What a pan really carries, in grams: each thing's true mass less the weight of the air it displaces. */
export function panLoad(s, side) {
  const p = s.pans[side]; let g = 0;
  if (p.body) { const b = BODIES[p.body]; g += b.vac * airFactor(b.rho) - convectionG(b, s.warm[p.body] ?? 0); }
  for (const id of p.weights) {
    const w = WEIGHT[id]; const marked = w.nominal + (s.box.err[id] + s.box.grease[id]) / 1000;
    g += vacuumOfMarked(marked, w.rho) * airFactor(w.rho);
  }
  if (s.rider && s.rider.side === side && s.rider.mg > 0) {
    const marked = (s.rider.mg * (1 + s.box.err.rider / RIDER_MAX)) / 1000;     // a rider's own error grows with its setting
    g += marked * airFactor(RHO_REF);
  }
  return g;
}

export const stiffness = (bal, totalG, wearMg) => bal.K0 * (1 + totalG / LOAD_HALF) * (1 + 0.015 * Math.max(0, wearMg - WEAR0));
export const inertia = (bal, totalG) => bal.I0 + (totalG / 1000) * bal.arm ** 2;

/** Everything the equation of motion needs, and what follows from it: the equilibrium, the sensitivity, the period. */
export function beamState(s) {
  const bal = BALANCES[s.balance];
  const L = panLoad(s, 'L'); const R = panLoad(s, 'R'); const total = L + R;
  const K = stiffness(bal, total, s.wearMg); const I = inertia(bal, total);
  const tauLoad = G * 1e-3 * (L * bal.aL - R * bal.aR);
  const thetaEq = (tauLoad + bal.tau0) / K - tiltOf(s);
  const omega0 = Math.sqrt(K / I); const zeta = bal.c / (2 * Math.sqrt(K * I));
  return {
    bal, L, R, total, K, I, tauLoad, thetaEq, rEq: OPTICS * thetaEq,
    sens: (OPTICS * bal.arm * G * 1e-6) / K,                                  // divisions per milligram of excess on one pan
    omega0, zeta, period: (2 * Math.PI) / (omega0 * Math.sqrt(1 - zeta * zeta)),
    tauF: s.wearMg * 1e-6 * G * bal.arm,
  };
}

/** The pointer, in scale divisions. */
export const pointer = (s) => OPTICS * s.theta;

/**
 * Advance the beam by `seconds` of bench time: damped motion about the equilibrium, the friction of the knife edges (which can hold
 * the pointer short of it), draughts if the case is open, the end stops, the half-release; and the bodies cool. Returns the changes.
 */
export function advance(s, seconds, rng) {
  const b = beamState(s);
  const fixed = s.arrest === 'arrested';
  const lim = (s.arrest === 'free' ? STOP : HALF) / OPTICS;
  const sigma = s.doors === 'open' ? 0.22 : 0.012; const tc = s.doors === 'open' ? 3 : 6;
  const n = Math.max(1, Math.ceil(seconds / SUBSTEP)); const dt = seconds / n;
  const a = Math.exp(-dt / tc); const sd = sigma * Math.sqrt(1 - a * a);
  const torquePerMg = 1e-6 * G * b.bal.arm;
  let { theta, omega, drive } = s;
  for (let i = 0; i < n; i += 1) {
    drive = a * drive + sd * gaussian(rng);
    if (fixed) { theta = 0; omega = 0; continue; }
    const spring = b.K * (b.thetaEq - theta) + drive * torquePerMg;
    let w = omega + ((spring - b.bal.c * omega) / b.I) * dt;
    const fi = (b.tauF / b.I) * dt;                                           // what the friction of the knife edges takes off the velocity in one step
    if (Math.abs(w) <= fi) w = 0; else w -= Math.sign(w) * fi;                // it holds the beam if the push is less than it, and opposes it if not
    theta += w * dt;
    if (theta > lim) { theta = lim; w = w > 0 ? -STOP_E * w : w; } else if (theta < -lim) { theta = -lim; w = w < 0 ? -STOP_E * w : w; }
    omega = w;
  }
  const f = Math.exp(-seconds / T_COOL);
  const warm = {}; let cooled = false;
  for (const [id, dT] of Object.entries(s.warm)) { warm[id] = dT * f; if (dT) cooled = true; }
  return { theta, omega, drive, t: s.t + seconds, warm: cooled ? warm : s.warm };
}

/** What the eye makes of the pointer: its place, shifted by parallax when the eye is off to one side, to a twentieth of a division. */
export const EYE = { left: -1, centre: 0, right: 1 };
export function noted(rTrue, eye, rng) {
  const off = Math.abs(rTrue) > SCALE_END;                                    // beyond the scale there is nothing to read it against
  const r = rTrue + (EYE[eye] ?? 0) * PARALLAX_DIV + (off ? 0.4 : READ_SIGMA) * gaussian(rng);
  return { value: Number((Math.round(r / READ_STEP) * READ_STEP).toFixed(2)), off };
}

/* ── The resting point from the turning points ───────────────────────────────────────────────────── */
export const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
/** Three on one side, two on the other: R = ½ [mean(1,3,5) + mean(2,4)]. */
export function restingPoint(tps) {
  if (tps.length !== 5) return NaN;
  return (mean([tps[0], tps[2], tps[4]]) + mean([tps[1], tps[3]])) / 2;
}
/** The (wrong) plain mean of all five, which does not cancel the decay of the swing. */
export const plainMean = (tps) => mean(tps);
/** The ratio by which a swing about the rest point shrinks from one turning point to the next. */
export const decayPerHalf = (zeta) => Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta));

/* ── Levelling and the case ──────────────────────────────────────────────────────────────────────── */
/** Where the bubble of the spirit level lies, mm from the centre of the tube (1 mm for every 1.5 mrad of tilt). */
export const bubbleMm = (s) => (tiltOf(s) * 1000) / 1.5;

/** The knife edges' condition, as a technician would put it, from their friction. */
export function edgeCondition(wearMg) {
  if (wearMg < 0.15) return 'sharp';
  if (wearMg < 0.6) return 'slightly dulled';
  if (wearMg < 1.5) return 'dull';
  return 'badly blunted';
}
/** What a load change with the beam not arrested does to the edges: the pan lands on them with a jolt. */
export function jolt(arrest, deltaG) {
  if (arrest === 'arrested') return 0;
  return (0.35 + 0.006 * Math.abs(deltaG)) * (arrest === 'half' ? 0.25 : 1);
}
