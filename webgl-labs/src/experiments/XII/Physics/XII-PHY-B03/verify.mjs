/**
 * verify.mjs — XII-PHY-B03 as a student works it. A robot at the lens bench, through the store's own actions, doing what the sheet says and reading
 * what the pictures show (the blur of a line on the card, the shift of the pin against the image): rough f from the distant window, the index
 * corrections with the needle, the heights, six readings at 1.5 f to 4 f (moving the lens along the rail so that both the lamp and the card fit), and
 * f from the rows, from the u–v curve and its 45° line, and from the 1/u–1/v graph; then each of the mistakes the sheet warns about, on purpose, and
 * what each does to the notebook and to f.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { createOpticalBench } from '../../../../shared/optics/createOpticalBench.js';
import { LENS_ELEMENT, LENSES } from '../../../../shared/lensbench/lenselement.js';
import { NEEDLE } from '../../../../shared/optics/optics.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const fresh = () => { const use = createOpticalBench(LENS_ELEMENT); return { use, S: () => use.getState() }; };

/** Slide the card, reading how thick and faint the wires are (the blur), and settle in the middle of the stretch where it is as sharp as it gets. */
function catchCard({ S }, guess, span = 4) {
  const xs = [];
  for (let x = Math.max(guess - span, S().lensX + 3); x <= Math.min(guess + span, 99) + 1e-9; x += 0.05) { S().setScreenX(x); xs.push([x, S().vw.sigma]); }
  const best = Math.min(...xs.map((p) => p[1]));
  const sharp = xs.filter((p) => p[1] <= best + 0.01);
  const x = (sharp[0][0] + sharp.at(-1)[0]) / 2;
  S().setScreenX(x); return { x, stretch: sharp.at(-1)[0] - sharp[0][0] };
}
/** Move the pin until it stays put against the image from both head positions (read to a pixel of the picture, 140 to the cm): the middle of the stretch where it does. */
function catchPin({ S }, guess, span = 3) {
  const still = [];
  for (let x = Math.max(guess - span, S().lensX + 3); x <= Math.min(guess + span, 99) + 1e-9; x += 0.05) {
    S().setScreenX(x); const p = S().pin;
    if (p.real && p.seen[0] && Math.round(p.shifts[1] * 140) - Math.round(p.shifts[0] * 140) === 0) still.push(x);
  }
  if (!still.length) return null;
  const x = (still[0] + still.at(-1)) / 2; S().setScreenX(x); return { x, stretch: still.at(-1) - still[0] + 0.05 };
}
const align = ({ S }) => { S().setLensY(0); S().setScreenY(0); };
/** The bench measure of the index corrections: n touches each. */
function indexes({ S }, n = 3) { for (const w of ['u', 'v']) { S().setNeedle(w); for (let i = 0; i < n; i += 1) S().noteIndex(); S().setNeedle('off'); } }
function rough(t) {
  const { S } = t;
  S().setObject('window'); catchCard(t, S().lensX + 15, 14); S().noteRough(); S().setObject('lamp');
  return S().analysis.rough.f;
}
/** Put the lens where both the lamp (u from it) and the screen (v the other side) fit on the bench, then lamp and screen where they belong. */
function lay(t, u, v) {
  const { S } = t;
  const lens = Math.min(Math.max(50, 3 + u + 2), 98 - v);
  S().setObjectX(3); S().setScreenX(99); S().setLensX(lens);
  S().setObjectX(lens - u + (S().analysis.eu ?? 0));
  return lens + v - (S().analysis.ev ?? 0);
}
/** Readings at the given multiples of f (the rough f, corrected by whatever index corrections have been measured by now). */
function readings(t, ks, how = 'card') {
  const { S } = t;
  const f1 = S().analysis.rough.f; if (how === 'pin') S().setScreenKind('pin');
  const stretch = [];
  for (const k of ks) {
    const v = (k * f1) / (k - 1); const guess = lay(t, k * f1, v);
    stretch.push((how === 'pin' ? catchPin(t, guess, Math.max(3, 0.12 * v)) : catchCard(t, guess, Math.max(4, 0.12 * v)))?.stretch ?? 0);
    S().record();
  }
  return stretch;
}
const KS = [1.6, 1.8, 2.0, 2.4, 3.0, 4.0];
const fTrue = (S) => LENSES[S().lensId].f;
const bench = (lens, mask) => { const t = fresh(); t.S().setLens(lens); t.S().setAperture(mask); align(t); return t; };

/* 1 ─ the bench as it stands */
{
  const { S } = fresh(); const s = S();
  assert.equal(s.lensId, 'A'); assert.equal(s.object, 'lamp'); assert.equal(s.screenKind, 'card'); assert.equal(s.needle, null);
  assert.ok(Math.abs(s.lensY) >= 0.35 && Math.abs(s.screenY) >= 0.25, 'the uprights are not at one height to begin with');
  assert.ok(Object.values(s.d).every((x) => Math.abs(x) >= 0.2 && Math.abs(x) <= 0.6), 'each upright has an index error of 2 to 6 mm');
  assert.ok(s.vw.real && s.vw.sigma > 0.07, 'the card is not at the image to begin with: the picture is blurred');
  assert.equal(s.rows.length, 0); assert.equal(s.analysis.summary.length, 0);
  near(S().peek().f, 14.706, 0.001, 'f of lens A (paraxial, with the thickness term)');
  assert.ok(s.objectX < s.lensX && s.lensX < s.screenX, 'the lamp is to the left of the lens and the screen to the right');
  ok.push('the bench starts the way a real one is found: the uprights at different heights, each with an index error of 2–6 mm, the card nowhere near the image; the lens\'s focal length is on no readout');
}

/* 2 ─ the window: a rough f for each lens, from where the picture is sharpest, and the lenses are not alike */
{
  const got = {};
  for (const id of ['A', 'B', 'C']) {
    const t = fresh(); t.S().setLens(id); align(t);
    t.S().setNeedle('v'); for (let i = 0; i < 3; i += 1) t.S().noteIndex(); t.S().setNeedle('off');
    const f = rough(t); got[id] = f;
    near(f, LENSES[id].f, 0.04 * LENSES[id].f, `rough f of lens ${id}`);
    assert.ok(f < LENSES[id].f + 0.05, 'the full lens focuses a far window a little nearer than the paraxial focus: spherical aberration');
  }
  assert.ok(got.B < got.A && got.A < got.C, 'the three lenses are different: B shortest, then A, then C');
  const t = fresh(); t.S().setObject('window'); catchCard(t, 65, 14); t.S().noteRough();
  assert.ok(t.S().vw.sigma < 0.04 && t.S().rows.length === 0 && t.S().analysis.rough, 'the window noted: sharp, a rough f in the notebook, no table line');
  const t2 = fresh(); t2.S().setObject('window'); t2.S().setScreenKind('pin'); t2.S().noteRough();
  assert.equal(t2.S().message.key, 'no-card'); t2.S().setScreenKind('card'); t2.S().setObject('lamp'); t2.S().noteRough();
  assert.equal(t2.S().message.key, 'no-window');
  ok.push(`a rough f from the distant window: A ${got.A.toFixed(1)}, B ${got.B.toFixed(1)}, C ${got.C.toFixed(1)} cm (the glass: ${Object.values(LENSES).map((l) => l.f.toFixed(1)).join(', ')}); it is refused without the window or without the card`);
}

/* 3 ─ the needle: the index corrections of the lamp and the screen uprights, measured to a millimetre */
{
  const { S } = fresh();
  S().setNeedle('u');
  const lens0 = S().lensX; near(S().objectX, lens0 + S().d.lens - NEEDLE - S().d.obj, 1e-6, 'the lamp rides 20 cm behind the lens plane');
  S().setObjectX(S().objectX + 5); assert.equal(S().message.key, 'locked');
  S().setLensX(lens0 - 4); near(S().objectX, S().lensX + S().d.lens - NEEDLE - S().d.obj, 1e-6, 'the lamp follows the lens while the needle holds it');
  S().setLensX(lens0);
  for (let i = 0; i < 4; i += 1) S().noteIndex();
  S().setNeedle('v'); for (let i = 0; i < 4; i += 1) S().noteIndex(); S().setNeedle('off');
  const a = S().analysis; const d = S().d;
  near(a.eu, d.lens - d.obj, 0.1, 'the lamp upright\'s correction'); near(a.ev, d.scr - d.lens, 0.1, 'the screen upright\'s correction');
  S().setObject('window'); S().setNeedle('u'); assert.equal(S().message.key, 'needle-window'); assert.equal(S().needle, null);
  S().setObject('lamp'); S().setLensX(14); S().setNeedle('u'); assert.equal(S().message.key, 'no-room'); assert.equal(S().needle, null, 'no needle where the lamp would be off the bench');
  S().setLensX(80); S().setNeedle('v'); assert.equal(S().message.key, 'no-room'); assert.equal(S().needle, null);
  S().setLensX(50); S().setNeedle('v'); S().setLensX(90); assert.ok(S().lensX <= 78.01 && S().screenX <= 99, 'with the needle on the screen side the lens cannot go where the card would be pushed off the bench'); S().setNeedle('off');
  ok.push(`the knitting needle: the lamp rides behind the lens and cannot be moved; four touches each give the corrections ${a.eu.toFixed(2)} and ${a.ev.toFixed(2)} cm (the bench's own: ${(d.lens - d.obj).toFixed(2)}, ${(d.scr - d.lens).toFixed(2)}); it needs the lamp`);
}

/* 4 ─ a full set with the card: f from the rows, the u–v curve and the graph; lens A, the whole lens */
let fFull;
{
  const t = fresh(); const { S } = t;
  indexes(t); align(t); rough(t);
  const stretch = readings(t, KS);
  const a = S().analysis; const f = fTrue(S);
  assert.equal(a.nGood, 6, 'six good readings'); assert.equal(S().rows.length, 6); assert.ok(S().rows.every((r) => r.note === ''), 'none of the six lines carries a complaint');
  near(a.fMean, f, 0.03 * f, 'f from the rows, the whole lens'); fFull = a.fMean;
  assert.ok(a.fMean < f + 0.02, 'spherical aberration pulls the sharpest picture towards the lens: f comes out a little short');
  near(a.slope, -1, 0.06, 'the slope of 1/v against 1/u');
  near(a.fGraph, f, 0.045 * f, 'f from the intercepts of the graph');
  assert.ok(a.f45 !== null && Math.abs(a.f45 - f) < 0.05 * f, `f from the u–v curve and its 45° line: ${a.f45?.toFixed(2)}`);
  assert.ok(a.uvGraph.length === 2 && a.uvGraph[0].points.length === 6 && a.uvGraph[0].line.length === 2, 'the u–v graph has the six points, the 45° line and the point where they meet');
  assert.ok(stretch[0] > stretch[5], `the sharp stretch is longer for the far lamp than for the near one ... of the image distances (${stretch[0].toFixed(2)} cm near, ${stretch[5].toFixed(2)} cm far)`) ;
  ok.push(`six readings with the card, whole lens A: f = ${a.fMean.toFixed(2)} (rows), ${a.f45.toFixed(2)} (45° line), ${a.fGraph.toFixed(2)} (graph; slope ${a.slope.toFixed(3)}) against the glass's ${f.toFixed(2)}: a little short, as aberration makes it`);
}

/* 5 ─ the stop: aberration against brightness */
{
  const fs = {}; const widths = {}; const dim = {};
  for (const mask of ['full', 'medium', 'small']) {
    const t = bench('A', mask); indexes(t); rough(t); const st = readings(t, KS);
    fs[mask] = t.S().analysis.fMean; widths[mask] = st[2]; dim[mask] = t.S().vw.bright;
  }
  const f = LENSES.A.f;
  assert.ok(Math.abs(fs.small - f) < Math.abs(fs.medium - f) && Math.abs(fs.medium - f) < Math.abs(fs.full - f), `less aberration with a smaller opening: errors ${['full', 'medium', 'small'].map((m) => (fs[m] - f).toFixed(3)).join(', ')} cm`);
  near(fs.small, f, 0.012 * f, 'f with the 2 cm stop');
  assert.ok(widths.small > widths.full, `the depth of focus is longer with the small stop (${widths.small.toFixed(2)} cm against ${widths.full.toFixed(2)})`);
  assert.ok(dim.small < dim.full / 4, 'and the picture is fainter');
  ok.push(`the stop: f errors ${['full', 'medium', 'small'].map((m) => `${m} ${(fs[m] - f).toFixed(2)}`).join(', ')} cm; the sharp stretch ${widths.full.toFixed(1)} → ${widths.small.toFixed(1)} cm at 2 f; the picture ${(dim.full / dim.small).toFixed(0)} times fainter`);
}

/* 6 ─ lens B and lens C each have a notebook of their own, and their own f */
{
  const t = fresh(); const { S } = t; indexes(t); align(t); rough(t); readings(t, KS); const fa = S().analysis.fMean;
  S().setLens('B'); assert.equal(S().rows.length, 0); assert.equal(S().analysis.nGood, 0);
  S().setAperture('medium'); rough(t); readings(t, [1.6, 2.0, 2.6, 3.4]);
  near(S().analysis.fMean, LENSES.B.f, 0.03 * LENSES.B.f, 'f of lens B');
  S().setLens('C'); S().setAperture('medium'); rough(t); readings(t, [1.6, 2.0, 2.6]);
  near(S().analysis.fMean, LENSES.C.f, 0.03 * LENSES.C.f, 'f of lens C');
  S().setLens('A'); assert.equal(S().rows.length, 6); near(S().analysis.fMean, fa, 1e-9, 'lens A\'s notebook is as it was');
  ok.push(`lens B: f = ${LENSES.B.f.toFixed(2)} found as the notebook says; lens C: ${LENSES.C.f.toFixed(2)}; and lens A's six lines are still there`);
}

/* 7 ─ the pin: parallax gives the same f with less scatter than the card, and a narrow beam blunts it */
{
  const t = bench('A', 'medium'); const { S } = t; indexes(t); rough(t);
  const wide = readings(t, [1.6, 2.0, 2.6, 3.4], 'pin');
  const a = S().analysis; const f = fTrue(S);
  assert.ok(a.nGood === 4 && S().rows.every((r) => r.note === ''), 'four good readings by parallax');
  near(a.fMean, f, 0.015 * f, 'f by parallax'); assert.ok(a.fSd < 0.12, `the readings by parallax agree: sd ${a.fSd.toFixed(3)} cm`);
  const fPin = a.fMean; const sd = a.fSd;
  // 6 mm either side of the image the pin slides against it one way and then the other
  const xi = S().vw.focus.x; const dScr = S().d.scr;
  S().setScreenX(xi - dScr + 0.6); const p1 = S().pin.shifts[0]; S().setScreenX(xi - dScr - 0.6); const p2 = S().pin.shifts[0];
  assert.ok(p1 * p2 < 0 && Math.abs(p1) * 140 > 0.4, 'the pin slides against the image one way beyond it and the other way short of it');
  const u = bench('A', 'small'); indexes(u); rough(u); const narrow = readings(u, [1.6, 2.0, 2.6, 3.4], 'pin');
  assert.ok(narrow.every((x, i) => x > wide[i]), `a narrow beam lets the head move less: the pin is as good as still over ${narrow.map((x) => x.toFixed(2)).join(', ')} cm instead of ${wide.map((x) => x.toFixed(2)).join(', ')}`);
  near(u.S().analysis.fMean, f, 0.006 * f, 'f by parallax with the 2 cm stop (almost no aberration)');
  ok.push(`the pin: f = ${fPin.toFixed(3)} cm from four distances, sd ${sd.toFixed(3)}; 6 mm either side of the image it slides against it, one way and then the other; behind the 2 cm stop the head can move less and the pin is as good as still over a longer stretch (${narrow[0].toFixed(2)} against ${wide[0].toFixed(2)} cm)`);
}

/* 8 ─ the mistakes the sheet warns about */
{
  // no index correction
  const t = bench('A', 'medium'); const { S } = t; rough(t);
  readings(t, KS);
  const wrong = S().analysis.fMean;
  assert.ok(S().rows.every((r) => /no index correction/.test(r.note)), 'every line says there was no index correction');
  const t2 = bench('A', 'medium'); indexes(t2); rough(t2); readings(t2, KS);
  assert.ok(Math.abs(wrong - LENSES.A.f) > 1.5 * Math.abs(t2.S().analysis.fMean - LENSES.A.f) && Math.abs(wrong - LENSES.A.f) > 0.15, `without the corrections f = ${wrong.toFixed(2)} (with them ${t2.S().analysis.fMean.toFixed(2)})`);
  // the uprights at different heights
  const t3 = fresh(); indexes(t3); rough(t3); const { S: S3 } = t3;
  S3().setLensY(0.8); S3().setScreenY(0); S3().setObjectX(S3().lensX - 30 + S3().analysis.eu); catchCard(t3, S3().lensX + 30, 8); S3().record();
  assert.ok(/not at the lamp/.test(S3().rows[0].note), 'a lens 8 mm off the lamp\'s height is flagged');
  // the lamp too near the focus
  S3().setLensY(0); S3().setScreenY(0); S3().setObjectX(S3().lensX - 10 + S3().analysis.eu); S3().setScreenX(S3().lensX + 30);
  assert.ok(!S3().vw.real && S3().rows.length === 1, 'a lamp 10 cm from a lens of 14.7: no real image');
  S3().record(); assert.ok(S3().rows[1].valid === false && /no real image/.test(S3().rows[1].note) && S3().analysis.n === 2 && S3().analysis.nGood === 1, 'the line is kept, marked, and not counted');
  assert.ok(S3().vw.real === false && S3().rays === null);
  ok.push('the mistakes: without the corrections every line says so and f is out by ' + Math.abs(wrong - LENSES.A.f).toFixed(2) + ' cm; a lens off the lamp\'s height is flagged; a lamp inside the focus gives a line that is kept but not counted');
}

/* 9 ─ the u–v curve needs a reading on each side of u = v */
{
  const t = bench('A', 'medium'); const { S } = t; indexes(t); rough(t);
  readings(t, [2.4, 3.0, 4.0]);
  assert.equal(S().analysis.f45, null, 'three readings on one side of 2 f: no 45° point');
  assert.equal(S().analysis.uvGraph.length, 1);
  readings(t, [1.5, 1.8]);
  assert.ok(S().analysis.f45 !== null && Math.abs(S().analysis.f45 - LENSES.A.f) < 0.06 * LENSES.A.f, 'with readings on both sides it appears');
  ok.push(`the u–v graph's 45° point appears only when there are readings on both sides of u = v (f = ${S().analysis.f45.toFixed(2)})`);
}

/* 10 ─ the true values wait; the rays are a teaching aid; the bench keeps its carriages apart */
{
  const t = bench('A', 'medium'); const { S } = t; indexes(t); rough(t);
  S().reveal(); assert.equal(S().revealed, false); assert.equal(S().message.key, 'reveal-early');
  readings(t, [1.6, 2.0, 2.6]); S().reveal(); assert.equal(S().revealed, true);
  assert.ok(S().analysis.summary.some((r) => r.key === 'fMean' && Math.abs(r.actual - LENSES.A.f) < 1e-9), 'the true f is given beside the result');
  assert.ok(!/R = 2f/.test(S().analysis.summary.map((r) => r.label).join(' ')), 'a lens has no radius to report');
  S().setShowRays(true);
  assert.ok(S().rays && S().rays.some((p) => p.kind === 'in') && S().rays.some((p) => p.kind === 'out'), 'the paths of the light are drawn from the lamp, through the glass');
  S().setObjectX(S().lensX - 10); assert.ok(S().rays.some((p) => p.kind === 'virtual'), 'a lamp inside the focus: the rays that come out seem to come from a point behind the lamp');
  S().setObject('window'); assert.ok(S().rays.every((p) => p.pts.every((q) => Number.isFinite(q[0]) && Number.isFinite(q[1]))), 'the window\'s rays are finite');
  S().setObject('lamp'); S().setShowRays(false); assert.equal(S().rays, null);
  S().setLensX(S().objectX + 1); assert.equal(S().message.key, 'blocked'); assert.ok(S().lensX >= S().objectX + 5 - 1e-9, 'the lens cannot be pushed through the lamp');
  S().setScreenX(S().lensX); assert.equal(S().message.key, 'blocked'); assert.ok(S().screenX >= S().lensX + 3 - 1e-9);
  S().setObject('window'); S().setLensX(10); assert.ok(S().lensX < 20, 'with the window as the object the lens can go where the lamp had been');
  S().setObject('lamp'); assert.ok(S().objectX <= S().lensX - 5 + 1e-9, 'and the lamp comes back to the left of it');
  ok.push('the true values wait for three good readings and then stand beside the student\'s own; the rays are drawn through the glass (virtual ones for a lamp inside the focus); two carriages cannot pass; a lamp that is put away is pushed ahead of the lens, never through it');
}

/* 11 ─ the bench does not move on its own, and a fresh bench is a fresh bench */
{
  const t = fresh(); const { S } = t; indexes(t); rough(t); readings(t, [1.6, 2.0, 2.6]);
  const before = S().rows.length; S().reset();
  assert.equal(S().rows.length, before, 'the notebook stays'); assert.equal(S().lensX, 50); assert.equal(S().objectX, 14); assert.equal(S().screenX, 88);
  assert.ok(S().vw.sigma > 0.07 && Math.abs(S().lensY) >= 0.35, 'the bench is untidy again');
  S().clearRows(); assert.equal(S().rows.length, 0); assert.ok(S().analysis.eu !== null, 'the corrections are kept when the table is cleared');
  ok.push('a fresh bench puts the uprights back and untidies the heights; the notebook stays; clearing the table keeps the index corrections');
}

console.log(ok.map((s) => `  ok   ${s}`).join('\n'));
console.log(`\n${ok.length} checks passed.`);
