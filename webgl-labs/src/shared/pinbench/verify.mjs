/** shared/pinbench — the tracer agrees with the formulas, and the pin method behaves like one. */
import { verifier } from '../station/verifyKit.mjs';
import { mulberry32, gaussian } from '../numerics.js';
import { DEG, GLASSES, PRISMS, analysePrism, analyseSlab, fringeWidth, indexAt, indexOf, joinLines, drawOutline, passThrough, quadratic, shape, stickEmergent, stickIncident, trueReading } from './physics.js';

const v = verifier('shared/pinbench');
const zero = () => 0;
const run = (g, n, i, gap = 6) => { const pins = stickIncident(g, i, gap, zero); return { pins, pass: passThrough(g, pins, n) }; };
const angle = (r) => Math.atan2(r.ray.dy, r.ray.dx) / DEG;

/* Prism: δ, e from the tracer against i + e − A with Snell's law. */
const key = 'crown60'; const g = shape('prism', key, indexOf('crown', 'sodium')); const n = indexOf('crown', 'sodium'); const A = PRISMS[key].trueA * DEG;
for (const i of [35, 49.5, 65]) {
  const { pins, pass } = run(g, n, i);
  const r1 = Math.asin(Math.sin(i * DEG) / n); const e = Math.asin(n * Math.sin(A - r1)) / DEG;
  const L = joinLines(g, g.corners, { ...pins, p3: pass.pts[2], p4: [pass.pts[2][0] + pass.ray.dx, pass.pts[2][1] + pass.ray.dy] }, zero);
  v.close(trueReading('delta', L), i + e - PRISMS[key].trueA, 0.02, `δ at i = ${i}° agrees with i + e − A`);
}
/* The minimum is where the ray passes symmetrically, and μ comes back from A and δ_min. */
let best = { d: 99 }; for (let i = 30; i < 80; i += 0.05) { const { pins, pass } = run(g, n, i); if (!pass.ray) continue; const L = joinLines(g, g.corners, { ...pins, p3: pass.pts[2], p4: [pass.pts[2][0] + pass.ray.dx, pass.pts[2][1] + pass.ray.dy] }, zero); const d = trueReading('delta', L); if (d < best.d) best = { d, i, e: trueReading('e', L) }; }
v.close(best.i, best.e, 0.15, 'at minimum deviation the incident and emergent angles are equal');
v.close(Math.sin(((PRISMS[key].trueA + best.d) / 2) * DEG) / Math.sin((PRISMS[key].trueA / 2) * DEG), n, 1e-3, 'μ = sin((A+δm)/2)/sin(A/2) recovers the index');
v.check(!run(g, n, 25).pass.ray, 'at 25° the ray is totally reflected at the second face: nothing emerges');
const narrow = fringeWidth(g, run(g, n, 50).pins, 'crown');
v.check(narrow > 1 && narrow < 2.2, `white light spreads the emergent ray over about a degree and a half (${narrow.toFixed(2)}°)`);
v.check(indexAt('crown', 405) > indexAt('crown', 589) && indexAt('crown', 589) > indexAt('crown', 656), 'violet bends more than sodium, sodium more than red');
/* Slab: emergent parallel, shift = t sin(i − r)/cos r. */
const gs = shape('slab', 'crown', n, 3);
for (const i of [20, 45, 70]) {
  const { pins, pass } = run(gs, n, i); const exit = pass.pts[2];
  const L = joinLines(gs, gs.corners, { ...pins, p3: exit, p4: [exit[0] + pass.ray.dx, exit[1] + pass.ray.dy] }, zero);
  const r = Math.asin(Math.sin(i * DEG) / n); const t = gs.thickness;
  v.close(trueReading('shift', L) / 10, (t * Math.sin(i * DEG - r)) / Math.cos(r), 0.01, `shift at ${i}° = t sin(i − r)/cos r`);
  v.check(trueReading('par', L) < 0.3, `and the emergent ray is parallel to the incident one (${trueReading('par', L).toFixed(2)}° at ${i}°)`);
  v.close(trueReading('r', L), r / DEG, 0.05, `the drawn refracted ray is at r = ${(r / DEG).toFixed(1)}°`);
}
v.check(trueReading('shift', joinLines(gs, gs.corners, (() => { const { pins, pass } = run(gs, n, 80); return { ...pins, p3: pass.pts[2], p4: [pass.pts[2][0] + pass.ray.dx, pass.pts[2][1] + pass.ray.dy] }; })(), zero)) / 10 < gs.thickness, 'the shift never exceeds the thickness, even at 80°');
/* Pin scatter: the direction of a line through two holes is uncertain as 1/gap. */
const sd = (gap) => { const rng = mulberry32(5); const G = () => gaussian(rng); const e = []; for (let k = 0; k < 400; k += 1) { const { pass } = run(g, n, 50, gap); const em = stickEmergent(pass.ray, pass.pts[2], gap, 0, 0, G); e.push(Math.atan2(em.p4[1] - em.p3[1], em.p4[0] - em.p3[0]) / DEG - angle(pass)); } const m = e.reduce((a, b) => a + b, 0) / e.length; return Math.sqrt(e.reduce((a, b) => a + (b - m) ** 2, 0) / (e.length - 1)); };
const s3 = sd(3); const s9 = sd(9);
v.check(s3 / s9 > 2.4 && s3 / s9 < 3.6, `pins three times as far apart give a line three times as sure (${s3.toFixed(2)}° vs ${s9.toFixed(2)}°)`);
/* Quadratic fit and the analyses. */
const q = quadratic([-2, -1, 0, 1, 2].map((x) => [x, 2 * (x - 0.5) ** 2 + 1]));
v.check(q && Math.abs(-q.b / (2 * q.a) - 0.5) < 1e-9 && Math.abs(q.c - q.b * q.b / (4 * q.a) - 1) < 1e-9, 'the parabola fit recovers the vertex of an exact parabola');
const fake = (i, d, e, extra = {}) => ({ what: 'deviation', i, delta: d, e, nominalA: 60, set: 'x', truth: {}, ...extra });
const curve = [35, 40, 45, 50, 55, 60, 65, 70].map((i) => { const r1 = Math.asin(Math.sin(i * DEG) / n); const e = Math.asin(n * Math.sin(A - r1)) / DEG; return fake(i, i + e - PRISMS[key].trueA, e); });
const a0 = analysePrism([{ what: 'A', A: 60.35, nominalA: 60, set: 'x', truth: {} }, ...curve]);
v.close(a0.mu, n, 0.012, 'a clean δ(i) run gives μ');
v.check(!a0.flags.length, `careful work is not faulted (${a0.flags.join(' | ')})`);
v.check(analysePrism(curve).flags.some((f) => /assumed to be 60/.test(f)), 'assuming A = 60° is named');
v.check(analysePrism(curve.slice(0, 4)).flags.some((f) => /Only 4/.test(f)), 'four readings are too few');
v.check(analysePrism(curve.slice(5)).flags.some((f) => /not bracketed/.test(f)), 'readings on one side of the minimum do not bracket it');
v.check(analysePrism(curve.slice(0, 3)).flags.some((f) => /not bracketed/.test(f)), 'nor do readings that stop short of it');
v.done();
