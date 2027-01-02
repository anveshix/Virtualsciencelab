/**
 * imaging/physics.js — the lenses and the concave mirror of the image-formation activities: glass with two spherical faces and a thickness, a silvered sphere, a
 * flame or a distant window, a card. Every image is where the traced rays (../lensbench/trace.js) put it; nothing here places one with a formula. Pure: no DOM,
 * no React, no clock, no Math.random.
 *
 * Coordinates: cm, x along the rail (light travels to +x), y up. The element's reference plane is x = 0; the flame is at x = −u.
 */
import { lens, mirrorSurface, bundle, bestPlane, spotAt } from '../lensbench/trace.js';

/** Crown glass, n(λ) = nD + B (1/λ² − 1/0.589²), λ in µm (Abbe number ≈ 64). */
export const CROWN = { nD: 1.5168, B: 0.00424 };
export const nAt = (nm, g = CROWN) => g.nD + g.B * (1 / (nm / 1000) ** 2 - 1 / 0.589 ** 2);
export const BANDS = { red: { nm: 656, rgb: '#ff4040' }, green: { nm: 546, rgb: '#40ff40' }, blue: { nm: 486, rgb: '#4060ff' } };
export const EYE_SIGMA = 0.02;                 // cm: the finest blur the eye notices on a card
export const FAR = 400;                        // cm: a picture farther than this from the element is not on any bench
export const CARD = { w: 9, h: 6 };            // the white card, cm
export const DY = 0.2;                         // cm: the small step in the object used to find the magnification

/** Radius of the faces of a symmetrical double-convex (f > 0) or double-concave (f < 0) lens of index n and thickness t that has paraxial focal length f. */
export function radiusFor(f, n, t) {
  const sg = Math.sign(f); const F = Math.abs(f);
  const g = (R) => (n - 1) * (2 / R - (sg * (n - 1) * t) / (n * R * R)) - 1 / F;
  let lo = F * 0.25; let hi = F * 6;
  for (let i = 0; i < 100; i += 1) { const mid = (lo + hi) / 2; if (g(mid) > 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
/** A lens of paraxial focal length f (at the d-line), as its faces: { f, t, ap, R1, R2 }. */
export function makeLens({ f, t, ap, n = CROWN.nD }) {
  const R = radiusFor(f, n, t); const s = Math.sign(f);
  return { f, t, ap, n, R1: s * R, R2: -s * R };
}
/** The glass as the tracer takes it, placed at x (the middle of its thickness), axis at height y, in light of wavelength nm. */
export const glassAt = (def, x, y = 0, nm = 589) => lens({ x, y, R1: def.R1, R2: def.R2, n: nAt(nm), t: def.t, ap: def.ap, stop: def.stop ?? def.ap });
/** A concave mirror: true focal length f (R = 2f), semi-aperture ap, vertex at x; the silvered face looks towards −x. */
export const mirrorAt = (def, x, y = 0) => mirrorSurface(x, y, -2 * def.f, def.ap);

/** The plane in [lo, hi] where the bundle is most tightly gathered, or null when it is only spreading (or only closing) across the window. */
export function gather(rs, lo, hi) {
  if (rs.length < 5) return null;
  const bp = bestPlane(rs, Math.min(lo, hi), Math.max(lo, hi));
  return bp && !bp.edge ? bp : null;
}

/**
 * What an element does with the light of a flame at (−u, 0). `g`: { seq, reach, h0, semi, dir, xE, y }, dir +1 when the image of a real kind is to the right of
 * the element (a lens) and −1 when it is to the left (a mirror).
 *  real      { x, v, y, rho }: the plane where the light is most tightly gathered (null if there is no real image)
 *  virtual   { x, v, y, rho }: where the light seems to come from, on the other side (null if the light is converging or parallel)
 *  m         the lateral magnification at whichever image there is: (image height)/(object height), negative when it is inverted
 *  at(xs)    the light on a card at x = xs: { rho, y, scale }
 */
export function imagesOf(g, u, h = 0) {
  const O = { x: -u, y: h }; const O2 = { x: -u, y: h + DY };
  const b0 = bundle(g.seq, O, g.reach, g.h0, g.semi); const b1 = bundle(g.seq, O2, g.reach, g.h0, g.semi);
  const lo = g.dir > 0 ? g.xE + 0.4 : g.xE - FAR; const hi = g.dir > 0 ? g.xE + FAR : g.xE - 0.4;
  const vlo = g.dir > 0 ? g.xE - FAR : g.xE + 0.4; const vhi = g.dir > 0 ? g.xE - 0.4 : g.xE + FAR;
  const sc = (b, xs) => spotAt(b, xs);
  const mAt = (xs) => (b0.length > 2 && b1.length > 2 ? (sc(b1, xs).y - sc(b0, xs).y) / DY : 0);
  const pack = (bp, kind) => (bp ? { x: bp.x, v: Math.abs(bp.x - g.xE), y: bp.y, rho: bp.rho, m: mAt(bp.x), kind } : null);
  const real = pack(gather(b0, lo, hi), 'real');
  const virt = real ? null : pack(gather(b0, vlo, vhi), 'virtual');
  return {
    rays: b0, real, virtual: virt,
    at: (xs) => (b0.length > 2 ? { rho: sc(b0, xs).rho, y: sc(b0, xs).y, scale: mAt(xs) } : null),
  };
}

/** A line's blur as the card shows it: the ray spread (per axis) and the eye's own limit, in quadrature. */
export const sigmaOf = (rho) => Math.hypot(rho / Math.SQRT2, EYE_SIGMA);
/** What the image is, in a student's words, from the true magnification. */
export function natureOf(img, u, f) {
  if (!img.real && !img.virtual) return { kind: 'none', orient: null, size: null };
  const im = img.real ?? img.virtual; const a = Math.abs(im.m);
  return { kind: im.kind, orient: im.m < 0 ? 'inverted' : 'erect', size: a > 1.08 ? 'enlarged' : a < 0.92 ? 'diminished' : 'same size' };
}

/**
 * Two lenses on one axis, A then B, in a holder: `gap` cm between the facing faces on the axis (0: touching), B's axis `dy` cm off A's (lenses that do not share
 * an axis). The holder's reference plane x = 0 is the middle of the whole length. Returns what `imagesOf` takes, for light of wavelength nm.
 */
export function pairAt(A, B, { gap = 0, dy = 0, nm = 589, y = 0, stop } = {}) {
  const len = A.t + gap + B.t;
  const la = glassAt(A, -len / 2 + A.t / 2, y, nm); const lb = glassAt(B, len / 2 - B.t / 2, y + dy, nm);
  return { seq: [...la.pass(1), ...lb.pass(1)], reach: -len / 2, h0: y, semi: stop ?? A.ap, dir: 1, xE: 0, len };
}
export const powerD = (fCm) => 100 / fCm;
/** The textbook value for two thin lenses a distance d apart: 1/F = 1/f1 + 1/f2 − d/(f1 f2). Used only to check the tracer and to state the truth. */
export const thinCombo = (f1, f2, d = 0) => 1 / (1 / f1 + 1 / f2 - d / (f1 * f2));
