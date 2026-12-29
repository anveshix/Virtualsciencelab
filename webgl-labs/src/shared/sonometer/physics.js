/**
 * physics.js — a sonometer wire, pure. A wire of one of three kinds is stretched by a hanger and slotted weights over a pulley, laid across two bridges, and driven: by the stem of a tuning
 * fork pressed on the box, or by a magnet and the mains. What the student can reach is exactly what a real one can: the tension (through a pulley with friction), the vibrating length (the
 * two bridges), where the rider sits, what drives the wire. What they cannot reach is solved here every frame:
 *
 *   modes      f_n = (n / 2L) · √(T / μ) · √(1 + B n²),  B = π² E I / (T L²)         a stiff wire is a little sharp, the more so the shorter and the slacker it is
 *   response   the amplitude of mode n driven at f is a₀ · c_n / √((1 − r²)² + (r/Q_n)²), r = f / f_n; a rider at x sees √Σ (a_n sin(nπx/L))²; it dances above A_HOP and is thrown above A_THROW
 *   tension    T = M g (1 ∓ φ): a dry pulley holds back the wire a little, one way when the weights were put on and the other when they were taken off; a tap frees it, oil lessens it
 *   wire       a mass per unit length that is not quite the marked one, not quite uniform along the bed, and that falls as a wire stretched past its elastic limit creeps longer
 *   drive      a fork rings down as e^(−t/τ) (a hard strike on a bench adds a clang at 6.27× that dies in seconds); the mains wanders about 50 Hz; an electromagnet pulls an iron wire on
 *              both half cycles, so it drives at twice the mains; a horseshoe magnet on a wire carrying the current drives at the mains
 *
 * Nothing here touches React, three or the clock: the bench (createSonometerBench.js) calls these every frame, and verify.mjs holds them to their closed forms.
 */
export const G = 9.79;
export const DT = 0.02;
export const SPEEDS = [0, 0.25, 1];
export const EDGE_H = 0.024; export const EYE_H = 0.5; export const HEAD_X = 0.5;  // m: a bridge's top edge stands this far above the scale; a head held still is this high, over the middle of the bed
export const EYE_IDS = ['each', 'fixed'];                                           // the head moved over each edge in turn, or kept in one place for both
/** How far an edge at x on the scale seems to be from where it is, m: nothing when the eye is straight above it; from one place the scale seems stretched by D / (D − h) about the head. */
export const parallax = (eye, x) => (eye === 'fixed' ? ((x - HEAD_X) * EDGE_H) / (EYE_H - EDGE_H) : 0);
export const LC = 0.0005;                                                          // m: readings against the scale, to half a millimetre
export const X_LEFT = 0.15;                                                        // m: the left bridge's inner edge on the scale (it is clamped)
export const BED = 1.0;                                                            // m: the bed and its scale
export const SPAN = { min: 0.05, max: 0.9, step: 0.0005 };
export const A_HOP = 0.15e-3; export const A_THROW = 0.6e-3;                       // m: the rider dances above the first and is thrown off above the second
export const THROW_DWELL = 0.1;                                                    // s above A_THROW before it goes
export const FORK_TAU = 30; export const OVERTONE_TAU = 3; export const OVERTONE_RATIO = 6.27; export const OVERTONE_REL = 0.8;
export const FORK_A0 = 1.2e-5;                                                     // m: the end of the wire moves this much, at the ringing's start, when the fork is pressed on the box
export const PM_A0 = 1.0e-5; export const EM_A0 = 0.9e-5;                          // m per ampere of the mains current, horseshoe magnet / electromagnet (an electromagnet's pull is the weaker)
export const POLE = 0.03;                                                          // m: the width of the field a magnet puts on the wire
export const MAINS = { f0: 50, sd: 0.09, tau: 25 };                                // the grid: mean, standard deviation and correlation time of its wandering
export const FORKS = { f256: 256, f288: 288, f320: 320, f384: 384, f480: 480, f512: 512 };
export const FORK_IDS = Object.keys(FORKS);

export const WIRES = {
  steel: { label: 'Steel wire', mark: '0.40 mm', d: 0.40e-3, rho: 7850, E: 200e9, sy: 640e6, Q: 150, ferro: true, hex: '#cbd5e1' },
  brass: { label: 'Brass wire', mark: '0.46 mm', d: 0.46e-3, rho: 8500, E: 100e9, sy: 400e6, Q: 120, ferro: false, hex: '#e0b04c' },
  steelThick: { label: 'Thick steel wire', mark: '0.61 mm', d: 0.61e-3, rho: 7850, E: 200e9, sy: 640e6, Q: 140, ferro: true, hex: '#94a3b8' },
};
export const WIRE_IDS = Object.keys(WIRES);

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** What this particular bench has that its sheet does not say: the wire's real diameter, the pulley's friction, the bridges' edges, the weights, the fork's tuning, the wire's unevenness. */
export function freshHidden(rnd, gauss, { maxWeights = 16 } = {}) {
  const g = () => clamp(gauss(rnd), -2.5, 2.5);
  return {
    dScale: 1 + 0.012 * g(), qScale: 1 + 0.1 * g(), phi: clamp(0.008 + 0.0025 * g(), 0.003, 0.016),
    edgeL: 0.0004 + 0.0003 * g(), edgeR: 0.0004 + 0.0003 * g(),
    hangDev: 0.002 * g(), wDev: Array.from({ length: maxWeights }, () => 0.0015 * g()),
    forkErr: Object.fromEntries(FORK_IDS.map((id) => [id, 0.0004 * g()])), hPhase: 2 * Math.PI * rnd(),
    uneven: [1, 2, 3].map((k) => ({ a: (0.004 / k) * g(), p: 2 * Math.PI * rnd() })), mainsMean: MAINS.f0 + 0.05 * g(),
  };
}

/** The constants of one wire on one bench. */
export function derive(id, hid) {
  const w = WIRES[id]; const d = w.d * hid.dScale; const A = (Math.PI * d * d) / 4;
  return { id, d, A, mu0: w.rho * A, muMarked: (w.rho * Math.PI * w.d * w.d) / 4, EI: (w.E * Math.PI * d ** 4) / 64, Ty: w.sy * A, Q: w.Q * hid.qScale, ferro: w.ferro, E: w.E, sy: w.sy };
}

/** The mass actually hanging: the hanger and `nW` slotted weights, each a little off its mark, kg. */
export const hungKg = (hid, nW, hangerKg, weightKg) => hangerKg + hid.hangDev + nW * weightKg + hid.wDev.slice(0, nW).reduce((s, v) => s + v, 0);
/** The tension in the wire, N: the weight less (more) what a dry pulley holds back when the weights were last put on (taken off); `side` is +1, −1 or 0 (freed by a tap). */
export const tensionOf = (mKg, phi, side, oiled) => mKg * G * (1 - phi * (oiled ? 0.2 : 1) * side);
/** Mass per unit length over the span [x0, x1] of the bed, kg/m: the wire's own, its unevenness along the bed averaged over what is between the bridges, and the stretch of a wire past its limit. */
export function muOn(P, hid, x0, x1, creep = 0) {
  const len = x1 - x0; let u = 1;
  hid.uneven.forEach((c, i) => { const k = (2 * Math.PI * (i + 1)) / 1.2; u += (c.a * (Math.sin(k * x1 + c.p) - Math.sin(k * x0 + c.p))) / (k * len); });
  return (P.mu0 * u) / (1 + creep);
}
/** B of a stiff string: the fraction by which the n-th mode is sharp is B n² / 2. */
export const stiffB = (P, T, L) => (Math.PI ** 2 * P.EI) / (T * L * L);
export const modeHz = (P, n, L, T, mu) => (n / (2 * L)) * Math.sqrt(T / mu) * Math.sqrt(1 + stiffB(P, T, L) * n * n);
/** The length at which mode n rings at f (the inverse of modeHz in L, by iteration: B depends on L). */
export function resonantL(P, n, f, T, mu) {
  let L = (n / (2 * f)) * Math.sqrt(T / mu);
  for (let i = 0; i < 40; i += 1) L = (n / (2 * f)) * Math.sqrt(T / mu) * Math.sqrt(1 + stiffB(P, T, L) * n * n);
  return L;
}
export const modeQ = (P, n) => P.Q / (1 + 0.2 * (n - 1));
/** How strongly each mode is driven: an end moved by a fork's stem, 1/n; a magnet of width POLE at fraction `xm` of the span, the mean of sin(nπx/L) under it. */
export const endCoupling = (n) => 1 / n;
export function magnetCoupling(n, L, xm) {
  const k = (n * Math.PI) / L; const a = xm * L - POLE / 2; const b = xm * L + POLE / 2;
  return Math.abs((Math.cos(k * a) - Math.cos(k * b)) / (k * POLE));
}

/**
 * The steady response of the wire to a set of drive components `[{ f, a }]` (a: the amplitude of the drive, m), on a span L at tension T: the amplitude of each mode, the amplitude at the
 * fraction `xr` of the span where the rider is, and the biggest the wire moves anywhere. `coupling(n, f)` says how strongly the driver drives mode n. Modes up to 12.
 */
export function response(P, { L, T, mu, comps, xr, coupling, nmax = 12 }) {
  const modes = []; let atRider2 = 0; let peak2 = 0;
  for (let n = 1; n <= nmax; n += 1) {
    const fn = modeHz(P, n, L, T, mu); const Q = modeQ(P, n); let a2 = 0;
    for (const c of comps) {
      const r = c.f / fn; const a = (c.a * coupling(n, c.f)) / Math.sqrt((1 - r * r) ** 2 + (r / Q) ** 2); a2 += a * a;
    }
    const a = Math.sqrt(a2); modes.push({ n, fn, a }); atRider2 += (a * Math.sin(n * Math.PI * xr)) ** 2; peak2 += a * a;
  }
  return { modes, atRider: Math.sqrt(atRider2), peak: Math.sqrt(peak2) };
}
/** The envelope of the vibration along the wire at fraction x of the span, m. */
export const envelope = (modes, x) => Math.sqrt(modes.reduce((s, m) => s + (m.a * Math.sin(m.n * Math.PI * x)) ** 2, 0));

/** The box's answer to a fork of frequency f: not flat, and not the same on every bench. */
export const boxTransfer = (f, phase) => 1 + 0.25 * Math.cos((2 * Math.PI * f) / 170 + phase);
/** The ringing of a fork struck at time t0 (surface 'pad' or 'bench'), at time t: its components. */
export function forkComps(hz, hid, forkId, hardness, t0, t) {
  const f = hz * (1 + hid.forkErr[forkId]); const age = Math.max(0, t - t0); const gain = (hardness === 'bench' ? 1.5 : 1) * boxTransfer(f, hid.hPhase);
  const comps = [{ f, a: FORK_A0 * gain * Math.exp(-age / FORK_TAU) }];
  if (hardness === 'bench') comps.push({ f: f * OVERTONE_RATIO, a: FORK_A0 * gain * OVERTONE_REL * Math.exp(-age / OVERTONE_TAU) });
  return comps;
}
/** The mains' frequency, wandering (Ornstein–Uhlenbeck); `m` is `{ dev }`, advanced by dt with the Gaussian draw `z`. */
export function mainsStep(m, dt, z) { m.dev += (-m.dev / MAINS.tau) * dt + MAINS.sd * Math.sqrt((2 * dt) / MAINS.tau) * z; return m; }
/**
 * What the mains drives, when it does: with a horseshoe magnet the wire carries the current across the field and is pushed at the mains' frequency, whatever it is made of; with an
 * electromagnet only a wire that a magnet attracts is pulled, and it is pulled on both half cycles, so the wire is driven at twice the mains; an iron wire in a horseshoe magnet's field is
 * driven both ways at once. `amps` is the rheostat's current.
 */
export function mainsComps(P, driver, mainsHz, amps) {
  if (driver === 'electromagnet') return P.ferro ? [{ f: 2 * mainsHz, a: EM_A0 * amps }] : [];
  return P.ferro ? [{ f: mainsHz, a: PM_A0 * amps }, { f: 2 * mainsHz, a: MIX_REL * PM_A0 * amps }] : [{ f: mainsHz, a: PM_A0 * amps }];
}
/** An iron wire in a horseshoe magnet's field is pushed by the current at the mains' frequency and also magnetised and pulled, on both half cycles, at twice it: this fraction of the push. */
export const MIX_REL = 0.6;
/** Plastic stretch of a wire held beyond its elastic limit: the creep rate, 1/s, at tension T. */
export const CREEP_RATE = 0.02;
export const creepRate = (P, T) => (T > P.Ty ? (CREEP_RATE * (T - P.Ty)) / P.Ty : 0);
