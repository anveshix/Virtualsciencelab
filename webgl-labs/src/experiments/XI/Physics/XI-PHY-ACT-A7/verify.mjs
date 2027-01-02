/**
 * verify.mjs — XI-PHY-ACT-A7, dissipation of energy of a simple pendulum.
 *
 * The pendulum is the kit's (shared/pendulum/verify.mjs holds the integrator to closed forms, and the decay of a swing to an independent oscillator and to dA/dt = −βA − κA²); here the
 * notebook is held to the physics and to the student. A scripted student works the sheet — the rest position read on the scale, the bob drawn aside and let go gently with the watch
 * started, the scale read at an end of the swing at regular intervals, ln A² against t — and must find the decay constant the pendulum really had over those readings, whatever bob it
 * was. Then each way of being misled is made on purpose and must change the numbers as the physics says: a rest position not read or read from another place, a reading taken between
 * the ends of the swing, a push, a run too short or too sparse, amplitudes too small to read, a stand that gives, a draught.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import * as R from './robot.mjs';
import { analyseDamping, SIGMA_CM, MIN_ROWS, READ_SD } from './engine/pendulumDamping.js';
import { ALL_BOBS, STANDS, derive, decayRates, ampLaw, PARALLAX, G } from '../../../../shared/pendulum/physics.js';
import { linearFit } from '../../../../shared/numerics.js';

const ok = [];
const { get } = R;
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const has = (a, key) => a.flags.some((f) => f.key === key);
const flagKeys = (a) => a.flags.map((f) => f.key).join(', ') || 'none';
const fitB = (pts) => { const ft = linearFit(pts); return { b: -ft.slope / 2, se: ft.seSlope / 2 }; };
/** The decay constant a straight line through ln A² would give for readings `A(t)` made by `f` on the real swing at the times it was read. */
const bFrom = (a, f) => fitB(a.rows.filter((r) => Number.isFinite(r.ln)).map((r) => [r.t, Math.log(f(r) ** 2)]));
const bTrueOf = (a) => fitB(a.rows.filter((r) => Number.isFinite(r.ln)).map((r) => [r.t, Math.log((r.hidden.Atrue * 100) ** 2)]));
const pOf = (bob, stand = 'heavy', L = 1.0) => derive({ bob: ALL_BOBS[bob], stand: STANDS[stand], ell: L - ALL_BOBS[bob].dMm / 2000 });

/* ── 1 · The careful student, with a wooden bob ───────────────────────────────────────────────── */
let base;
{
  base = R.careful({ bob: 'wood', interval: 20, n: 8 });
  assert.equal(base.rows.length, 8); assert.equal(base.used, 8);
  assert.ok(base.flags.every((f) => f.key === 'curved'), `a careful student has nothing flagged but the curve (${flagKeys(base)})`);
  const tr = bTrueOf(base);
  near(base.b, tr.b, Math.max(4 * base.seb, 0.04 * tr.b), 'the decay constant from the readings is the pendulum’s over those readings');
  assert.ok(base.b > 0.003 && base.b < 0.006, `b = ${base.b}`); assert.ok(base.fit.r2 > 0.97, `r² = ${base.fit.r2}`); near(base.half, Math.LN2 / (2 * base.b), 1e-9, 'the energy halves in ln 2 / 2b');
  assert.ok(base.lost > 0.5 && base.lost < 0.85, `energy lost ${base.lost}`);
  near(base.slope, -2 * base.b, 1e-12, 'b is minus half the slope');
  for (const r of base.rows) { near(r.A, r.hidden.Atrue, 0.0028, `row ${r.n}: the amplitude read is the real one to a few millimetres`); near(r.t, r.hidden.tRel, 0.45, `row ${r.n}: the time on the watch is the time since the bob was let go`); assert.ok(r.how === 'end' && r.hidden.phase > 0.999); }
  /* the table is the student's: A is the distance from the rest position, A² its square, E the energy left against the first reading's */
  const t0 = base.table[0]; assert.deepEqual(Object.keys(t0), ['id', 'n', 't', 'end', 'x', 'A', 'A2', 'lnA2', 'u', 'E', 'note']);
  for (const [i, r] of base.rows.entries()) { const row = base.table[i]; near(Number(row.A), Math.abs(r.x - r.rs.x) * 100, 0.006, 'A is |x − rest|'); near(Number(row.A2), r.A2, 0.006, 'A² is its square'); near(Number(row.A2), Number(row.A) ** 2, 0.15, 'to the figures shown'); near(Number(row.lnA2), Math.log(r.A2), 0.0006, 'ln A²'); near(Number(row.E), (r.A2 / base.rows[0].A2) * 100, 0.06, 'E against the first reading'); }
  assert.equal(base.rows[0].rs.n, 3, 'three notes of the rest position'); assert.equal(base.truth, null, 'nothing about the pendulum is shown before the reveal');
  /* the sheet's point: A² against t is a curve, ln A² against t a straight line */
  const used = base.rows.filter((r) => Number.isFinite(r.ln)); const lin = linearFit(used.map((r) => [r.t, r.A2]));
  assert.ok(base.fit.r2 > lin.r2 + 0.01, `ln A² is straighter than A² against t (r² ${base.fit.r2.toFixed(3)} against ${lin.r2.toFixed(3)})`);
  const sq = used.map((r) => r.A2); const d1 = sq[1] - sq[0]; const dn = sq.at(-1) - sq.at(-2); assert.ok(Math.abs(d1) > 2.5 * Math.abs(dn), 'A² falls steeply at first and ever more gently');
  get().reveal(); const tv = get().analysis.truth; near(tv.bTrue, bTrueOf(base).b, 1e-9, 'the reveal’s b is the line through the real amplitudes at the times they were read'); near(tv.A1, base.rows[0].hidden.Atrue * 100, 1e-9); get().clearRows(); R.careful({ bob: 'wood', interval: 20, n: 8 });
  assert.equal(base.sq[0].points.length, 8); assert.equal(base.ln[0].points.length, 8); near(base.ln[1].line[1][1] - base.ln[1].line[0][1], base.slope * (base.rows.at(-1).t - base.rows[0].t), 1e-9, 'the plotted line is the fit');
  ok.push(`a careful student (rest position read three times, a wooden bob let go at 12 cm, eight readings 20 s apart) finds b = ${base.b.toFixed(5)} ± ${base.seb.toFixed(5)} s⁻¹ — the ${bTrueOf(base).b.toFixed(5)} the pendulum really had over those readings, to ${(100 * Math.abs(base.b - bTrueOf(base).b) / bTrueOf(base).b).toFixed(1)} % — an energy half-life of ${base.half.toFixed(0)} s and ${(base.lost * 100).toFixed(0)} % of the energy lost, r² ${base.fit.r2.toFixed(3)}; each amplitude is read to a few millimetres and each time to under half a second; the table is |x − rest|, its square, ln and E/E₁ as they should be`);
}

/* ── 2 · The four bobs: how fast each is damped, as the physics says ──────────────────────────── */
{
  const runs = { brass: { interval: 180, n: 8 }, steel: { interval: 180, n: 8 }, wood: { interval: 12, n: 8 }, pith: { interval: 4, n: 8 } };
  const out = {};
  for (const [bob, o] of Object.entries(runs)) {
    const a = R.careful({ bob, ...o }); const p = pOf(bob); const law = ampLaw(p);
    /* what the decay law says the same readings would give with the true amplitudes */
    const pred = fitB(a.rows.map((r) => [r.hidden.tRel, Math.log((law(0.12, r.hidden.tRel) * 100) ** 2)]));
    near(a.b, pred.b, Math.max(4 * a.seb, 0.05 * pred.b), `${bob}: b from the readings, and from the law dA/dt = −βA − κA² at the same times`);
    assert.ok(!has(a, 'short') && !has(a, 'few'), `${bob}: ${flagKeys(a)}`); out[bob] = a;
  }
  assert.ok(out.pith.b > 3 * out.wood.b && out.wood.b > 6 * out.brass.b, `the lighter and bigger the bob the faster it is damped: ${out.pith.b}, ${out.wood.b}, ${out.brass.b}`);
  assert.ok(out.steel.b > out.brass.b * 0.9 && out.steel.b < out.brass.b * 1.4, 'steel, a little less dense than brass at the same size, is damped about as fast (a little faster)');
  const first = R.careful({ bob: 'wood', interval: 8, n: 8 });
  assert.ok(first.b > 0.0047 && first.b < 0.0077, `from 12 cm, in the first minute, a wooden bob has b = ${first.b}: the 0.0062 ± 0.0015 s⁻¹ that the sheet quotes`);
  ok.push(`the bobs are damped as their size and weight say: b = ${out.brass.b.toFixed(5)} (brass, readings 3 min apart), ${out.steel.b.toFixed(5)} (steel), ${out.wood.b.toFixed(5)} (wood, 12 s apart), ${out.pith.b.toFixed(4)} s⁻¹ (pith ball, 4 s apart), each to 5 % of what the decay law gives for the same readings; and over its first minute from 12 cm a wooden bob has b = ${first.b.toFixed(4)} s⁻¹, the magnitude the sheet quotes`);
}

/* ── 3 · The decay is not quite an exponential ─────────────────────────────────────────────────── */
{
  const a = R.careful({ bob: 'pith', interval: 4, n: 8 }); get().reveal(); const t = get().analysis.truth;
  assert.ok(has(a, 'curved'), `a pith ball’s drag is mostly ∝ v²: the decay slows as the swing dies (${flagKeys(a)})`); assert.ok(a.curve.b1 > 1.3 * a.curve.b2, `b ${a.curve.b1} → ${a.curve.b2}`);
  const ratio = t.b1 / t.b2; const Aratio = t.A1 / t.A2; assert.ok(ratio > 1.3 && ratio < Aratio * 1.05, `the true b falls from ${t.b1.toFixed(4)} to ${t.b2.toFixed(4)} as the amplitude falls from ${t.A1.toFixed(1)} to ${t.A2.toFixed(1)} cm (b/A = ${(ratio / Aratio).toFixed(2)})`);
  near(t.shares.bob + t.shares.thread + t.shares.pivot + t.shares.stokes, 1, 1e-12, 'the shares of the energy add to one'); assert.ok(t.shares.bob > 0.7, 'the air dragging the pith ball takes most of its energy');
  /* and a heavy bob on a rigid stand: nothing to speak of goes to the stand */
  const w = R.careful({ bob: 'brass', interval: 180, n: 8 }); get().reveal(); const tw = get().analysis.truth;
  assert.ok(tw.shares.pivot < 0.06 && tw.shares.bob + tw.shares.thread > 0.85, `brass: air ${(tw.shares.bob + tw.shares.thread).toFixed(2)}, stand ${tw.shares.pivot.toFixed(2)}`); assert.ok(tw.shares.thread > 0.15, 'the thread’s own drag is a fifth of it');
  void w;
  ok.push(`the decay is not an exponential: for a pith ball b falls from ${t.b1.toFixed(4)} to ${t.b2.toFixed(4)} s⁻¹ as A goes from ${t.A1.toFixed(1)} to ${t.A2.toFixed(1)} cm (drag as v²: b ∝ A), the notebook sees it (${a.curve.b1.toFixed(4)} → ${a.curve.b2.toFixed(4)} from its two halves) and says so; the reveal puts ${(t.shares.bob * 100).toFixed(0)} % of the pith ball's loss in the air on the bob, and ${((tw.shares.bob + tw.shares.thread) * 100).toFixed(0)} % of a brass bob's in the air on bob and thread (${(tw.shares.thread * 100).toFixed(0)} % on the thread), ${(tw.shares.pivot * 100).toFixed(0)} % in the stand`);
}

/* ── 4 · A stand that gives, and a draught ─────────────────────────────────────────────────────── */
{
  const heavy = R.careful({ bob: 'brass', interval: 100, n: 8 });
  const light = R.careful({ bob: 'brass', stand: 'light', interval: 100, n: 8 }); get().reveal(); const tl = get().analysis.truth;
  assert.ok(has(light, 'stand') && !has(heavy, 'stand'));
  assert.ok(light.b > 3.5 * heavy.b, `a stand that gives takes the swing: b = ${light.b} against ${heavy.b}`);
  const lawL = ampLaw(pOf('brass', 'light')); const predL = fitB(light.rows.map((r) => [r.hidden.tRel, Math.log((lawL(0.12, r.hidden.tRel) * 100) ** 2)]));
  near(light.b, predL.b, Math.max(4 * light.seb, 0.05 * predL.b), 'by what the decay law gives for the same readings on that stand');
  assert.ok(tl.shares.pivot > 0.7, `the reveal says it is the stand: ${tl.shares.pivot.toFixed(2)}`);
  const still = R.careful({ bob: 'wood', interval: 15, n: 8 });
  const draught = R.careful({ bob: 'wood', medium: 'draught', interval: 15, n: 8 });
  assert.ok(has(draught, 'draught') && !has(still, 'draught')); assert.ok(draught.b > 1.5 * still.b, `a draught speeds the decay: ${draught.b} against ${still.b}`); assert.ok(draught.fit.r2 < still.fit.r2, 'and makes it irregular: the line fits worse');
  ok.push(`on the light stand a brass bob has b = ${light.b.toFixed(4)} s⁻¹ against ${heavy.b.toFixed(5)} on the rigid one — the stand takes ${(tl.shares.pivot * 100).toFixed(0)} % of the energy, and the notebook and the reveal both say so; in a draught a wooden bob’s b rises from ${still.b.toFixed(4)} to ${draught.b.toFixed(4)} s⁻¹ and the line through ln A² fits worse (r² ${still.fit.r2.toFixed(3)} → ${draught.fit.r2.toFixed(3)})`);
}

/* ── 5 · The rest position, and the eye ────────────────────────────────────────────────────────── */
{
  get().reset(); const place = get().place; assert.ok(Math.abs(place) > 0.001 && Math.abs(place) <= 0.0105, `the scale is not quite where the bob hangs (${(place * 1000).toFixed(1)} mm)`);
  const rest = Array.from({ length: 200 }, () => { get().noteRest(); return get().rest.at(-1).x; });
  near(rest.reduce((s, x) => s + x, 0) / rest.length, 0.5 + place, 0.0003, 'the rest position reads where the bob hangs against a scale laid at 50 cm + its placement error, to a third of a millimetre'); get().clearRows();
  near(rest.every((x) => Math.abs(x * 2000 - Math.round(x * 2000)) < 1e-6) ? 0 : 1, 0, 0, 'and is given to the nearest half millimetre');
  for (const [eye, shift] of [['left', -PARALLAX.scale], ['centre', 0], ['right', PARALLAX.scale]]) { get().setEye(eye); const m = Array.from({ length: 200 }, () => { get().noteRest(); return get().rest.at(-1).x; }).slice(0).reduce((s, x) => s + x, 0) / 200; near(m - (0.5 + place), shift / 1000, 0.0004, `the eye ${eye}: the bob seems to stand ${shift} mm along the scale`); get().clearRows(); }
  get().setEye('centre'); get().pullAside(5); get().noteRest(); assert.equal(get().message.key, 'rest-moving', 'a bob that is not hanging still has no rest position');
  get().release(); get().watchStart(); get().noteRest(); assert.equal(get().message.key, 'rest-moving'); get().catchBob(); get().watchReset();

  /* no rest position read: the 50 cm mark stands in, and the amplitudes are out by the scale's placement, on one side more and on the other less */
  const nr = R.careful({ bob: 'wood', interval: 20, n: 8, restNotes: 0 }); assert.ok(has(nr, 'no-rest') && nr.rows.every((r) => r.rs.n === 0 && r.rs.x === 0.5));
  const pred = bFrom(nr, (r) => Math.abs(r.hidden.xTrue + r.hidden.place) * 100);
  near(nr.b, pred.b, Math.max(4 * nr.seb, 0.03 * pred.b), 'taken from the 50 cm mark b is what the offset amplitudes give'); const tr = bTrueOf(nr);
  assert.ok(Math.abs(nr.b - tr.b) > 3 * nr.seb || Math.abs(nr.b - tr.b) > 0.06 * tr.b, `and it is not the true one (${nr.b.toFixed(5)} against ${tr.b.toFixed(5)})`);
  get().reveal(); assert.ok(get().analysis.truth.rows.every((r) => r.notes.some((n) => /scale reads .* cm with the bob at rest/.test(n))), 'the reveal says where the scale really read the rest position');
  /* the eye: read from one place the parallax cancels; from two it does not */
  const same = R.careful({ bob: 'wood', interval: 20, n: 8, eye: 'left' }); assert.ok(!has(same, 'eye'), 'the same eye for the rest and the ends: nothing flagged');
  near(same.b, bTrueOf(same).b, Math.max(4 * same.seb, 0.04 * bTrueOf(same).b), 'and the parallax cancels out of every amplitude: b is the true one');
  const mix = R.careful({ bob: 'wood', interval: 21, n: 8, restEye: 'centre', eye: 'left' }); assert.ok(has(mix, 'eye'), `an eye in another place: ${flagKeys(mix)}`);
  const pm = bFrom(mix, (r) => Math.abs(r.hidden.xTrue - PARALLAX.scale / 1000) * 100); near(mix.b, pm.b, Math.max(4 * mix.seb, 0.03 * pm.b), 'b is what the 3 mm shift of every position gives');
  const sides = new Set(mix.rows.map((r) => r.side)); assert.equal(sides.size, 2, 'both ends of the swing were read');
  for (const r of mix.rows) near((r.A - r.hidden.Atrue) * 1000, r.side === 'left' ? PARALLAX.scale : -PARALLAX.scale, 2.2, `row ${r.n} (${r.side} end): the shift lengthens the amplitude at the left end and shortens it at the right`);
  const dA = mix.rows.map((r) => (r.A - r.hidden.Atrue) * 1000);
  get().reveal(); assert.ok(get().analysis.truth.rows.every((r) => r.notes.some((n) => /parallax/.test(n))));
  ok.push(`the scale is laid ${(place * 1000).toFixed(1)} mm from where the bob hangs and the rest position reads it to a third of a millimetre (200 notes), to half a millimetre, and 3 mm either way for an eye to the left or right; with no rest position read, b = ${nr.b.toFixed(5)} — what the offset amplitudes give — against ${tr.b.toFixed(5)}, flagged and explained by the reveal; read from one place the parallax cancels (b = the true value) and from two it shifts the amplitude by ±3 mm, flagged`);
}

/* ── 6 · Reading between the ends, a push ─────────────────────────────────────────────────────── */
{
  const now = R.careful({ bob: 'wood', how: 'now', interval: 20, n: 8 }); assert.ok(has(now, 'now'), `readings anywhere in the swing: ${flagKeys(now)}`); assert.ok(now.rows.every((r) => r.how === 'now'));
  assert.ok(now.rows.every((r) => r.hidden.phase <= 1.0001 && r.A <= r.hidden.Atrue + 0.006), 'a reading between the ends is never more than the amplitude');
  const low = now.rows.filter((r) => r.hidden.phase < 0.9).length; assert.ok(low >= 3, `most of them are well short of an end (${low} of 8 under 90 %)`);
  assert.ok(now.b > 1.5 * bTrueOf(now).b || now.b < 0.5 * bTrueOf(now).b || now.fit.r2 < 0.9, `and the decay constant is not the true one (${now.b.toFixed(5)} against ${bTrueOf(now).b.toFixed(5)}, r² ${now.fit.r2.toFixed(2)})`);
  get().reveal(); assert.ok(get().analysis.truth.rows.some((r) => /of the way to its end/.test(r.notes.join(';'))), 'the reveal says how far from the end the bob was');
  const push = R.careful({ bob: 'wood', style: 'push', interval: 20, n: 8 }); assert.ok(has(push, 'push'), `a push: ${flagKeys(push)}`);
  const side = push.rows.map((r) => r.hidden.sideFrac); assert.ok(Math.max(...side) > 0.1, `it goes round in an ellipse (${Math.max(...side).toFixed(2)} as wide as long)`);
  get().reveal(); assert.ok(get().analysis.truth.rows.some((r) => /swinging sideways/.test(r.notes.join(';'))));
  ok.push(`a reading taken at a moment of the student's choosing, not at an end, is short of the amplitude (${low} of 8 by more than 10 %) and gives b = ${now.b.toFixed(4)} where the truth was ${bTrueOf(now).b.toFixed(4)}, flagged and explained; a bob let go with a push goes round in an ellipse as much as ${Math.max(...side).toFixed(2)} as wide as long, flagged`);
}

/* ── 7 · A run too short, too sparse, too small ───────────────────────────────────────────────── */
{
  const short = R.careful({ bob: 'brass', interval: 10, n: 6 }); assert.ok(has(short, 'short'), `six readings in a minute of a brass bob: ${flagKeys(short)}`); assert.ok(short.fall < 0.15);
  assert.ok(short.seb > 0.2 * Math.abs(short.b) || Math.abs(short.slope) < 3 * short.seSlope, 'and the slope is not much more than its own uncertainty');
  const few = R.careful({ bob: 'wood', interval: 25, n: 4 }); assert.ok(has(few, 'few') && few.used === 4 && MIN_ROWS === 6, `four readings: ${flagKeys(few)}`);
  const small = R.careful({ bob: 'wood', interval: 100, n: 10 }); assert.ok(has(small, 'small'), `a run into amplitudes of under 2 cm: ${flagKeys(small)}`);
  const sm = small.rows.filter((r) => r.Acm < 2); assert.ok(sm.length >= 1 && sm.every((r) => r.u > (2 * SIGMA_CM) / 2 - 1e-9), 'the uncertainty in ln A² of those points is 10 % or more');
  assert.ok(small.table.some((r) => /under 2 cm/.test(r.note)));
  const small4 = R.careful({ bob: 'wood', A0: 4, interval: 20, n: 8 }); assert.ok(small4.rows[0].u > 0.04, 'a swing begun at 4 cm is read to 5 % in A from the first reading on');
  ok.push(`six readings of a brass bob in a minute (the amplitude falls ${(short.fall * 100).toFixed(1)} %) cannot give b: flagged, with the slope ${short.slope.toFixed(5)} ± ${short.seSlope.toFixed(5)}; four readings are too few; readings into amplitudes under 2 cm (${sm.length} of 10) are flagged as ones the scale cannot resolve`);
}

/* ── 8 · The bench: the length, the guards, the notebook ──────────────────────────────────────── */
{
  get().reset(); get().clearRows();
  get().setLen(100); near(get().params().L, 1.0, 0.0042, 'the length set is the length from the cork to the centre of the bob, to the pivot’s own few millimetres');
  get().setBob('pith'); get().setLen(100); near(get().params().L, 1.0, 0.0042, 'and for another bob'); get().setLen(60); near(get().params().L, 0.6, 0.0042);
  get().setLen(100); get().setBob('brass'); get().setLen(100);
  get().readEnd(); assert.equal(get().message.key, 'not-swinging', 'nothing to read before the bob swings'); get().readNow(); assert.equal(get().message.key, 'not-swinging');
  get().pullAside(10); get().release(); get().readEnd(); assert.equal(get().message.key, 'no-watch', 'every reading needs the watch running'); assert.equal(get().rows.length, 0);
  get().watchStart(); get().readEnd(); assert.equal(get().rows.length, 1); assert.equal(get().rows[0].how, 'end'); near(Math.abs(get().rows[0].hidden.xTrue), 0.1, 0.002, 'the first end of the swing is where it was drawn to, on the other side');
  get().setEye('left'); get().setSpeed(60); get().readEnd(); assert.equal(get().rows.at(-1).eye, 'left'); assert.equal(get().rows.at(-1).speed, 60); get().setSpeed(1);
  get().dropRow(); assert.equal(get().rows.length, 1); get().dropRow(); assert.equal(get().rows.length, 0); get().dropRow(); assert.equal(get().rows.length, 0);
  get().reveal(); assert.equal(get().message.key, 'nothing-yet'); assert.equal(get().revealed, false);
  get().catchBob(); get().watchReset(); get().noteRest();
  /* the notebook: one object until it changes; a new bench keeps what was written; clearing takes the rest positions too */
  const a = R.careful({ bob: 'wood', interval: 20, n: 8 }); const ref = get().analysis; get().setEye('right'); assert.equal(get().analysis, ref, 'the analysis is the same object until the notebook changes');
  const rows = get().rows; const rest = get().rest; get().reset(); assert.equal(get().rows, rows, 'a new bench keeps the rows'); assert.equal(get().rest, rest, 'and the rest positions'); assert.equal(get().swing, 'still');
  assert.equal(get().analysis.rows.length, 8); assert.ok(get().analysis.flags.some((f) => f.key === 'no-rest') === false, 'rows keep the rest position of the bench they were read on');
  get().clearRows(); assert.equal(get().rest.length, 0); assert.equal(get().analysis.empty, true);
  const b = R.careful({ bob: 'wood', interval: 20, n: 8 }); assert.deepEqual(a.table, b.table, 'the same session twice is the same notebook'); assert.equal(a.b, b.b);
  assert.equal(analyseDamping({ rows: [], rest: [] }).empty, true); assert.equal(analyseDamping({ rows: [], rest: [{ n: 1, x: 0.5, eye: 'centre', bench: 0 }] }).empty, false);
  assert.ok(READ_SD.end < READ_SD.now && G > 9.7);
  /* a bob that is released with tiny draw has nothing to read; the sliders' limits */
  get().reset(); get().clearRows(); get().pullAside(0.1); get().release(); assert.equal(get().message.key, 'no-pull'); get().catchBob();
  ok.push('the length set is the length from the cork to the centre of the bob, for every bob, to the pivot’s few millimetres; nothing can be read before the bob swings or with the watch off; a reading is written with its eye and the clock’s speed, and can be dropped; the analysis is one object until the notebook changes; a new bench keeps the rows and their rest positions, clearing takes both; the same session twice is the same notebook');
}

console.log('XI-PHY-ACT-A7 VERIFIED\n');
ok.forEach((l, i) => console.log(`  ${i + 1}. ${l}`));
console.log(`\n${ok.length} checks passed.`);
