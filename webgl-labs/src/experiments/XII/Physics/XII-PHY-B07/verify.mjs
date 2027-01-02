/**
 * verify.mjs — XII-PHY-B07 as a student works it. A robot at the needle stand and the spherometer, through the store's own actions, doing what the sheet says and
 * reading what the pictures show (the shift of the needle's tip against the tip of its image, 140 pixels to the cm; the scales of the spherometer; the ruler on the
 * legs' impressions): the tip on the bare mirror and on the lens, the coincidence with the lens alone for f₁, drops under the lens and the new coincidence for F,
 * R of the face on the spherometer, and μ = 1 + R/|f₂| for both lenses, both faces and the four liquids; then each of the mistakes, on purpose — too few drops, too
 * many, the stand off the middle, the parallax left in, a volatile liquid left to evaporate, a reading or the radius missing — and what each does to the notebook.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { createLiquidLens, TOUCH, SEE_SIDE, SLIDE } from './engine/useLiquidLens.js';
import { LENSES, LIQUIDS, DROPS, fullVolume, thickness, trueF1, trueF } from './engine/liquidlens.js';
import { viewOfSphero, majorOf, minorOf } from '../../../../shared/measure/createSpherometer.js';
import { rulerPositions } from '../../../../shared/measure/spherometer.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const fresh = () => { const use = createLiquidLens(); return { use, S: () => use.getState() }; };
const grid = (a, b, step) => { const n = Math.max(0, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => Number((a + i * step).toFixed(3))); };
const PX = 140;
const half = (x) => Math.round(x * 2) / 2;
const zero = (S) => S().d.mirror + S().d.z0 + S().d.ci;          // where the clamp reads with the tip on the mirror (what the notebook's mirror reading estimates)

/** Slide the stand until the image is not beside the tip. */
function centre({ S }) {
  let best = [Infinity, S().slide];
  for (const x of grid(SLIDE[0], SLIDE[1], 0.05)) { S().setSlide(x); const o = S().vw.real ? Math.abs(S().vw.off) : Infinity; if (o < best[0]) best = [o, x]; }
  for (const x of grid(best[1] - 0.06, best[1] + 0.06, 0.01)) { S().setSlide(x); const o = S().vw.real ? Math.abs(S().vw.off) : Infinity; if (o < best[0]) best = [o, x]; }
  S().setSlide(best[1]); return best[1];
}
/** Move the clamp until the tip stays put against its image from both head positions (read to a pixel): the middle of the stretch where it does. */
function catchTip({ S }, lo = 10, hi = 48) {
  const a = zero(S) + lo; const b = zero(S) + hi;
  const sh = (x) => { S().setClamp(x); const p = S().pin; return p.real && p.seen[0] && p.seen[1] ? Math.abs(p.shifts[0]) : Infinity; };
  let best = [Infinity, a];
  for (const x of grid(a, b, 0.25)) { const v = sh(x); if (v < best[0]) best = [v, x]; }
  const still = [];
  for (const x of grid(Math.max(a, best[1] - 0.8), Math.min(b, best[1] + 0.8), 0.01)) { S().setClamp(x); const p = S().pin; if (p.real && p.seen[0] && Math.round(p.shifts[1] * PX) - Math.round(p.shifts[0] * PX) === 0) still.push(x); }
  assert.ok(still.length, 'the robot found a place where the tip stays put against its image');
  const x = (still[0] + still.at(-1)) / 2; S().setClamp(x); return { x, stretch: still.at(-1) - still[0] };
}
function mirrorZero({ S }) { S().setLensOn('off'); S().setClamp(0); S().noteMirror(); assert.equal(S().message.key, 'mirror'); }
function topZero({ S }) { S().setLensOn('on'); S().wipe(); S().setClamp(0); S().noteTop(); assert.equal(S().message.key, 'top'); }
function dry(t) { const { S } = t; S().setLensOn('on'); S().wipe(); S().setClamp(zero(S) + 25); centre(t); const r = catchTip(t); S().noteCoincidence(); return r; }
function wet(t, drops = 3) { const { S } = t; for (let i = 0; i < drops; i += 1) S().addDrops(); const r = catchTip(t); S().noteCoincidence(); return { ...r, row: S().rows.at(-1) }; }

/** Down to contact: ten least counts at a time until it rocks, back ten, then one at a time. */
function contact({ S }) {
  const rocks = () => viewOfSphero(S()).state === 'rocks';
  S().retract();
  for (let i = 0; i < 200 && !rocks(); i += 1) S().step(10);
  S().step(-10);
  for (let i = 0; i < 40 && !rocks(); i += 1) S().step(1);
  assert.ok(rocks(), 'the spherometer reached contact');
}
/** Enter what the scale and the disc show (what is drawn). */
function enter({ S }) { const v = viewOfSphero(S()); S().setLc(String(v.sp.lc)); S().setMajor(majorOf(v)); S().setMinor(minorOf(v)); }
function measureR(t, face, { instrument = 'sp100' } = {}) {
  const { S } = t; S().setStation('sphero'); S().setInstrument(instrument); S().impress();
  for (const p of ['ab', 'bc', 'ca']) { S().setPair(p); const pos = rulerPositions(instrument, p); S().setRulerA(half(pos.a)); S().setRulerB(half(pos.b)); S().recordLeg(); }
  S().setSurface('plane'); contact(t); enter(t); S().recordReference();
  S().setSurface(face === 'a' ? 'faceA' : 'faceB'); contact(t); enter(t); S().record();
  S().setStation('stand');
}
/** The whole experiment once for a lens, face and liquid; the row it makes. */
function experiment({ lensId = 'L20', face = 'a', liquidId = 'water', drops = 3 } = {}) {
  const t = fresh(); const { S } = t;
  S().setLens(lensId); S().setFace(face); S().setLiquid(liquidId);
  mirrorZero(t); topZero(t); dry(t); const w = wet(t, drops); measureR(t, face);
  return { t, w, row: S().rows.at(-1) };
}

/* 1 ── a student's set: lens 1, face A down, water */
{
  const { t, row } = experiment(); const { S } = t;
  const L = LENSES.L20;
  near(row.f1N, trueF1(L), 0.2, 'f₁ from the heights'); near(row.FN, trueF(L, 'a', LIQUIDS.water.n), 0.35, 'F from the heights'); near(row.RN, L.faces.a, 0.4, 'R from the spherometer');
  near(row.muN, LIQUIDS.water.n, 0.012, 'μ of water'); assert.equal(row.valid, true); assert.equal(row.note, '', `a good set carries no note: ${row.note}`);
  assert.ok(row.FN > row.f1N, 'the liquid lens weakens the pair');
  ok.push(`lens 1, face A, water, from the readings alone: f₁ = ${row.f1N.toFixed(2)} cm, F = ${row.FN.toFixed(2)} cm, f₂ = ${row.f2N.toFixed(1)} cm, R = ${row.RN.toFixed(2)} cm, μ = ${row.muN.toFixed(4)} (water ${LIQUIDS.water.n})`);
}

/* 2 ── the zeros and the drops are refused where they cannot be */
{
  const { S } = fresh();
  S().noteMirror(); assert.equal(S().message.key, 'mirror-lens'); S().setLensOn('off'); S().noteMirror(); assert.equal(S().message.key, 'mirror-far');
  S().noteTop(); assert.equal(S().message.key, 'top-nolens'); S().addDrops(); assert.equal(S().message.key, 'drops-no-lens'); S().noteCoincidence(); assert.equal(S().message.key, 'coinc-nolens');
  S().setClamp(0); assert.equal(S().message.key, 'rest'); assert.ok(S().above <= TOUCH, 'the tip rests on the mirror');
  S().setLensOn('on'); assert.ok(S().above >= -1e-9, 'putting the lens under a low needle lifts the needle clear');
  S().noteTop(); assert.equal(S().message.key, 'top'); S().addDrops(); S().noteTop(); assert.equal(S().message.key, 'top-wet');
  assert.equal(S().log.length, 1, 'only the good zero was written');
  ok.push('a mirror reading needs the lens off and the tip touching; a lens reading needs the lens on and dry; drops need a lens; nothing is written otherwise');
}

/* 3 ── what is missing from the notebook */
{
  const t = fresh(); const { S } = t;
  for (let i = 0; i < 3; i += 1) S().addDrops();
  catchTip(t); S().noteCoincidence();
  let r = S().rows.at(-1); assert.equal(r.mu, '—');
  for (const re of [/tip on the mirror/, /top of the lens/, /lens alone/, /R of face A not measured/]) assert.ok(re.test(r.note), r.note);
  measureR(t, 'a');
  r = S().rows.at(-1); assert.ok(!/not measured/.test(r.note), 'the radius, measured afterwards, is used'); assert.ok(/tip on the mirror/.test(r.note), 'the zeros must come before the reading');
  assert.equal(S().analysis.nGood, 0); assert.equal(S().analysis.mu, null);
  mirrorZero(t); topZero(t); dry(t); wet(t); assert.equal(S().analysis.nGood, 1);
  ok.push('a coincidence noted without the mirror reading, the lens reading or the lens-alone reading gives no μ and the line says which is missing; R measured later is taken up, the zeros must come first');
}

/* 4 ── μ does not depend on the lens or the face */
{
  const mus = []; const text = [];
  for (const lensId of ['L20', 'L15']) for (const face of ['a', 'b']) {
    const { row } = experiment({ lensId, face }); near(row.muN, LIQUIDS.water.n, 0.014, `μ with ${lensId} face ${face}`); near(row.RN, LENSES[lensId].faces[face], 0.45, `R of ${lensId} ${face}`);
    mus.push(row.muN); text.push(`${lensId} ${face.toUpperCase()}: R ${row.RN.toFixed(1)}, F ${row.FN.toFixed(1)}`);
  }
  near(Math.max(...mus) - Math.min(...mus), 0, 0.016, 'spread of μ');
  ok.push(`both lenses, both faces give μ = ${mus.map((m) => m.toFixed(3)).join(', ')} (${text.join('; ')}): F changes with R, μ does not`);
}

/* 5 ── the four liquids */
{
  const out = [];
  for (const id of Object.keys(LIQUIDS)) { const { row } = experiment({ liquidId: id }); near(row.muN, LIQUIDS[id].n, 0.016, `μ of ${id}`); out.push(`${id} ${row.muN.toFixed(3)} (${LIQUIDS[id].n})`); }
  ok.push(`the four liquids: ${out.join(', ')}`);
}

/* 6 ── too few drops: two images */
{
  const t = fresh(); const { S } = t; mirrorZero(t); topZero(t); dry(t);
  S().addDrops(); assert.equal(S().V, DROPS); assert.ok(S().vw.share > 0.1, 'part of the light still crosses air');
  const w = wet(t, 0); assert.ok(/two images/.test(w.row.note), w.row.note); assert.equal(S().message.key, 'reading-flagged'); assert.ok(S().vw.second, 'there is a second image to be seen');
  const full = wet(t, 2); assert.ok(!/two images/.test(full.row.note)); assert.equal(S().vw.second, null);
  ok.push(`one drop leaves the rim of the viewed part dry (two images) and the line is flagged; two more drops spread it, one image, and F = ${full.row.FN.toFixed(2)} cm`);
}

/* 7 ── too much liquid floats the lens */
{
  const t = fresh(); const { S } = t; mirrorZero(t); topZero(t); dry(t); const good = wet(t, 3).row;
  S().wipe(); let n = 0; while (S().V <= fullVolume(LENSES.L20.faces.a, LENSES.L20.ap) + DROPS) { S().addDrops(); n += 1; }
  assert.ok(S().above > -0.5); const w = wet(t, 0); assert.ok(/ran out/.test(w.row.note), w.row.note); assert.ok(w.row.FN > good.FN - 1e-6, 'the lifted lens pushes the image up');
  for (let i = 0; i < 40; i += 1) S().addDrops(); assert.equal(S().message.key, 'flooded');
  ok.push(`after ${n} drops the liquid has run out round the lens, which floats: the reading is flagged; the dropper stops at a flooded mirror`);
}

/* 8 ── the stand off the middle, and parallax left in */
{
  const t = fresh(); const { S } = t; mirrorZero(t); topZero(t); S().setClamp(zero(S) + 25); const c0 = centre(t); near(c0, S().d.cen, 0.06, 'the stand found the middle of the lens');
  S().setSlide(c0 + 1); catchTip(t); assert.ok(Math.abs(S().vw.off) > SEE_SIDE); S().noteCoincidence(); assert.equal(S().log.at(-1).flags.side, true);
  S().setSlide(c0); const r = catchTip(t); S().noteCoincidence(); assert.equal(S().log.at(-1).flags.side, false); assert.equal(S().log.at(-1).flags.parallax, false);
  S().setClamp(r.x + 0.8); S().noteCoincidence(); assert.equal(S().log.at(-1).flags.parallax, true); assert.equal(S().message.key, 'reading-flagged');
  S().setClamp(zero(S) + 8); assert.equal(S().vw.real, false, 'nearer than the focus there is no real image'); S().noteCoincidence(); assert.equal(S().log.at(-1).flags.noImage, true);
  ok.push('1 cm off the middle puts the image beside the tip; 8 mm of missed height leaves parallax; below the focus there is no image — each reading flagged');
}

/* 9 ── evaporation */
{
  const t = fresh(); const { S } = t; S().setLiquid('turpentine'); mirrorZero(t); topZero(t); dry(t);
  S().addDrops(); S().addDrops(); const v0 = S().V; const first = wet(t, 0).row; assert.ok(!/two images/.test(first.note), first.note); assert.ok(S().V < v0, 'turpentine goes on evaporating');
  let last = first; for (let i = 0; i < 4; i += 1) { catchTip(t); S().noteCoincidence(); last = S().rows.at(-1); }
  assert.ok(/two images/.test(last.note), `left alone, the drops no longer cover the viewed part: ${last.note}`);
  const w = fresh(); mirrorZero(w); topZero(w); dry(w); w.S().addDrops(); w.S().addDrops(); const vw = w.S().V; catchTip(w); w.S().noteCoincidence(); assert.equal(w.S().V, vw, 'water does not go in a few minutes');
  ok.push(`turpentine thins from ${v0.toFixed(2)} to ${S().V.toFixed(2)} cm³ over five readings, and the last, with the rim dry again, is flagged; water does not`);
}

/* 10 ── the wrong face on the spherometer */
{
  const t = fresh(); const { S } = t; mirrorZero(t); topZero(t); dry(t); wet(t); measureR(t, 'b');
  const r = S().rows.at(-1); assert.equal(r.mu, '—'); assert.ok(/R of face A not measured/.test(r.note), r.note); assert.ok(S().radii['L20.b'] && !S().radii['L20.a']);
  measureR(t, 'a'); assert.equal(S().rows.at(-1).valid, true);
  ok.push('R of the face that is not lying on the mirror is recorded, but μ waits for the radius of the face that shapes the liquid');
}

/* 11 ── the spherometer readings are kept per instrument */
{
  const t = fresh(); const { S } = t; measureR(t, 'a', { instrument: 'sp100' }); const r100 = S().radii['L20.a'].R; measureR(t, 'a', { instrument: 'sp50' }); const r50 = S().radii['L20.a'].R;
  near(r100, LENSES.L20.faces.a, 0.4, 'R with sp100'); near(r50, LENSES.L20.faces.a, 0.4, 'R with sp50'); assert.equal(S().radii['L20.a'].n, 1, 'only the readings of the instrument in use count');
  ok.push(`R of face A with two spherometers: ${r100.toFixed(2)} and ${r50.toFixed(2)} cm (true ${LENSES.L20.faces.a}); each takes its own plane-glass reading and legs`);
}

/* 12 ── three sets come to μ; the true values wait */
{
  const t = fresh(); const { S } = t; measureR(t, 'a'); mirrorZero(t); topZero(t);
  S().reveal(); assert.equal(S().message.key, 'reveal-early'); assert.equal(S().revealed, false);
  for (let i = 0; i < 3; i += 1) { dry(t); wet(t); S().wipe(); }
  const a = S().analysis; assert.equal(a.nGood, 3); near(a.mu, LIQUIDS.water.n, 0.012, 'mean μ'); assert.equal(a.flags.length, 0, a.flags.join('; '));
  assert.equal(a.spread[0].points.length, 3); assert.equal(a.summary.find((x) => x.key === 'mu').actual, LIQUIDS.water.n); near(a.summary.find((x) => x.key === 'f1').actual, trueF1(LENSES.L20), 1e-9, 'true f₁');
  S().reveal(); assert.equal(S().revealed, true);
  ok.push(`three sets: μ = ${a.mu.toFixed(4)} ± ${a.muSd.toFixed(4)}, nothing flagged, the true values shown only when asked after three`);
}

/* 13 ── switching, clearing, resetting */
{
  const { t } = experiment(); const { S } = t;
  S().addDrops(); S().setLiquid('glycerine'); assert.equal(S().V, 0, 'a new liquid starts on a dry mirror'); assert.equal(S().rows.length, 0); S().setLiquid('water'); assert.equal(S().rows.length, 1);
  S().clearRows(); assert.equal(S().rows.length, 0); assert.ok(S().log.some((e) => e.kind === 'mirror') && S().log.some((e) => e.kind === 'coincide' && e.V <= 0), 'clearing the table keeps the zeros and lens-alone readings');
  S().setLens('L15'); assert.equal(S().surfaces.faceA.R, LENSES.L15.faces.a * 10); assert.equal(S().surface, 'plane'); assert.ok(S().above >= -1e-9);
  const n = S().log.length; const m = S().sLog.length; const d = JSON.stringify(S().d);
  S().reset(); assert.equal(S().log.length, n); assert.equal(S().sLog.length, m, 'a fresh bench keeps both notebooks'); assert.equal(JSON.stringify(S().d), d); assert.equal(S().V, 0); assert.equal(S().lensId, 'L20'); assert.equal(typeof S().reset, 'function');
  S().reveal(); assert.match(S().message.title, /good sets/, 'after a reset the lab’s own reveal is still the one, not the spherometer’s'); assert.ok(S().peek().d.cen > 0, 'and its own view of the bench'); S().setLens('zz'); assert.equal(S().lensId, 'L20'); S().setLiquid('mercury'); assert.equal(S().liquidId, 'water');
  ok.push('a new liquid, lens or face wipes the mirror; the table follows the liquid; clearing keeps the zeros; a fresh bench keeps both notebooks and is the same untidy bench');
}

/* 14 ── the light paths */
{
  const t = fresh(); const { S } = t; mirrorZero(t); topZero(t); dry(t); wet(t); S().setShowRays('on');
  const paths = S().rays; assert.ok(paths.length >= 4 && paths.some((p) => p.kind === 'out'));
  const h = S().tipH; const g = S().peek();
  for (const p of paths.filter((q) => q.kind === 'in')) near(p.pts[0][0], -h, 1e-6, 'every path starts at the tip');
  for (const p of paths.filter((q) => q.kind === 'out')) { const [xa, ya] = p.pts[0]; const [xb, yb] = p.pts.at(-1); near(ya + ((-h - xa) * (yb - ya)) / (xb - xa), g.needle.y, 0.2, 'at coincidence the returning light passes through the tip'); }
  assert.ok(Math.abs(S().vw.scale + 1) < 0.15, `a real inverted image the size of the tip’s own: ${S().vw.scale.toFixed(2)}`); S().setShowRays('off'); assert.equal(S().rays, null);
  ok.push(`the paths run from the tip through the lens and the liquid to the mirror and back through the tip (lens ${(thickness(LENSES.L20) * 10).toFixed(1)} mm thick), image inverted, magnification ${S().vw.scale.toFixed(2)}`);
}

console.log(ok.map((l, i) => `  ✓ ${i + 1}. ${l}`).join('\n'));
console.log(`\n${ok.length} checks passed`);
