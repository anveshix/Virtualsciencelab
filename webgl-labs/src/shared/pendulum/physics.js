/**
 * physics.js — the pendulum of the XI-PHY pendulum benches: SOLVED, never looked up. Pure: no React, no three, no store.
 *
 * The bob is a point of inertia m' on a thread of length L from the pivot, free to move over a sphere: the state is its two horizontal
 * coordinates (x, y) and their rates, and the equations of motion are the exact Lagrangian ones, with no small-angle approximation anywhere
 * (so a swing of 60° has the period it really has, and a bob let go with a sideways push traces the ellipse it really traces). Gravity,
 * the air (buoyancy, the air the bob drags along with it, drag that is partly viscous and partly quadratic), the thread (its mass, its
 * drag), the stand (it gives a little under the thread's pull, and it takes energy from the swing) all enter the one equation through
 * a handful of numbers that `derive` works out from what is on the bench.
 *
 *     M q'' = − q [ (q'·q')/s² + (q·q')²/s⁴ + g₀/s ] + Q ,   M = I + q qᵀ/s² ,   s² = L² − q·q ,   M⁻¹ = I − q qᵀ/L²
 *
 * with Q the drag, per unit of the bob's inertia, projected onto (x, y). Integrated by RK4 at 2 ms: the global error over a thousand
 * swings is far below anything a stopwatch can see, and the verifier holds it to the elliptic-integral period of a large swing.
 */
import { gaussian } from '../numerics.js';

/** Local g, m/s² — the value the sheet quotes. */
export const G = 9.79;
export const AIR = { rho: 1.18, mu: 1.85e-5 };
/** The cotton thread: mass per metre and diameter. */
export const THREAD = { lambda: 1.4e-4, d: 3.0e-4 };
const sphereV = (r) => (4 / 3) * Math.PI * r * r * r;

/**
 * The bobs on the shelf. `dMm` is the diameter AS MADE (the label on the box says 25 mm; the callipers say a little different), `eyeMm` the
 * eye the thread is tied to, which stands this far above the sphere and is different from bob to bob; `m` (kg) is given for a bob that is
 * not solid. Mass, when not given, is density × volume: so mass follows from what the bob is made of.
 */
export const BOBS = {
  brass: { id: 'brass', label: 'brass', rho: 8480, dMm: 25.04, eyeMm: 5.0, cd: 0.47, hex: '#c9a24a', metal: 0.95, rough: 0.28 },
  steel: { id: 'steel', label: 'steel', rho: 7850, dMm: 24.94, eyeMm: 4.0, cd: 0.47, hex: '#aeb6c2', metal: 0.95, rough: 0.3 },
  alum: { id: 'alum', label: 'aluminium', rho: 2700, dMm: 25.02, eyeMm: 6.5, cd: 0.47, hex: '#cfd4da', metal: 0.9, rough: 0.35 },
  lead: { id: 'lead', label: 'lead', rho: 11340, dMm: 25.07, eyeMm: 3.5, cd: 0.47, hex: '#7b828c', metal: 0.7, rough: 0.55 },
  wood: { id: 'wood', label: 'beech wood', rho: 720, dMm: 24.88, eyeMm: 7.0, cd: 0.47, hex: '#b07a45', metal: 0.02, rough: 0.8 },
  pith: { id: 'pith', label: 'large pith ball', rho: 80, dMm: 40.6, eyeMm: 2.0, cd: 0.5, hex: '#efe6cf', metal: 0.0, rough: 0.95 },
};
/** A bigger set of the same size for the mass lab: all 28 mm, a hollow brass one among them; each with its own hook, so the thread is tied at a different height above the sphere. */
export const BOBS28 = {
  alum28: { id: 'alum28', label: 'aluminium', rho: 2700, dMm: 28.02, eyeMm: 16.0, cd: 0.47, hex: '#cfd4da', metal: 0.9, rough: 0.35 },
  steel28: { id: 'steel28', label: 'steel', rho: 7850, dMm: 27.96, eyeMm: 6.0, cd: 0.47, hex: '#aeb6c2', metal: 0.95, rough: 0.3 },
  brass28: { id: 'brass28', label: 'brass', rho: 8480, dMm: 28.04, eyeMm: 12.0, cd: 0.47, hex: '#c9a24a', metal: 0.95, rough: 0.28 },
  lead28: { id: 'lead28', label: 'lead', rho: 11340, dMm: 28.07, eyeMm: 4.0, cd: 0.47, hex: '#7b828c', metal: 0.7, rough: 0.55 },
  shell28: { id: 'shell28', label: 'hollow brass shell', rho: 1500, m: 0.0172, dMm: 28.0, eyeMm: 10.0, cd: 0.47, hex: '#d2b25a', metal: 0.95, rough: 0.3 },
};
export const ALL_BOBS = { ...BOBS, ...BOBS28 };

/** The stand: how much it gives under the thread's pull (N/m at the cork) and how much of the swing it eats (N·m·s/rad at the pivot). */
export const STANDS = {
  heavy: { id: 'heavy', label: 'heavy iron stand, clamped to the bench', K: 4e4, bp: 2e-6, hex: '#39414f' },
  light: { id: 'light', label: 'light stand, a hand-tight clamp', K: 150, bp: 3e-4, hex: '#5b6577' },
};
/** The air in the room: a mean flow and a gusting about it, both horizontal (m/s), and how long a gust lasts (s). */
export const MEDIA = {
  still: { id: 'still', label: 'still air', mean: 0, sigma: 0, tau: 1 },
  draught: { id: 'draught', label: 'a draught from a window', mean: 0.2, sigma: 0.6, tau: 1.8 },
};

/** The bob as made. */
export function bobOf(id) { return ALL_BOBS[id]; }
export const massOf = (bob) => bob.m ?? bob.rho * sphereV(bob.dMm / 2000);

/**
 * What is on the bench → the numbers of the one equation. `ell` is the distance from the cork's face to the TOP OF THE SPHERE (m); the
 * centre is a radius below that, and the real pivot (where the thread leaves the cork) is `pivot` metres off the cork's face.
 */
export function derive({ bob, stand, ell, pivot = 0 }) {
  const r = bob.dMm / 2000; const V = sphereV(r); const m = massOf(bob);
  const droop = (m * G) / stand.K;                                  // the stand gives under the weight: the pivot is that much lower
  const L = ell + r + pivot + droop;                                // pivot to the centre of the bob
  const lt = ell - bob.eyeMm / 1000; const mt = THREAD.lambda * lt; // the thread itself, from the cork's face to the knot on the ring above the bob
  const mIn = m + 0.5 * AIR.rho * V;                                // inertia: the bob and half the air it displaces, which it carries with it
  const I = mIn * (L * L + 0.4 * r * r) + (mt * lt * lt) / 3;       // about the pivot: bob, its own spin, the thread
  const tau = (m - AIR.rho * V) * G * L + (mt * G * lt) / 2;       // restoring torque per radian: weight less buoyancy, and the thread's weight
  const w2 = tau / I;
  const cs = 6 * Math.PI * AIR.mu * r; const cp = stand.bp / (L * L);                      // viscous: Stokes drag on the bob, and the pivot's loss, N·s/m at the bob
  const cb = 0.5 * AIR.rho * bob.cd * Math.PI * r * r; const ct = (AIR.rho * 1.2 * THREAD.d * lt) / 8;   // quadratic: the bob, and the thread's share (⅛ ρ C d ℓ), N·s²/m²
  return {
    m, mIn, r, V, L, L2: L * L, lt, mt, w2, g0: w2 * L, T0: (2 * Math.PI) / Math.sqrt(w2), droop,
    c1: cs + cp, c2: cb + ct, cs, cp, cb, ct,
  };
}

/**
 * How fast a swing of amplitude `A` (m, along x) dies away, channel by channel: the rate b (1/s) at which the AMPLITUDE falls, averaged over a swing. Drag that goes as the speed
 * (Stokes, the pivot) gives the same b at every amplitude; drag that goes as the speed squared (the bob and the thread in air) gives a b that is proportional to the amplitude —
 * 4/(3π) · c · ω · A / m' — so a swing is not quite exponential: it dies faster while it is large.
 */
export function decayRates(p, A) {
  const w = Math.sqrt(p.w2); const k = 4 / (3 * Math.PI);
  const stokes = p.cs / (2 * p.mIn); const pivot = p.cp / (2 * p.mIn);
  const bob = (k * p.cb * w * A) / p.mIn; const thread = (k * p.ct * w * A) / p.mIn;
  return { stokes, pivot, bob, thread, total: stokes + pivot + bob + thread };
}
/** The amplitude after `t` seconds of a swing begun at `A0`, from dA/dt = −βA − κA² (β the viscous rate, κ the quadratic one): the law the integrator should follow to the order of the damping per swing. */
export function ampLaw(p) {
  const w = Math.sqrt(p.w2); const beta = (p.cs + p.cp) / (2 * p.mIn); const kappa = ((4 / (3 * Math.PI)) * (p.cb + p.ct) * w) / p.mIn;
  return (A0, t) => {
    if (beta * t < 1e-9) return A0 / (1 + kappa * A0 * t);
    const e = Math.exp(-beta * t);
    return (A0 * e) / (1 + ((kappa * A0) / beta) * (1 - e));
  };
}

/** The exact period of a pendulum swung to θ₀ (rad) from rest, T₀ being its small-swing period: T = 4 √(L/g) K(sin θ₀/2) = T₀ / AGM(1, cos θ₀/2). */
export function periodAt(T0, theta0) {
  let a = 1; let b = Math.cos(theta0 / 2);
  for (let i = 0; i < 30; i += 1) { const an = (a + b) / 2; b = Math.sqrt(a * b); a = an; if (Math.abs(a - b) < 1e-15) break; }
  return T0 / a;
}

/* ── The equation of motion, and its integration ────────────────────────────────────────────── */

/** [x'', y''] for the state, against the air moving at (ux, uy). */
function accel(x, y, vx, vy, p, ux, uy) {
  const s2 = Math.max(p.L2 * 1e-4, p.L2 - x * x - y * y); const s = Math.sqrt(s2);
  const qv = x * vx + y * vy; const vz = qv / s; const v2 = vx * vx + vy * vy;
  const rx = vx - ux; const ry = vy - uy;                                           // the bob's velocity through the air
  const k = (p.c1 + p.c2 * Math.sqrt(rx * rx + ry * ry + vz * vz)) / p.mIn;       // drag per unit inertia
  const qx = -k * rx - (k * vz * x) / s; const qy = -k * ry - (k * vz * y) / s;   // its generalised force on (x, y)
  const br = v2 / s2 + (qv * qv) / (s2 * s2) + p.g0 / s;
  const ax = -x * br + qx; const ay = -y * br + qy;
  const c = (x * ax + y * ay) / p.L2;
  return [ax - x * c, ay - y * c];
}

/** One RK4 step of `h`, in place. */
function rk4(st, p, h) {
  const { x, y, vx, vy, ux, uy } = st;
  const [a1x, a1y] = accel(x, y, vx, vy, p, ux, uy);
  const x2 = x + 0.5 * h * vx; const y2 = y + 0.5 * h * vy; const vx2 = vx + 0.5 * h * a1x; const vy2 = vy + 0.5 * h * a1y;
  const [a2x, a2y] = accel(x2, y2, vx2, vy2, p, ux, uy);
  const x3 = x + 0.5 * h * vx2; const y3 = y + 0.5 * h * vy2; const vx3 = vx + 0.5 * h * a2x; const vy3 = vy + 0.5 * h * a2y;
  const [a3x, a3y] = accel(x3, y3, vx3, vy3, p, ux, uy);
  const x4 = x + h * vx3; const y4 = y + h * vy3; const vx4 = vx + h * a3x; const vy4 = vy + h * a3y;
  const [a4x, a4y] = accel(x4, y4, vx4, vy4, p, ux, uy);
  st.x = x + (h / 6) * (vx + 2 * vx2 + 2 * vx3 + vx4); st.y = y + (h / 6) * (vy + 2 * vy2 + 2 * vy3 + vy4);
  st.vx = vx + (h / 6) * (a1x + 2 * a2x + 2 * a3x + a4x); st.vy = vy + (h / 6) * (a1y + 2 * a2y + 2 * a3y + a4y);
}

export const emptyLog = () => ({ cross: [], turns: [] });
const KEEP = 6000;
const trim = (a) => { if (a.length > KEEP) a.splice(0, a.length - KEEP / 2); };

/**
 * Advance the swing `T` seconds from absolute time `t0`, in place. The draught is an Ornstein–Uhlenbeck gust about a mean flow, drawn from `rng`. What the swing
 * does is logged as it happens, with the instants found inside the step: every time the bob goes through the vertical plane x = 0 heading for +x (`cross`: one a swing,
 * what a student counts), and every end of the swing in x (`turns`: its time, x, and how far it went sideways since the last).
 * `until(kind)` may stop the run at an event; the time advanced is returned.
 */
export function advanceSwing(st, p, T, { h = 0.002, t0 = 0, log = null, medium = MEDIA.still, rng = null, until = null } = {}) {
  let done = 0; let ymax = Math.abs(st.y);
  while (done < T - 1e-12) {
    const k = Math.min(h, T - done);
    if (medium.sigma > 0 && rng) {
      const a = Math.exp(-k / medium.tau); const s = medium.sigma * Math.sqrt(1 - a * a);
      st.ux = medium.mean + (st.ux - medium.mean) * a + s * gaussian(rng); st.uy = st.uy * a + s * gaussian(rng);
    }
    const x0 = st.x; const vx0 = st.vx;
    rk4(st, p, k); done += k;
    ymax = Math.max(ymax, Math.abs(st.y));
    let stop = false;
    if (log) {
      if (x0 < 0 && st.x >= 0) { log.cross.push(t0 + done - (k * st.x) / (st.x - x0)); trim(log.cross); if (until?.('cross')) stop = true; }
      if (vx0 * st.vx < 0) {
        const a = (st.vx - vx0) / k; const tau = -vx0 / a;                      // where x' = 0, inside the step
        log.turns.push({ t: t0 + done - k + tau, x: x0 + vx0 * tau + 0.5 * a * tau * tau, side: ymax }); ymax = 0; trim(log.turns);
        if (until?.('turn')) stop = true;
      }
    }
    if (stop) break;
  }
  return done;
}

/** The energy of the bob above its rest, per unit of its inertia (J/kg): ½(x'² + y'² + z'²) + g₀ (L − s). */
export function energyOf(st, p) {
  const s = Math.sqrt(Math.max(0, p.L2 - st.x * st.x - st.y * st.y)); const vz = (st.x * st.vx + st.y * st.vy) / s;
  return 0.5 * (st.vx * st.vx + st.vy * st.vy + vz * vz) + p.g0 * (p.L - s);
}
/** The angle of the thread from the vertical, rad. */
export const angleOf = (st, p) => Math.asin(Math.min(1, Math.hypot(st.x, st.y) / p.L));

/** The bob let go: from rest at (x, y) held by a hand that is not quite steady, and the push it leaves with. */
export function releaseState(x, y, style, rng, ux = 0, uy = 0) {
  const g = (sd) => sd * gaussian(rng);
  const push = style === 'push';
  return { x, y, vx: push ? 0.03 + g(0.015) : g(0.003), vy: push ? g(0.08) : g(0.003), ux, uy };
}

/* ── What an eye makes of a scale ─────────────────────────────────────────────────────────────── */

export const EYE_SIDE = { left: -1, centre: 0, right: 1 };
/** Millimetres a pointer seems to shift against its scale for an eye off the line of sight: the vertical rule beside the thread, and the scale below the bob. */
export const PARALLAX = { rule: 1.5, scale: 3 };
/** What is read: the pointer at `pos` (m) on a scale whose zero is out by `zeroErr`, seen from `eye`, judged between the ticks with `noise` (m), and given to the nearest `lc` (m). */
export function scaleReading(pos, { zeroErr = 0, eye = 'centre', par = PARALLAX.rule, noise = 0, lc = 0.0005 } = {}) {
  const raw = pos + zeroErr + (EYE_SIDE[eye] * par) / 1000 + noise;
  return Math.round(raw / lc) * lc;
}
/** Where the pointer APPEARS against the ticks (m), before any judging: the picture the student reads. */
export const appears = (pos, { zeroErr = 0, eye = 'centre', par = PARALLAX.rule } = {}) => pos + zeroErr + (EYE_SIDE[eye] * par) / 1000;

/* ── The stopwatch ──────────────────────────────────────────────────────────────────────────── */

/** The press of a thumb: when the watch really starts or stops, against when the bob really crossed — a few hundredths of a second either way. */
export const PRESS_SD = 0.03;
export const WATCH_LC = 0.01;
export const watchText = (sec) => `${(Math.round(sec / WATCH_LC) * WATCH_LC).toFixed(2)}`;

/* ── Mean period from the instants of a log (for the verifier and the truth) ───────────────────────── */
export function meanPeriod(cross, from = 0, to = Infinity) {
  const c = cross.filter((t) => t >= from && t <= to); if (c.length < 2) return NaN;
  return (c.at(-1) - c[0]) / (c.length - 1);
}
