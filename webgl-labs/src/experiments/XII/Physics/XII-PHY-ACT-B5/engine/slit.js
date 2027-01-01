/**
 * XII-PHY-ACT-B5 — single-slit diffraction. Pure. SI inside the integral, mm for what is on the screen.
 *
 * The pattern is the Fresnel–Kirchhoff integral across the slit, I(y) ∝ |∫ exp(iπ (x − y)² / λD) dx|², summed numerically: for a narrow slit far from the screen it is the
 * sinc² of the textbook, and for a wide slit near it (a²/λD not small) it is not, and the minima do not sit at λD/a. Nothing here knows w = 2λD/a.
 */

export const SOURCES = {
  red: { label: 'Red diode laser', nm: 652, gain: 1, rgb: [255, 70, 60] },
  green: { label: 'Green laser', nm: 532, gain: 1, rgb: [90, 255, 120] },
  blue: { label: 'Blue laser', nm: 447, gain: 1, rgb: [90, 130, 255] },
  sodium: { label: 'Sodium lamp behind a collimating slit', nm: 589.3, gain: 0.05, rgb: [255, 205, 70] },
};
/** Marked width and what the slit really is (mm): a slit is never quite what the holder says. */
export const SLITS = { a005: { nominal: 0.05, real: 0.0516 }, a010: { nominal: 0.1, real: 0.0987 }, a020: { nominal: 0.2, real: 0.2046 }, a040: { nominal: 0.4, real: 0.3912 } };
/** Stray light on the screen, as a fraction of the central peak of a laser. */
export const ROOMS = { lit: { label: 'Room lit', floor: 0.15 }, dim: { label: 'Curtains drawn', floor: 0.02 }, dark: { label: 'Dark room', floor: 0.0005 } };
export const RULERS = [1, 0.5, 0.2];
export const GAMMA = 0.45;
export const N_PIX = 240;

/** Relative intensity at y (m from the axis) on a screen D (m) from a slit a (m) wide, for wavelength lam (m); 1 in the middle for a slit that is narrow enough. */
export function intensity(y, a, lam, D, n = 120) {
  const k = Math.PI / (lam * D); const h = a / n; let re = 0; let im = 0;
  for (let j = 0; j < n; j += 1) { const ph = k * (-a / 2 + (j + 0.5) * h - y) ** 2; re += Math.cos(ph); im += Math.sin(ph); }
  return ((re * re + im * im) * h * h) / (a * a);
}

const memo = new Map();
const keep = (key, make) => { if (!memo.has(key)) { if (memo.size > 400) memo.clear(); memo.set(key, make()); } return memo.get(key); };

/** The n-th minimum of the pattern (m from the axis): scanned near n λD/a and refined. */
export function minimum(a, lam, D, n = 1) {
  return keep(`m${n}|${a}|${lam}|${D}`, () => {
    const y0 = (n * lam * D) / a; let lo = y0 * 0.55; let hi = y0 * 1.45;
    for (let pass = 0; pass < 3; pass += 1) {
      let best = lo; let bi = Infinity; const step = (hi - lo) / 48;
      for (let k = 0; k <= 48; k += 1) { const y = lo + k * step; const I = intensity(y, a, lam, D, 90); if (I < bi) { bi = I; best = y; } }
      lo = best - step; hi = best + step;
    }
    return (lo + hi) / 2;
  });
}
/** Peak of the first secondary maximum, relative to the centre. */
export const secondaryPeak = (a, lam, D) => { const y1 = minimum(a, lam, D, 1); const y2 = minimum(a, lam, D, 2); let m = 0; for (let k = 0; k <= 40; k += 1) m = Math.max(m, intensity(y1 + ((y2 - y1) * k) / 40, a, lam, D, 90)); return m / intensity(0, a, lam, D, 90); };

export const brightness = (I, gain, floor) => (((floor + gain * I) / (floor + gain)) ** GAMMA);
export const fresnelNumber = (a, lam, D) => (a * a) / (lam * D);
/** How well the eye can tell the first secondary maximum from the minimum beside it: 1 means not at all. */
export function visibility(source, room) {
  const g = SOURCES[source].gain; const f = ROOMS[room].floor;
  return brightness(0.047, g, f) / brightness(0, g, f);
}

/** The set-up as it really is: wavelength, slit, distance (slit plane, not the holder's mark), where the first minima are, and the window the screen is looked at through. */
export function frame(s, at = s) {
  const lam = (SOURCES[at.source].nm + s.hidden.trim[at.source]) * 1e-9; const a = SLITS[at.slit].real * 1e-3; const D = at.dist + s.hidden.dz;
  const y1 = minimum(a, lam, D, 1) * 1000;
  const span = Math.min(400, Math.max(5, 7.4 * y1));
  return { lam, a, D, y1, span, xl: s.hidden.x0 - span / 2, x0: s.hidden.x0, N: fresnelNumber(a, lam, D) };
}

/** What the screen looks like across its window: brightness (0..1) at N_PIX points. */
export function profile(s) {
  const fr = frame(s); const g = SOURCES[s.source].gain; const f = ROOMS[s.room].floor;
  return keep(`p|${s.source}|${s.slit}|${s.dist}|${s.room}|${s.hidden.dz}|${s.hidden.x0}`, () => Array.from({ length: N_PIX }, (_, i) => {
    const pos = fr.xl + ((i + 0.5) / N_PIX) * fr.span; return brightness(intensity((pos - fr.x0) / 1000, fr.a, fr.lam, fr.D, 110), g, f);
  }));
}
export const cursorAt = (s, which) => { const fr = frame(s); return fr.xl + ((which === 'L' ? s.curL : s.curR) / 1000) * fr.span; };
export const rounded = (v, lc) => +(Math.round(v / lc) * lc).toFixed(3);

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);

/** w = 2 λ D / a in the units a student writes down: w mm, a mm, D m → λ in nm. */
export const lambdaNm = (w, a, D) => (w * a) / (2 * D) * 1000;

export function analyse(rows) {
  const out = { n: rows.length, lam: NaN, sd: NaN, slope: NaN, narrower: null, flags: [], series: [] };
  if (!rows.length) return out;
  const flags = new Set(); const has = (f) => rows.some((r) => r.truth[f]);
  const ok = rows.filter((r) => num(r.w) && r.w > 0);
  if (new Set(rows.map((r) => r.source)).size > 1) flags.add('Readings with different light sources are mixed together: each colour has its own wavelength.');
  if (has('stray')) flags.add('Some readings were taken with so much stray light that the outer fringes were lost: the eye then takes the edge of the bright band for the dark fringe, and the band looks narrower than it is.');
  if (has('off')) flags.add('Some cursors were not on the centres of the first dark fringes: the width between them is not the width between the minima (the edge of the bright band, or the first bright fringe, is not what w means).');
  if (has('coarse')) flags.add('On some readings the ruler’s least count was more than a twentieth of the width measured: the pattern was too small for that scale. Widen it with a narrower slit or a longer screen distance, or use a finer ruler.');
  if (ok.length) {
    const lams = ok.map((r) => r.lam); out.lam = mean(lams);
    out.sd = Math.sqrt(lams.reduce((a, l) => a + (l - out.lam) ** 2, 0) / Math.max(1, lams.length - 1));
    const xs = ok.map((r) => (r.D * 1000) / r.a / 1000); const num2 = ok.reduce((a, r, k) => a + xs[k] * r.w, 0); const den = xs.reduce((a, x) => a + x * x, 0);
    out.slope = num2 / den; out.lamSlope = out.slope * 500;
    const pts = ok.map((r, k) => [xs[k], r.w]).sort((a, b) => a[0] - b[0]);
    const top = Math.max(...xs) * 1.05;
    out.series = [{ name: 'w measured', points: pts }, { name: 'line through the origin', points: [[0, 0], [top, out.slope * top]], connect: true }];
    const byD = {}; for (const r of ok) (byD[r.D] ||= []).push(r);
    const pair = Object.values(byD).find((g) => new Set(g.map((r) => r.a)).size >= 2);
    if (pair) { const s2 = [...pair].sort((p, q) => p.a - q.a); out.narrower = s2.every((r, k) => k === 0 || r.w < s2[k - 1].w); }
  }
  if (rows.length < 4) flags.add(`Only ${rows.length} reading${rows.length === 1 ? '' : 's'}: take at least four, changing the slit or the distance between them.`);
  else if (new Set(rows.map((r) => r.a)).size < 2) flags.add('Only one slit width used: the inverse proportion between pattern and slit cannot be seen. Change the slit.');
  out.flags = [...flags];
  return out;
}
