/**
 * Scenario probe for XII-PHY-B03: a student at the convex-lens bench, through the real interface in a real GL context. The marks under the lenses, the
 * thickness and darkness of the wires on the card, the size and the way up of the picture, and the tip of the pin against the cross of the image are
 * read from the PICTURES; the uprights are moved with the sliders; the numbers go in with the buttons.
 */
import { seeMark, seeCard, pinGap } from '../../../../shared/optics/eyes.mjs';

const truth = (kit) => kit.eval((s) => { const g = s.peek(); return { f: g.f, d: g.d, lensX: s.lensX, eu: s.analysis.eu, ev: s.analysis.ev, rough: s.analysis.rough ? s.analysis.rough.f : null }; });
const look = async (kit) => { await kit.frames(1); return seeCard(kit); };
const putScreen = async (kit, x) => { await kit.slider('screen-x', x); };

/** Slide the card across the bench, watching how thick the wires are: coarse first, then fine, then the middle of the sharpest stretch. */
async function catchCard(kit, guess, span) {
  const thick = async (x) => { await putScreen(kit, x); const c = await look(kit); return c && !c.noImage ? c.thick : Infinity; };
  let best = { x: guess, t: Infinity };
  for (let x = guess - span; x <= guess + span + 1e-9; x += span / 8) { const t = await thick(Math.min(99, x)); if (t < best.t) best = { x, t }; }
  const xs = [];
  for (let x = best.x - span / 8; x <= best.x + span / 8 + 1e-9; x += 0.05) xs.push([Math.round(x * 20) / 20, await thick(Math.min(99, x))]);
  const tmin = Math.min(...xs.map((p) => p[1]));
  const sharp = xs.filter((p) => p[1] <= tmin + 0.004);                       // within 0.04 mm of the thinnest the wires get
  const x = (sharp[0][0] + sharp.at(-1)[0]) / 2;
  await putScreen(kit, x);
  return { x, thin: tmin, stretch: sharp.at(-1)[0] - sharp[0][0] };
}
/** Slide the pin until it stays put against the image when the head changes sides: the middle of the stretch where the two views agree to a pixel and a half. */
async function catchPin(kit, guess, span) {
  const gap = async (x) => { await putScreen(kit, x); await kit.frames(1); return pinGap(kit); };
  let best = { x: guess, g: Infinity };
  for (let x = guess - span; x <= guess + span + 1e-9; x += span / 8) { const g = await gap(Math.min(99, x)); if (g !== null && Math.abs(g) < best.g) best = { x, g: Math.abs(g) }; }
  const ok = [];
  for (let x = best.x - span / 8; x <= best.x + span / 8 + 1e-9; x += 0.05) { const g = await gap(Math.min(99, x)); if (g !== null && Math.abs(g) <= 1.5) ok.push(Math.round(x * 20) / 20); }
  if (!ok.length) return null;
  const x = (ok[0] + ok.at(-1)) / 2; await putScreen(kit, x);
  return x;
}
const needle = async (kit, which) => {
  await kit.option('needle', which);
  for (let i = 0; i < 3; i += 1) await kit.action('note-index');
  await kit.option('needle', 'off');
};
const rows = (kit) => kit.eval((s) => s.rows.map((r) => ({ u: r.uN, v: r.vN, f: r.fN, valid: r.valid, note: r.note, method: r.method })));

export default async function scenario(kit) {
  /* ── An untidy bench ──────────────────────────────────────────────────────────────────────── */
  await kit.action('reset'); await kit.frames(3);
  const s0 = await kit.status();
  kit.check(['blur', 'soft', 'off-card', 'no-image'].includes(s0), `the bench starts untidy: "${s0}"`);
  const c0 = await look(kit);
  kit.check(c0 && !c0.noImage && c0.thick > 0.12, `the picture on the card begins blurred, the wires ${c0 ? (c0.thick * 10).toFixed(1) : '?'} mm thick`);

  /* ── The pictures are the instruments ─────────────────────────────────────────────────────── */
  let agree = 0; const seen = [];
  for (const [id, which, key, v] of [['lens-x', 'lens', 'lensX', 57.35], ['lamp-x', 'obj', 'objectX', 21.2], ['lamp-x', 'obj', 'objectX', 38.65], ['lens-x', 'lens', 'lensX', 61.45], ['screen-x', 'scr', 'screenX', 84.55], ['screen-x', 'scr', 'screenX', 96.1]]) {
    await kit.slider(id, v); await kit.frames(2);
    const read = await seeMark(kit, which); const real = await kit.eval((st, [k]) => st[k], key);
    seen.push(`${read.toFixed(2)}`);
    if (Math.abs(read - real) < 0.02) agree += 1;
  }
  kit.check(agree === 6, `the mark under each lens is where the upright really is, in ${agree} of 6 looks (${seen.join(', ')})`);
  await kit.action('reset'); await kit.frames(2);
  kit.check(Math.abs((await seeMark(kit, 'obj')) - 14) < 0.02 && Math.abs((await seeMark(kit, 'lens')) - 50) < 0.02 && Math.abs((await seeMark(kit, 'scr')) - 88) < 0.02, 'a fresh bench puts the uprights back at 14, 50 and 88 cm');
  await kit.slider('lamp-x', 47); await kit.frames(2);
  kit.check((await kit.status()) === 'blocked' && (await kit.eval((st) => st.objectX)) <= 45.0001, 'the lamp cannot be pushed through the lens: it stops 5 cm short of it, and the bench says why');
  await kit.action('reset'); await kit.frames(2);

  /* ── The needle ───────────────────────────────────────────────────────────────────────────── */
  const gapMarks = async (a, b) => (await seeMark(kit, a)) - (await seeMark(kit, b));
  await kit.option('needle', 'u'); await kit.frames(2);
  const gu = await gapMarks('lens', 'obj');
  kit.check(Math.abs(gu - 20) > 0.2 && Math.abs(gu - 20) < 1.4, `with the needle between the lens and the lamp the marks differ by ${gu.toFixed(2)} cm, not 20.00: the index error shows`);
  kit.check(/^needle/.test(await kit.status()), 'and the bench says the needle is in place');
  const before = await kit.eval((st) => st.objectX);
  await kit.slider('lamp-x', before - 9); await kit.frames(2);
  kit.check(Math.abs((await kit.eval((st) => st.objectX)) - before) < 1e-9 && (await kit.status()) === 'locked', 'the lamp upright cannot be moved while the needle holds it, and the bench says why');
  await kit.option('needle', 'off');
  await needle(kit, 'u'); await needle(kit, 'v');
  const t1 = await truth(kit);
  kit.check(t1.eu !== null && Math.abs(t1.eu - (t1.d.lens - t1.d.obj)) < 0.12 && Math.abs(t1.ev - (t1.d.scr - t1.d.lens)) < 0.12, `three touches each give the corrections ${t1.eu?.toFixed(2)} and ${t1.ev?.toFixed(2)} cm (the bench's own: ${(t1.d.lens - t1.d.obj).toFixed(2)} and ${(t1.d.scr - t1.d.lens).toFixed(2)})`);

  /* ── A rough f from the distant window ────────────────────────────────────────────────────── */
  await kit.option('object', 'window'); await kit.frames(2);
  kit.check(!(await kit.hasAction('record')) && (await kit.hasAction('note-rough')), 'with the window as the object, "record" gives way to "note the rough focal length"');
  const w = await catchCard(kit, t1.lensX + 15, 14);
  const wc = await seeCard(kit);
  const sharpStatus = await kit.status();
  await putScreen(kit, w.x + 3); const wd = await look(kit); await putScreen(kit, w.x);
  kit.check(wc && wd && wc.thick < 0.7 * wd.thick, `the window's picture is thin-lined at ${w.x.toFixed(2)} on the scale (wires ${wc ? (wc.thick * 10).toFixed(2) : '?'} mm) and thick 3 cm away (${wd ? (wd.thick * 10).toFixed(2) : '?'} mm)`);
  kit.check(sharpStatus === 'window-sharp', 'and the bench says the window is sharp on the card');
  await kit.action('note-rough');
  const t2 = await truth(kit);
  kit.check(t2.rough !== null && Math.abs(t2.rough - t2.f) < 0.6 && t2.rough < t2.f + 0.1, `the rough focal length from the window is ${t2.rough?.toFixed(2)} cm (corrected; the glass: ${t2.f.toFixed(2)}, and a little less from the whole lens)`);
  await kit.option('object', 'lamp'); await kit.frames(2);

  /* ── Heights ──────────────────────────────────────────────────────────────────────────────── */
  const f0 = t2.rough;
  await kit.slider('lens-x', 55); await kit.slider('lamp-x', 55 - 1.8 * f0 + t2.eu);
  await catchCard(kit, 55 + (1.8 * f0) / 0.8 - t2.ev, 6);
  const before1 = await seeCard(kit);
  kit.check(Math.abs(before1.centre.y) > 0.25 || Math.abs(before1.centre.x) > 0.25, `with the uprights at different heights the picture is ${Math.hypot(before1.centre.x, before1.centre.y).toFixed(2)} cm off the middle of the card`);
  await kit.slider('lens-y', 0); await kit.slider('screen-y', 0); await kit.frames(2);
  const after1 = await seeCard(kit);
  kit.check(Math.hypot(after1.centre.x, after1.centre.y) < 0.06, `with all three at one height the picture is in the middle of the card (${Math.hypot(after1.centre.x, after1.centre.y).toFixed(2)} cm off)`);

  /* ── Readings with the card ───────────────────────────────────────────────────────────────── */
  const mags = [];
  for (const k of [1.8, 2.0, 2.6, 3.4]) {
    await kit.slider('lamp-x', 55 - k * f0 + t2.eu); await kit.frames(1);
    const vg = (k * f0) / (k - 1);
    const c = await catchCard(kit, 55 + vg - t2.ev, Math.max(4, 0.14 * vg));
    const pic = await seeCard(kit);
    const u = await kit.eval((s) => { const g = s.peek(); return g.L.x - g.obj.x; });
    const v = (await kit.eval((s) => s.peek().vw.focus.v));
    const m = pic.size / 2;
    mags.push({ k, c, pic, mWant: v / u, m });
    await kit.action('record');
  }
  kit.check(mags.every((q) => Math.abs(q.m - q.mWant) < 0.06 * q.mWant + 0.02), `the size of the picture on the card is v/u times the object: ${mags.map((q) => `${q.m.toFixed(2)} (${q.mWant.toFixed(2)})`).join(', ')}`);
  kit.check(mags.every((q) => q.pic.corner && q.pic.corner.x > 0.05 && q.pic.corner.y < -0.05), 'the picture is inverted: the bracket that is at the upper left of the art is at the lower right on the card');
  kit.check(mags.every((q) => q.c.thin < Math.hypot(0.07 * q.mWant, 2.355 * 0.05)), `each picture was caught about as thin as the wires and the eye allow: ${mags.map((q) => `${(q.c.thin * 10).toFixed(2)} mm`).join(', ')}`);
  kit.check(mags[0].c.stretch > 0 && mags[3].c.stretch > 0, `the sharp stretch is ${mags.map((q) => `${q.c.stretch.toFixed(2)}`).join(', ')} cm long`);
  const rs = await rows(kit);
  const t3 = await truth(kit);
  kit.check(rs.length === 4 && rs.every((r) => r.valid && !/no index|complain/.test(r.note) && Math.abs(r.f - t3.f) < 0.55), `four readings in the notebook, f = ${rs.map((r) => r.f.toFixed(2)).join(', ')} cm`);
  kit.check((await kit.tableRows()) === 4, 'and four lines in the table');
  const plots = await kit.page.evaluate(() => document.querySelectorAll('[data-probe="plot"]').length);
  kit.check(plots === 3, `three graphs: v against u with its 45° line, 1/v against 1/u, and f from each reading (${plots} drawn)`);
  const before2 = await kit.eval((s) => s.revealed);
  await kit.action('reveal');
  kit.check(before2 === false && (await kit.eval((s) => s.revealed)) === true && /actual/.test((await kit.text('results')) ?? ''), 'asked after three good readings, the results show the true values beside the student\'s own');
  const res = (await kit.text('results')) ?? '';
  const mf = /Focal length f, mean[^:]*:\s*([\d.]+)\s*cm/.exec(res);
  kit.check(!!mf && Math.abs(Number(mf[1]) - t3.f) < 0.55, `the results give f as ${mf ? mf[1] : 'nothing'} cm, and from the 45° line: ${/45°[^:]*:\s*([\d.]+)/.exec(res)?.[1] ?? 'not yet'}`);

  /* ── Readings with the pin ────────────────────────────────────────────────────────────────── */
  await kit.option('screen-kind', 'pin'); await kit.frames(2);
  kit.check(await kit.hasAction('record'), 'the pin is chosen from the same screen upright');
  const out = [];
  for (const k of [1.9, 2.8]) {
    await kit.slider('lamp-x', 55 - k * f0 + t2.eu); await kit.frames(1);
    const vg = (k * f0) / (k - 1);
    const x = await catchPin(kit, 55 + vg - t2.ev, Math.max(3, 0.12 * vg));
    out.push(x);
    if (x !== null) await kit.action('record');
  }
  kit.check(out.every((x) => x !== null), 'the pin that stays put against the image from both head positions is found for both lamp distances');
  const rp = (await rows(kit)).filter((r) => r.method === 'pin');
  kit.check(rp.length === 2 && rp.every((r) => r.valid && Math.abs(r.f - t3.f) < 0.45), `by parallax: f = ${rp.map((r) => r.f.toFixed(3)).join(', ')} cm`);
  const ysp = await kit.eval((s) => s.peek().vw.focus.x - s.peek().d.scr);
  await putScreen(kit, ysp + 0.6); await kit.frames(1);
  const g3 = await pinGap(kit);
  await putScreen(kit, ysp - 0.6); await kit.frames(1);
  const g4 = await pinGap(kit);
  kit.check(g3 !== null && g4 !== null && g3 * g4 < 0 && Math.abs(g3) > 4 && Math.abs(g4) > 4, `moved 6 mm either side of the image the pin slides against it one way, then the other (${g3?.toFixed(1)} and ${g4?.toFixed(1)} px)`);
  await kit.option('screen-kind', 'card');

  /* ── The mask ─────────────────────────────────────────────────────────────────────────────── */
  await kit.slider('lamp-x', 55 - 2.0 * f0 + t2.eu); await kit.frames(1);
  const cFull = await catchCard(kit, 55 + 2 * f0 - t2.ev, 5); const bFull = await kit.eval((s) => s.vw.bright);
  await kit.option('aperture', 'small'); await kit.frames(2);
  const cSmall = await catchCard(kit, 55 + 2 * f0 - t2.ev, 5); const bSmall = await kit.eval((s) => s.vw.bright);
  kit.check(cSmall.stretch > cFull.stretch && bSmall < bFull / 4 && cSmall.thin <= cFull.thin + 0.002, `behind the 2 cm mask the picture is sharp over ${cSmall.stretch.toFixed(2)} cm instead of ${cFull.stretch.toFixed(2)}, ${(bFull / bSmall).toFixed(0)} times fainter, the wires ${(cSmall.thin * 10).toFixed(2)} mm against ${(cFull.thin * 10).toFixed(2)}`);
  await kit.option('aperture', 'full');

  /* ── Inside the focus ─────────────────────────────────────────────────────────────────────── */
  await kit.slider('lamp-x', 55 - 0.6 * f0 + t2.eu); await kit.frames(2);
  const ni = await seeCard(kit);
  kit.check((await kit.status()) === 'no-image' && ni.noImage && ni.glow, 'a lamp inside the focus: no sharp picture anywhere, only a glow on the card, and the bench says the image is virtual');
  await kit.action('record');
  const rn = await rows(kit);
  kit.check(rn.at(-1) && rn.at(-1).valid === false && /no real image/.test(rn.at(-1).note), `the line is kept but marked: "${rn.at(-1)?.note}"`);
  kit.check((await kit.eval((s) => s.analysis.n)) === 7 && (await kit.eval((s) => s.analysis.nGood)) === 6, 'and not counted in the result');

  /* ── The light paths ──────────────────────────────────────────────────────────────────────── */
  await kit.slider('lamp-x', 55 - 2 * f0 + t2.eu); await kit.frames(2);
  const px0 = await kit.canvasStats([0.35, 0.3, 0.3, 0.25]);
  await kit.option('rays', 'on'); await kit.frames(4);
  const px1 = await kit.canvasStats([0.35, 0.3, 0.3, 0.25]);
  kit.check(JSON.stringify(px0) !== JSON.stringify(px1), 'switching the light paths on draws them over the bench');
  await kit.option('rays', 'off');

  /* ── The other lenses ─────────────────────────────────────────────────────────────────────── */
  await kit.option('lens', 'B'); await kit.frames(2);
  const tb = await kit.eval((st) => st.peek().f);
  const nb = await kit.eval((st) => st.rows.length); const tt = (await kit.text('table')) ?? '';
  kit.check(Math.abs(tb - 10.1) < 0.01 && nb === 0 && /put the lamp at about 1\.5 f/.test(tt), `lens B is a different lens, with a notebook of its own: its focal length is ${tb.toFixed(2)}, not the first one's, and the table starts empty (${nb} lines, and the instructions)`);
  await kit.option('lens', 'A'); await kit.action('reset'); await kit.frames(2);
  kit.check((await kit.tableRows()) === 7, 'back on the first lens the seven lines are still there, a fresh bench or not');
}
