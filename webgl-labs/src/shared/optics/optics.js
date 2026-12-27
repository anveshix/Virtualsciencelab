/**
 * optics.js — geometric optics on an optical bench, solved by tracing rays through the actual surfaces. Pure: no DOM, no React,
 * no clock, no Math.random.
 *
 * Distances are in cm. x runs along the bench (the scale reads upwards to the right), y is height above the lamp's axis. Rays are traced in
 * the meridional plane, each one through a chosen point of the mirror's aperture: the law of reflection is applied at the true normal of the
 * true sphere, so spherical aberration, the depth of focus, the way the sharpest picture shifts when the aperture is opened, and the
 * disappearance of an image from the eye of an observer outside the reflected beam all come out of the geometry. The mirror formula
 * 1/v + 1/u = 1/f is NOT used to place the image: it is what the student is to find from the readings, and what this file's tests
 * check the tracer against.
 *
 * What an uncorrected bench does to a reading (index errors), how the eye reads a scale, and how well the eye judges a blur or a parallax
 * are here too, because they set the scatter of what the student records.
 */

export const BENCH = 100;                  // length of the optical bench (cm)
export const READ_STEP = 0.05;             // a scale of 1 mm divisions is read to half a division
export const READ_SIGMA = 0.03;            // cm: the scatter of one reading of an index mark
export const NEEDLE = 20;                  // the knitting needle for the index correction: 20.0 cm
export const TOUCH_SIGMA = 0.03;           // cm: how closely the needle's ends are made to touch
export const CARD = { w: 9, h: 6 };        // the white screen (cm)
export const OBJ_H = 2;                    // the lit cross-wire figure is 2 cm tall
export const N_RAYS = 49;                  // rays across the aperture per object point
export const EYE_DIST = 25;                // cm from the pin to the eye: the least distance of distinct vision
export const HEAD = 1.5;                   // cm: how far the head is moved sideways for the parallax test
export const EYE_SIGMA = 0.025;            // cm: the finest blur the eye notices on the card
export const PIN_SEEN = 0.012;             // cm: the smallest sideways shift of the pin against the image the eye can tell
export const V_REF = 30;                   // cm: the image is brightest in the sense of the picture at this distance with the full aperture
export const WINDOW_ANGLE = 0.12;          // rad: the distant window used for the rough focal length

/** The mirrors on the shelf. R is the true radius of curvature (cm); the student is not told it. */
export const MIRRORS = {
  A: { id: 'A', label: 'Mirror A', R: 30.2 },
  B: { id: 'B', label: 'Mirror B', R: 19.7 },
  C: { id: 'C', label: 'Mirror C', R: 40.6 },
};
/** Cardboard masks over the mirror: semi-aperture in cm. */
export const AP_FULL = 3.5;
export const APERTURES = {
  small: { id: 'small', semi: 1.0, label: '2 cm' },
  medium: { id: 'medium', semi: 2.0, label: '4 cm' },
  full: { id: 'full', semi: AP_FULL, label: '7 cm (the whole mirror)' },
};

/** The picture the lamp throws: a gauze with a cross-wire and a mark that is not symmetrical, as segments [x1, y1, x2, y2, width] in cm about the cross. */
export const ART = (() => {
  const s = [];
  for (let k = -2; k <= 2; k += 1) { s.push([-1, k * 0.5, 1, k * 0.5, 0.025]); s.push([k * 0.5, -1, k * 0.5, 1, 0.025]); }
  s.push([-1, 0, 1, 0, 0.07]); s.push([0, -1, 0, 1, 0.07]);                        // the cross-wire
  s.push([-1, 1, -0.4, 1, 0.07]); s.push([-1, 1, -1, 0.4, 0.07]);                  // a corner bracket on the upper left: which way up is it?
  return s;
})();
/** The distant window: a frame and two cross-bars, as segments in radians about its centre. */
export const WINDOW_ART = [
  [-0.06, -0.045, 0.06, -0.045, 0.004], [-0.06, 0.045, 0.06, 0.045, 0.004], [-0.06, -0.045, -0.06, 0.045, 0.004], [0.06, -0.045, 0.06, 0.045, 0.004],
  [0, -0.045, 0, 0.045, 0.003], [-0.06, 0, 0.06, 0, 0.003], [-0.06, 0.045, -0.03, 0.045, 0.01], [-0.06, 0.045, -0.06, 0.02, 0.01],
];

export const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
export const sd = (a) => (a.length < 2 ? 0 : Math.sqrt(a.reduce((x, y) => x + (y - mean(a)) ** 2, 0) / (a.length - 1)));

/** erf, to 1.5e-7 (Abramowitz & Stegun 7.1.26). */
export function erf(x) {
  const sgn = Math.sign(x); const a = Math.abs(x); const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return sgn * y;
}
/** How much of a line's darkness survives a blur: a line w wide, blurred by a Gaussian of s, keeps erf(w / (2√2 s)) of its contrast. */
export const contrast = (w, s) => (s <= 1e-9 ? 1 : erf(w / (2 * Math.SQRT2 * s)));

/* ── The mirror and its rays ──────────────────────────────────────────────────────────────────────────────────────────── */

/** Where the sphere's surface lies, as an offset along x from the pole, at height h above the axis (R > 0: concave, centre in front). */
export const sag = (R, h) => R - Math.sign(R) * Math.sqrt(R * R - h * h);

/**
 * One ray, from the point O (or from a distant object, O = { angle }) through the mirror's aperture at height h, reflected at the true
 * normal. Returns the point of incidence and the unit directions before and after.
 */
export function reflect(m, O, h) {
  const px = m.xv + sag(m.R, h); const py = m.ym + h;
  let dx; let dy;
  if (O.angle !== undefined) { dx = -Math.cos(O.angle); dy = -Math.sin(O.angle); } else {
    dx = px - O.x; dy = py - O.y; const n = Math.hypot(dx, dy); dx /= n; dy /= n;
  }
  const nx = (m.xv + m.R - px) / Math.abs(m.R); const ny = (m.ym - py) / Math.abs(m.R);   // unit normal: towards the centre of curvature
  const dn = dx * nx + dy * ny;
  return { px, py, dx, dy, rx: dx - 2 * dn * nx, ry: dy - 2 * dn * ny };
}
/** Height above the lamp's axis at which a reflected ray meets the vertical plane x = xs (the line is followed backwards if xs is behind the mirror). */
export const landing = (r, xs) => r.py + ((xs - r.px) * r.ry) / r.rx;

/** The light of one object point on the plane x = xs: where its centre of gravity is and how far the light spreads, RMS, weighted by the area of the ring each ray stands for. */
export function spot(m, O, xs, n = N_RAYS) {
  let sw = 0; let sy = 0; const ys = []; const ws = [];
  for (let i = 0; i < n; i += 1) {
    const h = -m.ap + (2 * m.ap * (i + 0.5)) / n;
    const y = landing(reflect(m, O, h), xs); const w = Math.abs(h);
    ys.push(y); ws.push(w); sw += w; sy += w * y;
  }
  const yc = sy / sw; let v = 0;
  for (let i = 0; i < n; i += 1) v += ws[i] * (ys[i] - yc) ** 2;
  return { y: yc, rho: Math.sqrt(v / sw) };
}

/** Golden-section minimum of f on [a, b]. */
function minimise(f, a, b, tol = 1e-6) {
  const g = (Math.sqrt(5) - 1) / 2; let c = b - g * (b - a); let d = a + g * (b - a); let fc = f(c); let fd = f(d);
  for (let i = 0; i < 80 && b - a > tol; i += 1) {
    if (fc < fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); }
  }
  return (a + b) / 2;
}
/**
 * The plane where the light of a point is most tightly gathered (least RMS spread): the real image, as the eye finds it. Null if the mirror
 * makes none (object inside the focus: the reflected light spreads). The search starts from the paraxial place only to know where to look.
 */
export function bestFocus(m, O) {
  const f = m.R / 2;
  if (!(f > 0)) return null;
  let v0;
  if (O.angle !== undefined) v0 = f; else {
    const u = O.x - m.xv; if (u <= f * 1.0005) return null;
    v0 = (u * f) / (u - f);
  }
  const w = 1 + 0.2 * v0; const lo = Math.max(0.3, v0 - w);
  const x = minimise((xs) => spot(m, O, xs).rho, m.xv + lo, m.xv + v0 + w);
  return { x, v: x - m.xv, rho: spot(m, O, x).rho };
}

/* ── What is seen on the bench ───────────────────────────────────────────────────────────────────────────────────────── */

/**
 * Everything the bench shows, from the true positions. g = { m: { xv, ym, R, ap }, obj: { x, y, distant }, scr: { x, y } }.
 *  focus   where the light is most tightly gathered (null if no real image)
 *  spot    the blur on the plane of the screen: rho (RMS radius, cm), y (height of its centre)
 *  sigma   the Gaussian blur of a line as seen on the card, per axis (the ray spread and the eye's own limit)
 *  scale   the size of the picture on that plane per unit of the object: cm per cm for the lamp (−v/u), cm per radian for the window
 *  bright  how bright the image is compared with the full mirror at V_REF
 */
export function view(g) {
  const O = g.obj.distant ? { angle: 0 } : { x: g.obj.x, y: g.obj.y };
  const f = g.m.R / 2; const u = g.obj.distant ? Infinity : g.obj.x - g.m.xv;
  const focus = bestFocus(g.m, O);
  const sp = spot(g.m, O, g.scr.x);
  const vs = g.scr.x - g.m.xv;
  const chief = reflect(g.m, g.obj.distant ? { angle: 0.01 } : { x: g.obj.x, y: g.obj.y + 0.1 }, 0);
  const chief0 = reflect(g.m, g.obj.distant ? { angle: 0 } : { x: g.obj.x, y: g.obj.y }, 0);
  const scale = g.obj.distant ? (landing(chief, g.scr.x) - landing(chief0, g.scr.x)) / 0.01 : (landing(chief, g.scr.x) - landing(chief0, g.scr.x)) / 0.1;
  const sigma = Math.hypot(sp.rho / Math.SQRT2, EYE_SIGMA);
  const vb = focus ? focus.v : Math.max(vs, 1);
  const bright = (g.m.ap / AP_FULL) ** 2 * (V_REF / Math.max(vb, 1)) ** 2;
  return { real: Boolean(focus), f, u, vs, focus, spot: sp, sigma, scale, bright, yImage: sp.y, off: sp.y - g.scr.y };
}

/**
 * The parallax test between the tip of a pin and the real image in the air. The eye is EYE_DIST behind the pin and is moved by `e` cm
 * sideways. Returns the apparent sideways shift of the pin against the image for each head position, and whether the eye is inside the beam
 * of reflected light at all (a real image is seen only from within the cone that comes from the mirror).
 */
export function parallax(g, e = HEAD) {
  const O = g.obj.distant ? { angle: 0 } : { x: g.obj.x, y: g.obj.y };
  const focus = bestFocus(g.m, O);
  if (!focus) return { real: false, shifts: [0, 0], seen: [false, false] };
  const xe = g.scr.x + EYE_DIST; const D = xe - focus.x;
  const shift = (h) => -h * (g.scr.x - focus.x) / D;
  const cone = (D * g.m.ap) / focus.v;
  return { real: true, shifts: [shift(-e), shift(e)], seen: [e <= cone, e <= cone], cone, D, focus };
}

/* ── Reading, noise, errors of the bench ─────────────────────────────────────────────────────────────────────────────── */

const gauss = (rng) => { let a = 0; while (a === 0) a = rng(); return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * rng()); };
export const round = (x, step) => Math.round(x / step) * step;
/** A scale reading, as the student would note it: to half a division, with the scatter of one look. */
export const readScale = (x, rng) => Number(round(x + READ_SIGMA * gauss(rng), READ_STEP).toFixed(2));

const sign = (rng) => (rng() < 0.5 ? -1 : 1);
/** This bench's index errors: the plane the light is really in is not exactly under the mark on each upright, and the uprights are not all at one height. */
export function makeBench(rng) {
  const idx = () => Number((sign(rng) * (0.2 + 0.4 * rng())).toFixed(2));
  let d = { obj: idx(), mir: idx(), scr: idx() };
  for (let k = 0; k < 40 && (Math.abs(d.obj - d.mir) < 0.5 || Math.abs(d.scr - d.mir) < 0.5); k += 1) d = { obj: idx(), mir: idx(), scr: idx() };   // worn enough that the correction matters: 5 mm or more
  return { d, mirrorY: Number((sign(rng) * (0.35 + 0.45 * rng())).toFixed(2)), screenY: Number((sign(rng) * (0.25 + 0.4 * rng())).toFixed(2)) };
}

/* ── The light paths, for drawing ────────────────────────────────────────────────────────────────────────────────────── */

/**
 * The rays of the lamp's centre through the rim and the pole of the mirror, and the chief ray of the top of the figure, as polylines [[x, y], …]
 * in bench coordinates. `kind` is 'in' (lamp to mirror), 'out' (mirror onwards, past the screen) or 'virtual' (an outgoing ray traced backwards behind
 * the mirror, dotted, where the light seems to come from). For a distant object the incoming rays start 40 cm in front of the mirror.
 */
export function raysOf(g, reach = 8) {
  const distant = g.obj.distant;
  const O = distant ? { angle: 0 } : { x: g.obj.x, y: g.obj.y };
  const xEnd = Math.min(BENCH + 6, Math.max(g.scr.x, g.m.xv + 10) + reach);
  const paths = [];
  const clip = (a, b) => {                                   // keep a ray from running off the bench's height
    const lim = 16; const dy = b[1] - a[1];
    if (Math.abs(dy) <= lim) return b;
    const k = lim / Math.abs(dy); return [a[0] + (b[0] - a[0]) * k, a[1] + dy * k];
  };
  const one = (O1, h, kind) => {
    const r = reflect(g.m, O1, h);
    const from = O1.angle !== undefined ? [r.px + 40, r.py + 40 * Math.tan(O1.angle)] : [O1.x, O1.y];
    paths.push({ kind: 'in', tag: kind, pts: [from, [r.px, r.py]] });
    const end = clip([r.px, r.py], [xEnd, landing(r, xEnd)]);
    paths.push({ kind: 'out', tag: kind, pts: [[r.px, r.py], end] });
    if (!distant) {
      const f = g.m.R / 2; const u = O1.x - g.m.xv;
      if (u < f) {
        const xb = g.m.xv - Math.min(80, (u * f) / (f - u) * 1.15);
        paths.push({ kind: 'virtual', tag: kind, pts: [[r.px, r.py], clip([r.px, r.py], [xb, landing(r, xb)])] });
      }
    }
  };
  for (const h of [g.m.ap, 0, -g.m.ap]) one(O, h, 'axis');
  if (!distant) one({ x: g.obj.x, y: g.obj.y + OBJ_H / 2 }, 0, 'top');
  return paths;
}
