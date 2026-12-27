/**
 * auxlens.js — the convex mirror and its auxiliary lens, solved by tracing rays (trace.js). Pure.
 *
 * A convex mirror makes no real image, so its radius of curvature is found with a convex lens: the lens forms a real image I of the pin O; the mirror
 * is then slid in between the lens and I until the light, which is now aimed at the mirror's centre of curvature, strikes it normally and goes back
 * the way it came — to O itself. Then I is at the centre of curvature, and the mirror's pole is R from I. Nothing here knows that: the lens
 * is two spherical faces of glass, the mirror a silvered sphere, and "the image of O comes back on O" is a result of the rays.
 */
import { lens, mirrorSurface, bundle, bestPlane, coneSlope, apparentShift, trace, aim } from './trace.js';
import { mean, sd } from '../optics/optics.js';

export { mean, sd };
export const NEEDLE = 20;                       // cm: the knitting needle between the pole of the mirror and the tip of the pin I
export const EYE_DIST = 25;                     // cm from the pin to the eye
export const HEAD_PIN = 1.0;                    // cm: how far the head is moved sideways for the parallax test
export const PIN_SEEN = 0.012;                  // cm: the smallest sideways shift of a pin against its image the eye can tell
export const MIN_CONE = 0.3;                    // cm: a beam narrower than this at the eye cannot be followed with the head
export const PIN_OFF = 0.3;                     // cm: a pin or an image this far from where it ought to be shows its parallax plainly
export const MIRROR_AP = 2.25;                  // cm: semi-diameter of the convex mirror
export const LENS = { R1: 15.2, R2: -15.2, n: 1.52, t: 0.55, ap: 2.5 };      // the auxiliary lens: double convex, 5 cm across
/** Cardboard masks held against the lens: semi-aperture in cm. */
export const STOPS = { small: { id: 'small', semi: 1.0, label: '2 cm' }, medium: { id: 'medium', semi: 2.0, label: '4 cm' }, full: { id: 'full', semi: 2.5, label: '5 cm (the whole lens)' } };
/** The convex mirrors on the shelf: the true radius of curvature (cm); the student is not told it. */
export const MIRRORS = {
  A: { id: 'A', label: 'Mirror A', R: 34.4 },
  B: { id: 'B', label: 'Mirror B', R: 28.6 },
  C: { id: 'C', label: 'Mirror C', R: 41.8 },
};

/** The bench as it truly is: the planes the light is in (the mark plus the upright's index error) and the heights (above the tip of the pin O). */
export function geometry(s) {
  return {
    O: { x: s.pinOX + s.d.O, y: 0 },
    L: lens({ x: s.lensX + s.d.L, y: s.lensY, ...LENS, stop: STOPS[s.stop].semi }),
    M: { xv: s.mirrorX + s.d.M, y: s.mirrorY, R: MIRRORS[s.mirrorId].R, ap: MIRROR_AP },
    P: { x: s.pinIX + s.d.I, y: s.pinY },
    mirrorOn: s.mirrorOn,
  };
}

/** The light of the pin O through the lens alone: where its real image is (null if the lens makes none), how sharp, and the cone of light behind it. */
export function lensOnly(g) {
  const L = g.L; const b = bundle(L.pass(1), g.O, L.x - L.t / 2, L.y, L.stop);
  const bp = bestPlane(b, L.x + 3, L.x + 160);
  if (!bp || bp.edge) return { real: false, n: b.length };
  return { real: true, x: bp.x, y: bp.y, rho: bp.rho, v: bp.x - L.x, cone: coneSlope(b), n: b.length, rays: b };
}

/** The light after the lens, the mirror and the lens again: where the image of O comes back to (null if no light returns or it forms no image). */
export function returned(g) {
  if (!g.mirrorOn) return null;
  const L = g.L; const seq = [...L.pass(1), mirrorSurface(g.M.xv, g.M.y, g.M.R, g.M.ap), ...L.pass(-1)];
  const b = bundle(seq, g.O, L.x - L.t / 2, L.y, L.stop);
  if (b.length < 5) return { real: false, none: true, n: b.length };
  const bp = bestPlane(b, g.O.x - 60, g.O.x + 60);
  if (bp.edge) return { real: false, none: false, n: b.length };
  return { real: true, x: bp.x, y: bp.y, rho: bp.rho, cone: coneSlope(b), n: b.length, rays: b };
}

const NONE = Object.freeze({ real: false, shifts: [0, 0], seen: [false, false], dy: 0, e: 0 });
/**
 * The parallax between a pin tip at (xp, yp) and a real image at (xi, yi), the eye 25 cm beyond the pair on the side `side` (+1 beyond them to the right),
 * the head moved by up to ±e0 — as far as the cone of light lets it go: the eye must stay inside the beam, which is only as wide as the lens's mask
 * and the distance to the image make it. A beam narrower than the pupil cannot be followed at all.
 */
export function parallaxOf(im, xp, yp, side, e0 = HEAD_PIN) {
  if (!im || !im.real) return NONE;
  const xe = side > 0 ? Math.max(xp, im.x) + EYE_DIST : Math.min(xp, im.x) - EYE_DIST;           // 25 cm beyond whichever of the pin and the image is the farther
  const D = Math.abs(xe - im.x); const cone = D * im.cone;
  const seen = cone >= MIN_CONE; const e = Math.min(e0, 0.9 * cone);
  return { real: true, e, shifts: [apparentShift(xp, im.x, xe, -e), apparentShift(xp, im.x, xe, e)], seen: [seen, seen], cone, D, dy: im.y - yp };
}
/** The pin and the image seem to touch from both head positions: neither shifts by more than the eye can tell. */
export const touching = (p) => Boolean(p && p.real && p.seen[0] && Math.abs(p.shifts[0]) <= PIN_SEEN / 2 && Math.abs(p.shifts[1]) <= PIN_SEEN / 2);

/** The pictures the bench shows: stage 1 (mirror away) the pin I against the lens's image of O; stage 2 (mirror in) the pin O against its own returned image. */
export function view(g) {
  const lv = lensOnly(g); const rv = returned(g);
  const pin1 = parallaxOf(lv, g.P.x, g.P.y, +1);
  const pin2 = g.mirrorOn ? parallaxOf(rv, g.O.x, g.O.y, -1) : NONE;
  return { lv, rv, pin1, pin2 };
}

/** Paths of three rays of the pin O (rim, middle, rim), for drawing. kind: 'in' before the mirror (or all of it with no mirror), 'out' after it. */
export function raysOf(g, vw) {
  const L = g.L; const out = []; const stop = L.stop;
  const seq = g.mirrorOn ? [...L.pass(1), mirrorSurface(g.M.xv, g.M.y, g.M.R, g.M.ap), ...L.pass(-1)] : L.pass(1);
  const nPass = L.pass(1).length;
  for (const h of [0.85 * stop, 0, -0.85 * stop]) {
    const t = trace(seq, aim(g.O.x, g.O.y, L.x - L.t / 2, L.y + h));
    if (!t.ray) continue;
    const tag = h > 0 ? 'top' : 'axis';
    const cut = g.mirrorOn ? nPass + 1 : t.pts.length;            // points up to and including the mirror
    out.push({ kind: 'in', tag, pts: t.pts.slice(0, cut) });
    if (g.mirrorOn) {
      const tail = t.pts.slice(cut - 1);
      const r = t.ray; const xEnd = g.O.x - 10; const yEnd = r.py + ((xEnd - r.px) * r.dy) / r.dx;
      out.push({ kind: 'out', tag, pts: [...tail, [xEnd, yEnd]] });
    } else {
      const r = t.ray; const xEnd = Math.max(vw.lv.real ? vw.lv.x : L.x + 30, g.P.x) + 6; const yEnd = r.py + ((xEnd - r.px) * r.dy) / r.dx;
      out.push({ kind: 'out', tag, pts: [t.pts.at(-1), [xEnd, yEnd]] });
    }
  }
  return out;
}

/** This bench's index errors and height errors: the plane the light is in is not exactly under the mark of each upright, and the uprights are not all at one height. */
export function makeBench(rng) {
  const sign = () => (rng() < 0.5 ? -1 : 1);
  const idx = () => Number((sign() * (0.2 + 0.4 * rng())).toFixed(2));
  let d = { O: idx(), L: idx(), M: idx(), I: idx() };
  for (let k = 0; k < 40 && Math.abs(d.I - d.M) < 0.5; k += 1) d = { O: idx(), L: idx(), M: idx(), I: idx() };      // worn enough that the correction matters
  const hgt = () => Number((sign() * (0.35 + 0.45 * rng())).toFixed(2));
  return { d, lensY: hgt(), mirrorY: hgt(), pinY: Number((sign() * (0.25 + 0.4 * rng())).toFixed(2)) };
}
