/**
 * The needle over a concave mirror (XII-PHY-B08), traced exactly. The mirror is a sphere, the liquid in it has a flat free surface at the level the
 * student poured it to, and the horizontal needle's tip sends light down through that surface, off the mirror and back up through it again; where the
 * returning light gathers is the image of the tip. Nothing here has μ = R/R′ in it: R′ is whatever height the needle must be at for its tip and the
 * tip of its image to coincide, found by the student, and the liquid's depth, its own aberration and the part of the mirror it does not cover
 * all show in it.
 *
 * Coordinates (cm): x grows DOWNWARD along the mirror's axis with the pole at x = 0, so the tip of the needle is at x = −h and the centre of curvature at
 * x = −R; y is sideways, along the length of the needle.
 */
import { mirrorSurface, face, trace, aim, bestPlane, coneSlope, at, N_RAYS } from '../lensbench/trace.js';
import { parallaxOf } from '../lensbench/auxlens.js';
import { EYE_SIGMA, HEAD } from '../optics/optics.js';

/** The liquids on the shelf. `evap`: how much of the layer the air takes between one reading and the next (cm of depth). */
export const LIQUIDS = {
  water: { id: 'water', label: 'Water', n: 1.333, evap: 0 },
  glycerine: { id: 'glycerine', label: 'Glycerine', n: 1.473, evap: 0 },
  kerosene: { id: 'kerosene', label: 'Kerosene', n: 1.44, evap: 0.035 },
  turpentine: { id: 'turpentine', label: 'Turpentine oil', n: 1.472, evap: 0.055 },
};
/** The concave mirrors: the focal length on the label is the maker's, the radius is what the glass really has (a per cent or so off twice that). */
const MIR = (id, fLabel, R, ap) => ({ id, label: `Mirror ${id.toUpperCase()}`, fLabel, R, ap });
export const MIRRORS = { a: MIR('a', 10, 20.24, 4.0), b: MIR('b', 12, 23.83, 4.5), c: MIR('c', 15, 29.73, 5.0) };
export const RIM = 0.4;                                    // the retaining ring stands this far outside the reflecting disc
export const MAX_DEPTH = 2.5;                              // cm: the ring's height; more would run over
export const sagOf = (R, r) => R - Math.sqrt(R * R - r * r);

/** The free surface of a layer of depth t at the pole: its radius (where the mirror's own surface climbs to the liquid's level, or the ring). */
export const coverRadius = (R, ap, t) => (t <= 0 ? 0 : Math.min(ap + RIM, Math.sqrt(Math.max(0, 2 * R * t - t * t))));
/** The depth that just covers the whole reflecting disc. */
export const coverDepth = (R, ap) => sagOf(R, ap);

/**
 * The bench from its state: p = { mirrorId, liquidId, depth, needleH, pole0, tipY }. The needle's tip is `needleH − pole0` above the pole; `pole0` is the
 * (hidden) height of the pole above the zero of the stand's scale.
 */
export function geom(p) {
  const m = MIRRORS[p.mirrorId]; const R = m.R; const t = Math.max(0, p.depth); const L = LIQUIDS[p.liquidId];
  const h = p.needleH - p.pole0; const rs = coverRadius(R, m.ap, t);
  return { m, R, h, t, rs, n: L.n, ap: m.ap, mirror: mirrorSurface(0, 0, -R, m.ap), needle: { x: -h, y: p.tipY }, covered: t > 0 && rs >= m.ap - 1e-9 };
}
const wetSeq = (g) => [face(-g.t, -g.rs, -g.t, g.rs, 1, g.n), g.mirror, face(-g.t, -g.rs, -g.t, g.rs, g.n, 1)];
const drySeq = (g) => [g.mirror];

/** A fan of rays from the tip across the dish, each through the liquid if it crosses the free surface within its radius and straight to the mirror if not. */
export function fan(g, O = g.needle, n = N_RAYS) {
  const out = []; const top = g.t > 0 ? -g.t : 0; const span = g.ap + (g.t > 0 ? RIM : 0);
  for (let i = 0; i < n; i += 1) {
    const y = -span + (2 * span * (i + 0.5)) / n;
    const ray = aim(O.x, O.y, top, y);
    const wet = g.t > 0 && Math.abs(y) <= g.rs;
    const t = trace(wet ? wetSeq(g) : drySeq(g), ray);
    if (t.ray) out.push({ ray: t.ray, w: Math.abs(y) + 1e-6, h: y, pts: t.pts, wet });
  }
  return out;
}

const focusOf = (g, b) => {
  const bp = b.length >= 5 ? bestPlane(b, -(g.h + 45), -0.25) : null;
  return bp && !bp.edge ? { x: bp.x, y: bp.y, rho: bp.rho } : null;
};

/**
 * What the eye is shown. focus: where the returning light gathers (the image of the tip), as a point on the axis; gap: how far above (+) or below (−) the
 * tip it is, in cm; off: how far sideways of the tip; scale: the lateral magnification; sigma: the blur of the image of the tip.
 */
export function view(g) {
  const b = fan(g); const focus = focusOf(g, b);
  if (!focus) return { real: false, focus: null, gap: null, off: 0, scale: -1, sigma: 1, sigmaBest: null, bright: 0 };
  const b1 = fan(g, { x: g.needle.x, y: g.needle.y + 0.1 }); const f1 = focusOf(g, b1);
  const scale = f1 ? (f1.y - focus.y) / 0.1 : -1;
  return {
    real: true, focus, gap: g.needle.x - focus.x, off: focus.y - g.needle.y, scale, sigma: Math.hypot(focus.rho / Math.SQRT2, EYE_SIGMA), sigmaBest: Math.hypot(focus.rho / Math.SQRT2, EYE_SIGMA),
    bright: b.length / N_RAYS,
  };
}

/** The parallax test, tip against the tip of its image, the eye above them both and the head moved ±e sideways (as far as the cone of light lets it go). */
export function parallax(g, e = HEAD) {
  const b = fan(g); const focus = focusOf(g, b);
  if (!focus) return { real: false, shifts: [0, 0], seen: [false, false], e: 0 };
  return parallaxOf({ real: true, x: focus.x, y: focus.y, cone: coneSlope(b) }, g.needle.x, g.needle.y, -1, e);
}

/** Paths of the light from the tip: out to the dish, down through the liquid, off the mirror and back up to just beyond where it gathers. */
export function raysOf(g) {
  const paths = []; const top = g.t > 0 ? -g.t : 0; const xEnd = -(g.h + 5);
  for (const y of [0.85 * g.ap, 0.45 * g.ap, -0.85 * g.ap]) {
    const ray = aim(g.needle.x, g.needle.y, top, y); const wet = g.t > 0 && Math.abs(y) <= g.rs;
    const t = trace(wet ? wetSeq(g) : drySeq(g), ray);
    if (!t.ray) continue;
    const a = t.pts.at(-1);
    paths.push({ kind: 'in', tag: 'axis', pts: t.pts });
    paths.push({ kind: 'out', tag: 'axis', pts: [a, [xEnd, at(t.ray, xEnd)]] });
  }
  return paths;
}
