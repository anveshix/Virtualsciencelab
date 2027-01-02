/**
 * XII-PHY-B06 — the travelling microscope on a glass slab. Pure. Heights are in cm above the stage, carriage readings in cm on the pillar's scale.
 *
 * The microscope is in focus on whatever lies in its focal plane, a fixed distance below the carriage: z_focal = reading − W. Three things can be there: the ink cross
 * on the paper, the IMAGE of that cross seen through the slab (raised, because rays leaving the glass bend away from the normal: found here by tracing the objective's
 * marginal ray, not by quoting μ = real/apparent), and the lycopodium on the slab's top face. The picture blurs with the distance from the focal plane beyond a depth of
 * field, which is deeper through glass, so "sharp" is a range of heights and a student stopping at its first edge is a few thousandths of a centimetre off.
 */
import { indexAt } from '../../../../../shared/pinbench/physics.js';
import { vernierDisplay } from '../../../../../shared/measure/instruments.js';

export const SLABS = {
  crown10: { label: 'Crown glass slab, marked 1.0 cm', glass: 'crown', t: 1.0042, wedge: 0.0012 },
  flint10: { label: 'Flint glass slab, marked 1.0 cm', glass: 'flint', t: 0.9968, wedge: 0.0018 },
  crown15: { label: 'Crown glass slab, marked 1.5 cm', glass: 'crown', t: 1.5057, wedge: 0.003 },
};
/** Verniers in mm, as in the measure kit: n divisions span n − 1 of the main scale's divisions of `msd`. */
export const MICRO = {
  lc01: { id: 'lc01', n: 10, msd: 1, lc: 0.1, label: 'L.C. 0.01 cm (10 divisions on 1 mm)', dp: 2, par: 0.5 },
  lc002: { id: 'lc002', n: 50, msd: 1, lc: 0.02, label: 'L.C. 0.002 cm (50 divisions on 1 mm)', dp: 3, par: 1.2 },
  lc001: { id: 'lc001', n: 50, msd: 0.5, lc: 0.01, label: 'L.C. 0.001 cm (50 divisions on 0.5 mm)', dp: 3, par: 1.2 },
};
export const LIGHT_NM = 570;
export const NA = 0.1;                         // numerical aperture of the objective
export const WD = 2.4;                         // cm: front lens to focal plane
export const DOF = 0.006;                      // cm: depth of field in air
export const POINTS = [-2, 0, 2];              // cm: where the three crosses are along the paper
export const GRAIN = { light: 0.0015, heavy: 0.02 };   // cm: height of the focused grain layer above the glass
export const STEPS = [1, 0.1, 0.01, 0.001];
export const TOP = 12;
export const LAYERS = { a: 'the cross on the paper', b: 'the cross seen through the slab', c: 'the lycopodium on the top face' };
export const CENTRE = { lo: 0.5, blur: 0.8 };

export const muOf = (slab) => indexAt(SLABS[slab].glass, LIGHT_NM);
export const thicknessAt = (slab, point) => SLABS[slab].t + SLABS[slab].wedge * POINTS[point - 1];
/** Where the image of a point at the bottom of a slab t thick seems to be, measured down from the top face, for rays at 0.7 of the objective's aperture. */
export function apparentDepth(t, mu, na = NA) {
  const th = Math.asin(0.7 * na); const r = Math.asin(Math.sin(th) / mu);
  return (t * Math.tan(r)) / Math.tan(th);
}

/** Heights (above the stage) of the planes each layer is in focus at. */
export function planes(s) {
  const mu = muOf(s.slab); const t = thicknessAt(s.slab, s.point); const z0 = s.hidden.zc[s.point - 1];
  return { a: z0, b: z0 + t - apparentDepth(t, mu), c: z0 + t + GRAIN[s.powder] };
}
export const present = (s) => ({ a: s.setup === 'bare', b: s.setup !== 'bare', c: s.setup === 'dusted' });
export const dofOf = (s, layer) => DOF * (s.objective === 'marked' ? 1.6 : 1) + (layer === 'b' ? 0.0035 * thicknessAt(s.slab, s.point) : 0);
export const blurOf = (delta, dof) => Math.min(16, 0.35 + (7 * Math.max(0, Math.abs(delta) - dof / 2)) / dof);

/** What the eyepiece shows of each layer: how far the focal plane is from it, the depth of field there, and the blur in pixels. */
export function view(s) {
  const z = s.c - s.hidden.W; const pl = planes(s); const here = present(s);
  return Object.fromEntries(['a', 'b', 'c'].map((k) => {
    const delta = z - pl[k]; const dof = dofOf(s, k);
    return [k, { here: here[k], delta, dof, off: Math.abs(delta) / dof, blur: blurOf(delta, dof) }];
  }));
}

export const stackTop = (s) => s.hidden.zc[s.point - 1] + (s.setup === 'bare' ? 0.01 : thicknessAt(s.slab, s.point) + (s.setup === 'dusted' ? 2 * GRAIN[s.powder] : 0));
/** The carriage reading at which the front lens touches whatever is on the stage. */
export const lowest = (s) => s.hidden.W + stackTop(s) - WD;
/** The carriage follows the screw with slack: it stays within [screw − slack, screw]. */
export const follow = (c, screw, slack) => (c > screw ? screw : c < screw - slack ? screw - slack : c);

export function readVernier(s, parallax = 0) {
  const inst = MICRO[s.micro]; const d = vernierDisplay(inst, s.c * 10, 0, { parallax });
  return { cm: +(d.observed / 10).toFixed(3), disp: d, inst };
}

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);

export function analyse(rows) {
  const out = { n: rows.length, used: 0, mu: NaN, sd: NaN, rise: NaN, kind: null, rel: NaN, flags: [], series: [] };
  if (!rows.length) return out;
  const flags = new Set(); const good = rows.filter((r) => r.ok && num(r.mu));
  const bad = rows.filter((r) => !r.ok);
  if (bad.length) flags.add(`Set${bad.length > 1 ? 's' : ''} ${bad.map((r) => r.n).join(', ')}: the readings are not in the order cross < cross seen through the slab < top face, so one of them was taken on the wrong layer. Left out.`);
  if (new Set(rows.map((r) => r.set)).size > 1) flags.add('Readings from different slabs are mixed together.');
  if (rows.some((r) => r.truth.blur)) flags.add('Some readings were taken with the picture visibly out of focus: that reading is where the screw was, not where the mark is.');
  if (rows.some((r) => r.truth.heavy)) flags.add('A thick dusting of lycopodium: the grains stand well above the glass, so the top reading is too high. The same excess goes into the real and the apparent thickness, which pulls μ towards 1. Dust it on lightly.');
  if (rows.some((r) => r.truth.marked)) flags.add('The objective was wound down on the glass and is marked: the picture is less sharp from then on.');
  out.used = good.length;
  if (good.length) {
    const mus = good.map((r) => r.mu); out.mu = mean(mus);
    out.sd = Math.sqrt(mus.reduce((a, m) => a + (m - out.mu) ** 2, 0) / Math.max(1, mus.length - 1));
    out.rise = mean(good.map((r) => (r.R2 - r.R1) / r.real));
    out.kind = out.mu >= 1.568 ? 'flint' : 'crown';
    const lc = MICRO[good[0].micro].lc / 10; const app = mean(good.map((r) => r.apparent)); const real = mean(good.map((r) => r.real));
    out.rel = Math.sqrt(((Math.SQRT2 * lc) / 2 / real) ** 2 + ((Math.SQRT2 * lc) / 2 / app) ** 2);
    if (lc >= 0.01 && out.rel > 0.01) flags.add(`The vernier reads only to ${lc} cm: rounded readings alone leave μ uncertain by about ±${(out.mu * out.rel).toFixed(2)}. A finer vernier shows a difference of 0.05 in μ with room to spare.`);
    out.series = [{ name: 'μ for each set', points: good.map((r, k) => [k + 1, r.mu]) }, { name: 'mean', points: [[1, out.mu], [Math.max(2, good.length), out.mu]], connect: true }];
  }
  if (good.length < 3) flags.add(`Only ${good.length} complete set${good.length === 1 ? '' : 's'}: take three, at three different points on the slab.`);
  else if (new Set(good.map((r) => r.point)).size < 2) flags.add('All the sets are at the same point: a slab that is not quite parallel-faced would never show. Move the microscope along to the other crosses.');
  out.flags = [...flags];
  return out;
}
