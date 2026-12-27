/**
 * The concave-lens bench's physics: a convex lens L1 that forms a real image I₁ of the lamp, and a concave lens L2 put between L1 and I₁, so that the light
 * reaching it is already converging on I₁ — a virtual object for L2 — and L2 pushes the picture on to a new place I₂. Both lenses are two faces of glass traced
 * by trace.js; nothing here has the lens formula in it. The concave glass has its own thickness and its own aberration, and its aperture cuts the beam if
 * the convex lens is too near it.
 */
import { lens, bundle, bestPlane, spotAt, coneSlope, aim, trace, at, N_RAYS } from './trace.js';
import { parallaxOf } from './auxlens.js';
import { LENSES } from './lenselement.js';
import { EYE_SIGMA, V_REF, OBJ_H, HEAD } from '../optics/optics.js';

export const CONVEXES = LENSES;                       // the same shelf of convex lenses as the u–v lab: the student has met them
const BIC = (id, R, t, ap) => { const g = { id, label: `Lens ${id}`, R1: -R, R2: R, n: 1.52, t, ap }; return { ...g, f: lens({ x: 0, ...g }).fParaxial() }; };
/** The concave lenses on the shelf: double-concave glass. f is negative; the student is not told it. */
export const CONCAVES = { D: BIC('D', 15.8, 0.35, 2.5), E: BIC('E', 21.0, 0.35, 2.5), F: BIC('F', 30.0, 0.3, 2.4) };
export const APERTURES = { small: { id: 'small', semi: 1.0, label: '2 cm' }, medium: { id: 'medium', semi: 1.8, label: '3.6 cm' }, full: { id: 'full', semi: null, label: 'the whole lens' } };

const X_FAR = 170; const AP_REF = 2.5;
const sign = (rng) => (rng() < 0.5 ? -1 : 1);
/** This bench's index errors and heights: the plane the light is really in is not exactly under the mark on each upright. */
export function makeBench(rng) {
  const idx = () => Number((sign(rng) * (0.2 + 0.4 * rng())).toFixed(2));
  let d = { obj: idx(), lens: idx(), lens2: idx(), scr: idx() };
  for (let k = 0; k < 40 && Math.abs(d.scr - d.lens2) < 0.5; k += 1) d = { obj: idx(), lens: idx(), lens2: idx(), scr: idx() };       // worn enough that the correction matters
  const h = (lo, w) => Number((sign(rng) * (lo + w * rng())).toFixed(2));
  return { d, lensY: h(0.35, 0.45), lens2Y: h(0.3, 0.4), screenY: h(0.25, 0.4) };
}

/** The bench from its marks: L1, L2 (null when it is put away), the lamp and the screen, each at its mark plus that upright's index error. */
export function geom(p) {
  const cx = CONVEXES[p.convexId]; const cv = CONCAVES[p.concaveId];
  return {
    L1: lens({ x: p.lensX + p.d.lens, y: p.lensY, R1: cx.R1, R2: cx.R2, n: cx.n, t: cx.t, ap: cx.ap, stop: Math.min(p.semi ?? cx.ap, cx.ap) }),
    L2: p.lens2On === 'in' ? lens({ x: p.lens2X + p.d.lens2, y: p.lens2Y, R1: cv.R1, R2: cv.R2, n: cv.n, t: cv.t, ap: cv.ap }) : null,
    obj: { x: p.objectX + p.d.obj, y: 0, distant: false }, scr: { x: p.screenX + p.d.scr, y: p.screenY },
  };
}
const seqOf = (g, withL2 = true) => [...g.L1.pass(1), ...(g.L2 && withL2 ? g.L2.pass(1) : [])];
const light = (g, dy = 0, withL2 = true) => bundle(seqOf(g, withL2), { x: g.obj.x, y: g.obj.y + dy }, g.L1.x - g.L1.t / 2, g.L1.y, g.L1.stop);
const focusOf = (x0, b) => {
  const bp = b.length >= 5 ? bestPlane(b, x0 + 0.6, x0 + X_FAR) : null;
  return bp && !bp.edge ? { x: bp.x, y: bp.y, rho: bp.rho } : null;
};
/** Where the convex lens alone gathers the lamp's light: the real image I₁ (null if there is none on the bench). */
export const imageOne = (g) => focusOf(g.L1.x, light(g, 0, false));

/**
 * Everything the bench shows, from the true positions.
 *  focus   where the light that gets to the screen is most tightly gathered (null if it only spreads: no real image)
 *  i1      the convex lens's own image, where it would be with L2 put away
 *  beyond  L2 is past I₁: it gets light that is already spreading
 *  see view() in lenselement.js for the rest: spot, sigma, sigmaBest, scale, bright, yImage, off
 */
export function view(g) {
  const last = g.L2 ?? g.L1; const b0 = light(g); const focus = focusOf(last.x, b0);
  const sp = b0.length ? spotAt(b0, g.scr.x) : { y: 0, rho: 12 };
  const b1 = light(g, 0.1); const scale = b0.length && b1.length ? (spotAt(b1, g.scr.x).y - sp.y) / 0.1 : 0;
  const sigma = Math.hypot(sp.rho / Math.SQRT2, EYE_SIGMA);
  const sigmaBest = focus ? Math.hypot(focus.rho / Math.SQRT2, EYE_SIGMA) : null;
  const vb = focus ? focus.x - g.L1.x : Math.max(g.scr.x - g.L1.x, 1);
  const bright = (b0.length / N_RAYS) * (g.L1.stop / AP_REF) ** 2 * (V_REF / Math.max(vb, 1)) ** 2;
  const i1 = imageOne(g);
  return { real: Boolean(focus), vs: g.scr.x - last.x, focus, spot: sp, sigma, sigmaBest, scale, bright, yImage: sp.y, off: sp.y - g.scr.y, i1, beyond: Boolean(g.L2 && i1 && g.L2.x > i1.x) };
}

export function parallax(g, e = HEAD) {
  const b0 = light(g); const focus = focusOf((g.L2 ?? g.L1).x, b0);
  if (!focus) return { real: false, shifts: [0, 0], seen: [false, false], e: 0 };
  return parallaxOf({ real: true, x: focus.x, y: focus.y, cone: coneSlope(b0) }, g.scr.x, g.scr.y, +1, e);
}

/** The paths of the lamp's centre through the rim and the middle of the glass, and the chief ray of the top of the figure; a dashed line back for light that only spreads. */
export function raysOf(g, reach = 8) {
  const paths = []; const seq = seqOf(g); const last = g.L2 ?? g.L1; const front = g.L1.x - g.L1.t / 2;
  const xEnd = Math.min(106, Math.max(g.scr.x, last.x + 10) + reach);
  const clip = (a, b) => { const lim = 16; const dy = b[1] - a[1]; if (Math.abs(dy) <= lim) return b; const k = lim / Math.abs(dy); return [a[0] + (b[0] - a[0]) * k, a[1] + dy * k]; };
  const real = Boolean(focusOf(last.x, light(g)));
  const one = (ray0, tag) => {
    const t = trace(seq, ray0); if (!t.ray) return;
    const a = t.pts.at(-1);
    paths.push({ kind: 'in', tag, pts: t.pts });
    paths.push({ kind: 'out', tag, pts: [a, clip(a, [xEnd, at(t.ray, xEnd)])] });
    if (!real) paths.push({ kind: 'virtual', tag, pts: [a, clip(a, [last.x - 40, at(t.ray, last.x - 40)])] });
  };
  for (const h of [0.85 * g.L1.stop, 0, -0.85 * g.L1.stop]) one(aim(g.obj.x, g.obj.y, front, g.L1.y + h), 'axis');
  one(aim(g.obj.x, g.obj.y + OBJ_H / 2, front, g.L1.y), 'top');
  return paths;
}
