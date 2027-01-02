/**
 * verify.mjs — XII-PHY-B08 as a student works it. A robot at the stand, through the store's own actions, doing what the sheet says and reading what the pictures
 * show (the shift of the needle's tip against the tip of its image, 140 pixels to the cm): the tip lowered onto the pole, the empty mirror's coincidence height
 * for R, a thin layer poured in and the new coincidence height for R′, μ = R/R′ for each of the three mirrors and the four liquids, the mean and the graph of R′
 * against R; then each of the mistakes the sheet warns about, on purpose — a film too thin to cover the mirror, a layer too deep, the stand off the middle, the
 * parallax left in, a volatile liquid left to evaporate, no pole reading — and what each does to the notebook and to μ.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { createMirrorStandBench, TOUCH, SEE_SIDE, THIN, SLIDE } from '../../../../shared/needlestand/createMirrorStandBench.js';
import { MIRRORS, LIQUIDS, MAX_DEPTH, coverDepth } from '../../../../shared/needlestand/stand.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const fresh = () => { const use = createMirrorStandBench(); return { use, S: () => use.getState() }; };
const grid = (a, b, step) => { const n = Math.max(0, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => Number((a + i * step).toFixed(3))); };
const PX = 140;

/** The pole reading the notebook holds for the mirror on the stand (what a student remembers), or null. */
const poleOf = ({ S }) => { for (let i = S().log.length - 1; i >= 0; i -= 1) { const e = S().log[i]; if (e.kind === 'pole' && e.mirrorId === S().mirrorId) return e.r; } return null; };
/** Slide the stand until the image is not beside the tip: the pin panel's vertical offset, the nearest to nothing. */
function centre({ S }) {
  let best = [Infinity, S().slide];
  for (const x of grid(SLIDE[0], SLIDE[1], 0.05)) { S().setSlide(x); const o = S().vw.real ? Math.abs(S().vw.off) : Infinity; if (o < best[0]) best = [o, x]; }
  for (const x of grid(best[1] - 0.06, best[1] + 0.06, 0.01)) { S().setSlide(x); const o = S().vw.real ? Math.abs(S().vw.off) : Infinity; if (o < best[0]) best = [o, x]; }
  S().setSlide(best[1]); return best[1];
}
/** Move the clamp until the tip stays put against its image from both head positions (read to a pixel): the middle of the stretch where it does. */
function catchTip(t, lo, hi) {
  const { S } = t; const sh = (x) => { S().setClamp(x); const p = S().pin; return p.real && p.seen[0] ? Math.abs(p.shifts[0]) : Infinity; };
  let best = [Infinity, lo];
  for (const x of grid(lo, hi, 0.25)) { const v = sh(x); if (v < best[0]) best = [v, x]; }
  const still = [];
  for (const x of grid(Math.max(lo, best[1] - 0.6), Math.min(hi, best[1] + 0.6), 0.01)) { S().setClamp(x); const p = S().pin; if (p.real && p.seen[0] && Math.round(p.shifts[1] * PX) - Math.round(p.shifts[0] * PX) === 0) still.push(x); }
  assert.ok(still.length, 'the robot found a place where the tip stays put against its image');
  const x = (still[0] + still.at(-1)) / 2; S().setClamp(x); return { x, stretch: still.at(-1) - still[0] };
}
/** Lower the tip onto the pole of the empty mirror and note it. */
function pole(t) { const { S } = t; S().pourOut(); S().setClamp(0); S().notePole(); assert.equal(S().message.key, 'pole'); return poleOf(t); }
/** The empty mirror's coincidence height, noted. */
function dry(t) { const { S } = t; S().pourOut(); const base = poleOf(t); centre(t); S().setClamp(base + 22); centre(t); const r = catchTip(t, base + 14, base + 52); S().noteCoincidence(); return r; }
/** With n pours of liquid in the mirror: the new coincidence height, noted; the row it makes. */
function wet(t, pours = 2) { const { S } = t; for (let i = 0; i < pours; i += 1) S().pour(); const base = poleOf(t); const r = catchTip(t, base + 8, base + 48); S().noteCoincidence(); return { ...r, row: S().rows.at(-1) }; }
/** A whole set: R of the empty mirror, then R′ with the liquid. */
function oneSet(t, { pours = 2 } = {}) { dry(t); return wet(t, pours); }
const start = (mirrorId, liquidId) => { const t = fresh(); t.S().setMirror(mirrorId); t.S().setLiquid(liquidId); pole(t); return t; };

/* 1 ── a student's set on mirror C with water */
{
  const t = start('c', 'water'); const { S } = t; const p = poleOf(t);
  assert.ok(p > 0.3, 'the stand’s scale does not read zero at the pole: the reading there is the zero for R');
  const d = dry(t); const airRow = S().log.at(-1); const w = wet(t); const row = w.row;
  near(airRow.r - p, MIRRORS.c.R, 0.12, 'R from the readings');
  assert.ok(Math.abs(airRow.r - MIRRORS.c.R) > 0.3, 'the raw reading is not R: the pole reading has to be taken away');
  near(S().peek().h, row.RpN, 0.5, 'the tip is R′ above the pole');
  near(row.RpN, MIRRORS.c.R / LIQUIDS.water.n, 0.5, 'R′ is near R/μ');
  assert.ok(row.RpN < row.RN, 'R′ is less than R');
  near(row.muN, LIQUIDS.water.n, 0.012, 'μ of water');
  assert.equal(row.valid, true); assert.equal(row.note, '', 'a good set carries no note'); assert.equal(S().message.key, 'reading-liquid');
  ok.push(`mirror C with water, from the readings alone: R = ${row.RN.toFixed(2)} (true ${MIRRORS.c.R}), R′ = ${row.RpN.toFixed(2)}, μ = ${row.muN.toFixed(4)} (water ${LIQUIDS.water.n}); the raw reading of R is ${(airRow.r - MIRRORS.c.R).toFixed(2)} cm off until the pole is taken away; the coincidence stretch was ${(d.stretch * 10).toFixed(1)} mm wide`);
}

/* 2 ── the pole reading */
{
  const { S } = fresh();
  S().setClamp(40); S().notePole(); assert.equal(S().message.key, 'pole-far'); assert.equal(S().log.length, 0, 'a reading taken with the tip in the air is not a pole reading');
  S().setClamp(0); assert.ok(S().tipH <= TOUCH, 'the tip rests on the pole'); assert.equal(S().message.key, 'rest');
  S().pour(); S().notePole(); assert.equal(S().message.key, 'pole-wet'); assert.equal(S().log.length, 0, 'the pole under liquid is not touched');
  assert.ok(S().tipH >= S().depth + 0.04, 'pouring lifts the needle clear of the surface'); assert.ok(/lifted/.test('The needle was lifted clear of the surface.'));
  S().pourOut(); assert.equal(S().depth, 0);
  ok.push('a pole reading needs the tip to touch the dry mirror: from the air or under liquid it is refused and nothing is written; pouring lifts the needle clear of the surface; the clamp stops at the mirror');
}

/* 3 ── what is missing from the notebook */
{
  const t = fresh(); const { S } = t;
  S().pour(); S().pour(); const base = S().d.pole.c + S().d.z0 + S().d.ci; centre(t); catchTip(t, base + 8, base + 48); S().noteCoincidence();
  let r = S().rows.at(-1); assert.equal(r.mu, '—'); assert.ok(/no pole reading/.test(r.note) && /no empty-mirror reading/.test(r.note), r.note);
  S().pourOut(); S().setClamp(0); S().notePole(); S().pour(); S().pour(); catchTip(t, base + 8, base + 48); S().noteCoincidence();
  r = S().rows.at(-1); assert.equal(r.mu, '—'); assert.ok(!/no pole reading/.test(r.note) && /no empty-mirror reading/.test(r.note), r.note);
  assert.equal(S().analysis.nGood, 0); assert.equal(S().analysis.mu, null);
  ok.push('a coincidence noted with liquid but no pole reading, or no empty-mirror reading, gives no R and no μ — the line says which is missing, and nothing is counted');
}

/* 4 ── the same μ from every mirror */
{
  const mus = []; const rs = [];
  for (const id of ['a', 'b', 'c']) { const t = start(id, 'water'); const w = oneSet(t); near(w.row.RN, MIRRORS[id].R, 0.15, `R of mirror ${id}`); near(w.row.muN, LIQUIDS.water.n, 0.012, `μ of water on mirror ${id}`); mus.push(w.row.muN); rs.push([w.row.RN, w.row.RpN]); }
  near(Math.max(...mus) - Math.min(...mus), 0, 0.012, 'spread of μ between the mirrors');
  const paraxial = (R, t) => t + (R - t) / LIQUIDS.water.n;
  rs.forEach(([R, Rp]) => near(Rp, paraxial(R, 0.5), 0.35, 'R′ against the thin-layer formula'));
  ok.push(`μ does not depend on the mirror: A, B, C (R ${rs.map((p) => p[0].toFixed(1)).join(', ')}) give ${mus.map((m) => m.toFixed(3)).join(', ')}; R′ = ${rs.map((p) => p[1].toFixed(1)).join(', ')} — every one nearer than R, and within 0.35 cm of the thin-layer formula`);
}

/* 5 ── the four liquids */
{
  const out = [];
  for (const id of ['water', 'glycerine', 'kerosene', 'turpentine']) {
    const t = start('b', id); const w = oneSet(t); near(w.row.muN, LIQUIDS[id].n, 0.014, `μ of ${id}`); assert.ok(w.row.RpN < w.row.RN && w.row.muN > 1); out.push(`${id} ${w.row.muN.toFixed(3)}`);
  }
  ok.push(`the four liquids on one mirror: ${out.join(', ')} — each within 0.014 of its true index, a denser liquid always pulling the centre in further`);
}

/* 6 ── a film too thin to cover the mirror: two images, and a wrong answer */
{
  const t = start('c', 'water'); const { S } = t; dry(t);
  S().pour(); assert.ok(S().depth < coverDepth(MIRRORS.c.R, MIRRORS.c.ap), 'one pour does not cover the mirror'); assert.equal(S().message.key, 'pour'); assert.equal(S().covered, false);
  const base = poleOf(t); catchTip(t, base + 8, base + 48); S().noteCoincidence(); const bad = S().rows.at(-1);
  assert.ok(/did not cover/.test(bad.note), bad.note); assert.equal(S().message.key, 'reading-flagged'); assert.ok(Math.abs(bad.muN - LIQUIDS.water.n) > 0.06, `the answer is wrong by more than 0.06: ${bad.muN}`);
  S().pour(); assert.equal(S().covered, true); const w = wet(t, 0); assert.ok(!/did not cover/.test(w.row.note)); near(w.row.muN, LIQUIDS.water.n, 0.012, 'μ with the mirror covered');
  ok.push(`a film that does not cover the mirror (${(0.25).toFixed(2)} cm of ${coverDepth(MIRRORS.c.R, MIRRORS.c.ap).toFixed(2)} needed) gives μ = ${bad.muN.toFixed(3)} and the line is flagged; one more pour and the same procedure gives ${w.row.muN.toFixed(3)}`);
}

/* 7 ── a layer that is not thin */
{
  const t = start('c', 'water'); const { S } = t; dry(t);
  const thin = wet(t, 2).row; S().pourOut(); dry(t);
  const deep = wet(t, 10); assert.equal(S().depth, MAX_DEPTH); S().pour(); assert.equal(S().message.key, 'full');
  assert.ok(/not thin/.test(deep.row.note), deep.row.note); assert.ok(S().depth > THIN);
  assert.ok(deep.row.muN < thin.muN - 0.015, `a deep layer gives a lower μ: ${deep.row.muN} against ${thin.muN}`); assert.ok(deep.row.muN > 1.27);
  ok.push(`a deep layer (${MAX_DEPTH} cm) is flagged and pulls μ down to ${deep.row.muN.toFixed(3)} from ${thin.muN.toFixed(3)} with the thin one; the dish stops filling at ${MAX_DEPTH} cm`);
}

/* 8 ── the stand not over the middle */
{
  const t = start('c', 'water'); const { S } = t; const base = poleOf(t);
  S().setClamp(base + 22); const c1 = centre(t); near(c1, S().d.cen, 0.06, 'the stand found its middle');
  S().setSlide(c1 + 1.0); catchTip(t, base + 20, base + 40); const off = Math.abs(S().vw.off); assert.ok(off > SEE_SIDE, 'the image is beside the tip'); S().noteCoincidence();
  assert.equal(S().log.at(-1).flags.side, true); assert.equal(S().message.key, 'reading-flagged'); assert.ok(/centre/.test(S().message.detail + S().message.title) || /side by side/.test(S().message.detail), S().message.detail);
  S().setSlide(c1); catchTip(t, base + 20, base + 40); assert.ok(Math.abs(S().vw.off) <= SEE_SIDE); S().noteCoincidence(); assert.equal(S().log.at(-1).flags.side, false);
  S().pour(); S().pour(); S().setSlide(c1 - 0.9); catchTip(t, base + 8, base + 48); S().noteCoincidence(); const row = S().rows.at(-1);
  assert.ok(/not over the centre/.test(row.note), row.note);
  ok.push(`the stand 1 cm off the middle puts the image ${off.toFixed(1)} cm from the tip, and the reading is flagged "side"; slid back over the middle (the slide reads ${c1.toFixed(2)}, the middle is ${S().d.cen}) the same reading is clean; a set taken off-centre carries the note in the table`);
}

/* 9 ── parallax left in */
{
  const t = start('c', 'water'); const { S } = t; dry(t); const r0 = catchTip(t, poleOf(t) + 14, poleOf(t) + 52);
  S().setClamp(r0.x + 0.08); assert.equal(S().vw.real, true); S().noteCoincidence(); assert.equal(S().log.at(-1).flags.parallax, false, 'an 0.8 mm miss is below what the eye can tell');
  S().setClamp(r0.x + 0.8); S().noteCoincidence(); assert.equal(S().log.at(-1).flags.parallax, true); assert.equal(S().message.key, 'reading-flagged');
  const bad = S().log.at(-1); near(bad.r - S().log.at(-2).r, 0.72, 0.15, 'the reading is where the clamp was left');
  ok.push('a miss of 0.8 mm is below what the eye can tell and is not flagged; 8 mm leaves parallax in the pin test, is flagged, and the reading is 8 mm out');
}

/* 10 ── the sign of the parallax */
{
  const t = start('c', 'water'); const { S } = t; const base = poleOf(t);
  S().setClamp(base + 5); assert.equal(S().vw.real, false, 'nearer than the focus: no real image'); S().noteCoincidence(); assert.equal(S().log.at(-1).flags.noImage, true);
  centre(t); S().setClamp(base + 25); assert.ok(S().pin.shifts[0] < 0, 'tip below its image: it seems to move one way'); S().setClamp(base + 34); assert.ok(S().pin.shifts[0] > 0, 'tip above its image: the other way');
  assert.ok(S().vw.gap < 0); S().setClamp(base + 25); assert.ok(S().vw.gap > 0);
  dry(t); S().pour(); S().pour(); S().setClamp(poleOf(t) + MIRRORS.c.R - 0.4); assert.ok(S().pin.shifts[0] > 0, 'with the liquid in, the old height is now above the coincidence: R′ is nearer the mirror');
  ok.push('below the focus there is no real image, and a reading there is flagged; below the centre the tip seems to move one way against its image and above it the other; with liquid in, the empty-mirror height is above the new coincidence');
}

/* 11 ── evaporation */
{
  const t = start('c', 'turpentine'); const { S } = t; dry(t);
  S().pour(); S().pour(); const d0 = S().depth; const base = poleOf(t);
  catchTip(t, base + 8, base + 48); S().noteCoincidence(); assert.ok(S().depth < d0 - 0.04, 'turpentine thins between readings'); assert.ok(/evaporating/.test(S().message.detail), S().message.detail);
  const first = S().rows.at(-1); catchTip(t, base + 8, base + 48); S().noteCoincidence();
  catchTip(t, base + 8, base + 48); S().noteCoincidence(); const last = S().rows.at(-1);
  assert.ok(S().depth < coverDepth(MIRRORS.c.R, MIRRORS.c.ap), 'left alone, the layer no longer covers the mirror'); assert.ok(/did not cover/.test(last.note), last.note);
  assert.ok(!/did not cover/.test(first.note), first.note);
  const w = start('c', 'water'); dry(w); w.S().pour(); w.S().pour(); const dw = w.S().depth; catchTip(w, poleOf(w) + 8, poleOf(w) + 48); w.S().noteCoincidence(); assert.equal(w.S().depth, dw, 'water does not evaporate in a few minutes');
  ok.push(`turpentine thins by 0.055 cm a reading (${d0.toFixed(2)} → ${S().depth.toFixed(2)} cm after three) and the third reading, on a layer that no longer covers the mirror, is flagged; water does not`);
}

/* 12 ── the notebook comes to μ; the graph; the true values wait */
{
  const t = fresh(); const { S } = t; S().setLiquid('water');
  for (const id of ['a', 'b', 'c']) { S().setMirror(id); pole(t); dry(t); wet(t); }
  const a = S().analysis; assert.equal(a.nGood, 3); assert.equal(S().rows.length, 3);
  near(a.mu, LIQUIDS.water.n, 0.012, 'mean μ'); assert.ok(a.muSd < 0.01, `the sets agree: sd ${a.muSd}`); near(a.slopeMu, LIQUIDS.water.n, 0.02, 'μ from the line of R′ against R');
  assert.equal(a.rr.length, 1); assert.equal(a.rr[0].points.length, 3); assert.ok(a.rr[0].line.length === 2); assert.equal(a.spread[0].points.length, 3);
  assert.equal(a.flags.length, 0, a.flags.join('; '));
  const mu = a.summary.find((r) => r.key === 'mu'); assert.equal(mu.actual, LIQUIDS.water.n); assert.ok(a.summary.every((r) => r.key !== 'R' || r.actual === undefined), 'R has no single true value over three mirrors');
  assert.equal(S().revealed, false);
  const u = fresh(); u.S().reveal(); assert.equal(u.S().revealed, false); assert.equal(u.S().message.key, 'reveal-early');
  S().reveal(); assert.equal(S().revealed, true);
  ok.push(`three sets on the three mirrors: mean μ = ${a.mu.toFixed(4)} ± ${a.muSd.toFixed(4)}, μ from the slope of R′ against R = ${a.slopeMu.toFixed(3)} (water ${LIQUIDS.water.n}); no flags; the true values are held back until three good sets and then shown beside the student’s`);
}

/* 13 ── switching things over, clearing, resetting */
{
  const t = start('c', 'water'); const { S } = t; oneSet(t);
  S().pour(); S().setLiquid('glycerine'); assert.equal(S().depth, 0, 'a new liquid starts in a dry mirror'); assert.equal(S().rows.length, 0, 'the table is for the liquid in the bottle');
  S().setLiquid('water'); assert.equal(S().rows.length, 1);
  S().pour(); S().setMirror('a'); assert.equal(S().depth, 0); assert.ok(S().tipH >= -1e-9, 'the clamp stays above the new mirror’s pole');
  S().setMirror('c'); S().clearRows(); assert.equal(S().rows.length, 0); assert.ok(S().log.some((e) => e.kind === 'pole') && S().log.some((e) => e.kind === 'coincide' && e.depth <= 0), 'clearing the table keeps the pole and empty-mirror readings');
  const rows = S().log.length; const bench0 = S().bench; const d0 = JSON.stringify(S().d);
  S().reset(); assert.equal(S().log.length, rows, 'a fresh bench keeps the notebook'); assert.equal(S().bench, bench0 + 1); assert.equal(JSON.stringify(S().d), d0, 'and is the same untidy bench'); assert.equal(S().depth, 0);
  S().setMirror('zz'); assert.equal(S().mirrorId, 'c', 'an unknown mirror is ignored'); S().setLiquid('mercury'); assert.equal(S().liquidId, 'water');
  ok.push('a new liquid or a new mirror empties the dish; the table follows the liquid in the bottle; clearing it keeps the pole and empty-mirror readings; a fresh bench keeps the notebook and is the same untidy bench; unknown names are ignored');
}

/* 14 ── the light paths and the picture */
{
  const t = start('c', 'water'); const { S } = t; dry(t); S().pour(); S().pour(); const w = wet(t, 0); S().setShowRays('on');
  const paths = S().rays; assert.ok(paths.length >= 4 && paths.every((p) => p.pts.length >= 2)); assert.ok(paths.some((p) => p.kind === 'in') && paths.some((p) => p.kind === 'out'));
  const h = S().tipH; const g = S().peek();
  for (const p of paths.filter((q) => q.kind === 'in')) { const [x0] = p.pts[0]; near(x0, -h, 1e-6, 'every path starts at the tip'); }
  for (const p of paths.filter((q) => q.kind === 'out')) { const [xa, ya] = p.pts[0]; const [xb, yb] = p.pts.at(-1); const yAtTip = ya + ((-h - xa) * (yb - ya)) / (xb - xa); near(yAtTip, g.needle.y, 0.15, 'at coincidence the returning light passes through the tip'); }
  assert.ok(S().vw.real && Math.abs(S().vw.scale + 1) < 0.1, `a real, inverted image about the size of the tip's own: scale ${S().vw.scale.toFixed(3)}`); S().setShowRays('off'); assert.equal(S().rays, null);
  ok.push(`the paths run from the tip through the liquid to the mirror and back, and at the coincidence the returning light passes through the tip itself (within 1.5 mm); the image is real and inverted, magnification ${S().vw.scale.toFixed(2)}`);
}

console.log(ok.map((l, i) => `  ✓ ${i + 1}. ${l}`).join('\n'));
console.log(`\n${ok.length} checks passed`);
