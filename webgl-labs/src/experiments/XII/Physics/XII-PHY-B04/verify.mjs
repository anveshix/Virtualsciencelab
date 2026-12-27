/**
 * verify.mjs — XII-PHY-B04 as a student works it. A robot at the bench, through the store's own actions, doing what the sheet says and reading what the
 * pictures show (the blur of a line on the card, the shift of the pin against the image): the heights, the index correction with the needle, the convex
 * lens's own picture I₁ found and noted, the concave lens put in between and moved to five distances from I₁, the card slid to the new sharp picture each
 * time, f = uv/(u − v) for each, the mean, the power and the 1/v–1/u graph; then each of the mistakes the sheet warns about, on purpose, and what each
 * does to the notebook and to f.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { createConcaveLensBench } from '../../../../shared/lensbench/createConcaveLensBench.js';
import { CONCAVES, CONVEXES } from '../../../../shared/lensbench/concavelens.js';
import { NEEDLE } from '../../../../shared/optics/optics.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const fresh = () => { const use = createConcaveLensBench(); return { use, S: () => use.getState() }; };
const grid = (a, b, step) => { const n = Math.max(0, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => Number((a + i * step).toFixed(3))); };
const floor = ({ S }) => (S().lens2On === 'in' ? S().lens2X : S().lensX) + 3;

/** Slide the card, reading how thick and faint the wires are (the blur): coarse across the bench, then fine, then the middle of the stretch where it is as sharp as it gets. */
function catchCard(t, lo = floor(t), hi = 99) {
  const { S } = t; const sig = (x) => { S().setScreenX(x); return S().vw.sigma; };
  let best = { x: lo, s: Infinity };
  for (const x of grid(lo, hi, 0.25)) { const s = sig(x); if (s < best.s) best = { x, s }; }
  const xs = grid(Math.max(lo, best.x - 1.8), Math.min(hi, best.x + 1.8), 0.05).map((x) => [x, sig(x)]);
  const smin = Math.min(...xs.map((p) => p[1]));
  const sharp = xs.filter((p) => p[1] <= smin + 0.01);
  const x = (sharp[0][0] + sharp.at(-1)[0]) / 2;
  S().setScreenX(x); return { x, stretch: sharp.at(-1)[0] - sharp[0][0], sigma: smin };
}
/** Move the pin until it stays put against the image from both head positions (read to a pixel of the picture, 140 to the cm): the middle of the stretch where it does. */
function catchPin(t, lo = floor(t), hi = 99) {
  const { S } = t; const gap = (x) => { S().setScreenX(x); const p = S().pin; return p.real && p.seen[0] ? Math.abs(p.shifts[1] - p.shifts[0]) : Infinity; };
  let best = { x: lo, g: Infinity };
  for (const x of grid(lo, hi, 0.25)) { const g = gap(x); if (g < best.g) best = { x, g }; }
  const still = [];
  for (const x of grid(Math.max(lo, best.x - 1.8), Math.min(hi, best.x + 1.8), 0.05)) { S().setScreenX(x); const p = S().pin; if (p.real && p.seen[0] && Math.round(p.shifts[1] * 140) - Math.round(p.shifts[0] * 140) === 0) still.push(x); }
  if (!still.length) return null;
  const x = (still[0] + still.at(-1)) / 2; S().setScreenX(x); return { x, stretch: still.at(-1) - still[0] + 0.05 };
}
const align = ({ S }) => { S().setLensY(0); S().setLens2Y(0); S().setScreenY(0); };
/** The index correction of the concave lens against the card: n touches of the needle (the concave lens goes in for it, and stays in). */
function index({ S }, n = 3) { S().setLens2On('in'); S().setNeedle('v'); for (let i = 0; i < n; i += 1) S().noteIndex(); S().setNeedle('off'); }
/** With the concave lens away: find the convex lens's own sharp picture and note it. */
function findI1(t, how = 'card') {
  const { S } = t; S().setLens2On('out'); S().setScreenKind(how);
  const r = how === 'pin' ? catchPin(t, S().lensX + 3, 99) : catchCard(t, S().lensX + 3, 99);
  assert.ok(r, `the robot found I₁ with the ${how}`); S().noteImage1(); return r;
}
/** Put the concave lens u cm in front of I₁ by the student's own marks (the card out of the way first), and slide the card to the new sharp picture. */
function placeL2(t, u) {
  const { S } = t; S().setLens2On('out'); S().setScreenX(99); S().setLens2On('in');
  S().setLens2X(S().i1.mark + (S().analysis.ev ?? 0) - u);
}
function read(t, u, how = 'card') {
  const { S } = t; placeL2(t, u);
  const c = how === 'pin' ? catchPin(t, S().lens2X + 3, 99) : catchCard(t, S().lens2X + 3, 99);
  assert.ok(c, `the robot found I₂ with the ${how} at u = ${u}`); S().record(); return c;
}
const U = [5, 6.5, 8, 9.5, 10.5];
const fTrue = (S) => CONCAVES[S().concaveId].f;
const bench = (o = {}) => { const t = fresh(); const { S } = t; if (o.convex) S().setConvex(o.convex); if (o.concave) S().setConcave(o.concave); if (o.mask) S().setAperture(o.mask); align(t); return t; };
/** A whole careful run: index correction, I₁, five readings. */
function worked(o = {}, us = U, how = 'card') { const t = bench(o); index(t); findI1(t, how); for (const u of us) read(t, u, how); return t; }

/* 1 ─ the bench as it stands */
{
  const { S } = fresh(); const s = S();
  assert.equal(s.convexId, 'A'); assert.equal(s.concaveId, 'D'); assert.equal(s.aperture, 'medium'); assert.equal(s.lens2On, 'out'); assert.equal(s.screenKind, 'card'); assert.equal(s.needle, null);
  assert.ok(Math.abs(s.lensY) >= 0.3 && Math.abs(s.screenY) >= 0.25, 'the uprights are not at one height to begin with');
  assert.ok(Object.values(s.d).every((x) => Math.abs(x) >= 0.2 && Math.abs(x) <= 0.6), 'each upright has an index error of 2 to 6 mm');
  assert.ok(s.vw.real && s.vw.sigma > 0.07 && s.i1 === null, 'the convex lens makes a real image, but the card is nowhere near it to begin with and I₁ is not noted');
  assert.equal(s.rows.length, 0); assert.equal(s.analysis.summary.length, 0);
  assert.ok(s.objectX < s.lensX && s.lensX < s.lens2X && s.lens2X < s.screenX, 'the lamp, the convex lens, the concave lens and the card stand in that order');
  near(S().peek().f, -15.13, 0.01, 'f of concave lens D (paraxial, with its thickness)'); near(S().peek().f1, 14.706, 0.001, 'f of convex lens A');
  near(S().peek().i1.x, 64.3, 0.8, 'I₁ of the convex lens alone');
  assert.ok(Math.abs(Math.abs(CONCAVES.D.f) - 15) < 1 && Math.abs(CONCAVES.E.f + 20.13) < 0.01 && CONCAVES.F.f < CONCAVES.E.f, 'the three concave lenses are different, and all negative');
  ok.push('the bench starts the way a real one is found: the uprights at different heights, each with an index error of 2–6 mm, the card nowhere near the convex lens\'s image; no focal length is on any readout, and the concave lenses are −15.1, −20.1 and −28.8 cm in the glass');
}

/* 2 ─ the carriages: nothing passes through anything, and the bench says why */
{
  const t = fresh(); const { S } = t;
  S().setLens2On('in'); assert.equal(S().lens2On, 'in');
  S().setLens2X(S().lensX + 1); near(S().lens2X, S().lensX + 4, 1e-6, 'the concave lens stops 4 cm from the convex lens'); assert.equal(S().message.key, 'blocked');
  S().setLensX(S().lens2X + 6); near(S().lensX, S().lens2X - 4, 1e-6, 'the convex lens stops 4 cm short of the concave lens');
  S().setScreenX(S().lens2X + 1); near(S().screenX, S().lens2X + 3, 1e-6, 'the card stops 3 cm beyond the concave lens');
  S().setObjectX(S().lensX - 1); near(S().objectX, S().lensX - 5, 1e-6, 'the lamp stops 5 cm from the convex lens');
  S().setLens2On('out'); S().setScreenX(S().lensX + 4); S().setLens2On('in');
  assert.equal(S().lens2On, 'out'); assert.equal(S().message.key, 'no-room');
  ok.push('four carriages in a row: the lamp, the convex lens, the concave lens and the card cannot pass through one another, each stops where its neighbour is, and a concave lens cannot be put in when there is no room between the convex lens and the card');
}

/* 3 ─ the knitting needle: the index correction for both u and v */
{
  const t = fresh(); const { S } = t; align(t);
  S().setNeedle('v'); assert.equal(S().needle, null); assert.equal(S().message.key, 'needle-out');
  S().noteIndex(); assert.equal(S().message.key, 'no-needle'); assert.equal(S().analysis.ev, null);
  S().setLens2On('in'); const was = S().screenX; S().setNeedle('v'); assert.equal(S().needle, 'v');
  const gap = () => (S().screenX + S().d.scr) - (S().lens2X + S().d.lens2);
  near(gap(), NEEDLE, 1e-6, 'the planes of the concave lens and the card are exactly 20.0 cm apart with the needle in');
  assert.ok(Math.abs((S().screenX - S().lens2X) - NEEDLE) > 0.15, 'but the marks under the two uprights are not 20.0 cm apart: the index error shows');
  S().setScreenX(S().screenX - 5); assert.equal(S().message.key, 'locked');
  S().setLens2X(S().lens2X - 3); near(gap(), NEEDLE, 1e-6, 'the card rides with the concave lens while the needle holds them');
  S().record(); assert.equal(S().message.key, 'needle-on'); assert.equal(S().rows.length, 0);
  for (let i = 0; i < 3; i += 1) S().noteIndex();
  const truth = S().d.scr - S().d.lens2;
  near(S().analysis.ev, truth, 0.1, 'three touches give the correction'); assert.equal(S().analysis.nv, 3);
  S().setNeedle('off'); assert.equal(S().needle, null); near(S().screenX, was, 1e-6, 'taking the needle away puts the card back where it was');
  S().setNeedle('v'); S().setLens2On('out'); assert.equal(S().needle, null, 'putting the concave lens away takes the needle with it');
  ok.push(`the needle: its ends touch the concave lens and the card (planes 20.00 cm apart, marks ${Math.abs(NEEDLE - (S().analysis.ev ?? 0)).toFixed(2)} apart), the card rides with the lens, nothing else moves it, three touches give the one correction ${S().analysis.ev.toFixed(2)} cm (the bench's own ${truth.toFixed(2)}), and a reading cannot be recorded with the needle in`);
}

/* 4 ─ I₁: the convex lens alone, found with the card and noted */
{
  const t = bench(); const { S } = t;
  S().setLens2On('in'); S().noteImage1(); assert.equal(S().message.key, 'i1-in'); assert.equal(S().i1, null);
  S().setLens2On('out');
  S().noteImage1(); assert.equal(S().message.key, 'i1-rough', 'noted from a blurred picture: the bench says it is not sharp');
  const c = catchCard(t, S().lensX + 3, 99);
  S().noteImage1(); assert.equal(S().message.key, 'i1');
  const truth = S().peek().i1.x - S().d.scr;
  near(S().i1.mark, truth, 0.5 + c.stretch / 2, 'I₁ noted at the mark of the card');
  assert.ok(c.stretch > 0.3 && c.stretch < 2.5 && c.sigma < 0.04, `the sharp stretch is ${c.stretch.toFixed(2)} cm long, as thin as the eye and the glass allow`);
  assert.equal(S().i1Stale, false);
  S().setObjectX(S().objectX + 2); assert.equal(S().i1Stale, true, 'the lamp moved: I₁ is out of date');
  S().setObjectX(S().objectX - 2); assert.equal(S().i1Stale, false, 'put back, it is as it was');
  S().setLensX(S().lensX + 1); assert.equal(S().i1Stale, true, 'the convex lens moved: I₁ is out of date'); S().setLensX(S().lensX - 1);
  S().setAperture('small'); assert.equal(S().i1Stale, true, 'the mask changed: I₁ is out of date'); S().setAperture('medium'); assert.equal(S().i1Stale, false);
  S().setObjectX(S().lensX - 8); S().setScreenX(S().lensX + 20); S().noteImage1(); assert.equal(S().message.key, 'i1-none', 'a lamp inside the focus of the convex lens: no real image to note'); assert.equal(S().vw.real, false);
  ok.push(`I₁: the convex lens's picture caught on the card (sharp over ${c.stretch.toFixed(2)} cm) and noted at ${S().i1.mark.toFixed(2)}; a blurred picture is noted but the bench says so; it goes out of date when the lamp, the convex lens or its mask is touched; and a lamp inside the focus has none`);
}

/* 5 ─ five readings at once-careful: f from the rows, the mean, the power, the graph */
{
  const t = worked({ mask: 'medium' }); const { S } = t; const a = S().analysis; const rows = S().rows; const f = fTrue(S);
  assert.equal(rows.length, 5); assert.ok(rows.every((r) => r.valid), `all five readings are good: ${rows.map((r) => r.note).join(' | ')}`);
  near(a.ev, S().d.scr - S().d.lens2, 0.1, 'the index correction'); assert.equal(a.n, 5); assert.equal(a.nGood, 5);
  rows.forEach((r, i) => near(r.uN, U[i], 0.35, `u of reading ${i + 1}`));
  rows.forEach((r) => assert.ok(r.vN > r.uN && r.fN < 0, 'v is greater than u and f is negative: a concave lens always sends the image farther on'));
  near(a.fMean, f, 0.04 * Math.abs(f), 'f, the mean of uv/(u − v)'); near(a.power, 100 / f, 0.35, 'the power in dioptre');
  assert.ok(a.slope > 0.85 && a.slope < 1.15, `the 1/v–1/u graph has slope ${a.slope.toFixed(3)}, about +1`); near(a.fGraph, f, 0.06 * Math.abs(f), 'f from the intercept of the graph');
  assert.equal(a.graph.length, 1); assert.equal(a.graph[0].points.length, 5); assert.equal(a.spread[0].points.length, 5);
  assert.equal(a.uvGraph.length, 2); assert.equal(a.uv.length, 5); assert.ok(a.uv.every((p, i, all) => (i === 0 || p[0] >= all[i - 1][0]) && p[1] > p[0]), 'the v–u points are in order of u and all above the line v = u');
  const curve = a.uvGraph[0].line; assert.ok(curve.length === 25 && curve.every((p) => p[1] >= p[0] - 0.011) && curve.at(-1)[0] < Math.abs(a.fGraph), 'the dashed curve is the student\'s own f drawn out: v = u|f|/(|f| − u), rising without end as u nears |f|');
  assert.ok(curve.at(-1)[1] <= 1.3 * Math.max(...a.uv.map((p) => p[1])) + 0.02, 'and it is cut off before it leaves the graph');
  assert.ok(rows.every((r) => Number(r.P) < 0 && r.P !== '—'), 'every row has a (negative) power');
  const keys = ['trial', 's1', 'lens2', 's2', 'u', 'v', 'f', 'P', 'method', 'note']; assert.ok(rows.every((r) => keys.every((k) => k in r)), 'every column of the table has a value');
  assert.ok(!a.flags.length, `no flags on a careful run: ${a.flags}`);
  // the small u rows are the least reliable, the larger ones the best
  assert.ok(Math.abs(rows[0].fN - f) > Math.abs(rows[3].fN - f) - 0.05, 'at small u f is the most sensitive to each mark and to the thickness of the glass');
  ok.push(`a careful run (lens A, D, 3.6 cm mask): index correction ${a.ev.toFixed(2)}, I₁ at ${S().i1.mark.toFixed(2)}, five readings at u = 5 to 10.5 give f = ${rows.map((r) => r.fN.toFixed(2)).join(', ')}; mean ${a.fMean.toFixed(2)} ± ${a.fSd.toFixed(2)} (the glass: ${f.toFixed(2)}), power ${a.power.toFixed(2)} D, the graph's slope ${a.slope.toFixed(3)} and its intercept give ${a.fGraph.toFixed(2)}`);
}

/* 5b ─ the whole convex lens: the final picture cannot be made sharp, and the notebook says so */
{
  const t = worked({ mask: 'full' }, [6.5, 8, 9.5]); const { S } = t; const rows = S().rows;
  assert.ok(rows.every((r) => r.valid && /aberration/.test(r.note)), `with the whole convex lens the pictures are soft at their best: ${rows.map((r) => r.note).join(' | ')}`);
  assert.ok(S().analysis.notes.blurred === 3 && S().analysis.flags.some((x) => /soft/.test(x)), 'and the notebook counts them');
  near(S().analysis.fMean, fTrue(S), 0.05 * Math.abs(fTrue(S)), 'f from the whole lens');
  ok.push(`the whole convex lens (no mask): the aberration keeps the final picture soft at any card position — ${rows.length} readings flagged "${rows[0].note}" — and f is ${S().analysis.fMean.toFixed(2)}`);
}

/* 6 ─ physics: v follows u; the final image is real only while u < |f|; past I₁ there is none */
{
  const t = worked({ mask: 'medium' }, [8]); const { S } = t; const f = fTrue(S);
  const row = S().rows[0]; const vWant = (row.uN * Math.abs(f)) / (Math.abs(f) - row.uN);
  near(row.vN, vWant, 0.06 * vWant, 'v of the final image against the thin-lens value from the u read'); near(S().peek().vw.vs, row.vN, 0.3, 'the v in the row is the true distance of the card from the concave lens');
  // u beyond |f|: no real image; the concave lens only spreads the converging light more slowly
  placeL2(t, 16); assert.equal(S().vw.real, false, 'u greater than |f|: no real image'); assert.equal(S().peek().vw.beyond, false);
  S().setScreenX(80); const st = S().vw; assert.ok(!st.real && st.sigma > 0.2, 'the card shows only a glow');
  S().record(); const last = S().rows.at(-1); assert.equal(last.valid, false); assert.match(last.note, /no real image/);
  assert.equal(S().analysis.nGood, 1, 'a line with no image is kept, flagged, and not counted');
  // the concave lens past I₁: it gets light that is already spreading
  S().setLens2X(S().i1.mark + 3.5); assert.equal(S().peek().vw.beyond, true, 'past I₁'); assert.equal(S().vw.real, false);
  S().record(); const l2 = S().rows.at(-1); assert.equal(l2.valid, false); assert.match(l2.note, /past I₁/);
  // the concave lens right against the convex lens: no image either wherever the card is
  S().setLens2X(S().lensX + 4); assert.equal(S().peek().vw.beyond, false);
  const vw = S().vw; assert.ok(vw.real === false || vw.focus.x - S().peek().L2.x > 40, 'a concave lens too near the convex lens: no image on the bench');
  ok.push(`v from u: at u = ${row.uN.toFixed(2)} the card stands v = ${row.vN.toFixed(2)} cm from the concave lens (thin lens ${vWant.toFixed(2)}); u = 16 > |f| gives no image at all and the line is kept but not counted; the concave lens past I₁ gets spreading light and gives none; right behind the convex lens the image is off the bench`);
}

/* 7 ─ the mistakes, one at a time */
{
  // 7a no index correction
  const good = worked({ mask: 'medium' }, [8]); const fGood = good.S().rows[0].fN;
  const t = bench({ mask: 'medium' }); const { S } = t; findI1(t); read(t, 8);
  const r = S().rows[0]; assert.ok(/no index correction/.test(r.note), 'the row says there is no index correction'); assert.equal(S().analysis.notes.noIndex, 1);
  const eTrue = S().d.scr - S().d.lens2; const f = fTrue(S);
  const eNo = Math.abs(r.fN - f); const eYes = Math.abs(fGood - f);
  assert.ok(eNo > 2 * eYes + 0.2, `without the index correction f is off by ${eNo.toFixed(2)} cm (${(100 * eNo / Math.abs(f)).toFixed(0)}%), with it by ${eYes.toFixed(2)}; the correction was ${eTrue.toFixed(2)}`);
  // 7b the concave lens off the lamp's height
  const h = bench({ mask: 'medium' }); index(h); findI1(h); h.S().setLens2Y(1.6); read(h, 8);
  assert.ok(/not at the lamp/.test(h.S().rows[0].note) && h.S().analysis.notes.heights === 1, 'the heights are flagged');
  // 7c a blurred card
  const b = bench({ mask: 'medium' }); index(b); findI1(b); placeL2(b, 8); { const c = catchCard(b); b.S().setScreenX(c.x + 3.2); } b.S().record();
  assert.ok(/blurred|soft/.test(b.S().rows[0].note) && b.S().analysis.notes.blurred === 1, 'a card 3 cm from the sharp picture: the row says the picture is blurred');
  assert.ok(b.S().message.key === 'reading-flagged' && b.S().message.tone === 'warn', 'and the bench says the reading is not good');
  // 7d I₁ out of date
  const s = bench({ mask: 'medium' }); index(s); findI1(s); s.S().setObjectX(s.S().objectX + 1.5); read(s, 8);
  assert.ok(/after I₁ was noted/.test(s.S().rows[0].note) && s.S().analysis.notes.stale === 1, 'the lamp moved after I₁ was noted: flagged');
  // 7e a poorly located I₁ goes into every u
  const p = bench({ mask: 'medium' }); index(p); p.S().setLens2On('out'); const c0 = catchCard(p, p.S().lensX + 3, 99); p.S().setScreenX(c0.x + 1.6); p.S().noteImage1();
  assert.equal(p.S().message.key, 'i1-rough'); read(p, 8); read(p, 6.5);
  const du = p.S().rows.map((q) => q.uN - q.uTrue);
  assert.ok(du.every((x) => Math.abs(x - 1.6) < 0.5), `I₁ noted 1.6 cm from the sharp place: every u is out by ${du.map((x) => x.toFixed(2)).join(', ')}`);
  // 7f u near |f|: flagged
  const n = bench({ convex: 'B', mask: 'medium' }); n.S().setObjectX(3); n.S().setLensX(26); index(n); findI1(n); read(n, 12);
  assert.ok(n.S().rows[0].valid && /near \|f\|/.test(n.S().rows[0].note), `u near |f|: ${n.S().rows[0].note}`);
  // 7g small u: flagged
  const q = bench({ mask: 'medium' }); index(q); findI1(q); read(q, 3.2);
  assert.ok(/u is small/.test(q.S().rows[0].note), `u very small: ${q.S().rows[0].note}`);
  ok.push(`each mistake does what it should: no index correction (flagged, and f off by ${eNo.toFixed(2)} cm against ${eYes.toFixed(2)} with it), a lens off the lamp\'s height, a blurred card, I₁ left behind when the lamp is moved, I₁ itself noted badly (every u out by as much), u near |f| where the image is far and badly defined, and u so small that f hangs on the thickness of the glass`);
}

/* 8 ─ the pin, and the mask that takes it away */
{
  const t = bench({ mask: 'full' }); const { S } = t; index(t); findI1(t, 'pin');
  assert.ok(S().screenKind === 'pin' && S().pin.real, 'with the pin chosen the convex lens\'s image is in the air');
  for (const u of [6.5, 8]) read(t, u, 'pin');
  const rs = S().rows; const f = fTrue(S);
  assert.ok(rs.length === 2 && rs.every((r) => r.valid && r.method === 'pin' && !/parallax/.test(r.note)), `two readings by parallax: ${rs.map((r) => r.note).join(' | ')}`);
  near(S().analysis.fMean, f, 0.05 * Math.abs(f), 'f by parallax');
  // moved 6 mm off the image the pin slides against it, one way and then the other
  const x0 = S().peek().vw.focus.x - S().d.scr;
  S().setScreenX(x0 + 0.6); const a = S().pin.shifts.slice(); S().setScreenX(x0 - 0.6); const b = S().pin.shifts.slice();
  assert.ok(a[0] * b[0] < 0 && Math.abs(a[0]) > 0.015 && Math.abs(b[0]) > 0.015, `6 mm either side of the image the pin slides against it one way and then the other (${a[0].toFixed(3)}, ${b[0].toFixed(3)} cm)`);
  // a narrow beam: stopped down to 2 cm, the beam beyond the concave lens is too narrow for the eye to follow the image from the sides
  const s2 = bench({ mask: 'small' }); index(s2); findI1(s2); s2.S().setScreenKind('pin'); placeL2(s2, 10); s2.S().setScreenX(s2.S().peek().vw.focus.x - s2.S().d.scr);
  assert.equal(s2.S().pin.seen[0], false, 'behind the 2 cm mask the final beam is narrower than the head\'s movement: the image is lost from the side');
  s2.S().record(); assert.ok(/eye outside the beam/.test(s2.S().rows.at(-1).note), 'and the reading is flagged');
  ok.push(`the pin: f = ${rs.map((r) => r.fN.toFixed(2)).join(', ')} by parallax; 6 mm off the image it slides against it one way and then the other; behind the 2 cm mask the final beam is too narrow for the eye to follow, and the bench says to open the lens or use the card`);
}

/* 9 ─ the other lenses, each with a notebook of its own */
{
  const t = worked({ mask: 'medium' }, [6.5, 8, 9.5]); const { S } = t;
  const fD = S().analysis.fMean; assert.equal(S().rows.length, 3);
  S().setConcave('E'); assert.equal(S().rows.length, 0); assert.equal(S().analysis.n, 0, 'lens E has a notebook of its own'); assert.equal(S().i1Stale, false, 'changing the concave lens does not move I₁');
  for (const u of [6.5, 8, 9.5, 11]) read(t, u);
  const fE = S().analysis.fMean; near(fE, CONCAVES.E.f, 0.05 * Math.abs(CONCAVES.E.f), 'f of lens E'); assert.ok(fE < fD, 'E is weaker: its f is more negative');
  S().setConcave('F'); for (const u of [8, 10, 12, 14]) read(t, u);
  const fF = S().analysis.fMean; near(fF, CONCAVES.F.f, 0.06 * Math.abs(CONCAVES.F.f), 'f of lens F');
  S().setConcave('D'); assert.equal(S().rows.length, 3, 'back on lens D its three lines are still there'); near(S().analysis.fMean, fD, 1e-9, 'and its mean unchanged');
  S().setConvex('C'); assert.equal(S().i1Stale, true, 'a different convex lens: I₁ is not where it was');
  // the weaker convex lens C needs the whole bench: lamp at the end, convex lens well along, so that I₁ falls where the concave lens and the card still fit
  const conv = bench({ convex: 'C', mask: 'medium' }); conv.S().setLensX(43); conv.S().setObjectX(3); index(conv); findI1(conv); for (const u of [5, 6.5, 8]) read(conv, u);
  near(conv.S().analysis.fMean, CONCAVES.D.f, 0.06 * Math.abs(CONCAVES.D.f), 'f of D measured with convex lens C');
  const conv2 = bench({ convex: 'B' }); conv2.S().setObjectX(3); conv2.S().setLensX(26); index(conv2); findI1(conv2); for (const u of [6, 8, 10]) read(conv2, u);
  near(conv2.S().analysis.fMean, CONCAVES.D.f, 0.05 * Math.abs(CONCAVES.D.f), 'f of D measured with convex lens B');
  ok.push(`three concave lenses, three convex lenses: lenses D, E, F read ${fD.toFixed(2)}, ${fE.toFixed(2)}, ${fF.toFixed(2)} cm (the glass: ${CONCAVES.D.f.toFixed(2)}, ${CONCAVES.E.f.toFixed(2)}, ${CONCAVES.F.f.toFixed(2)}), each with its own notebook; D measured with convex lenses A, B and C gives the same f within a few per cent`);
}

/* 10 ─ what the interface shows: reveal, rays, reset */
{
  const t = worked({ mask: 'medium' }, [6.5, 8]); const { S } = t;
  S().reveal(); assert.equal(S().revealed, false); assert.equal(S().message.key, 'reveal-early');
  read(t, 9.5); S().reveal(); assert.equal(S().revealed, true);
  const sm = S().analysis.summary.find((r) => r.key === 'fMean'); near(sm.actual, CONCAVES.D.f, 0.01, 'the true value revealed'); assert.ok(sm.actual < 0);
  const ev = S().analysis.summary.find((r) => r.key === 'ev'); near(ev.actual, S().d.scr - S().d.lens2, 1e-9, 'the true index correction revealed');
  assert.equal(S().rays, null); S().setShowRays('on');
  assert.ok(Array.isArray(S().rays) && S().rays.some((p) => p.kind === 'in') && S().rays.some((p) => p.kind === 'out'), 'light paths in and out of the two lenses');
  const out = S().rays.filter((p) => p.kind === 'out' && p.tag === 'axis'); const yEnd = out.map((p) => p.pts.at(-1)[1]);
  assert.ok(S().rays.every((p) => p.pts.length >= 2), 'every path has two ends at least');
  S().setLens2On('out'); S().setShowRays('on'); assert.ok(S().rays.length > 0);
  const rows = S().rows.length; const bench0 = S().bench; const d0 = JSON.stringify(S().d);
  S().reset(); assert.equal(S().rows.length, rows, 'a fresh bench keeps the notebook'); assert.equal(S().bench, bench0 + 1); assert.equal(JSON.stringify(S().d), d0, 'and is the same untidy bench');
  assert.equal(S().lens2On, 'out'); assert.equal(S().i1, null); assert.equal(S().needle, null);
  S().clearRows(); assert.equal(S().rows.length, 0); assert.equal(S().analysis.n, 0);
  ok.push('reveal waits for three good readings and then shows the true f and the true index correction beside the student\'s; the light paths run through both lenses; a fresh bench is the same untidy bench with the notebook kept, and the table can be cleared');
}

console.log(ok.map((l, i) => `  ✓ ${i + 1}. ${l}`).join('\n'));
console.log(`\n${ok.length} checks passed`);
