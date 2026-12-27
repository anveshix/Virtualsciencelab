/**
 * verify.mjs — the lens-bench tracer against the formulas it must reproduce, and the auxiliary-lens experiment against the theory of it.
 *
 * trace.js and auxlens.js contain no lens formula, no mirror formula and no lensmaker's formula. Here each of them is checked against the
 * textbook value, computed independently, to the accuracy the rays can give:
 *   thick-lens focal and conjugate distances from the surfaces' radii · spherical aberration ∝ h² · the virtual image of a convex mirror ·
 *   Snell's law through a flat slab · the image coming back on the pin when the mirror's centre of curvature is at the lens's image ·
 *   how far the returned image moves when the mirror is moved · the parallax of a pin · the bench's own errors.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { lens, mirrorSurface, face, trace, aim, parallelRay, bundle, spotAt, bestPlane, at, coneSlope, apparentShift } from './trace.js';
import { LENS, STOPS, MIRRORS, MIRROR_AP, geometry, lensOnly, returned, parallaxOf, touching, view, raysOf, makeBench } from './auxlens.js';
import { mulberry32 } from '../numerics.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const L0 = (x = 24, stop = LENS.ap, y = 0) => lens({ x, y, ...LENS, stop });

/* 1 ─ the focal length of a lens comes out of its two surfaces, as the thick-lens formula says */
{
  const L = L0(24, 0.4);
  const f = L.fParaxial(); const { R1, n, t } = LENS;
  const fb = f * (1 - ((n - 1) * t) / (n * R1));                              // back focal distance, from the second vertex
  const tr = trace(L.pass(1), { px: 0, py: 0.01, dx: 1, dy: 0 });
  const r = tr.ray; const xc = r.px + (-r.py * r.dx) / r.dy;
  near(xc - (24 + t / 2), fb, 5e-4, 'a ray 0.1 mm off the axis crosses it at the back focal distance of the thick lens');
  near(f, 14.7064, 1e-3, 'the lensmaker\'s focal length of this lens');
  ok.push(`a ray 0.1 mm from the axis through two spherical faces (R = 15.2 cm, n = 1.52, 5.5 mm thick) crosses the axis ${(xc - (24 + t / 2)).toFixed(4)} cm behind the lens — the thick-lens formula says ${fb.toFixed(4)} (f = ${f.toFixed(3)})`);
}

/* 2 ─ conjugates: the object and image distances of the thick lens, from its principal planes */
{
  const { R1, R2, n, t } = LENS; const L = L0(24, 0.05); const f = L.fParaxial();
  const h1 = (-f * (n - 1) * t) / (n * R2); const h2 = (-f * (n - 1) * t) / (n * R1);          // principal planes: from vertex 1, from vertex 2
  const xH = 24 - t / 2 + h1; const xH2 = 24 + t / 2 + h2;
  const errs = [];
  for (const u of [18, 21, 30, 45]) {
    const O = { x: xH - u, y: 0 };
    const b = bundle(L.pass(1), O, 24 - t / 2, 0, 0.05);
    const x = bestPlane(b, 24 + 3, 24 + 200).x;
    const want = xH2 + 1 / (1 / f - 1 / u);
    near(x, want, 4e-3 * Math.max(1, want / 50), `image of an object ${u} cm from the front principal plane`);
    errs.push(Math.abs(x - want));
  }
  ok.push(`the real image of a pin 18, 21, 30 and 45 cm away lands where 1/u + 1/v = 1/f puts it, from the principal planes of the glass (largest miss ${Math.max(...errs).toExponential(1)} cm)`);
}

/* 3 ─ spherical aberration: marginal rays cross nearer, as h² */
{
  const L = L0(24, 2.5); const cross = (h) => { const r = trace(L.pass(1), { px: 0, py: h, dx: 1, dy: 0 }).ray; return r.px + (-r.py * r.dx) / r.dy; };
  const f0 = cross(0.01); const lsa = (h) => f0 - cross(h);
  assert.ok(lsa(2.5) > lsa(2) && lsa(2) > lsa(1) && lsa(1) > 0, 'the nearer the rim, the shorter the focus');
  near(lsa(2) / lsa(1), 4, 0.3, 'longitudinal aberration goes as h² (rim at 2 cm against 1 cm)');
  const v = (stop) => { const LL = L0(24, stop); return bestPlane(bundle(LL.pass(1), { x: 3, y: 0 }, 24 - LENS.t / 2, 0, stop), 27, 190); };
  const [s, m, f] = [v(1.0), v(2.0), v(2.5)];
  assert.ok(s.x > m.x && m.x > f.x, 'stopping the lens down moves the sharpest image back towards the paraxial place');
  assert.ok(s.rho < m.rho && m.rho < f.rho, 'and sharpens it');
  ok.push(`spherical aberration: parallel rays at 1, 2 and 2.5 cm from the axis fall short of the focus by ${lsa(1).toFixed(3)}, ${lsa(2).toFixed(3)}, ${lsa(2.5).toFixed(3)} cm (∝ h²); the pin's sharpest image sits at ${(s.x - 24).toFixed(2)}, ${(m.x - 24).toFixed(2)}, ${(f.x - 24).toFixed(2)} cm from the lens with the 2, 4, 5 cm opening and its spread falls ${(f.rho / s.rho).toFixed(0)}-fold the other way`);
}

/* 4 ─ a flat slab obeys Snell's law */
{
  const n = 1.5; const T = 3; const th = 0.5;
  const seq = [face(10, -20, 10, 20, 1, n), face(10 + T, -20, 10 + T, 20, n, 1)];
  const r = trace(seq, { px: 0, py: 0, dx: Math.cos(th), dy: Math.sin(th) }).ray;
  near(Math.atan2(r.dy, r.dx), th, 1e-12, 'a ray leaves a plane-parallel slab parallel to the way it came');
  const thT = Math.asin(Math.sin(th) / n); const shift = (T * Math.sin(th - thT)) / Math.cos(thT);
  const yOut = at(r, 10 + T); const free = at({ px: 0, py: 0, dx: Math.cos(th), dy: Math.sin(th) }, 10 + T);
  near(Math.abs(free - yOut) * Math.cos(th), shift, 1e-9, 'and is shifted sideways by T sin(θ − θ′)/cos θ′');
  ok.push('Snell\'s law at a flat slab: the ray leaves parallel to the way it came, displaced by T sin(θ − θ′)/cos θ′ to 1e-9 cm');
}

/* 5 ─ a convex mirror: only a virtual, diminished, upright image, where the mirror formula says */
{
  const R = 30; const xv = 0; const f = R / 2; const u = 40;
  const seq = [mirrorSurface(xv, 0, R, 0.3)];
  const b = bundle(seq, { x: -u, y: 0 }, xv, 0, 0.25);
  const bp = bestPlane(b, xv + 1, xv + 60);
  near(bp.x - xv, (u * f) / (u + f), 0.02, 'the virtual image behind a convex mirror');
  const chief = trace(seq, aim(-u, 0.5, xv, 0)).ray;
  const yImage = at(chief, bp.x);
  near(yImage / 0.5, f / (u + f), 5e-3, 'is diminished by f/(u + f)');
  const lead = trace(seq, aim(-u, 0, xv, 0.25)).ray;
  assert.ok(lead.dx < 0, 'the light is turned back');
  ok.push(`a convex mirror (R = 30 cm), object 40 cm away: the reflected rays seem to come from a point ${(bp.x - xv).toFixed(3)} cm behind it (uf/(u + f) = ${((u * f) / (u + f)).toFixed(3)}), diminished to ${(yImage / 0.5).toFixed(3)} of the object (f/(u + f) = ${(f / (u + f)).toFixed(3)}): virtual, upright, small`);
}

/* 6 ─ the auxiliary-lens experiment: put the mirror's centre of curvature at the lens's image and the pin's image comes back on the pin */
{
  const sc = (id, stop, xO = 3, xL = 24) => ({ pinOX: xO, lensX: xL, mirrorX: 40, pinIX: 80, mirrorId: id, stop, mirrorOn: true, d: { O: 0, L: 0, M: 0, I: 0 }, lensY: 0, mirrorY: 0, pinY: 0 });
  /** Move the mirror until the returned image falls on the pin: the root of (returned image − pin O). */
  const coincide = (s, lo, hi) => {
    const miss = (x) => { const g = geometry({ ...s, mirrorX: x }); const rv = returned(g); return rv && rv.real ? rv.x - g.O.x : NaN; };
    let a = lo; let b = hi; let fa = miss(a);
    for (let i = 0; i < 60; i += 1) { const m = (a + b) / 2; const fm = miss(m); if (Math.sign(fm) === Math.sign(fa)) { a = m; fa = fm; } else b = m; }
    return (a + b) / 2;
  };
  const rows = [];
  for (const id of ['A', 'B', 'C']) for (const stop of ['small', 'medium', 'full']) {
    const s = sc(id, stop, 3, 24); const g = geometry({ ...s, mirrorOn: false }); const lv = lensOnly(g);
    const R = MIRRORS[id].R; const x0 = lv.x - R;
    const xm = coincide(s, x0 - 3, x0 + 3);
    near(lv.x - xm, R, 0.12, `mirror ${id}, ${stop} stop: the pole is R from the lens's image when the image comes back on the pin`);
    const g0 = geometry({ ...s, mirrorX: x0 }); const rv = returned(g0);
    near(rv.x - g0.O.x, 0, 0.12, `mirror ${id}, ${stop} stop: with C at the image, the pin's image is back on the pin`);
    rows.push(`${id}/${stop}: R ${(lv.x - xm).toFixed(2)} (${R})`);
  }
  ok.push(`the auxiliary-lens method works for each mirror and each lens opening: the mirror position where the image comes back on the pin is R from the lens's image to within 1.2 mm — ${rows.slice(0, 3).join(', ')} …`);
}

/* 7 ─ how far the returned image moves when the mirror is moved: about 2(u/v₁)² per cm */
{
  const s = { pinOX: 3, lensX: 24, mirrorX: 40, pinIX: 80, mirrorId: 'A', stop: 'small', mirrorOn: true, d: { O: 0, L: 0, M: 0, I: 0 }, lensY: 0, mirrorY: 0, pinY: 0 };
  const lv = lensOnly(geometry({ ...s, mirrorOn: false })); const R = MIRRORS.A.R; const x0 = lv.x - R;
  const at1 = (dx) => { const g = geometry({ ...s, mirrorX: x0 + dx }); return returned(g).x - g.O.x; };
  const slope = (at1(0.5) - at1(-0.5)) / 1.0; const u = 24 - 3 - LENS.t / 2; const want = 2 * (u / lv.v) ** 2;
  near(slope, want, 0.06 * want, 'returned image moves 2(u/v₁)² per cm of mirror');
  assert.ok(at1(1.0) > at1(0.5) && at1(0.5) > at1(0) && at1(0) > at1(-0.5), 'moving the mirror farther from the lens moves the returned image the same way');
  ok.push(`the returned image follows the mirror: ${slope.toFixed(3)} cm per cm of mirror travel (the lens and mirror formulas together give 2(u/v₁)² = ${want.toFixed(3)}), so the farther the lens's image, the less precisely the mirror's place is fixed by eye`);
}

/* 8 ─ the eye: parallax of a pin against an image in the air, and the cone of light that lets it be seen */
{
  const brute = (xp, xi, xe, e) => { const t = (xi - xe) / (xp - xe); return e + (0 - e) * t; };               // sight line from the eye (xe, e) through the pin (xp, 0), where it crosses the plane of the image
  for (const [xp, xi, xe, e] of [[70, 69.2, 95, 1], [70, 71, 95, -1], [3.5, 3.1, -21.5, 1], [3.5, 4.9, -21.5, 1.5]]) near(apparentShift(xp, xi, xe, e), brute(xp, xi, xe, e), 1e-12, 'apparent shift');
  const s = { pinOX: 3, lensX: 24, mirrorX: 40, pinIX: 80, mirrorId: 'A', stop: 'full', mirrorOn: false, d: { O: 0, L: 0, M: 0, I: 0 }, lensY: 0, mirrorY: 0, pinY: 0 };
  const lv = lensOnly(geometry(s)); const on = (dx, stop = 'full', xO = 3) => { const g = geometry({ ...s, stop, pinOX: xO }); const l = lensOnly(g); return view({ ...g, P: { x: l.x + dx, y: 0 } }).pin1; };
  const p0 = on(0); const pn = on(0.6); const pf = on(-0.6);
  assert.ok(touching(p0) && Math.abs(p0.shifts[0]) < 1e-3, 'a pin at the image shows no parallax');
  assert.ok(pn.shifts[0] * pf.shifts[0] < 0 && pn.shifts[0] * pn.shifts[1] < 0, 'nearer and farther give opposite shifts, and the two head positions opposite shifts');
  near(Math.abs(pn.shifts[1]), 1.0 * 0.6 / 25.6, 6e-3, 'shift = e · gap / distance');
  assert.ok(touching(on(0.1)) && !touching(on(0.4)), 'a pin 1 mm off is not told from the image, one 4 mm off is (the eye sees 0.12 mm)');
  const narrow = on(0, 'small'); assert.ok(narrow.seen[0] && narrow.e < 0.6 && narrow.e < p0.e, 'with the 2 cm mask the beam at the eye is under a centimetre wide: the head can only move half as far, and the shift is half as large');
  const far = on(0, 'small', 7.5); assert.ok(!far.seen[0], 'a far image through the 2 cm mask is in a beam too narrow to follow');
  assert.ok(on(0, 'full', 7.5).seen[0], 'the whole lens still throws a beam wide enough for the same image');
  assert.ok(lv.real, 'sanity');
  const tilt = (stop) => { const g = geometry({ ...s, stop, lensY: 0.8 }); return lensOnly(g).cone; };
  const flat = (stop) => lensOnly(geometry({ ...s, stop })).cone;
  for (const stop of ['small', 'medium', 'full']) near(tilt(stop) / flat(stop), 1, 0.12, `a lens 8 mm off the axis tilts the cone of light but does not widen it (${stop})`);
  ok.push('the eye: the apparent shift of a pin against the image is the geometry of the sight lines (1e-12); no shift at the image, opposite shifts either side of it and for the two head positions; 1 mm off cannot be told, 4 mm off can; a narrow mask narrows the beam, so the head can move only half as far (half the shift) and a far image is lost altogether; a lens off the axis tilts the beam without widening it');
}

/* 9 ─ rays for the picture follow the traced state, and the bench's errors */
{
  const s = { pinOX: 3, lensX: 24, mirrorX: 40, pinIX: 80, mirrorId: 'A', stop: 'medium', mirrorOn: true, d: { O: 0.1, L: 0, M: -0.2, I: 0.3 }, lensY: 0, mirrorY: 0, pinY: 0 };
  const lv0 = lensOnly(geometry({ ...s, mirrorOn: false })); s.mirrorX = lv0.x - MIRRORS.A.R - s.d.M;
  const g = geometry(s); const vw = view(g); const paths = raysOf(g, vw);
  assert.equal(paths.length, 6, 'three rays out to the mirror and three back'); assert.ok(paths.every((p) => p.pts.length >= 2));
  const lost = raysOf(geometry({ ...s, lensY: 0.8 }), vw).length;
  assert.ok(lost < 6, 'with the lens 8 mm off the pin\'s height the mask cuts off some of the returning rays (and they are not drawn)');
  const out = paths.filter((p) => p.kind === 'out')[0]; assert.ok(out.pts.at(-1)[0] < g.O.x, 'the returning rays run on past the pin to the eye');
  for (let seed = 1; seed <= 200; seed += 1) {
    const b = makeBench(mulberry32(seed));
    assert.ok(Math.abs(b.d.I - b.d.M) >= 0.5 - 1e-9, `the index correction is worth making (seed ${seed})`);
    assert.ok(Object.values(b.d).every((x) => Math.abs(x) >= 0.2 - 1e-9 && Math.abs(x) <= 0.6 + 1e-9) && [b.lensY, b.mirrorY].every((x) => Math.abs(x) >= 0.35 - 1e-9 && Math.abs(x) <= 0.8 + 1e-9), 'errors in range');
  }
  assert.deepEqual(makeBench(mulberry32(7)), makeBench(mulberry32(7)), 'the same seed gives the same bench');
  ok.push('the light paths drawn are the traced rays (out through the lens, in at the mirror, back past the pin); every seeded bench has index errors of 2–6 mm on each upright, the mirror–pin pair never within 5 mm of each other, and the same seed gives the same bench');
}

console.log('\nlens bench VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
