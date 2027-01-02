/**
 * mna.js — modified nodal analysis of a small circuit: direct current, or one frequency of alternating current as phasors. Pure: no React, no three, no clock.
 *
 * A circuit is nodes 0…n−1 (node 0 is the reference) and elements:
 *   { id, type: 'Z', a, b, zr, zi }          a two-terminal impedance (a resistor has zi = 0; an inductor ωL; a capacitor −1/ωC)
 *   { id, type: 'V', a, b, e, ph }           an ideal voltage source, V(a) − V(b) = e ∠ ph. Its branch current flows a → through the source → b
 *                                             (the SPICE sign: a battery that is delivering current has a NEGATIVE branch current)
 *   { id, type: 'I', a, b, i, ph }           an ideal current source: i flows a → through the source → b
 *   { id, type: 'D', a, b, is, nvt, bv?, ibv?, nbv? }    a junction diode from anode a to cathode b: i = is (e^{v/nvt} − 1), and a reverse breakdown at −bv (the voltage at which it reaches ibv) if bv is given
 *
 * Every node is tied to the reference by a conductance GMIN, so a part of a circuit that nothing connects to the rest (a voltmeter lead left in the air, a
 * rheostat with one end loose) has a defined potential and the matrix is never singular. The diodes make it nonlinear: Newton's method on the diode voltages,
 * with SPICE's junction limiting so that the exponential never throws the iteration out of range, and source stepping if that alone does not converge.
 */
export const GMIN = 1e-12;
const VT_MAX = 80;                                       // exp(80): the largest exponent a double is asked for

/** Solve the complex system (Ar + jAi) x = (br + jbi), n unknowns, by Gaussian elimination with partial pivoting. Overwrites its arguments; returns false if singular. */
function gauss(n, Ar, Ai, br, bi) {
  for (let c = 0; c < n; c += 1) {
    let p = c; let best = -1;
    for (let r = c; r < n; r += 1) { const m = Ar[r * n + c] ** 2 + Ai[r * n + c] ** 2; if (m > best) { best = m; p = r; } }
    if (!(best > 1e-300)) return false;
    if (p !== c) {
      for (let k = 0; k < n; k += 1) {
        let t = Ar[c * n + k]; Ar[c * n + k] = Ar[p * n + k]; Ar[p * n + k] = t;
        t = Ai[c * n + k]; Ai[c * n + k] = Ai[p * n + k]; Ai[p * n + k] = t;
      }
      let t = br[c]; br[c] = br[p]; br[p] = t; t = bi[c]; bi[c] = bi[p]; bi[p] = t;
    }
    const pr = Ar[c * n + c]; const pi = Ai[c * n + c]; const d = pr * pr + pi * pi;
    for (let r = c + 1; r < n; r += 1) {
      const ar = Ar[r * n + c]; const ai = Ai[r * n + c];
      if (ar === 0 && ai === 0) continue;
      const fr = (ar * pr + ai * pi) / d; const fi = (ai * pr - ar * pi) / d;       // f = a / pivot
      for (let k = c; k < n; k += 1) {
        const xr = Ar[c * n + k]; const xi = Ai[c * n + k];
        Ar[r * n + k] -= fr * xr - fi * xi; Ai[r * n + k] -= fr * xi + fi * xr;
      }
      br[r] -= fr * br[c] - fi * bi[c]; bi[r] -= fr * bi[c] + fi * br[c];
    }
  }
  for (let r = n - 1; r >= 0; r -= 1) {                  // back substitution, in place: b becomes x
    let sr = br[r]; let si = bi[r];
    for (let k = r + 1; k < n; k += 1) { const xr = br[k]; const xi = bi[k]; sr -= Ar[r * n + k] * xr - Ai[r * n + k] * xi; si -= Ar[r * n + k] * xi + Ai[r * n + k] * xr; }
    const pr = Ar[r * n + r]; const pi = Ai[r * n + r]; const d = pr * pr + pi * pi;
    br[r] = (sr * pr + si * pi) / d; bi[r] = (si * pr - sr * pi) / d;
  }
  return true;
}

/** The current through a junction at voltage v, and its slope. */
export function diodeIG(d, v) {
  const e = Math.exp(Math.min(v / d.nvt, VT_MAX));
  let i = d.is * (e - 1); let g = (d.is * e) / d.nvt;
  if (d.bv) {                                                            // breakdown: bv is the voltage at which the reverse current has reached ibv (1 mA unless given); it rises by a factor e every nbv volts
    const nb = d.nbv ?? d.nvt; const eb = Math.exp(Math.min((-v - d.bv) / nb, VT_MAX)); const ib = d.ibv ?? 1e-3;
    i -= ib * eb; g += (ib * eb) / nb;
  }
  return { i: i + GMIN * v, g: g + GMIN };                              // the same leak as every node's, so that the current the solver stamps is the current it reports
}

/** SPICE's pnjlim: do not let the diode's voltage take a step so large that the exponential overflows or the iteration oscillates. */
function limit(vnew, vold, d) {
  const vcrit = d.nvt * Math.log(d.nvt / (Math.SQRT2 * d.is));
  if (vnew > vcrit && Math.abs(vnew - vold) > 2 * d.nvt) {
    if (vold > 0) { const arg = 1 + (vnew - vold) / d.nvt; return arg > 0 ? vold + d.nvt * Math.log(arg) : vcrit; }
    return d.nvt * Math.log(vnew / d.nvt);
  }
  return vnew;
}

const polar = (m, ph) => [m * Math.cos(ph ?? 0), m * Math.sin(ph ?? 0)];

/**
 * Solve the circuit. `omega` is 0 for direct current; for alternating current give the angular frequency (the caller has already put ωL and −1/ωC into the
 * impedances: this solver does not know what an inductor is). Returns { ok, iters, v, vi, cur, cim, vd } — node voltages (real and imaginary parts), the current
 * through each element in the direction a → b, and the voltage across each diode.
 */
export function solve(net, { tol = 1e-10, maxIter = 120 } = {}) {
  const { n, els } = net;
  const volts = els.filter((e) => e.type === 'V');
  const diodes = els.filter((e) => e.type === 'D');
  const m = n - 1 + volts.length;
  const vIndex = new Map(volts.map((e, k) => [e.id, n - 1 + k]));
  const row = (node) => node - 1;                                        // node 0 is the reference: it has no row

  const attempt = (scale, vd0) => {
    const vd = new Map(vd0);
    for (let iter = 0; iter < maxIter; iter += 1) {
      const Ar = new Float64Array(m * m); const Ai = new Float64Array(m * m); const br = new Float64Array(m); const bi = new Float64Array(m);
      const addY = (a, b, gr, gi) => {
        if (a > 0) { Ar[row(a) * m + row(a)] += gr; Ai[row(a) * m + row(a)] += gi; }
        if (b > 0) { Ar[row(b) * m + row(b)] += gr; Ai[row(b) * m + row(b)] += gi; }
        if (a > 0 && b > 0) { Ar[row(a) * m + row(b)] -= gr; Ai[row(a) * m + row(b)] -= gi; Ar[row(b) * m + row(a)] -= gr; Ai[row(b) * m + row(a)] -= gi; }
      };
      const addJ = (a, b, jr, ji) => {                                  // a current jr + j ji leaves node a and enters node b
        if (a > 0) { br[row(a)] -= jr; bi[row(a)] -= ji; }
        if (b > 0) { br[row(b)] += jr; bi[row(b)] += ji; }
      };
      for (let k = 1; k < n; k += 1) addY(k, 0, GMIN, 0);
      for (const e of els) {
        if (e.type === 'Z') {
          const d = e.zr * e.zr + e.zi * e.zi;
          addY(e.a, e.b, e.zr / d, -e.zi / d);
        } else if (e.type === 'I') {
          const [jr, ji] = polar(e.i * scale, e.ph); addJ(e.a, e.b, jr, ji);
        } else if (e.type === 'V') {
          const k = vIndex.get(e.id); const [er, ei] = polar(e.e * scale, e.ph);
          if (e.a > 0) { Ar[row(e.a) * m + k] += 1; Ar[k * m + row(e.a)] += 1; }
          if (e.b > 0) { Ar[row(e.b) * m + k] -= 1; Ar[k * m + row(e.b)] -= 1; }
          br[k] += er; bi[k] += ei;
        } else if (e.type === 'D') {
          const v = vd.get(e.id) ?? 0; const { i, g } = diodeIG(e, v);
          addY(e.a, e.b, g, 0); addJ(e.a, e.b, i - g * v, 0);
        }
      }
      if (!gauss(m, Ar, Ai, br, bi)) return null;
      const V = (node, im) => (node > 0 ? (im ? bi : br)[row(node)] : 0);
      let worst = 0;
      for (const e of diodes) {
        const vnew = V(e.a, 0) - V(e.b, 0); const vold = vd.get(e.id) ?? 0;
        worst = Math.max(worst, Math.abs(vnew - vold) / (1 + Math.abs(vnew)));
        vd.set(e.id, limit(vnew, vold, e));
      }
      if (!diodes.length || worst < tol) return { vd, br, bi, iter: iter + 1 };
    }
    return null;
  };

  let r = attempt(1, new Map());
  if (!r && diodes.length) {                                              // source stepping: ease the sources up from nothing, each step started from the last
    let vd = new Map();
    for (let s = 1; s <= 20; s += 1) { const step = attempt(s / 20, vd); if (!step) { r = null; break; } vd = step.vd; r = step; }
  }
  if (!r) return { ok: false, iters: 0, v: new Float64Array(n), vi: new Float64Array(n), cur: {}, cim: {}, vd: {} };

  const v = new Float64Array(n); const vi = new Float64Array(n);
  for (let k = 1; k < n; k += 1) { v[k] = r.br[row(k)]; vi[k] = r.bi[row(k)]; }
  const cur = {}; const cim = {}; const vdOut = {};
  for (const e of els) {
    const dr = v[e.a] - v[e.b]; const di = vi[e.a] - vi[e.b];
    if (e.type === 'Z') { const d = e.zr * e.zr + e.zi * e.zi; cur[e.id] = (dr * e.zr + di * e.zi) / d; cim[e.id] = (di * e.zr - dr * e.zi) / d; }
    else if (e.type === 'V') { const k = vIndex.get(e.id); cur[e.id] = r.br[k]; cim[e.id] = r.bi[k]; }
    else if (e.type === 'I') { const [jr, ji] = polar(e.i, e.ph); cur[e.id] = jr; cim[e.id] = ji; }
    else if (e.type === 'D') { const vv = dr; cur[e.id] = diodeIG(e, vv).i; cim[e.id] = 0; vdOut[e.id] = vv; }
  }
  return { ok: true, iters: r.iter, v, vi, cur, cim, vd: vdOut };
}

/** The magnitude of a phasor. */
export const mag = (re, im) => Math.hypot(re, im);
/** The phase of a phasor, in degrees. */
export const phaseDeg = (re, im) => (Math.atan2(im, re) * 180) / Math.PI;
