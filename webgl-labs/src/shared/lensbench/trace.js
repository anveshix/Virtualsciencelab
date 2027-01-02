/**
 * trace.js — sequential ray tracing through real surfaces, in the meridional plane. Pure: no DOM, no React, no clock, no Math.random.
 *
 * A system is a list of surfaces the light meets in order: spheres (refracting between two indices, or silvered) and flat faces. Each ray is
 * bent by Snell's law, vector form, at the true normal where it actually lands, or reflected at it; a ray that misses a surface or lands outside
 * its clear aperture is lost. Nothing here knows the lens formula, the mirror formula or the lensmaker's formula: the focal length of a lens, the
 * image of a mirror, spherical aberration, the lens that cannot form an image of a near object, and the stop that dims a picture are all what
 * the rays do. The tests (verify.mjs) check the tracer against those formulas, independently.
 *
 * Coordinates: cm; x along the bench (light starts moving towards +x), y up; the lens or mirror axis may be above or below the bench's by `vy`.
 * A ray is { px, py, dx, dy } with (dx, dy) a unit vector.
 */

const EPS = 1e-9;
export const N_RAYS = 49;                        // rays across the aperture for one object point

/** A spherical surface with its vertex at (vx, vy). R > 0: the centre of curvature is to the right of the vertex; R < 0: to the left. ap: clear semi-aperture. */
export const sphere = (vx, vy, R, ap, n1, n2) => ({ k: 'sphere', vx, vy, R, ap, n1, n2, mirror: false });
/** The same, silvered: the light is reflected (n1, n2 are not used). */
export const mirrorSurface = (vx, vy, R, ap) => ({ k: 'sphere', vx, vy, R, ap, n1: 1, n2: 1, mirror: true });
/** A flat face from (x0, y0) to (x1, y1) between n1 (the side the light comes from) and n2. */
export const face = (x0, y0, x1, y1, n1, n2) => ({ k: 'face', x0, y0, x1, y1, n1, n2, mirror: false });

function hitSphere(s, r) {
  const Ra = Math.abs(s.R); const cx = s.vx + s.R; const cy = s.vy;
  const ox = r.px - cx; const oy = r.py - cy;
  const b = ox * r.dx + oy * r.dy; const disc = b * b - (ox * ox + oy * oy - Ra * Ra);
  if (disc < 0) return null;
  const sq = Math.sqrt(disc); const half = (t) => { const x = r.px + t * r.dx; return s.R > 0 ? x <= cx + 1e-12 : x >= cx - 1e-12; };
  const t1 = -b - sq; const t2 = -b + sq;
  const t = t1 > EPS && half(t1) ? t1 : t2 > EPS && half(t2) ? t2 : null;
  if (t === null) return null;
  const x = r.px + t * r.dx; const y = r.py + t * r.dy;
  if (Math.abs(y - s.vy) > s.ap) return null;
  return { x, y, nx: (x - cx) / Ra, ny: (y - cy) / Ra };
}
function hitFace(s, r) {
  const ex = s.x1 - s.x0; const ey = s.y1 - s.y0; const len = Math.hypot(ex, ey);
  const den = r.dx * ey - r.dy * ex;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((s.x0 - r.px) * ey - (s.y0 - r.py) * ex) / den;
  const u = ((s.x0 - r.px) * r.dy - (s.y0 - r.py) * r.dx) / den;
  if (t <= EPS || u < 0 || u > 1) return null;
  return { x: r.px + t * r.dx, y: r.py + t * r.dy, nx: ey / len, ny: -ex / len };
}
export const hit = (s, r) => (s.k === 'sphere' ? hitSphere(s, r) : hitFace(s, r));

/** Reflect or refract the ray at the hit (Snell, vector form); null when the ray is totally reflected at a glass face (it is lost for a lens). */
function interact(s, r, h) {
  let { nx, ny } = h;
  if (r.dx * nx + r.dy * ny > 0) { nx = -nx; ny = -ny; }              // the normal that faces the incoming ray
  const ci = -(r.dx * nx + r.dy * ny);
  if (s.mirror) return { px: h.x, py: h.y, dx: r.dx + 2 * ci * nx, dy: r.dy + 2 * ci * ny };
  const eta = s.n1 / s.n2; const k = 1 - eta * eta * (1 - ci * ci);
  if (k < 0) return null;
  const a = eta * ci - Math.sqrt(k);
  return { px: h.x, py: h.y, dx: eta * r.dx + a * nx, dy: eta * r.dy + a * ny };
}

/** One ray through the list of surfaces: its path (the points it touched) and where it leaves (null if it was lost on the way). */
export function trace(seq, ray) {
  const pts = [[ray.px, ray.py]]; let r = ray;
  for (const s of seq) {
    const h = hit(s, r);
    if (!h) return { pts, ray: null, lost: s };
    const o = interact(s, r, h);
    pts.push([h.x, h.y]);
    if (!o) return { pts, ray: null, lost: s };
    r = o;
  }
  return { pts, ray: r, lost: null };
}

/** The ray from the point (ox, oy) aimed at the height y on the plane x. */
export function aim(ox, oy, x, y) {
  const dx = x - ox; const dy = y - oy; const n = Math.hypot(dx, dy);
  return { px: ox, py: oy, dx: dx / n, dy: dy / n };
}
/** A ray travelling at `angle` (rad above the axis) through the point (px, py): the light of a distant object. */
export const parallelRay = (px, py, angle) => ({ px, py, dx: Math.cos(angle), dy: Math.sin(angle) });

/* ── Elements ──────────────────────────────────────────────────────────────────────────────────────────────────────────── */

/**
 * A glass lens of two spherical faces. { x, y }: the middle of its thickness and the height of its axis; R1 > 0 and R2 < 0 for a double-convex lens;
 * t: thickness on the axis; ap: clear semi-aperture of the glass; stop: semi-aperture of a card mask held against the face towards the object.
 * `pass(+1)` is the list of surfaces for light travelling to the right, `pass(-1)` for light coming back through it.
 */
export function lens({ x, y = 0, R1, R2, n, t, ap, stop = ap }) {
  const v1 = x - t / 2; const v2 = x + t / 2;
  const front = (n1, n2, a) => sphere(v1, y, R1, a, n1, n2);
  const back = (n1, n2, a) => sphere(v2, y, R2, a, n1, n2);
  return {
    x, y, R1, R2, n, t, ap, stop,
    pass: (dir) => (dir > 0 ? [front(1, n, stop), back(n, 1, ap)] : [back(1, n, ap), front(n, 1, stop)]),
    /** The thin-lens focal length from the lensmaker's formula with the thickness term (the true paraxial value, used only by tests). */
    fParaxial: () => 1 / ((n - 1) * (1 / R1 - 1 / R2 + ((n - 1) * t) / (n * R1 * R2))),
  };
}

/* ── Bundles of rays and where they gather ────────────────────────────────────────────────────────────────────────── */

/**
 * The rays from the point (ox, oy) through the first surface's clear opening (a ring-weighted fan of rays across its height), traced through `seq`;
 * `reach` is the x of the plane they are aimed across, `h0` the height of that opening's centre and `semi` its half-height. Rays that are lost are
 * dropped. Each survivor carries the weight of the ring it stands for.
 */
export function bundle(seq, O, reach, h0, semi, n = N_RAYS) {
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const h = -semi + (2 * semi * (i + 0.5)) / n;
    const t = trace(seq, aim(O.x, O.y, reach, h0 + h));
    if (t.ray) out.push({ ray: t.ray, w: Math.abs(h), h, pts: t.pts });
  }
  return out;
}
/**
 * Like `bundle`, for a distant object: parallel rays at `angle` (rad; positive: the source is above the axis, so the light travels downward) aimed across the
 * first opening, which is at the plane x = reach, centred on h0, half-height semi.
 */
export function bundleParallel(seq, angle, reach, h0, semi, n = N_RAYS) {
  const out = []; const dx = Math.cos(angle); const dy = -Math.sin(angle); const x0 = reach - 40;
  for (let i = 0; i < n; i += 1) {
    const h = -semi + (2 * semi * (i + 0.5)) / n;
    const py = h0 + h - ((reach - x0) * dy) / dx;
    const t = trace(seq, { px: x0, py, dx, dy });
    if (t.ray) out.push({ ray: t.ray, w: Math.abs(h), h, pts: t.pts });
  }
  return out;
}
/** Height at which a ray meets the plane x = xs (followed backwards if need be). */
export const at = (r, xs) => r.py + ((xs - r.px) * r.dy) / r.dx;

/** The light of the bundle on the plane x = xs: its centre of gravity and how far it spreads (RMS radius), by ring area. */
export function spotAt(rays, xs) {
  let sw = 0; let sy = 0;
  for (const q of rays) { sw += q.w; sy += q.w * at(q.ray, xs); }
  if (!sw) return null;
  const yc = sy / sw; let v = 0;
  for (const q of rays) v += q.w * (at(q.ray, xs) - yc) ** 2;
  return { y: yc, rho: Math.sqrt(v / sw), n: rays.length };
}

function minimise(f, a, b, tol = 1e-6) {
  const g = (Math.sqrt(5) - 1) / 2; let c = b - g * (b - a); let d = a + g * (b - a); let fc = f(c); let fd = f(d);
  for (let i = 0; i < 80 && b - a > tol; i += 1) {
    if (fc < fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); }
  }
  return (a + b) / 2;
}
/**
 * The plane in [lo, hi] where the bundle is gathered most tightly (least RMS): a coarse scan to find the valley, then a golden-section search in it.
 * `edge` is true if the valley is at the end of the window, i.e. the light does not come to a focus there (it only spreads or only closes in).
 */
export function bestPlane(rays, lo, hi, steps = 64) {
  if (rays.length < 3) return null;
  const rho = (xs) => spotAt(rays, xs).rho;
  let bi = 0; let bv = Infinity;
  for (let i = 0; i <= steps; i += 1) { const v = rho(lo + ((hi - lo) * i) / steps); if (v < bv) { bv = v; bi = i; } }
  const w = (hi - lo) / steps; const a = Math.max(lo, lo + (bi - 1) * w); const b = Math.min(hi, lo + (bi + 1) * w);
  const x = minimise(rho, a, b); const s = spotAt(rays, x);
  return { x, y: s.y, rho: s.rho, edge: bi === 0 || bi === steps };
}
/** The steepest slope (|dy/dx|) among the surviving rays: the half-angle of the cone of light, which sets where the eye can see an image in the air. */
export const coneSlope = (rays) => {
  let lo = Infinity; let hi = -Infinity;
  for (const q of rays) { const m = q.ray.dy / q.ray.dx; if (m < lo) lo = m; if (m > hi) hi = m; }
  return rays.length ? (hi - lo) / 2 : 0;           // half the spread of the slopes: a lens off the axis tilts the whole cone, it does not widen it
};

/* ── The eye ──────────────────────────────────────────────────────────────────────────────────────────────────────────── */

/**
 * The parallax test between two points on the bench axis, seen from an eye `D` away on the side given by `eyeX`, whose head is moved by `e` cm
 * sideways. Returns how far the first point (the pin) seems to be displaced sideways against the second (the image), in cm in the plane of the image.
 * The two points are on the axis, so only their distances from the eye matter: shift = e (xp − xi) / (xp − xe).
 */
export function apparentShift(xp, xi, xe, e) { return (e * (xp - xi)) / (xp - xe); }
