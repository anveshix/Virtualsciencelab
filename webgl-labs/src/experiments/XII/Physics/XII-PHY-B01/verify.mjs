/**
 * verify.mjs — XII-PHY-B01 as a student works it. A robot at the bench, through the store's own actions, doing what the sheet says and
 * reading what the pictures show (the blur of a line on the card, the shift of the pin against the image, the marks under the lenses):
 * rough f from the distant window, the index corrections with the needle, the heights, six readings with the card (bracketing the
 * sharp stretch) and with the pin, f from the rows and from the graph; then each of the mistakes the sheet warns about, on purpose,
 * and what each does to the notebook and to f.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { createOpticalBench } from '../../../../shared/optics/createOpticalBench.js';
import { MIRRORS, NEEDLE, PIN_SEEN } from '../../../../shared/optics/optics.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const fresh = () => { const use = createOpticalBench(); return { use, S: () => use.getState() }; };

/** Slide the card, reading how thick and faint the wires are (the blur), and settle in the middle of the stretch where it is as sharp as it gets. */
function catchCard({ S }, guess, span = 4) {
  const xs = [];
  for (let x = guess - span; x <= guess + span + 1e-9; x += 0.05) { S().setScreenX(x); xs.push([x, S().vw.sigma]); }
  const best = Math.min(...xs.map((p) => p[1]));
  const sharp = xs.filter((p) => p[1] <= best + 0.01);
  const x = (sharp[0][0] + sharp.at(-1)[0]) / 2;
  S().setScreenX(x); return x;
}
/** Move the pin until it stays put against the image from both head positions (the shifts read to a pixel of the picture, 140 to the cm): the middle of the stretch where it does. */
function catchPin({ S }, guess, span = 3) {
  const still = [];
  for (let x = guess - span; x <= guess + span + 1e-9; x += 0.05) {
    S().setScreenX(x); const p = S().pin;
    if (p.real && p.seen[0] && Math.round(p.shifts[1] * 140) - Math.round(p.shifts[0] * 140) === 0) still.push(x);
  }
  if (!still.length) return null;
  const x = (still[0] + still.at(-1)) / 2; S().setScreenX(x); return x;
}
const align = ({ S }) => { S().setMirrorY(0); S().setScreenY(0); };
/** The bench measure of the index corrections: three touches each. */
function indexes({ S }, n = 3) {
  for (const w of ['u', 'v']) { S().setNeedle(w); for (let i = 0; i < n; i += 1) S().noteIndex(); S().setNeedle('off'); }
}
function rough(t) {
  const { S } = t;
  S().setObject('window'); catchCard(t, S().mirrorX + 15, 12); S().noteRough(); S().setObject('lamp');
  return S().analysis.rough.f;
}
/** Readings at the given multiples of the rough f (as corrected by whatever index corrections have been measured by now). */
function readings(t, f0, ks, how = 'card') {
  const { S } = t;
  if (how === 'pin') S().setScreenKind('pin');
  const f1 = S().analysis.rough ? S().analysis.rough.f : f0;
  for (const k of ks) {
    S().setObjectX(S().mirrorX + k * f1 - (S().analysis.eu ?? 0));
    const vg = (k * f1) / (k - 1);
    const guess = S().mirrorX + vg - (S().analysis.ev ?? 0);
    if (how === 'pin') catchPin(t, guess, Math.max(3, 0.12 * vg)); else catchCard(t, guess, Math.max(4, 0.12 * vg));
    S().record();
  }
}
const KS = [1.5, 1.8, 2.2, 2.7, 3.3, 4.0];
const truth = (S) => S().peek().f;
const noteOf = (S, i) => S().rows[i].note;

/* 1 ─ the bench as it stands */
{
  const { S } = fresh();
  const s = S();
  assert.equal(s.mirrorId, 'A'); assert.equal(s.object, 'lamp'); assert.equal(s.screenKind, 'card'); assert.equal(s.needle, null);
  assert.ok(Math.abs(s.mirrorY) >= 0.35 && Math.abs(s.screenY) >= 0.25, 'the uprights are not at one height to begin with');
  assert.ok(Object.values(s.d).every((x) => Math.abs(x) >= 0.2 && Math.abs(x) <= 0.6), 'each upright has an index error of 2 to 6 mm');
  assert.ok(s.vw.real && s.vw.sigma > 0.07, 'the card is not at the image to begin with: the picture is blurred');
  assert.equal(s.rows.length, 0); assert.equal(s.analysis.summary.length, 0);
  assert.equal(S().peek().f, 15.1);
  ok.push('the bench starts the way a real one is found: the uprights at different heights, each with an index error of 2–6 mm, the card nowhere near the image; the mirror\'s focal length is not on any readout');
}

/* 2 ─ the needle: the index corrections */
{
  const t = fresh(); const { S } = t;
  S().setObjectX(60); S().setScreenX(40);
  S().setNeedle('u');
  const g = S().peek();
  near(g.obj.x - g.m.xv, NEEDLE, 1e-9, 'the needle fixes the true gap at 20.0 cm');
  const was = S().objectX;
  S().setObjectX(70); assert.equal(S().objectX, was, 'the needle holds the upright');
  assert.equal(S().message.key, 'locked');
  S().setMirrorX(12); const g2 = S().peek(); near(g2.obj.x - g2.m.xv, NEEDLE, 1e-9, 'move the mirror and the upright goes with it');
  S().setMirrorX(10);
  for (let i = 0; i < 3; i += 1) S().noteIndex();
  S().setNeedle('off'); near(S().objectX, 60, 1e-9, 'the upright goes back where it was');
  S().setNeedle('v'); for (let i = 0; i < 3; i += 1) S().noteIndex(); S().setNeedle('off'); near(S().screenX, 40, 1e-9, 'and so does the screen');
  const a = S().analysis; const d = S().d;
  near(a.eu, d.obj - d.mir, 0.08, 'the lamp\'s correction measured with the needle'); near(a.ev, d.scr - d.mir, 0.08, 'the screen\'s');
  assert.equal(a.nu, 3); assert.equal(a.nv, 3);
  S().setNeedle('u'); S().setObject('window'); assert.equal(S().needle, null, 'the window takes the lamp\'s place: the needle is put away');
  ok.push('the knitting needle: the 20.0 cm gap is set between the planes exactly, the upright is held and follows the mirror, it goes back where it was; three touches each give the lamp\'s and the screen\'s index corrections to within 0.08 cm of the hidden errors');
}

/* 3 ─ the distant window: a rough f */
{
  const t = fresh(); const { S } = t;
  S().setObject('window');
  catchCard(t, S().mirrorX + 15, 12);
  assert.ok(S().vw.sigma < 0.04, 'the window\'s picture is sharp on the card');
  S().noteRough(); const r = S().analysis.rough.f;
  const dd = S().d;
  near(r, truth(S) - (dd.scr - dd.mir), 0.4, 'rough f from the window: the true distance less the two index errors, to the depth of focus');
  assert.ok(Math.abs(r - truth(S)) < 1.5, 'and so a rough value, good to a centimetre or so');
  S().setObject('lamp'); S().noteRough(); assert.equal(S().message.key, 'no-window');
  ok.push(`the distant window: its picture is sharp on the card at ${r.toFixed(1)} cm from the pole — a rough f, good to a few millimetres plus the index error`);
}

/* 4 ─ the full experiment, with the card */
{
  const t = fresh(); const { S } = t;
  const f0 = rough(t); indexes(t); align(t);
  assert.ok(Math.abs(S().vw.off) < 1.5);
  readings(t, f0, KS);
  const a = S().analysis; const f = truth(S);
  assert.equal(a.n, 6); assert.equal(a.nGood, 6);
  near(a.fMean, f, 0.2, 'mean of uv/(u+v) from six readings with the card, corrected');
  near(a.fGraph, f, 0.3, 'f from the intercepts of the graph');
  near(a.slope, -1, 0.04, 'the graph has slope −1');
  assert.ok(a.f45 !== null && Math.abs(a.f45 - f) < 0.06 * f && a.uvGraph[0].points.length === 6, `f from the u–v curve and its 45° line: ${a.f45?.toFixed(2)}`);
  near(a.R, 2 * f, 0.4, 'R = 2f');
  assert.ok(a.fSd < 0.15, `the six values agree: sd ${a.fSd}`);
  assert.ok(S().rows.every((r) => r.notes.length === 0), `clean readings carry no complaints: ${S().rows.map((r) => r.note).join(' | ')}`);
  const mid = S().rows[2]; near(Number(mid.m), Number(mid.v) / Number(mid.u), 0.002, 'm = v/u');
  S().reveal(); assert.equal(S().revealed, true);
  ok.push(`rough f, two index corrections, one height, six readings from 1.5 f to 4 f with the card: f = ${a.fMean.toFixed(2)} (true ${f}), from the graph ${a.fGraph.toFixed(2)}, from the 45° line ${a.f45.toFixed(2)}, slope ${a.slope.toFixed(3)}, R = ${a.R.toFixed(1)}; no complaints in the notebook`);
}

/* 5 ─ with the pin, by parallax */
{
  const t = fresh(); const { S } = t;
  const f0 = rough(t); indexes(t); align(t);
  readings(t, f0, KS, 'pin');
  const a = S().analysis; const f = truth(S);
  assert.equal(a.nGood, 6, `six pin readings: ${S().rows.map((r) => r.note).join(' | ')}`);
  near(a.fMean, f, 0.12, 'mean of uv/(u+v) from six readings with the pin');
  assert.ok(a.fSd < 0.1, `the pin readings agree: sd ${a.fSd}`);
  ok.push(`the pin: six readings by parallax (the pin that stays put against the image from both sides): f = ${a.fMean.toFixed(3)} (true ${f}) with a spread of ${a.fSd.toFixed(3)} — sharper than the card`);
}

/* 6 ─ the mirrors differ: B and C, each worked at its own scale */
for (const id of ['B', 'C']) {
  const t = fresh(); const { S } = t;
  S().setMirror(id);
  const f0 = rough(t); indexes(t); align(t);
  readings(t, f0, KS);
  const a = S().analysis; const f = truth(S);
  assert.equal(a.nGood, 6, `${id}: ${S().rows.map((r) => r.note).join(' | ')}`);
  near(a.fMean, f, 0.25, `mirror ${id}: f`);
  near(a.R, MIRRORS[id].R, 0.5, `mirror ${id}: R`);
  ok.push(`mirror ${id} (R = ${MIRRORS[id].R} cm): f = ${a.fMean.toFixed(2)} from six readings, R = ${a.R.toFixed(1)}`);
}

/* 7 ─ the mistakes, one at a time */
{
  /* no index correction */
  const t = fresh(); const { S } = t;
  const f0 = rough(t); align(t); readings(t, f0, KS);
  const a = S().analysis; const d = S().d; const f = truth(S);
  assert.equal(a.eu, null); assert.ok(S().rows.every((r) => /no index correction/.test(r.note)), 'every row says the index correction was not applied');
  const bias = a.fMean - f;
  near(bias, -0.25 * ((d.obj - d.mir) + (d.scr - d.mir)), 0.13, 'f is out by about minus a quarter of the two index errors together: u and v are both read short by them');
  assert.ok(Math.abs(bias) > 0.15, `and it is worth correcting: ${bias}`);
  assert.ok(a.notes.noIndex === 6);

  /* the bench left unaligned: the picture misses the card, and the notebook knows */
  const u = fresh(); const U = u.S;
  const g0 = rough(u); indexes(u);
  U().setObjectX(U().mirrorX + 1.5 * g0 - U().analysis.eu); U().setMirrorY(1.6); U().setScreenY(0);
  catchCard(u, U().mirrorX + 1.5 * g0 / 0.5, 4); U().record();
  assert.match(U().rows[0].note, /off the card/); assert.match(U().rows[0].note, /lamp’s height/);
  assert.equal(U().message.key, 'reading-flagged');

  /* a blurred picture */
  const b = fresh(); const B = b.S; const h0 = rough(b); indexes(b); align(b);
  B().setObjectX(B().mirrorX + 2.2 * h0 - B().analysis.eu); const v0 = B().mirrorX + (2.2 * h0) / 1.2; catchCard(b, v0, 4); B().nudge('screen', 1.6); B().record();
  assert.match(B().rows[0].note, /blurred|soft/);

  /* inside the focus: no image, no value of f, and the notebook says so */
  const c = fresh(); const C = c.S; const k0 = rough(c); indexes(c); align(c);
  C().setObjectX(C().mirrorX + 0.6 * k0 - C().analysis.eu); C().setScreenX(40); C().record();
  assert.equal(C().vw.real, false); assert.match(C().rows[0].note, /no real image/); assert.equal(C().rows[0].valid, false);
  assert.equal(C().analysis.nGood, 0); assert.equal(C().analysis.fMean, null);

  /* a bench with a narrow mask: the pin test cannot be done */
  const e = fresh(); const E = e.S; const m0 = rough(e); indexes(e); align(e);
  E().setAperture('small'); E().setScreenKind('pin'); E().setObjectX(E().mirrorX + 2.7 * m0 - E().analysis.eu); E().setScreenX(E().mirrorX + (2.7 * m0) / 1.7);
  assert.equal(E().pin.seen[0], false, 'with the mirror stopped down to 2 cm the image is lost when the head moves'); E().record();
  assert.match(E().rows[0].note, /outside the beam/);
  ok.push(`mistakes leave their marks: no index correction (f out by ${bias.toFixed(2)} cm, about a quarter of the two errors, every row noted); a mirror 1.6 cm off the lamp's height (image off the card, flagged); a card 1.6 cm from the image (blurred, flagged); a lamp inside the focus (no real image, row kept but not counted, no f); the pin with the mirror stopped down to 2 cm (the image is lost when the head moves)`);
}

/* 8 ─ the aperture: what it does to the picture and to the reading */
{
  const t = fresh(); const { S } = t;
  const f0 = rough(t); indexes(t); align(t);
  S().setObjectX(S().mirrorX + 2.2 * f0 - S().analysis.eu);
  const spans = {};
  for (const ap of ['small', 'medium', 'full']) {
    S().setAperture(ap); const v = S().mirrorX + (2.2 * f0) / 1.2; catchCard(t, v, 4);
    const best = S().vw.sigma; const x0 = S().screenX; let lo = x0; let hi = x0;
    while (S().vw.sigma < 0.04 && lo > x0 - 6) { lo -= 0.05; S().setScreenX(lo); }
    S().setScreenX(x0); while (S().vw.sigma < 0.04 && hi < x0 + 6) { hi += 0.05; S().setScreenX(hi); }
    spans[ap] = { width: hi - lo, best, bright: S().vw.bright };
    S().setScreenX(x0);
  }
  assert.ok(spans.small.width > 1.8 * spans.medium.width && spans.medium.width > 1.4 * spans.full.width, `the sharp stretch lengthens as the mirror is stopped down: ${JSON.stringify(spans)}`);
  assert.ok(spans.small.bright < spans.medium.bright && spans.medium.bright < spans.full.bright, 'and the picture dims');
  ok.push(`the aperture: the stretch of bench over which the picture looks sharp is ${spans.small.width.toFixed(2)} cm with the 2 cm mask, ${spans.medium.width.toFixed(2)} with 4 cm and ${spans.full.width.toFixed(2)} with the whole mirror — and the picture dims as the mask closes`);
}

/* 9 ─ the notebook: determinism, reset, reveal, clear */
{
  const run = () => {
    const t = fresh(); const { S } = t; const f0 = rough(t); indexes(t); align(t); readings(t, f0, KS.slice(0, 4));
    return JSON.stringify(S().rows.map((r) => [r.u, r.v, r.f, r.note])) + JSON.stringify(S().analysis.summary.map((x) => x.value));
  };
  assert.equal(run(), run(), 'the same actions give the same notebook, to the last figure');
  const t = fresh(); const { S } = t; const f0 = rough(t); indexes(t); align(t);
  S().reveal(); assert.equal(S().revealed, false); assert.equal(S().message.key, 'reveal-early');
  readings(t, f0, KS.slice(0, 3)); S().reveal(); assert.equal(S().revealed, true);
  near(S().analysis.summary.find((x) => x.key === 'fMean').actual, 15.1, 1e-9, 'the true value is attached to the result');
  const rows = S().rows.length; const log = S().log.length;
  S().reset(); assert.equal(S().rows.length, rows, 'a fresh bench keeps the notebook'); assert.equal(S().log.length, log);
  assert.equal(S().revealed, false); assert.equal(S().objectX, 52);
  assert.deepEqual(S().d, t.S().d);
  /* each mirror keeps its own notebook; the table and the result follow the mirror on the upright */
  S().setMirror('B'); assert.equal(S().rows.length, 0); assert.equal(S().analysis.n, 0); assert.equal(S().analysis.fMean, null);
  assert.ok(S().analysis.eu !== null, 'the index corrections belong to the uprights, not to the mirror');
  S().setObject('window'); catchCard(t, S().mirrorX + 10, 10); S().noteRough(); S().setObject('lamp');
  const fB = S().analysis.rough.f; near(fB, 9.85, 0.5, 'mirror B\'s rough f is its own');
  readings(t, fB, [1.7, 2.4, 3.3]); assert.equal(S().rows.length, 3); assert.equal(S().rows[0].trial, 1, 'its trials are numbered from 1');
  S().setMirror('A'); assert.equal(S().rows.length, rows); near(S().analysis.fMean, 15.1, 0.3, 'back on the first mirror, its readings and its result');
  S().clearRows(); assert.equal(S().rows.length, 0); assert.ok(S().analysis.eu !== null, 'clearing the readings keeps the index corrections');
  S().setMirror('B'); assert.equal(S().rows.length, 3, 'and clears only that mirror\'s lines');
  ok.push('the notebook: the same actions give the same figures; the true values wait for three good readings; a fresh bench puts the uprights back and keeps the notebook (and the same bench errors); each mirror has a notebook of its own while the needle’s corrections serve them all; clearing the readings clears only the mirror on the upright and keeps what the needle measured');
}

/* 10 ─ the picture agrees with the numbers */
{
  const { S } = fresh();
  S().setMirrorY(0); S().setScreenY(0); S().setObjectX(S().mirrorX + 2 * 15.1 - S().d.obj + S().d.mir + S().d.obj - S().d.mir);
  const p = S().peek(); S().setScreenX(p.vw.focus.x - S().d.scr);
  near(S().vw.scale, -p.vw.focus.v / (p.obj.x - p.m.xv), 0.01, 'the size of the picture on the card is v/u times the object');
  S().setScreenKind('pin'); const q = S().pin; assert.ok(Math.abs(q.shifts[0]) < PIN_SEEN / 10 && Math.abs(q.shifts[1]) < PIN_SEEN / 10, 'the pin set at the image (to a micron) shows no parallax');
  S().nudge('screen', 0.5); const r = S().pin; assert.ok(r.shifts[0] * r.shifts[1] < 0 && Math.abs(r.shifts[1] - r.shifts[0]) > PIN_SEEN, 'half a centimetre off, the parallax is plain');
  ok.push('the pictures follow the traced state: the card\'s picture is v/u times the object; a pin put at the image shows no parallax, and half a centimetre off it shows plainly');
}

console.log('\nXII-PHY-B01 VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
