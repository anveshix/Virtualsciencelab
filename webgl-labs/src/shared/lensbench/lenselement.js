/**
 * The convex lens as the optical element of the bench (see ../optics/createOpticalBench.js for what an element is): two spherical faces of glass in a
 * holder with a cardboard mask, the lamp or a distant window on its left, the card or the image pin on its right. What the card shows, where the real
 * image is, how far off the pin is — all of it is the rays through the glass (trace.js). Nothing here has the lens formula in it.
 */
import { lens, bundle, bundleParallel, bestPlane, spotAt, coneSlope, aim, trace, at } from './trace.js';
import { parallaxOf } from './auxlens.js';
import { EYE_SIGMA, V_REF, OBJ_H, HEAD, NEEDLE } from '../optics/optics.js';

/** The lenses on the shelf: double convex, in crown glass; the true focal length (the lensmaker's, with the thickness term) is the student's to find. */
const GLASS = (id, R, t, ap) => ({ id, label: `Lens ${id}`, R1: R, R2: -R, n: 1.52, t, ap, f: lens({ x: 0, R1: R, R2: -R, n: 1.52, t, ap }).fParaxial() });
export const LENSES = { A: GLASS('A', 15.2, 0.55, 2.5), B: GLASS('B', 10.4, 0.6, 2.2), C: GLASS('C', 20.0, 0.45, 2.5) };
/** Cardboard masks held against the lens: semi-aperture in cm; 'full' is the whole lens (semi = null: the lens's own). */
export const APERTURES = { small: { id: 'small', semi: 1.0, label: '2 cm' }, medium: { id: 'medium', semi: 1.8, label: '3.6 cm' }, full: { id: 'full', semi: null, label: 'the whole lens' } };
const AP_REF = 2.5;                                  // cm: the brightest picture is the whole of a 5 cm lens
const X_FAR = 170;                                   // cm behind the lens: farther than this the light has not come to a focus on any bench
const MIN_OBJ = 5; const MIN_SCR = 3; const LOW = 8;               // the lamp and the screen cannot be pushed into the lens's upright

const sign = (rng) => (rng() < 0.5 ? -1 : 1);
/** This bench's index errors: the plane the light is really in is not exactly under the mark on each upright, and the heights are not all alike. */
function makeBench(rng) {
  const idx = () => Number((sign(rng) * (0.2 + 0.4 * rng())).toFixed(2));
  let d = { obj: idx(), lens: idx(), scr: idx() };
  for (let k = 0; k < 40 && (Math.abs(d.obj - d.lens) < 0.5 || Math.abs(d.scr - d.lens) < 0.5); k += 1) d = { obj: idx(), lens: idx(), scr: idx() };       // worn enough that the correction matters
  return { d, elY: Number((sign(rng) * (0.35 + 0.45 * rng())).toFixed(2)), screenY: Number((sign(rng) * (0.25 + 0.4 * rng())).toFixed(2)) };
}

const system = (p) => lens({ x: p.x + p.dEl, y: p.y, R1: p.item.R1, R2: p.item.R2, n: p.item.n, t: p.item.t, ap: p.item.ap, stop: Math.min(p.semi ?? p.item.ap, p.item.ap) });
const geom = (p) => ({ L: system(p), obj: { x: p.objectX + p.dObj, y: 0, distant: p.distant }, scr: { x: p.screenX + p.dScr, y: p.screenY } });

/** The light of the object (or of a point `dy` cm above it; for the window, `dy` radians above the axis) through the glass. */
function light(g, dy = 0) {
  const seq = g.L.pass(1); const reach = g.L.x - g.L.t / 2;
  return g.obj.distant ? bundleParallel(seq, dy, reach, g.L.y, g.L.stop) : bundle(seq, { x: g.obj.x, y: g.obj.y + dy }, reach, g.L.y, g.L.stop);
}
const focusOf = (g, b) => {
  const bp = b.length >= 5 ? bestPlane(b, g.L.x + 0.6, g.L.x + X_FAR) : null;
  return bp && !bp.edge ? { x: bp.x, v: bp.x - g.L.x, y: bp.y, rho: bp.rho } : null;
};

/**
 * Everything the bench shows, from the true positions. g = { L, obj: { x, y, distant }, scr: { x, y } }.
 *  focus   where the light is most tightly gathered (null if the lens makes no real image of the object, or none on the bench)
 *  spot    the blur on the plane of the screen: rho (RMS radius, cm), y (height of its centre)
 *  sigma   the Gaussian blur of a line as seen on the card (the ray spread and the eye's own limit)
 *  sigmaBest   the same at the best plane: how sharp the picture can be made at all, with this opening
 *  scale   the size of the picture on that plane per unit of the object: cm per cm for the lamp (−v/u), cm per radian for the window
 *  bright  how bright the image is compared with the whole lens at V_REF
 */
export function view(g) {
  const b0 = light(g); const f = g.L.fParaxial();
  const u = g.obj.distant ? Infinity : g.L.x - g.obj.x; const vs = g.scr.x - g.L.x;
  const focus = focusOf(g, b0);
  const sp = b0.length ? spotAt(b0, g.scr.x) : { y: 0, rho: 12 };
  const step = g.obj.distant ? 0.01 : 0.1; const b1 = light(g, step);
  const scale = b0.length && b1.length ? (spotAt(b1, g.scr.x).y - sp.y) / step : 0;
  const sigma = Math.hypot(sp.rho / Math.SQRT2, EYE_SIGMA);
  const vb = focus ? focus.v : Math.max(vs, 1);
  const bright = (g.L.stop / AP_REF) ** 2 * (V_REF / Math.max(vb, 1)) ** 2;
  const sigmaBest = focus ? Math.hypot(focus.rho / Math.SQRT2, EYE_SIGMA) : null;               // as sharp as this lens makes it at this distance, at its best plane
  return { real: Boolean(focus), f, u, vs, focus, spot: sp, sigma, sigmaBest, scale, bright, yImage: sp.y, off: sp.y - g.scr.y };
}

/** The parallax test between the tip of a pin on the screen upright and the real image in the air (the eye behind the pin, the head moved sideways). */
export function parallax(g, e = HEAD) {
  const b0 = light(g); const focus = focusOf(g, b0);
  if (!focus) return { real: false, shifts: [0, 0], seen: [false, false], e: 0 };
  return parallaxOf({ real: true, x: focus.x, y: focus.y, cone: coneSlope(b0) }, g.scr.x, g.scr.y, +1, e);
}

/** Rays of the lamp's centre through the rim and the middle of the lens, and the chief ray of the top of the figure, as polylines in bench coordinates. */
export function raysOf(g, reach = 8) {
  const L = g.L; const seq = L.pass(1); const paths = []; const front = L.x - L.t / 2;
  const xEnd = Math.min(106, Math.max(g.scr.x, L.x + 10) + reach);
  const clip = (a, b) => { const lim = 16; const dy = b[1] - a[1]; if (Math.abs(dy) <= lim) return b; const k = lim / Math.abs(dy); return [a[0] + (b[0] - a[0]) * k, a[1] + dy * k]; };
  const one = (ray0, tag) => {
    const t = trace(seq, ray0); if (!t.ray) return;
    const a = t.pts.at(-1);
    paths.push({ kind: 'in', tag, pts: t.pts });
    paths.push({ kind: 'out', tag, pts: [a, clip(a, [xEnd, at(t.ray, xEnd)])] });
    if (!g.obj.distant && L.x - g.obj.x < L.fParaxial()) paths.push({ kind: 'virtual', tag, pts: [a, clip(a, [L.x - 60, at(t.ray, L.x - 60)])] });     // a lamp inside the focus: where the light seems to come from
  };
  const hs = [0.85 * L.stop, 0, -0.85 * L.stop];
  for (const h of hs) one(g.obj.distant ? { px: front - 40, py: L.y + h, dx: 1, dy: 0 } : aim(g.obj.x, g.obj.y, front, L.y + h), 'axis');
  if (!g.obj.distant) one(aim(g.obj.x, g.obj.y + OBJ_H / 2, front, L.y), 'top');
  return paths;
}

export const LENS_ELEMENT = {
  key: 'lens', name: 'lens', Name: 'Lens', pole: 'the middle of the lens', dKey: 'lens',
  items: LENSES, defaultItem: 'A', apertures: APERTURES,
  semi: (item, ap) => APERTURES[ap].semi ?? item.ap,
  side: { obj: -1, scr: 1 },                                          // the lamp is on the lens's left, the screen on its right
  initial: { x: 50, objectX: 14, screenX: 88 },
  trueF: (item) => item.f, reportsR: false,
  makeBench, geom, view, parallax, raysOf,
  range: (which, p) => {
    const r = { x: [p.distant ? LOW : Math.max(LOW, p.objectX + MIN_OBJ), p.screenX - MIN_SCR], objectX: [3, p.x - MIN_OBJ], screenX: [p.x + MIN_SCR, 99] }[which];
    if (which === 'x' && p.needle === 'u') r[0] = Math.max(r[0], 3 + NEEDLE + 1);               // the lamp rides 20 cm behind the lens: not off the end of the rail
    if (which === 'x' && p.needle === 'v') r[1] = Math.min(r[1], 99 - NEEDLE - 1);
    return r;
  },
  abut: (which) => ({ x: ['the lamp upright', 'the screen upright'], objectX: ['the end of the rail', 'the lens upright'], screenX: ['the lens upright', 'the end of the rail'] })[which],
  clearance: (q) => (q.objectX > q.x - MIN_OBJ ? { objectX: Math.max(3, q.x - MIN_OBJ) } : {}),            // a lamp that is put away is pushed along, never through the lens
};
