/**
 * Scenario probe for XII-PHY-B02: a student at the convex-mirror bench, through the real interface in a real GL context. The marks under the
 * uprights and the tip of the pin against the tip of the image (from the two head positions) are read from the PICTURES; the uprights are moved
 * with the sliders; the numbers go in with the buttons.
 */
import { seeMark, seeTips, tipGap } from '../../../../shared/lensbench/eyes.mjs';

const world = (kit) => kit.eval((s) => { const g = s.peek(); return { R: g.R, d: s.d, e: s.analysis.e, lensX: s.lensX, pinIX: s.pinIX, mirrorX: s.mirrorX, pinOX: s.pinOX, P: g.P.x, M: g.M.xv, O: g.O.x, lv: g.vw.lv.real ? g.vw.lv.x : null, rv: g.vw.rv && g.vw.rv.real ? g.vw.rv.x : null }; });
const rows = (kit) => kit.eval((s) => s.rows.map((r) => ({ valid: r.valid, R: r.RN, f: r.fN, note: r.note, v1: r.v1N, d: r.dN })));

/** Slide a pin or the mirror until it stays put against its image when the head changes sides: the gap between the two views (pixels, 140 to the cm) is linear in the position, so a secant finds the middle of the stretch where it is under a pixel and a half. */
async function catchBy(kit, id, guess) {
  const gap = async (x) => { await kit.slider(id, x); await kit.frames(1); return tipGap(kit); };
  let x0 = guess; let g0 = await gap(x0); let x1 = guess + 1.5; let g1 = await gap(x1);
  for (let i = 0; i < 10; i += 1) {
    if (g0 === null || g1 === null) return null;
    if (Math.abs(g1) <= 0.6) return x1;
    if (Math.abs(g1 - g0) < 1e-9) return null;
    const x2 = x1 - (g1 * (x1 - x0)) / (g1 - g0);
    x0 = x1; g0 = g1; x1 = x2; g1 = await gap(x1);
  }
  return g1 !== null && Math.abs(g1) <= 1.6 ? x1 : null;
}
const catchPin = (kit, guess) => catchBy(kit, 'pin-i-x', guess);
const catchMirror = (kit, guess) => catchBy(kit, 'mirror-x', guess);

export default async function scenario(kit) {
  /* ── An untidy bench ──────────────────────────────────────────────────────────────────────── */
  await kit.action('reset'); await kit.frames(3);
  const s0 = await kit.status();
  kit.check(['level', 'pin-off', 'pin-lost', 'no-image'].includes(s0), `the bench starts untidy: "${s0}"`);
  const t0 = await kit.eval((s) => ({ mirror: s.mirrorId, on: s.mirrorOn, rows: s.rows.length, lens: s.lensY, mirrorY: s.mirrorY, pinY: s.pinY }));
  kit.check(t0.mirror === 'A' && t0.on === false && t0.rows === 0, 'with mirror A, the mirror put away and an empty notebook');
  kit.check(Math.max(Math.abs(t0.lens), Math.abs(t0.mirrorY), Math.abs(t0.pinY)) > 0.3, `and the heights are out (lens ${t0.lens.toFixed(2)}, mirror ${t0.mirrorY.toFixed(2)}, pin ${t0.pinY.toFixed(2)} cm)`);

  /* ── The pictures are the instruments ─────────────────────────────────────────────────────── */
  let agree = 0; const seen = [];
  await kit.option('mirror-on', 'in'); await kit.frames(2);
  for (const [id, which, key, v] of [['pin-o-x', 'O', 'pinOX', 7.35], ['lens-x', 'L', 'lensX', 31.7], ['mirror-x', 'M', 'mirrorX', 44.1], ['pin-i-x', 'I', 'pinIX', 83.25], ['pin-o-x', 'O', 'pinOX', 12.8], ['mirror-x', 'M', 'mirrorX', 52.45]]) {
    await kit.slider(id, v); await kit.frames(2);
    const read = await seeMark(kit, which); const real = await kit.eval((st, [k]) => st[k], key);
    seen.push(`${read === null ? 'none' : read.toFixed(2)}`);
    if (read !== null && Math.abs(read - real) < 0.02) agree += 1;
  }
  kit.check(agree === 6, `the mark under each upright is where the upright really is, in ${agree} of 6 looks (${seen.join(', ')})`);
  await kit.option('mirror-on', 'out'); await kit.frames(2);
  kit.check((await seeMark(kit, 'M')) === null && /put away/.test((await kit.text('scale-M')) ?? ''), 'with the mirror away its scale window says so');
  await kit.action('reset'); await kit.frames(2);
  kit.check(Math.abs((await seeMark(kit, 'O')) - 3) < 0.02 && Math.abs((await seeMark(kit, 'L')) - 25) < 0.02 && Math.abs((await seeMark(kit, 'I')) - 75) < 0.02, 'a fresh bench puts the uprights back at 3, 25 and 75 cm');

  /* ── The needle ───────────────────────────────────────────────────────────────────────────── */
  await kit.option('needle', 'r'); await kit.frames(2);
  kit.check((await kit.status()) === 'needle-mirror', 'the needle will not go in with the mirror on the table: the bench says why');
  await kit.option('mirror-on', 'in'); await kit.frames(2);
  await kit.option('needle', 'r'); await kit.frames(2);
  const gm = (await seeMark(kit, 'I')) - (await seeMark(kit, 'M'));
  kit.check(Math.abs(gm - 20) > 0.25 && Math.abs(gm - 20) < 1.6, `with the needle between the pole and the pin I the marks differ by ${gm.toFixed(2)} cm, not 20.00: the index error shows`);
  kit.check((await kit.status()) === 'needle', 'and the bench says the needle is in place');
  const before = await kit.eval((st) => st.pinIX);
  await kit.slider('pin-i-x', before + 9); await kit.frames(2);
  kit.check(Math.abs((await kit.eval((st) => st.pinIX)) - before) < 1e-9 && (await kit.status()) === 'locked', 'the pin I cannot be moved while the needle holds it, and the bench says why');
  for (let i = 0; i < 3; i += 1) await kit.action('note-index');
  await kit.option('needle', 'off'); await kit.option('mirror-on', 'out'); await kit.frames(2);
  const t1 = await world(kit);
  kit.check(t1.e !== null && Math.abs(t1.e - (t1.d.I - t1.d.M)) < 0.12, `three touches give the correction ${t1.e?.toFixed(2)} cm (the bench's own: ${(t1.d.I - t1.d.M).toFixed(2)})`);
  kit.check(Math.abs(t1.pinIX - 75) < 1e-9, 'and the pin I is back where it was');

  /* ── Heights ──────────────────────────────────────────────────────────────────────────────── */
  await kit.slider('pin-o-x', 25 - 21); await kit.frames(2);
  const pinText = (await kit.text('pin')) ?? '';
  const dy0 = await kit.eval((st) => st.vw.pin1.dy);
  kit.check(Math.abs(dy0) > 0.5 && /(above|below) the pin tip/.test((await kit.page.evaluate(() => document.querySelector('[data-probe="pin-left"]')?.parentElement?.textContent ?? ''))) && pinText.length > 0, `with the uprights at different heights the image of the pin tip is ${Math.abs(dy0).toFixed(1)} cm ${dy0 > 0 ? 'above' : 'below'} the pin I, and the view says so`);
  await kit.slider('lens-y', 0); await kit.slider('pin-y', 0); await kit.frames(2);
  const dy1 = await kit.eval((st) => st.vw.pin1.dy);
  kit.check(Math.abs(dy1) < 0.06, `with the lens and the pin I at the pin O's height the image tip is level with the pin (${dy1.toFixed(2)} cm)`);
  await kit.option('mirror-on', 'in'); await kit.slider('mirror-y', 0); await kit.option('mirror-on', 'out'); await kit.frames(2);

  /* ── Readings: the pin I on the lens's image, the mirror to the coincidence ───────────────── */
  let found = 0;
  for (const u of [19.5, 20.3, 21.1, 21.8]) {
    await kit.option('mirror-on', 'out'); await kit.slider('pin-o-x', 25 - u); await kit.frames(1);
    const guess = 25 + 1 / (1 / 14.6 - 1 / u) - 1;
    const xI = await catchPin(kit, guess);
    if (xI === null) continue;
    const st1 = await kit.status();
    if (st1 !== 'pin-on') kit.check(false, `u = ${u}: the bench says "${st1}" with the pin where the pictures say it is on the image`);
    await kit.option('mirror-on', 'in'); await kit.frames(1);
    const xM = await catchMirror(kit, (await kit.eval((st) => st.pinIX)) - 33);
    if (xM === null) continue;
    const st2 = await kit.status();
    if (st2 !== 'return-on') kit.check(false, `u = ${u}: the bench says "${st2}" with the mirror where the pictures say the image is back on the pin O`);
    await kit.action('record'); found += 1;
  }
  kit.check(found === 4, `the pin I and then the mirror are found from the two views of the head for all four distances of the pin O (${found} of 4)`);
  const rs = await rows(kit); const w3 = await world(kit);
  kit.check(rs.length === 4 && rs.every((r) => r.valid && r.note === ''), `four readings in the notebook, none with a complaint (${rs.map((r) => r.note || 'clean').join(' | ')})`);
  const Rm = rs.reduce((a, r) => a + r.R, 0) / Math.max(1, rs.length);
  kit.check(rs.length > 0 && Math.abs(Rm - w3.R) < 1.0, `R from the four readings is ${Rm.toFixed(2)} cm (the mirror's own: ${w3.R})`);
  kit.check((await kit.tableRows()) === 4, 'and four lines in the table');
  const an = await kit.eval((s) => ({ f: s.analysis.f, slope: s.analysis.slope, RGraph: s.analysis.RGraph, n: s.analysis.nGood }));
  kit.check(an.f !== null && Math.abs(an.f - w3.R / 2) < 0.5 && an.slope !== null && Math.abs(an.slope - 1) < 0.2, `f = ${an.f?.toFixed(2)} cm, the d–v₁ graph has slope ${an.slope?.toFixed(3)}, R from its intercept ${an.RGraph?.toFixed(1)} cm`);
  const before2 = await kit.eval((s) => s.revealed);
  await kit.action('reveal');
  kit.check(before2 === false && (await kit.eval((s) => s.revealed)) === true && /actual/.test((await kit.text('results')) ?? ''), 'asked after three good readings, the results show the true values beside the student\'s own');

  /* ── The parallax is a real measure: off the place, the tips part, one way then the other ── */
  await kit.option('mirror-on', 'in'); await kit.frames(2);
  const xm = await kit.eval((st) => st.mirrorX);
  await kit.slider('mirror-x', xm + 1.2); await kit.frames(2);
  const ga = await tipGap(kit); const sa = await kit.status();
  await kit.slider('mirror-x', xm - 1.2); await kit.frames(2);
  const gb = await tipGap(kit);
  kit.check(ga !== null && gb !== null && ga * gb < 0 && Math.abs(ga) > 4 && Math.abs(gb) > 4, `the mirror moved 12 mm either side of the coincidence: the pin O slides against its image one way, then the other (${ga?.toFixed(1)} and ${gb?.toFixed(1)} px)`);
  kit.check(sa === 'return-off', `and the bench says the image has not come back ("${sa}")`);
  await kit.slider('mirror-x', xm); await kit.frames(2);
  const tips = await seeTips(kit);
  kit.check(tips.left && tips.right && Math.abs(tips.left.dy) < 9 && Math.abs(tips.right.dy) < 9, 'back at the place, the tips are level as well as touching');

  /* ── The mask on the lens ─────────────────────────────────────────────────────────────────── */
  await kit.option('mirror-on', 'out'); await kit.option('stop', 'small'); await kit.slider('pin-o-x', 25 - 17.2); await kit.frames(2);
  const lost = (await kit.page.evaluate(() => document.querySelector('[data-probe="pin-left"]')?.textContent ?? ''));
  kit.check(/outside the beam/.test(lost) && (await kit.status()) === 'pin-lost', 'with the lens stopped down to 2 cm and the pin O far from the focus the image is lost to the eye: the view says the eye is outside the beam, and so does the bench');
  await kit.option('stop', 'full'); await kit.frames(2);
  kit.check(!/outside the beam/.test(await kit.page.evaluate(() => document.querySelector('[data-probe="pin-left"]')?.textContent ?? '')), 'with the whole lens the same image is there to be seen');

  /* ── Inside the focus ─────────────────────────────────────────────────────────────────────── */
  await kit.slider('pin-o-x', 25 - 11); await kit.frames(2);
  kit.check((await kit.status()) === 'no-image' && /no real image/.test((await kit.page.evaluate(() => document.querySelector('[data-probe="pin-left"]')?.textContent ?? ''))), 'the pin O inside the focus of the lens: no real image, and the views say so');
  await kit.option('mirror-on', 'in'); await kit.action('record');
  const rn = await rows(kit);
  kit.check(rn.at(-1) && rn.at(-1).valid === false && /no real image/.test(rn.at(-1).note), `the line is kept but marked: "${rn.at(-1)?.note}"`);
  kit.check((await kit.eval((s) => s.analysis.nRows)) === 5 && (await kit.eval((s) => s.analysis.nGood)) === 4, 'and not counted in the result');

  /* ── The light paths ──────────────────────────────────────────────────────────────────────── */
  await kit.slider('pin-o-x', 25 - 21); await kit.frames(2);
  const px0 = await kit.canvasStats([0.3, 0.3, 0.4, 0.3]);
  await kit.option('rays', 'on'); await kit.frames(4);
  const px1 = await kit.canvasStats([0.3, 0.3, 0.4, 0.3]);
  kit.check(JSON.stringify(px0) !== JSON.stringify(px1), 'switching the light paths on draws them over the bench');
  await kit.option('rays', 'off');

  /* ── The other mirrors ────────────────────────────────────────────────────────────────────── */
  await kit.option('mirror', 'B'); await kit.frames(2);
  const tb = await kit.eval((st) => st.peek().R); const nb = await kit.eval((st) => st.rows.length); const tt = (await kit.text('table')) ?? '';
  kit.check(Math.abs(tb - 28.6) < 1e-9 && nb === 0 && /Measure the index correction/.test(tt), `mirror B is a different mirror, with a notebook of its own: its radius is ${tb}, and the table starts empty (${nb} lines, and it says what to do)`);
  await kit.option('mirror', 'A'); await kit.action('reset'); await kit.frames(2);
  kit.check((await kit.tableRows()) === 5, 'back on the first mirror the five lines are still there, a fresh bench or not');
}
