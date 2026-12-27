/**
 * verify.mjs — the optics kit's physics.
 *
 * The tracer places every image by reflecting rays at the true normal of the true sphere; nothing in it knows the mirror formula. So the
 * formula, the magnification, the radius of curvature, the spherical aberration of a spherical mirror (and where the tightest picture
 * lies because of it), the blur of a screen that is not at the image, the brightness, the virtual image of an object inside the focus, the
 * parallax of a pin against an image and the beam the eye must stand in to see one are all derived from the geometry and held against
 * their textbook forms here.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { mulberry32 } from '../numerics.js';
import {
  MIRRORS, APERTURES, AP_FULL, HEAD, EYE_DIST, PIN_SEEN, READ_SIGMA, READ_STEP, ART, WINDOW_ART, OBJ_H, CARD,
  reflect, landing, spot, bestFocus, view, parallax, contrast, erf, readScale, makeBench, raysOf, mean, sd,
} from './optics.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => near(got, want, Math.abs(want) * tol, label);
const M = (R, ap = 0.4, ym = 0, xv = 10) => ({ xv, ym, R, ap });
const R_A = MIRRORS.A.R; const f_A = R_A / 2;

/* 1 ─ the mirror formula, from rays alone */
{
  const m = M(R_A);
  for (const u of [20, f_A * 1.5, 30.2, 45, 60, 90]) {
    const v = bestFocus(m, { x: m.xv + u, y: 0 }).v;
    near(v, (u * f_A) / (u - f_A), 0.004 + 1e-4 * u, `v at u = ${u}`);
  }
  ok.push('a ray trace through a small-aperture sphere gives the image where 1/v + 1/u = 1/f says it is, for objects from 1.3 f to 6 f, with f = R/2 — nothing in the tracer knows the formula');
}

/* 2 ─ spherical aberration: the marginal ray of a spherical mirror, exactly */
{
  const m = M(R_A, AP_FULL);
  const r = reflect(m, { angle: 0 }, AP_FULL);
  const xc = r.px + ((0 - r.py) * r.rx) / r.ry - m.xv;                  // where it crosses the axis
  const th = Math.asin(AP_FULL / R_A);
  near(xc, R_A * (1 - 1 / (2 * Math.cos(th))), 1e-9, 'the marginal ray crosses the axis at R(1 − 1/(2 cos θ))');
  const lsa = f_A - xc;
  rel(lsa, (AP_FULL * AP_FULL) / (4 * R_A), 0.012, 'the longitudinal spherical aberration of the rim ray is h²/4R');
  ok.push(`spherical aberration: the rim ray of the full ${2 * AP_FULL} cm aperture of mirror A crosses the axis at R(1 − 1/2cosθ) — ${lsa.toFixed(3)} cm short of the paraxial focus, h²/4R to 1 %`);
}

/* 3 ─ where the tightest picture is when the aperture is opened */
{
  for (const R of [MIRRORS.A.R, MIRRORS.B.R, MIRRORS.C.R]) {
    const m = M(R, AP_FULL); const f = R / 2;
    const b = bestFocus(m, { angle: 0 });
    const shift = f - b.v; const lsa = (AP_FULL * AP_FULL) / (4 * R);
    near(shift / lsa, 2 / 3, 0.09, `least-RMS plane at 2/3 of the aberration, R = ${R}`);
    const small = bestFocus(M(R, APERTURES.small.semi), { angle: 0 });
    assert.ok(b.rho > 6 * small.rho, 'the opened mirror gathers the light less tightly than the stopped-down one');
    near(f - small.v, (2 / 3) * (APERTURES.small.semi ** 2) / (4 * R), 0.0012, 'the stopped-down mirror focuses within 1/100 mm of where the formula says (its own 2/3 of a much smaller aberration)');
  }
  ok.push('opening the aperture moves the tightest picture towards the mirror by two thirds of the rim-ray aberration (the Seidel least-RMS result, found by minimising the traced spot) and fattens it several-fold');
}

/* 4 ─ u = v = 2f, m = −1 */
{
  const m = M(R_A);
  const g = { m, obj: { x: m.xv + R_A, y: 0 }, scr: { x: m.xv + R_A, y: 0 } };
  const vw = view(g);
  near(vw.focus.v, R_A, 0.002, 'at the centre of curvature the image is there too');
  near(vw.scale, -1, 0.0015, 'and the same size, inverted');
  ok.push('object at the centre of curvature, u = 2f: the image is at v = 2f and the chief ray gives m = −1');
}

/* 5 ─ magnification is −v/u */
{
  const m = M(R_A);
  for (const u of [22.65, 30.2, 45.3, 60]) {
    const O = { x: m.xv + u, y: 0 }; const fo = bestFocus(m, O);
    const vw = view({ m, obj: { x: O.x, y: 0 }, scr: { x: fo.x, y: 0 } });
    rel(vw.scale, -fo.v / u, 0.004, `m at u = ${u}`);
  }
  ok.push('the picture on the screen is −v/u times the object: read off the chief ray through the pole, for u = 1.5 f, 2 f, 3 f, 4 f');
}

/* 6 ─ inside the focus: no real image, and the rays seem to come from behind the mirror */
{
  const m = M(R_A); const u = 10;
  const O = { x: m.xv + u, y: 0 };
  assert.equal(bestFocus(m, O), null, 'no real image for an object inside the focus');
  const vw = view({ m, obj: { x: O.x, y: 0 }, scr: { x: m.xv + 30, y: 0 } });
  assert.equal(vw.real, false);
  assert.ok(spot(m, O, m.xv + 40).rho > spot(m, O, m.xv + 10).rho * 1.5, 'the reflected light spreads out with distance');
  const vVirt = (u * f_A) / (f_A - u);
  const r1 = reflect(m, O, 0.35); const r2 = reflect(m, O, -0.35);
  const x = m.xv - vVirt;
  near(landing(r1, x), landing(r2, x), 2e-3, 'the reflected rays traced backwards meet at the virtual image behind the mirror');
  ok.push(`an object inside the focus (u = ${u} cm, f = ${f_A}): no real image, the light spreads on the screen, and the reflected rays traced backwards meet ${vVirt.toFixed(1)} cm behind the mirror — the virtual image of the mirror formula`);
}

/* 7 ─ at the focus the reflected rays are parallel; and the distant object forms its image at the focus */
{
  const m = M(R_A);
  const O = { x: m.xv + f_A, y: 0 };
  const slope = (h) => { const r = reflect(m, O, h); return r.ry / r.rx; };
  near(slope(0.4) - slope(-0.4), 2 * slope(0.4), 1e-12, 'the two rays are mirror images about the axis');
  near(slope(0.4), 0, 0.003, 'with the lamp at the principal focus the reflected rays leave parallel to the axis');
  assert.equal(bestFocus(m, O), null, 'and no image forms on a screen');
  const fd = bestFocus(m, { angle: 0 });
  near(fd.v, f_A, 0.004, 'a distant object is imaged at the focus');
  const alpha = 0.05;
  const r = reflect(m, { angle: alpha }, 0);
  near(landing(r, m.xv + f_A), m.ym - f_A * Math.tan(alpha), 1e-9, 'a distant feature at angle α is at −f tan α on the focal plane');
  ok.push('lamp at the principal focus: reflected rays leave parallel (no image); a distant object (rays in parallel) is imaged at f, a feature at angle α at −f·tan α — the rough focal length of the first step of the sheet');
}

/* 8 ─ the blur of a screen that is not at the image: a cone */
{
  const m = M(R_A, 2.0); const O = { x: m.xv + R_A, y: 0 };
  const fo = bestFocus(m, O);
  for (const d of [0.5, 1, 2, -1.5]) {
    const sp = spot(m, O, fo.x + d);
    near(sp.rho / (Math.abs(d) * m.ap / (fo.v * Math.SQRT2)), 1, 0.05, `blur ${d}`);
  }
  const wide = spot(M(R_A, 4.0), O, fo.x + 1).rho; const narrow = spot(M(R_A, 2.0), O, fo.x + 1).rho;
  near(wide / narrow, 2, 0.06, 'twice the aperture, twice the blur');
  ok.push('a screen off the image by Δ sees a disc of RMS radius Δ·a/(v√2) (a the semi-aperture): the depth of focus is the cone of the beam, so it shrinks as the mirror is opened');
}

/* 9 ─ brightness: ∝ a² and ∝ 1/v² */
{
  const mk = (ap, u) => { const m = M(R_A, ap); return view({ m, obj: { x: m.xv + u, y: 0 }, scr: { x: m.xv + 20, y: 0 } }); };
  rel(mk(AP_FULL, 45).bright / mk(2, 45).bright, (AP_FULL / 2) ** 2, 0.004, 'the light collected goes with the area of the aperture (the image is a hair nearer when the mirror is open)');
  const near2 = mk(AP_FULL, 45.3); const far = mk(AP_FULL, 22.65);
  rel(near2.bright / far.bright, (far.focus.v / near2.focus.v) ** 2, 1e-9, 'the farther image is fainter by (v1/v2)²');
  ok.push('the image is fainter as the aperture is stopped down (∝ a²) and as it forms farther off (∝ 1/v²)');
}

/* 10 ─ a mirror and a lamp that are not at one height */
{
  const m = M(R_A, 0.5, 0.6);
  const g = { m, obj: { x: m.xv + R_A, y: 0 }, scr: { x: m.xv + R_A, y: 0 } };
  const vw = view(g);
  near(vw.yImage, 0.6 * (1 + 1), 0.02, 'the image of a lamp 0.6 cm below the mirror\'s axis lands 1.2 cm above the lamp\'s axis, at u = v');
  const m2 = M(R_A, 0.5, 0); const vw2 = view({ m: m2, obj: { x: m2.xv + R_A, y: 0 }, scr: { x: m2.xv + R_A, y: 0 } });
  near(vw2.yImage, 0, 1e-9, 'all at one height: on the axis');
  near(vw.off, 1.2, 0.02, 'and the card, set at the lamp\'s height, is 1.2 cm from the middle of the image');
  ok.push('mirror axis and lamp axis 0.6 cm apart: the image lands y_m(1 + v/u) from the lamp\'s axis (1.2 cm at u = v), so a card at the lamp\'s height misses the middle of it — the sheet\'s "same height and in line"');
}

/* 11 ─ the pin: parallax against the real image, and the beam the eye must stand in */
{
  const m = M(R_A, AP_FULL); const O = { x: m.xv + R_A, y: 0 }; const fo = bestFocus(m, O);
  const at = (dx) => parallax({ m, obj: { x: O.x, y: 0 }, scr: { x: fo.x + dx, y: 0 } });
  near(at(0).shifts[0], 0, 1e-9, 'the pin at the image does not shift against it'); near(at(0).shifts[1], 0, 1e-9, 'x');
  const p = at(0.4); const q = at(-0.4);
  assert.ok(p.shifts[0] * p.shifts[1] < 0, 'moving the head to the other side moves the pin the other way');
  assert.ok(p.shifts[0] * q.shifts[0] < 0, 'a pin short of the image and one beyond it shift in opposite directions');
  near(Math.abs(p.shifts[1]), (HEAD * 0.4) / (EYE_DIST + 0.4), 5e-4, 'the shift is e·Δ/D');
  near(Math.abs(at(0.1).shifts[1] - at(0.1).shifts[0]), 2 * HEAD * 0.1 / (EYE_DIST + 0.1), 1e-5, 'twice that between the two head positions');
  assert.ok(Math.abs(at(0.12).shifts[1] - at(0.12).shifts[0]) > PIN_SEEN && Math.abs(at(0.05).shifts[1] - at(0.05).shifts[0]) < PIN_SEEN, 'the eye tells 1 mm of error in the pin and not half of that');
  assert.ok(at(0).seen[0], 'with the whole mirror, the eye 1.5 cm off to the side is still inside the reflected beam');
  const small = parallax({ m: M(R_A, APERTURES.small.semi), obj: { x: O.x, y: 0 }, scr: { x: fo.x, y: 0 } });
  assert.equal(small.seen[0], false, 'stopped down to 2 cm, the beam is narrower than the head movement and the image vanishes');
  ok.push('the pin and the image: no relative shift when they are at one place; opposite head positions give opposite shifts of e·Δ/D; an error of 1 mm is seen and half of that is not; and the eye sees the real image only inside the reflected cone, which the small aperture takes away');
}

/* 12 ─ the minimiser agrees with a brute-force scan, aberration and all */
{
  const m = M(MIRRORS.B.R, AP_FULL); const O = { x: m.xv + 45, y: 0 };
  const fo = bestFocus(m, O);
  let bx = 0; let bv = Infinity;
  for (let x = m.xv + 11; x < m.xv + 14; x += 0.005) { const r = spot(m, O, x).rho; if (r < bv) { bv = r; bx = x; } }
  near(fo.x, bx, 0.006, 'minimiser and scan');
  const para = (45 * 9.85) / (45 - 9.85);
  assert.ok(fo.v < para && para - fo.v < 0.2, 'the tightest picture is a little nearer the mirror than the paraxial place');
  ok.push(`mirror B (the shortest), full aperture, u = 45 cm: the tightest picture at ${fo.v.toFixed(3)} cm against the paraxial ${para.toFixed(3)} — the minimiser agrees with a 5 µm scan`);
}

/* 13 ─ reading, and the bench's own errors */
{
  const rng = mulberry32(7); const e = [];
  for (let i = 0; i < 4000; i += 1) e.push(readScale(45.3, rng) - 45.3);
  near(mean(e), 0, 0.004, 'unbiased');
  near(sd(e), Math.hypot(READ_SIGMA, READ_STEP / Math.sqrt(12)), 0.003, 'scatter of a reading: the eye and the half-division rounding');
  const a = makeBench(mulberry32(3)); const b = makeBench(mulberry32(3));
  assert.deepEqual(a, b, 'the same seed gives the same bench');
  const n = []; for (let s = 1; s <= 200; s += 1) { const bn = makeBench(mulberry32(s)); n.push(...Object.values(bn.d)); assert.ok(Math.abs(bn.mirrorY) >= 0.35 && Math.abs(bn.screenY) >= 0.25); }
  assert.ok(n.every((x) => Math.abs(x) >= 0.2 - 1e-9 && Math.abs(x) <= 0.6 + 1e-9), 'index errors 2–6 mm, either way');
  for (let s = 1; s <= 200; s += 1) { const bn = makeBench(mulberry32(s)).d; assert.ok(Math.abs(bn.obj - bn.mir) >= 0.5 - 1e-9 && Math.abs(bn.scr - bn.mir) >= 0.5 - 1e-9, `the corrections are worth making (seed ${s})`); }
  ok.push('a scale reading is unbiased with a scatter of √(0.03² + 0.05²/12) cm; each bench has its own index errors of 2–6 mm on the three uprights (the corrections between them never under 5 mm) and its own height errors, the same every time for the same seed');
}

/* 14 ─ what a blur does to a line, and the pictures */
{
  near(erf(0.5), 0.5204998778, 2e-7, 'erf'); near(erf(-1), -erf(1), 1e-12, 'odd');
  assert.equal(contrast(0.07, 0), 1);
  assert.ok(contrast(0.07, 0.01) > 0.99 && contrast(0.07, 0.2) < 0.15 && contrast(0.07, 0.05) > contrast(0.07, 0.1), 'a line fades as it is blurred');
  assert.ok(ART.length === 14 && ART.every((s) => s.length === 5) && WINDOW_ART.length === 8);
  assert.ok(Math.max(...ART.flatMap((s) => [Math.abs(s[0]), Math.abs(s[2]), Math.abs(s[1]), Math.abs(s[3])])) <= OBJ_H / 2, 'the lit figure is OBJ_H tall');
  assert.ok(CARD.w > CARD.h);
  ok.push('a line of the picture keeps erf(w / 2√2σ) of its darkness when blurred by σ; the lit figure is a 2 cm gauze with a cross-wire and a corner bracket that tells which way up the image is');
}

/* 15 ─ the rays that are drawn are the rays that were traced */
{
  const m = M(R_A, AP_FULL); const O = { x: m.xv + 45.3, y: 0 }; const fo = bestFocus(m, O);
  const paths = raysOf({ m, obj: { x: O.x, y: 0 }, scr: { x: fo.x, y: 0 } });
  const outs = paths.filter((p) => p.kind === 'out' && p.tag === 'axis');
  assert.equal(outs.length, 3); assert.equal(paths.filter((p) => p.kind === 'virtual').length, 0);
  for (const o of outs) near(o.pts[1][0], fo.x + 8, 1e-9, 'out rays run on past the screen');
  const ys = outs.map((o) => landing(reflect(m, O, o.pts[0][1] - m.ym), fo.x));
  assert.ok(Math.max(...ys) - Math.min(...ys) < 0.25, 'the rim and pole rays are within 2.5 mm of each other at the image');
  const inside = raysOf({ m, obj: { x: m.xv + 10, y: 0 }, scr: { x: m.xv + 30, y: 0 } });
  assert.equal(inside.filter((p) => p.kind === 'virtual').length, 4, 'an object inside the focus: the outgoing rays are traced back behind the mirror');
  assert.ok(raysOf({ m, obj: { distant: true }, scr: { x: m.xv + 15, y: 0 } }).every((p) => p.kind !== 'virtual'));
  ok.push('the light paths drawn in the scene are the traced rays: three through the lamp\'s centre (rim, pole, rim) and the chief ray of the top of the figure; inside the focus they are continued backwards, dotted, to where they seem to come from');
}

void sd;
console.log('\noptics kit VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
