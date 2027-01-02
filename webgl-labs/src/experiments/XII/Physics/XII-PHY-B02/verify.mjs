/**
 * verify.mjs — XII-PHY-B02 as a student works it. A robot at the bench, through the store's own actions, doing what the sheet says and
 * reading what the pictures show (the shift of a pin against an image from two head positions, the marks under the uprights): the index
 * correction with the needle; with the mirror away, the pin I put on the lens's image of the pin O by parallax; the mirror brought in and slid
 * until the image comes back on the pin O; the four marks noted; R = (I − mirror) + correction, f = R/2, and the graph. Then the mirrors the
 * bench has, the lens masks, and each of the mistakes the sheet warns about, on purpose, and what each does to the notebook and to f.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { createAuxLensBench, MIRRORS } from '../../../../shared/lensbench/createAuxLensBench.js';
import { touching, NEEDLE } from '../../../../shared/lensbench/auxlens.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const fresh = () => { const use = createAuxLensBench(); return { use, S: () => use.getState() }; };
const clusters = (xs) => { const out = []; for (const x of xs) { const c = out.at(-1); if (c && x - c.at(-1) < 0.07) c.push(x); else out.push([x]); } return out; };
const middle = (c) => (c[0] + c.at(-1)) / 2;

/** Mirror away: slide the pin I along the bench until it stays put against the image from both head positions; the middle of that stretch. */
function catchPinI({ S }, lo = 30, hi = 98) {
  const hits = [];
  for (let x = Math.max(lo, S().lensX + 5); x <= hi + 1e-9; x += 0.05) { S().setPinIX(x); if (touching(S().vw.pin1)) hits.push(x); }
  const c = clusters(hits); if (!c.length) return null;
  const x = middle(c[0]); S().setPinIX(x); return x;
}
/** Mirror in: slide the mirror until the pin O stays put against its own image from both head positions. Every stretch where it does, middle first. */
function catchMirror({ S }) {
  const hits = []; const lo = S().lensX + 4; const hi = S().pinIX - 3;
  for (let x = lo; x <= hi + 1e-9; x += 0.05) { S().setMirrorX(x); if (touching(S().vw.pin2)) hits.push(x); }
  const c = clusters(hits).map(middle); if (c.length) S().setMirrorX(c[0]); return c;
}
const align = ({ S }) => { S().setLensY(0); S().setMirrorY(0); S().setPinY(0); };
/** The bench measure of the index correction: three touches. */
function index({ S }, n = 3) { S().setMirrorOn('in'); S().setNeedle('r'); for (let i = 0; i < n; i += 1) S().noteIndex(); S().setNeedle('off'); S().setMirrorOn('out'); }
/** One reading: the pin O at u cm from the lens upright, the pin I on the image, the mirror in and slid to the coincidence, the marks noted. */
function trial(t, u, { record = true } = {}) {
  const { S } = t;
  S().setMirrorOn('out'); S().setPinOX(S().lensX - u);
  const xI = catchPinI(t); if (xI === null) return null;
  S().setMirrorOn('in'); const at = catchMirror(t);
  if (!at.length) return { xI, at };
  if (record) S().record();
  return { xI, at, row: S().rows.at(-1) };
}
const U = [19.5, 20.3, 21.1, 21.8];

/* 1 ─ the bench as it stands before anyone touches it */
{
  const t = fresh(); const s = t.S(); const g = t.S().peek();
  assert.deepEqual([s.mirrorId, s.stop, s.mirrorOn, s.needle, s.rows.length, s.analysis.e], ['A', 'full', false, null, 0, null], 'starts with mirror A, the whole lens, the mirror away on the table, no needle and an empty notebook');
  assert.ok(s.pinOX < s.lensX && s.lensX < s.pinIX, 'pin O, lens, pin I in order along the bench');
  assert.ok(Math.abs(s.d.I - s.d.M) >= 0.5 && Object.values(s.d).every((x) => Math.abs(x) >= 0.2 - 1e-9), 'the uprights’ index errors are there to be found');
  assert.ok(Math.max(Math.abs(s.lensY), Math.abs(s.mirrorY), Math.abs(s.pinY)) > 0.3, 'and the heights are not right');
  assert.ok(g.vw.lv.real && s.vw.pin1.real, 'with the pin O at the start position the lens makes a real image');
  const u = fresh(); assert.deepEqual(u.S().d, s.d, 'the same bench every time (seeded)');
  ok.push(`the bench starts as a bench does: mirror A and the 5 cm lens, the mirror away on the table, an empty notebook, index errors of ${Object.values(s.d).map((x) => x.toFixed(2)).join(', ')} cm on the four uprights and heights out by up to ${Math.max(Math.abs(s.lensY), Math.abs(s.mirrorY), Math.abs(s.pinY)).toFixed(2)} cm — the same every time`);
}

/* 2 ─ the needle, and what it measures */
{
  const t = fresh(); const { S } = t;
  S().setNeedle('r'); assert.equal(S().needle, null, 'the needle goes between the pole of the mirror and the pin, so not with the mirror away'); assert.equal(S().message.key, 'needle-mirror');
  S().setMirrorOn('in'); const pin0 = S().pinIX; S().setNeedle('r');
  assert.equal(S().needle, 'r'); const held = S().pinIX; S().setPinIX(pin0 + 3); assert.equal(S().pinIX, held, 'the needle holds the pin I'); assert.equal(S().message.key, 'locked');
  S().record(); assert.equal(S().rows.length, 0, 'no reading is taken with the needle in the way'); assert.equal(S().message.key, 'needle-on');
  const m0 = S().mirrorX; S().setMirrorX(m0 + 2); near(S().pinIX - held, 2, 1e-6, 'the pin goes where the mirror goes');
  S().setMirrorX(m0);
  for (let i = 0; i < 3; i += 1) S().noteIndex();
  S().setNeedle('off'); assert.equal(S().pinIX, pin0, 'the pin I is put back where it was');
  const e = S().analysis.e; const truth = S().d.I - S().d.M;
  near(e, truth, 0.12, 'the needle’s correction is the two uprights’ index errors together'); assert.ok(Math.abs(e) >= 0.45, 'and it matters');
  ok.push(`the knitting needle: it will not go in with the mirror away; in place it holds the pin I (a slide of the pin does nothing, a reading is refused) and follows the mirror; three touches give the correction ${e >= 0 ? '+' : '−'}${Math.abs(e).toFixed(2)} cm against the ${truth.toFixed(2)} cm the uprights actually differ by`);
}

/* 3 ─ the whole experiment, mirror A and the whole lens */
const full = (() => {
  const t = fresh(); const { S } = t;
  index(t); align(t);
  const rows = U.map((u) => trial(t, u));
  assert.ok(rows.every((r) => r && r.row), 'each distance of the pin O gives a place for the pin I and a place for the mirror');
  assert.equal(S().rows.length, U.length); assert.ok(S().rows.every((r) => r.valid && r.note === ''), 'and clean readings');
  const a = S().analysis; const R = MIRRORS.A.R;
  near(a.RMean, R, 1.0, 'R from the readings'); near(a.f, R / 2, 0.5, 'f = R/2'); assert.ok(a.RSd < 0.8, `the readings agree (sd ${a.RSd})`);
  near(a.slope, 1, 0.2, 'the graph of d against v₁ has slope 1'); near(a.RGraph, R, 2.0, 'and its intercept gives R');
  assert.ok(a.nGood === U.length && a.flags.length === 0);
  const v1s = S().rows.map((r) => r.v1N); assert.ok(Math.max(...v1s) - Math.min(...v1s) > 8, 'the readings span a good range of v₁');
  ok.push(`the whole experiment through the bench: needle correction, heights set, ${U.length} distances of the pin O (${U.join(', ')} cm), the pin I put on the image by parallax each time, the mirror slid to the coincidence — R = ${a.RMean.toFixed(2)} ± ${a.RSd.toFixed(2)} cm (true ${R}), f = ${a.f.toFixed(2)} cm, graph slope ${a.slope.toFixed(3)}, R from its intercept ${a.RGraph.toFixed(1)} cm`);
  return { t, a };
})();

/* 4 ─ the other mirrors, each with its own notebook */
{
  const { t } = full; const { S } = t; const aA = S().analysis;
  S().setMirror('B'); assert.equal(S().rows.length, 0, 'the notebook for mirror B starts empty'); assert.equal(S().analysis.nGood, 0);
  const sizes = { B: [19.5, 21, 22.5, 23.5], C: [18.8, 19.3, 19.8, 20.2] };
  for (const id of ['B', 'C']) {
    S().setMirror(id); S().setMirrorOn('out'); align(t);
    for (const u of sizes[id]) { const r = trial(t, u); assert.ok(r && r.row, `mirror ${id}, u ${u}: ${JSON.stringify(r && r.at)}`); }
    const a = S().analysis; near(a.RMean, MIRRORS[id].R, 1.0, `mirror ${id}: R`); near(a.f, MIRRORS[id].R / 2, 0.5, `mirror ${id}: f`);
  }
  const aC = S().analysis;
  S().setMirror('A'); assert.equal(S().rows.length, U.length, 'mirror A’s rows are still there'); near(S().analysis.RMean, aA.RMean, 1e-9, 'A’s result is as it was');
  S().setMirror('B'); const aB = S().analysis;
  ok.push(`three mirrors, three notebooks: A ${aA.RMean.toFixed(1)}, B ${aB.RMean.toFixed(1)}, C ${aC.RMean.toFixed(1)} cm (true ${MIRRORS.A.R}, ${MIRRORS.B.R}, ${MIRRORS.C.R}); switching mirror shows that mirror’s rows only, and nothing recorded for one is counted for another`);
}

/* 5 ─ the mistakes, each on its own */
{
  const base = () => { const t = fresh(); index(t); align(t); return t; };
  /* no index correction */
  {
    const t = fresh(); const { S } = t; align(t);
    const r = trial(t, 21).row; const bias = r.RN - MIRRORS.A.R; const e = S().d.I - S().d.M;
    assert.ok(r.note.includes('no index correction') && S().analysis.flags.some((f) => f.includes('index correction')), 'the notebook says there is no correction');
    near(bias, -e, 0.8, 'without the correction R is out by the uprights’ index errors'); assert.ok(Math.abs(bias) > 0.35, 'by an amount that matters');
    ok.push(`no index correction: R = ${r.RN.toFixed(2)} cm, ${bias >= 0 ? '+' : '−'}${Math.abs(bias).toFixed(2)} cm from the truth — the uprights’ index errors differ by ${e.toFixed(2)} cm; the row says so`);
  }
  /* the pin I left off the image */
  {
    const t = base(); const { S } = t;
    S().setMirrorOn('out'); S().setPinOX(S().lensX - 21); const xI = catchPinI(t);
    S().setPinIX(xI + 1.2); S().setMirrorOn('in'); const at = catchMirror(t);
    if (at.length) S().record(); else { S().setMirrorX(S().lensX + 10); S().record(); }
    const r = S().rows.at(-1); assert.ok(r.note.includes('the pin I was not at the image'), `flagged: ${r.note}`);
    ok.push(`the pin I moved 12 mm off the image before the mirror came in: the row is flagged "${r.notes[0]}"`);
  }
  /* the mirror off the coincidence */
  {
    const t = base(); const { S } = t;
    const r0 = trial(t, 21, { record: false }); assert.ok(r0.at.length);
    S().setMirrorX(r0.at[0] + 2.0); assert.ok(!touching(S().vw.pin2), 'the tips no longer touch'); const st = S().vw.pin2;
    S().record(); const r = S().rows.at(-1); assert.ok(r.note.includes('did not coincide'), `flagged: ${r.note}`);
    near(r.RN - MIRRORS.A.R, -2.0, 1.0, 'R is out by about how far the mirror is out (the mirror nearer the pin I makes the difference of the marks smaller)');
    ok.push(`the mirror left 2 cm from the coincidence: the pin O and its image slide ${(Math.abs(st.shifts[1] - st.shifts[0]) * 140).toFixed(0)} px apart between the two head positions, the row is flagged and R is ${(r.RN - MIRRORS.A.R).toFixed(1)} cm out`);
  }
  /* the heights not set */
  {
    const t = fresh(); const { S } = t; index(t);
    S().setMirrorOn('out'); S().setPinOX(S().lensX - 21);
    const p = S().vw.pin1; assert.ok(Math.abs(p.dy) > 0.5, `the image is not level with the pin (${p.dy.toFixed(2)} cm)`);
    const t2 = fresh(); index(t2); t2.S().setLensY(0); t2.S().setPinY(0); t2.S().setMirrorOn('out'); t2.S().setPinOX(t2.S().lensX - 21);
    near(t2.S().vw.pin1.dy, 0, 0.05, 'with the lens on the axis and the pin at the pin O’s height the image tip is level with it');
    ok.push(`heights: with the lens ${S().lensY.toFixed(2)} cm off the pin O’s height the image of its tip is ${Math.abs(p.dy).toFixed(1)} cm ${p.dy > 0 ? 'above' : 'below'} the pin I; set to zero they are level`);
  }
  /* no image */
  {
    const t = base(); const { S } = t;
    S().setMirrorOn('out'); S().setPinOX(S().lensX - 12);
    assert.ok(!S().vw.lv.real, 'inside the focal length the lens makes no real image');
    S().setMirrorOn('in'); S().record(); const r = S().rows.at(-1);
    assert.ok(!r.valid && r.R === '—' && r.note.includes('no real image'), `flagged: ${r.note}`);
    assert.equal(S().analysis.nGood, 0, 'and it is not counted');
    ok.push('the pin O 12 cm from the lens, inside its focal length: no real image; a reading taken anyway is flagged and not counted');
  }
  /* no room for the mirror */
  {
    const t = base(); const { S } = t;
    S().setMirrorOn('out'); S().setPinOX(S().lensX - 24.5); const x = catchPinI(t); assert.ok(x !== null);
    const v1 = x - S().lensX; S().setMirrorOn('in'); const at = catchMirror(t);
    assert.equal(at.length, 0, 'no place for the mirror where the image comes back: it would have to be inside the lens’s carriage');
    S().setMirrorOn('out'); S().setPinIX(S().lensX + 6); S().setMirrorOn('in');
    assert.equal(S().mirrorOn, false, 'the mirror cannot be put in with the pin I against the lens'); assert.equal(S().message.key, 'no-room');
    ok.push(`no room: the pin O 24.5 cm from the lens puts the image ${v1.toFixed(0)} cm behind it, only ${(v1 - MIRRORS.A.R).toFixed(1)} cm beyond the mirror’s radius — the mirror would have to stand closer to the lens than its carriage allows, so there is no place where the image comes back; with the pin I against the lens the mirror cannot be put in at all (“${S().message.title}”)`);
  }
  /* one mirror's rows against another's */
  {
    const { t } = full; const { S } = t; S().setMirror('A'); const A = S().analysis.RMean;
    S().setMirror('C'); const C = S().analysis.RMean; assert.ok(Math.abs(A - C) > 3, 'the values for two mirrors are not the same number');
    ok.push('a reading recorded against the wrong mirror cannot slip in: each notebook belongs to the mirror on the bench');
  }
}

/* 6 ─ the mask on the lens: it moves the image, and it does not move R */
{
  const R = MIRRORS.A.R; const out = {};
  for (const stop of ['medium', 'full']) {
    const t = fresh(); const { S } = t; S().setStop(stop); index(t); align(t);
    const r = trial(t, 21); assert.ok(r && r.row, `${stop}: ${JSON.stringify(r)}`);
    out[stop] = { xI: r.xI, R: r.row.RN, lv: S().vw.lv };
  }
  assert.ok(out.medium.xI - out.full.xI > 0.8, `the opening moves the lens’s image by spherical aberration (${(out.medium.xI - out.full.xI).toFixed(2)} cm)`);
  for (const k of Object.keys(out)) near(out[k].R, R, 1.0, `R through the ${k} opening`);
  const t = fresh(); const { S } = t; S().setStop('small'); S().setMirrorOn('out'); S().setPinOX(S().lensX - 21);
  const p = S().vw.pin1; assert.ok(p.seen[0] && p.e < 0.7, `the 2 cm mask: a narrow beam, the head can move only ${p.e.toFixed(2)} cm`);
  S().setPinOX(S().lensX - 17.2); const far = S().vw.pin1; assert.ok(!far.seen[0] && S().vw.lv.real, 'and a far image is lost altogether');
  S().setStop('full'); assert.ok(S().vw.pin1.seen[0], 'the whole lens throws a beam wide enough');
  const ts = fresh(); ts.S().setStop('small'); index(ts); align(ts); const rs = trial(ts, 21); assert.ok(rs && rs.row, 'with the 2 cm mask the experiment can still be done');
  near(rs.row.RN, R, 1.5, 'but less sharply, R through the 2 cm opening');
  ok.push(`the mask on the lens: the lens’s image of the pin O for u = 21 cm falls ${(out.medium.xI - out.full.xI).toFixed(1)} cm farther from the lens through the 4 cm opening than through the whole lens (spherical aberration), yet R comes out ${out.medium.R.toFixed(1)} and ${out.full.R.toFixed(1)} cm (true ${R}) either way, because the same lens is on both sides of the mirror; the 2 cm mask halves the head movement the beam allows and loses a far image altogether`);
}

/* 7 ─ the notebook: reveal, reset, clear */
{
  const t = fresh(); const { S } = t; index(t); align(t);
  S().reveal(); assert.equal(S().revealed, false, 'nothing is revealed with an empty notebook'); assert.equal(S().message.key, 'reveal-early');
  trial(t, 21); trial(t, 20.2); S().reveal(); assert.equal(S().revealed, false, 'two readings are not enough');
  trial(t, 22.2); S().reveal(); assert.equal(S().revealed, true, 'three good readings are');
  const rows = S().rows.length; const e = S().analysis.e; const d = S().d;
  S().reset(); assert.equal(S().rows.length, rows, 'a fresh bench keeps the notebook'); assert.equal(S().mirrorOn, false); assert.equal(S().revealed, false); assert.equal(S().needle, null);
  assert.deepEqual(S().d, d, 'and is the same bench, with the same errors'); assert.equal(S().analysis.e, e);
  const a = S().peek(); assert.equal(a.R, MIRRORS.A.R);
  S().clearRows(); assert.equal(S().rows.length, 0); assert.equal(S().analysis.e, e, 'clearing the rows does not clear the index correction');
  ok.push('reveal is refused on an empty notebook and on two readings and allowed on three; a fresh bench puts everything back (mirror away, needle put away, true values hidden) but keeps the notebook and the bench’s own errors; clearing the table keeps the correction');
}

/* 8 ─ what the picture shows is what the numbers say */
{
  const t = fresh(); const { S } = t; index(t); align(t);
  S().setMirrorOn('out'); S().setPinOX(S().lensX - 21); const xI = catchPinI(t); const g = S().peek();
  near(g.P.x, g.vw.lv.x, 0.12, 'the pin the parallax says is at the image is at the image');
  S().setMirrorOn('in'); const at = catchMirror(t); const g2 = S().peek();
  near(g2.vw.rv.x - g2.O.x, 0, 0.12, 'where the pin O stays put against its image, the image is on the pin O');
  near(g2.P.x - g2.M.xv, MIRRORS.A.R, 0.45, 'and the true distance from the pin I to the mirror’s pole is R');
  assert.ok(at.length === 1, `exactly one place for the mirror (${at.length})`);
  S().setNeedle('r');
  const sw = S().peek(); near((sw.P.x - sw.M.xv), NEEDLE, 1e-6, 'with the needle in, the true distance from the pole to the pin tip is the needle’s 20.0 cm');
  ok.push(`picture against numbers: where the parallax test says the pin I is on the image, the traced image is within ${Math.abs(g.P.x - g.vw.lv.x).toFixed(2)} cm of the pin tip; where it says the image is back on the pin O it is within ${Math.abs(g2.vw.rv.x - g2.O.x).toFixed(2)} cm, and the pin I stands ${(g2.P.x - g2.M.xv).toFixed(2)} cm from the mirror’s pole (R = ${MIRRORS.A.R}); with the needle in the true gap is exactly ${NEEDLE.toFixed(1)} cm; there is exactly one place for the mirror`);
}

console.log('\nXII-PHY-B02 VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
