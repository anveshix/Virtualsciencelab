/**
 * spring.js — the helical spring of XI-PHY-B02, solved the way it behaves, not the way it is drawn in the book. Pure: no React, no store, no clock of its own.
 *
 * What hangs on the spring is a hanger and slotted weights (each a little off its marked 50 g). What the spring does about it is four things at once:
 *   · it is elastic with the force constant the wire gives it, k = G·d⁴ / (8·D³·N) (G the shear modulus of the wire, d its diameter, D the mean diameter of a coil, N the coils that stretch);
 *   · it is slightly anelastic (a Zener solid: a second spring k₂ = Δ·k in series with a dashpot, parallel to k): a step of load stretches it at once by F/(k+k₂) and then, over a few
 *     tens of seconds, by the rest of F/k — the elastic after-effect, which takes as long to come back when the load is taken off;
 *   · it rings: the mass of hanger and weights, a third of the spring's own, on the spring, with the damping of the wire and of the air, so a load added is added to a moving pointer;
 *   · it yields: the wire's shear stress, 8·F·D·K_w / (π·d³) with Wahl's factor K_w, reaches the wire's yield stress at F_y, beyond which part of every further stretch is permanent (the
 *     spring is then longer for good, and the graph of load against extension bends).
 * The pointer's displacement y (downwards, from where the bare spring hangs) is the state, with its speed v, the anelastic strain q and the permanent set y_p. RK4 at 4 ms, and after
 * every step two things that are not smooth: the plastic projection (the force the spring carries may not exceed the yield force, F_y0 + K_h·y_p) and the coils meeting (a spring cannot
 * be shorter than the wire allows: it bounces off).
 */
export const G = 9.79;                      // m s⁻², the sheet's g
export const N_WEIGHTS = 12;                // slotted weights on the bench
export const WEIGHT_KG = 0.05;              // marked
export const HANGER_KG = 0.05;              // marked
export const POINTER_KG = 0.002;
export const LC = 0.0005;                   // the scale is read to half a millimetre (its least count is 1 mm)
export const PARALLAX = 0.0015;             // m: the pointer's tip stands this far off the face of the scale
export const EYE_SIGN = { above: 1, level: 0, below: -1 };       // from above the pointer seems lower on the scale: a larger reading
export const SPEEDS = [0, 1, 10, 60];
export const DT = 0.004;
export const REST_MM = 0.3;                 // a pointer within this of its place looks still
const RESTITUTION = 0.3; const HAND_ZETA = 0.9; const HAND_TIME = 1.5;

/** The three springs of the sheet. Everything but `hard` (how much the wire's yield stress rises with the permanent set, against k) and the anelastic pair is the wire's geometry. */
export const SPRINGS = {
  steel: { id: 'steel', label: 'Steel spring', wire: 'spring steel, 1.04 mm', Gmod: 79.3e9, rho: 7850, d: 1.04e-3, D: 16.2e-3, N: 111, tauY: 450e6, hard: 1.4, dk: 0.004, tau: 25, zeta: 0.004, hex: '#c9d0da', metal: 0.9, rough: 0.28 },
  brass: { id: 'brass', label: 'Brass spring', wire: 'hard-drawn brass, 0.95 mm', Gmod: 37e9, rho: 8500, d: 0.95e-3, D: 16e-3, N: 54, tauY: 205e6, hard: 1.2, dk: 0.03, tau: 45, zeta: 0.012, hex: '#d6a94f', metal: 0.85, rough: 0.35 },
  stiff: { id: 'stiff', label: 'Stiff steel spring', wire: 'spring steel, 1.5 mm', Gmod: 79.3e9, rho: 7850, d: 1.5e-3, D: 20e-3, N: 70, tauY: 450e6, hard: 1.4, dk: 0.002, tau: 20, zeta: 0.003, hex: '#8f98a6', metal: 0.9, rough: 0.3 },
};
export const SPRING_IDS = Object.keys(SPRINGS);
export const WIRE_KW = (C) => (4 * C - 1) / (4 * C - 4) + 0.615 / C;

/** What this particular spring and these particular weights are (the scales are the unit's own scatter: a wire a little off its gauge, a weight a little off its mark). */
export function freshHidden(rnd, gauss) {
  const g = () => Math.min(2.5, Math.max(-2.5, gauss(rnd)));
  return {
    kScale: 1 + 0.03 * g(), dkScale: 1 + 0.12 * g(), tauScale: 1 + 0.12 * g(), zScale: 1 + 0.15 * g(), fyScale: 1 + 0.03 * g(),
    r0: 0.3 + 0.08 * rnd(),                                                         // where the pointer reads, hung bare, against the scale that was clamped to the stand
    hanger: HANGER_KG + 0.0003 * g(), w: Array.from({ length: N_WEIGHTS }, () => WEIGHT_KG + 0.00025 * g()),
  };
}

/** The constants of one spring, from its wire. */
export function derive(id, hid) {
  const s = SPRINGS[id]; const C = s.D / s.d; const Kw = WIRE_KW(C);
  const k1 = ((s.Gmod * s.d ** 4) / (8 * s.D ** 3 * s.N)) * hid.kScale;
  const dk = s.dk * hid.dkScale; const ms = s.rho * ((Math.PI * s.d * s.d) / 4) * (Math.PI * s.D * s.N);
  return {
    id, k1, k2: dk * k1, dk, tau: s.tau * hid.tauScale, zeta: s.zeta * hid.zScale, ms, Mbase: POINTER_KG + ms / 3, C, Kw,
    Fy0: ((s.tauY * Math.PI * s.d ** 3) / (8 * s.D * Kw)) * hid.fyScale, Kh: s.hard * k1,
  };
}
/** Mass on the spring beyond the bare spring, kg: the hanger if it is on, and the first `n` weights. */
export const loadKg = (hid, n, hanger) => (hanger ? hid.hanger : 0) + hid.w.slice(0, n).reduce((a, b) => a + b, 0);

export const newState = () => ({ y: 0, v: 0, q: 0, yp: 0 });
/** The permanent set the spring would have at rest under `F`: what it has now, or more if `F` is past the force its wire has yielded at so far. */
export const ypEq = (P, st, F) => (F > P.Fy0 + P.Kh * st.yp ? (F - P.Fy0) / P.Kh : st.yp);
/** The place where nothing accelerates right now, with the anelastic strain as it is: the pointer rings about this. */
export const instEq = (P, st, F) => ypEq(P, st, F) + (F + P.k2 * st.q) / (P.k1 + P.k2);
/** The place the pointer will finally stand, the anelastic strain relaxed, and the permanent set the load will have made. */
export const relaxedEq = (P, st, F) => ypEq(P, st, F) + F / P.k1;
/** A load put on, or taken off, by a hand that lowers it until the spring has taken it: the pointer is brought to where it would be at rest, near enough that it hardly rings. */
export function lower(st, P, F, miss = 0) {
  st.yp = ypEq(P, st, F); const at = instEq(P, st, F);
  st.v = 0; st.y = Math.max(st.yp, at + miss * (at - st.y));
}
export const omega = (P, M) => Math.sqrt((P.k1 + P.k2) / M);
/** How far from rest the pointer is swinging, mm: the larger of how far it is from its resting place and how far it would go from there at its speed. */
export const swingMm = (P, M, F, st) => 1000 * Math.hypot(st.y - instEq(P, st, F), st.v / omega(P, M));
/** How far the pointer has still to creep (positive: downwards) once it has stopped swinging, mm. */
export const creepMm = (P, st, F) => 1000 * (relaxedEq(P, st, F) - instEq(P, st, F));

/** `T` seconds of bench time under the load `F` (N, beyond the bare spring) of mass `M` (kg, the spring's own third included). `hand`: a finger on the hanger. */
export function advance(st, P, M, F, T, hand = false) {
  const kk = P.k1 + P.k2; const c = 2 * (hand ? HAND_ZETA : P.zeta) * Math.sqrt(M * kk); const rq = (1 + P.dk) / P.tau;
  let left = T;
  while (left > 1e-12) {
    const dt = Math.min(DT, left); left -= dt;
    const { y, v, q, yp } = st;
    const acc = (yy, vv, qq) => { const ye = yy - yp; return (F - P.k1 * ye - P.k2 * (ye - qq) - c * vv) / M; };
    const a1 = acc(y, v, q); const q1 = rq * (y - yp - q);
    const y2 = y + 0.5 * dt * v; const v2 = v + 0.5 * dt * a1; const qq2 = q + 0.5 * dt * q1;
    const a2 = acc(y2, v2, qq2); const q2 = rq * (y2 - yp - qq2);
    const y3 = y + 0.5 * dt * v2; const v3 = v + 0.5 * dt * a2; const qq3 = q + 0.5 * dt * q2;
    const a3 = acc(y3, v3, qq3); const q3 = rq * (y3 - yp - qq3);
    const y4 = y + dt * v3; const v4 = v + dt * a3; const qq4 = q + dt * q3;
    const a4 = acc(y4, v4, qq4); const q4 = rq * (y4 - yp - qq4);
    st.y = y + (dt / 6) * (v + 2 * v2 + 2 * v3 + v4);
    st.v = v + (dt / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
    st.q = q + (dt / 6) * (q1 + 2 * q2 + 2 * q3 + q4);
    /* the wire carries no more than its yield force: what is over goes into a permanent set, and the yield force rises with it */
    const ye = st.y - st.yp; const Fs = P.k1 * ye + P.k2 * (ye - st.q); const Fy = P.Fy0 + P.Kh * st.yp;
    if (Fs > Fy) st.yp += (Fs - Fy) / (kk + P.Kh);
    /* the coils meet: the spring is no shorter than the wire allows */
    if (st.y < st.yp) { st.y = st.yp; if (st.v < 0) st.v = -RESTITUTION * st.v; }
  }
}
/** A finger laid on the hanger for a moment: the swing goes, a little unsteadiness stays. */
export function steady(st, P, M, F, noise) { advance(st, P, M, F, HAND_TIME, true); st.v += noise; }

/** How long the bare spring hangs between the clamp and the pointer, m: its closed coils, the stretch its own weight gives it, and the wire at each end (for the picture; the scale is read from the pointer). */
export const bareLength = (id, sp) => SPRINGS[id].N * SPRINGS[id].d + (sp.ms / 2) * G / sp.k1 + 0.012;

/** The pointer seen against the scale from where the eye is: where the tip stands, plus the parallax of the eye above or below the level of the pointer. */
export const apparent = (hid, y, eye) => hid.r0 + y + EYE_SIGN[eye] * PARALLAX;
/** A reading: the pointer as it stands when the eye settles on it — a tenth of a second (σ) before or after the moment meant — against a millimetre rule (a 0.25 mm judgement), to half a
 *  millimetre. A swinging pointer is wherever its swing has got to by then: the swing is carried on at its own frequency about its resting place, so a reading never leaves the swing's range. */
export const LOOK_S = 0.1;
export function readingOf(P, M, F, st, app, noiseA, noiseB) {
  const ye = instEq(P, st, F); const w = omega(P, M); const ph = w * LOOK_S * noiseB;
  const moved = (st.y - ye) * (Math.cos(ph) - 1) + (st.v / w) * Math.sin(ph);
  return Math.round((app + moved + 0.00025 * noiseA) / LC) * LC;
}
