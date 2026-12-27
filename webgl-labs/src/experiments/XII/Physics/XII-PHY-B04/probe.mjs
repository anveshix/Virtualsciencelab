/**
 * Scenario probe for XII-PHY-B04: a student at the bench with a convex and a concave lens, through the real interface in a real GL context. The marks
 * under the uprights, the thickness and darkness of the wires on the card, the size and the way up of the picture, and the tip of the pin against the
 * cross of the image are read from the PICTURES; the uprights are moved with the sliders; the numbers go in with the buttons.
 */
import { seeMark, seeCard, pinGap } from '../../../../shared/optics/eyes.mjs';

const truth = (kit) => kit.eval((s) => { const g = s.peek(); return { f: g.f, f1: g.f1, d: g.d, lensX: s.lensX, lens2X: s.lens2X, ev: s.analysis.ev, i1: s.i1 ? s.i1.mark : null, i1True: g.i1 ? g.i1.x : null }; });
const look = async (kit) => { await kit.frames(1); return seeCard(kit); };
const putScreen = async (kit, x) => { await kit.slider('screen-x', Math.min(99, x)); };
const ro = (x) => Math.round(x * 20) / 20;

/** Slide the card across the bench, watching how thick the wires are: coarse across the whole range, then fine, re-centred until the sharp stretch sits inside the window, then the middle of it. */
async function catchCard(kit, lo, hi = 99) {
  const thick = async (x) => { await putScreen(kit, x); const c = await look(kit); return c && !c.noImage ? c.thick : Infinity; };
  let best = { x: lo, t: Infinity };
  for (let x = lo; x <= hi + 1e-9; x += 1.0) { const t = await thick(x); if (t < best.t) best = { x, t }; }
  let centre = best.x; let sharp = []; let tmin = Infinity;
  for (let pass = 0; pass < 3; pass += 1) {
    const xs = [];
    for (let x = Math.max(lo, centre - 1.5); x <= Math.min(hi, centre + 1.5) + 1e-9; x += 0.1) { const xr = ro(x); xs.push([xr, await thick(xr)]); }
    tmin = Math.min(...xs.map((p) => p[1])); sharp = xs.filter((p) => p[1] <= tmin + 0.004);        // within 0.04 mm of the thinnest the wires get
    const mid = (sharp[0][0] + sharp.at(-1)[0]) / 2;
    if (Math.abs(mid - centre) < 0.15) { centre = mid; break; }
    centre = mid;
  }
  await putScreen(kit, ro(centre));
  return { x: ro(centre), thin: tmin, stretch: sharp.at(-1)[0] - sharp[0][0] };
}
/** Slide the pin until it stays put against the image when the head changes sides: the middle of the stretch where the two views agree to a pixel and a half. */
async function catchPin(kit, lo, hi = 99) {
  const gap = async (x) => { await putScreen(kit, x); await kit.frames(1); return pinGap(kit); };
  let best = { x: lo, g: Infinity };
  for (let x = lo; x <= hi + 1e-9; x += 1.0) { const g = await gap(x); if (g !== null && Math.abs(g) < best.g) best = { x, g: Math.abs(g) }; }
  if (!Number.isFinite(best.g)) return null;
  let centre = best.x; let ok = [];
  for (let pass = 0; pass < 3; pass += 1) {
    ok = [];
    for (let x = Math.max(lo, centre - 1.5); x <= Math.min(hi, centre + 1.5) + 1e-9; x += 0.1) { const g = await gap(ro(x)); if (g !== null && Math.abs(g) <= 1.5) ok.push(ro(x)); }
    if (!ok.length) return null;
    const mid = (ok[0] + ok.at(-1)) / 2; const done = Math.abs(mid - centre) < 0.15; centre = mid; if (done) break;
  }
  await putScreen(kit, ro(centre));
  return { x: ro(centre), stretch: ok.at(-1) - ok[0] + 0.1 };
}
const needle = async (kit) => {
  await kit.option('needle', 'v');
  for (let i = 0; i < 3; i += 1) await kit.action('note-index');
  await kit.option('needle', 'off');
};
const rows = (kit) => kit.eval((s) => s.rows.map((r) => ({ u: r.uN, v: r.vN, f: r.fN, valid: r.valid, note: r.note, method: r.method })));
/** With the concave lens away: find the convex lens's own sharp picture and note it. */
async function noteI1(kit, how = 'card') {
  await kit.option('lens2-on', 'out'); await kit.option('screen-kind', how); await kit.frames(2);
  const lens = await kit.eval((s) => s.lensX);
  const c = how === 'pin' ? await catchPin(kit, lens + 3) : await catchCard(kit, lens + 3);
  await kit.action('note-i1'); return c;
}
/** Put the concave lens u cm in front of I₁ by the student's own marks (the card well out of the way first). */
async function placeL2(kit, u) {
  await kit.option('lens2-on', 'out'); await putScreen(kit, 99); await kit.option('lens2-on', 'in'); await kit.frames(1);
  const at = await kit.eval((s) => s.i1.mark + (s.analysis.ev ?? 0));
  await kit.slider('lens2-x', at - u); await kit.frames(2);
}

export default async function scenario(kit) {
  /* ── An untidy bench ──────────────────────────────────────────────────────────────────────── */
  await kit.action('reset'); await kit.frames(3);
  const s0 = await kit.status();
  kit.check(['blur', 'soft', 'off-card'].includes(s0), `the bench starts untidy: "${s0}"`);
  const c0 = await look(kit);
  kit.check(c0 && !c0.noImage && c0.thick > 0.12, `the picture of the convex lens on the card begins blurred, the wires ${c0 ? (c0.thick * 10).toFixed(1) : '?'} mm thick`);

  /* ── The pictures are the instruments ─────────────────────────────────────────────────────── */
  let agree = 0; const seen = [];
  for (const [id, which, key, v] of [['lens-x', 'lens', 'lensX', 40.35], ['lamp-x', 'obj', 'objectX', 12.2], ['lamp-x', 'obj', 'objectX', 25.65], ['lens-x', 'lens', 'lensX', 47.45], ['screen-x', 'scr', 'screenX', 80.55], ['screen-x', 'scr', 'screenX', 96.1]]) {
    await kit.slider(id, v); await kit.frames(2);
    const read = await seeMark(kit, which); const real = await kit.eval((st, [k]) => st[k], key);
    seen.push(`${read.toFixed(2)}`);
    if (Math.abs(read - real) < 0.02) agree += 1;
  }
  kit.check(agree === 6, `the mark under each upright is where the upright really is, in ${agree} of 6 looks (${seen.join(', ')})`);
  await kit.action('reset'); await kit.frames(2);
  kit.check(Math.abs((await seeMark(kit, 'obj')) - 6) < 0.02 && Math.abs((await seeMark(kit, 'lens')) - 34) < 0.02 && Math.abs((await seeMark(kit, 'scr')) - 84) < 0.02, 'a fresh bench puts the lamp, the convex lens and the card at 6, 34 and 84 cm');
  await kit.slider('lamp-x', 36); await kit.frames(2);
  kit.check((await kit.status()) === 'blocked' && (await kit.eval((st) => st.objectX)) <= 29.0001, 'the lamp cannot be pushed through the convex lens: it stops 5 cm short of it, and the bench says why');
  await kit.action('reset'); await kit.frames(2);

  /* ── The concave lens comes off the table ─────────────────────────────────────────────────── */
  const has0 = await kit.eval((st) => st.lens2On);
  kit.check(has0 === 'out' && !(await kit.hasAction('record')) && (await kit.hasAction('note-i1')), 'the concave lens starts on the table: "record" gives way to "note I₁"');
  await kit.option('lens2-on', 'in'); await kit.frames(3);
  kit.check((await kit.hasAction('record')) && !(await kit.hasAction('note-i1')), 'put on its upright, "note I₁" gives way to "record u and v"');
  await kit.slider('lens2-x', 52.45); await kit.frames(2);
  kit.check(Math.abs((await seeMark(kit, 'lens2')) - 52.45) < 0.02, 'the concave lens\'s upright has its own scale window, and it reads 52.45 where it stands');
  const sc = await look(kit);
  kit.check(sc && (sc.state !== 'sharp'), `with the concave lens in front of I₁ the card is still not at the image ("${sc?.state}")`);

  /* ── The needle between the concave lens and the card ─────────────────────────────────────── */
  await kit.option('needle', 'v'); await kit.frames(2);
  const gm = async () => (await seeMark(kit, 'scr')) - (await seeMark(kit, 'lens2'));
  const g1 = await gm();
  kit.check(Math.abs(g1 - 20) > 0.2 && Math.abs(g1 - 20) < 1.4, `with the needle between the concave lens and the card the marks differ by ${g1.toFixed(2)} cm, not 20.00: the index error shows`);
  kit.check(/^needle/.test(await kit.status()), 'and the bench says the needle is in place');
  const before = await kit.eval((st) => st.screenX);
  await kit.slider('screen-x', before - 9); await kit.frames(2);
  kit.check(Math.abs((await kit.eval((st) => st.screenX)) - before) < 1e-9 && (await kit.status()) === 'locked', 'the card cannot be moved while the needle holds it, and the bench says why');
  await kit.slider('lens2-x', 48.1); await kit.frames(2);
  const g2 = await gm();
  kit.check(Math.abs(g2 - g1) < 0.03 && Math.abs((await seeMark(kit, 'lens2')) - 48.1) < 0.02, `moving the concave lens carries the card with it: the marks still differ by ${g2.toFixed(2)} cm`);
  await kit.option('needle', 'off'); await kit.frames(1);
  await needle(kit);
  const t1 = await truth(kit);
  kit.check(t1.ev !== null && Math.abs(t1.ev - (t1.d.scr - t1.d.lens2)) < 0.12, `three touches give the correction ${t1.ev?.toFixed(2)} cm (the bench's own: ${(t1.d.scr - t1.d.lens2).toFixed(2)}), one for u and for v`);

  /* ── Heights ──────────────────────────────────────────────────────────────────────────────── */
  const before1 = await seeCard(kit);
  await kit.slider('lens2-y', 0); await kit.option('lens2-on', 'out'); await kit.frames(1);
  const w = await catchCard(kit, t1.lensX + 3);
  const pre = await seeCard(kit);
  kit.check(pre && !pre.noImage && Math.hypot(pre.centre.x, pre.centre.y) > 0.2, `with the convex lens and the card at different heights the picture is ${pre ? Math.hypot(pre.centre.x, pre.centre.y).toFixed(2) : '?'} cm off the middle of the card`);
  await kit.slider('lens-y', 0); await kit.slider('screen-y', 0); await kit.frames(2);
  const post = await seeCard(kit);
  kit.check(post && Math.hypot(post.centre.x, post.centre.y) < 0.07, `with all of them at one height it is in the middle (${post ? Math.hypot(post.centre.x, post.centre.y).toFixed(2) : '?'} cm off)`);
  kit.check(before1 !== null, 'the card is drawn with the concave lens in');

  /* ── I₁: the convex lens alone ────────────────────────────────────────────────────────────── */
  const wc = await seeCard(kit); const sharpStatus = await kit.status();
  await putScreen(kit, w.x + 3); const wd = await look(kit); await putScreen(kit, w.x);
  kit.check(wc && wd && wc.thick < 0.7 * wd.thick, `the convex lens's picture is thin-lined at ${w.x.toFixed(2)} on the scale (wires ${wc ? (wc.thick * 10).toFixed(2) : '?'} mm) and thicker 3 cm away (${wd ? (wd.thick * 10).toFixed(2) : '?'} mm)`);
  kit.check(sharpStatus === 'sharp', `and the bench says it is sharp on the card ("${sharpStatus}")`);
  await kit.action('note-i1');
  const t2 = await truth(kit);
  kit.check(t2.i1 !== null && Math.abs(t2.i1 - (t2.i1True - t2.d.scr)) < 0.75, `I₁ noted at ${t2.i1?.toFixed(2)} on the scale (the bench: ${(t2.i1True - t2.d.scr).toFixed(2)})`);
  const sizeI1 = (await seeCard(kit)).size / 2;

  /* ── Readings with the card ───────────────────────────────────────────────────────────────── */
  const us = [5, 6.5, 8, 9.5]; const mags = [];
  for (const u of us) {
    await placeL2(kit, u);
    const c = await catchCard(kit, (await kit.eval((s) => s.lens2X)) + 3);
    const pic = await seeCard(kit);
    const m = await kit.eval((s) => { const g = s.peek(); const m1 = (g.i1.x - g.L1.x) / (g.L1.x - g.obj.x); const m2 = (g.vw.focus.x - g.L2.x) / (g.i1.x - g.L2.x); return { m1, m2, total: m1 * m2, best: g.vw.sigmaBest }; });
    mags.push({ u, c, pic, m, size: pic.size / 2 });
    await kit.action('record');
  }
  kit.check(mags.every((q) => Math.abs(q.size - q.m.total) < 0.07 * q.m.total + 0.02), `the picture on the card is the convex lens's magnification times v/u: ${mags.map((q) => `${q.size.toFixed(2)} (${q.m.total.toFixed(2)})`).join(', ')}`);
  kit.check(mags.every((q) => q.size > sizeI1 * 1.02), `the concave lens enlarges the picture of I₁ (${sizeI1.toFixed(2)}): ${mags.map((q) => q.size.toFixed(2)).join(', ')}`);
  kit.check(mags.every((q) => q.pic.corner && q.pic.corner.x > 0.05 && q.pic.corner.y < -0.05), 'the final picture is still inverted: the bracket that is at the upper left of the art is at the lower right on the card');
  const want = (q) => Math.hypot(0.07 * q.size, 2.355 * q.m.best);                      // the wires at the best this glass can do at that distance, and the eye's own blur
  kit.check(mags.every((q) => q.c.thin < 1.1 * want(q) + 0.002), `each picture was caught about as thin as the glass and the eye allow: ${mags.map((q) => `${(q.c.thin * 10).toFixed(2)} (${(want(q) * 10).toFixed(2)}) mm`).join(', ')}`);
  kit.check(mags.every((q) => q.c.stretch > 0), `the sharp stretch is ${mags.map((q) => q.c.stretch.toFixed(2)).join(', ')} cm long`);
  const rs = await rows(kit); const t3 = await truth(kit);
  kit.check(rs.length === 4 && rs.every((r) => r.valid && r.f < 0 && !/no index|complain/.test(r.note) && Math.abs(r.f - t3.f) < 1.2), `four readings in the notebook, f = ${rs.map((r) => r.f.toFixed(2)).join(', ')} cm (negative: a concave lens)`);
  kit.check((await kit.tableRows()) === 4, 'and four lines in the table');
  const plots = await kit.page.evaluate(() => document.querySelectorAll('[data-probe="plot"]').length);
  kit.check(plots === 3, `three graphs: v against u with its curve and the line v = u, 1/v against 1/u, and f from each reading (${plots} drawn)`);
  const before2 = await kit.eval((s) => s.revealed);
  await kit.action('reveal');
  kit.check(before2 === false && (await kit.eval((s) => s.revealed)) === true && /actual/.test((await kit.text('results')) ?? ''), 'asked after three good readings, the results show the true values beside the student\'s own');
  const res = (await kit.text('results')) ?? '';
  const mf = /Focal length f[^:]*:\s*(−|-)\s*([\d.]+)\s*cm/.exec(res);
  kit.check(!!mf && Math.abs(Number(mf[2]) - Math.abs(t3.f)) < 1.2, `the results give f as ${mf ? `−${mf[2]}` : 'nothing'} cm, and the power ${/Power[^:]*:\s*(−|-)\s*([\d.]+)\s*D/.exec(res)?.[0] ?? 'not yet'}`);

  /* ── Readings with the pin ────────────────────────────────────────────────────────────────── */
  await kit.option('screen-kind', 'pin'); await kit.frames(2);
  const out = [];
  for (const u of [7, 9]) {
    await placeL2(kit, u);
    const x = await catchPin(kit, (await kit.eval((s) => s.lens2X)) + 3);
    out.push(x);
    if (x) await kit.action('record');
  }
  kit.check(out.every((x) => x !== null), 'the pin that stays put against the image from both head positions is found for both distances of the concave lens');
  const rp = (await rows(kit)).filter((r) => r.method === 'pin');
  kit.check(rp.length === 2 && rp.every((r) => r.valid && Math.abs(r.f - t3.f) < 1.0), `by parallax: f = ${rp.map((r) => r.f.toFixed(2)).join(', ')} cm`);
  const ysp = await kit.eval((s) => s.peek().vw.focus.x - s.peek().d.scr);
  await putScreen(kit, ysp + 0.6); await kit.frames(1);
  const g3 = await pinGap(kit);
  await putScreen(kit, ysp - 0.6); await kit.frames(1);
  const g4 = await pinGap(kit);
  kit.check(g3 !== null && g4 !== null && g3 * g4 < 0 && Math.abs(g3) > 2 && Math.abs(g4) > 2, `moved 6 mm either side of the image the pin slides against it one way, then the other (${g3?.toFixed(1)} and ${g4?.toFixed(1)} px)`);
  await kit.option('screen-kind', 'card');

  /* ── The mask: stopped down, the pin loses the beam ───────────────────────────────────────── */
  await kit.option('aperture', 'small'); await kit.frames(2);
  kit.check(/^stale$/.test(await kit.status()), 'a mask put on the convex lens after I₁ was noted: the bench says I₁ is out of date');
  await noteI1(kit, 'card'); await placeL2(kit, 10);
  await kit.option('screen-kind', 'pin'); await putScreen(kit, ysp); await kit.frames(1);
  const fx = await kit.eval((s) => s.peek().vw.focus.x - s.peek().d.scr); await putScreen(kit, fx); await kit.frames(2);
  kit.check((await kit.status()) === 'pin-lost', `behind the 2 cm mask the final beam is too narrow to follow with the head: "${await kit.status()}"`);
  const lost = await pinGap(kit);
  kit.check(lost === null, 'and the pin\'s two views show no image from the side');
  await kit.option('screen-kind', 'card'); await kit.option('aperture', 'medium'); await kit.frames(2);

  /* ── Where it cannot work ─────────────────────────────────────────────────────────────────── */
  await noteI1(kit, 'card'); await placeL2(kit, 7); await catchCard(kit, (await kit.eval((s) => s.lens2X)) + 3);
  const nOK = await kit.eval((s) => s.analysis.n);
  const i1m = await kit.eval((s) => s.i1.mark);
  await kit.slider('lens2-x', i1m + 4); await kit.frames(2);
  kit.check((await kit.status()) === 'blocked', 'the concave lens cannot be pushed through the card that stands just beyond it: the bench says the upright is against the next one');
  await putScreen(kit, 99); await kit.slider('lens2-x', i1m + 4); await kit.frames(2);
  const ni = await seeCard(kit);
  const sp = await kit.status();
  kit.check(sp === 'past-i1' && ni.noImage && ni.glow, `a concave lens past I₁ gets spreading light: no sharp picture anywhere, only a glow on the card, and the bench says why ("${sp}", noImage ${ni.noImage}, glow ${ni.glow})`);
  await kit.action('record');
  let rn = await rows(kit);
  kit.check(rn.at(-1) && rn.at(-1).valid === false && /past I₁/.test(rn.at(-1).note), `the line is kept but marked: "${rn.at(-1)?.note}"`);
  await placeL2(kit, 17); await putScreen(kit, 90); await kit.frames(2);
  const sbig = await kit.status();
  kit.check(sbig === 'no-final' && (await seeCard(kit)).noImage, `u greater than |f|: the light leaves the concave lens still spreading, no sharp picture ("${sbig}")`);
  await kit.action('record');
  rn = await rows(kit);
  kit.check(rn.at(-1) && rn.at(-1).valid === false && /not less than \|f\|/.test(rn.at(-1).note), `the line is kept but marked: "${rn.at(-1)?.note}"`);
  kit.check((await kit.eval((s) => s.analysis.n)) === nOK + 2 && (await kit.eval((s) => s.analysis.nGood)) === nOK, 'and neither is counted in the result');

  /* ── The light paths ──────────────────────────────────────────────────────────────────────── */
  await placeL2(kit, 8); await catchCard(kit, (await kit.eval((s) => s.lens2X)) + 3); await kit.frames(2);
  const px0 = await kit.canvasStats([0.35, 0.3, 0.3, 0.25]);
  await kit.option('rays', 'on'); await kit.frames(4);
  const px1 = await kit.canvasStats([0.35, 0.3, 0.3, 0.25]);
  kit.check(JSON.stringify(px0) !== JSON.stringify(px1), 'switching the light paths on draws them over the bench');
  await kit.option('rays', 'off');

  /* ── The other lenses ─────────────────────────────────────────────────────────────────────── */
  const nD = await kit.eval((st) => st.rows.length);
  await kit.option('concave', 'E'); await kit.frames(2);
  const tb = await kit.eval((st) => st.peek().f); const ne = await kit.eval((st) => st.rows.length); const tt = (await kit.text('table')) ?? '';
  kit.check(Math.abs(tb + 20.13) < 0.01 && ne === 0 && /Measure the index correction/.test(tt), `lens E is a different lens, with a notebook of its own: its focal length is ${tb.toFixed(2)}, not the first one's, and the table starts empty (${ne} lines)`);
  await kit.option('concave', 'D'); await kit.frames(2);
  kit.check((await kit.eval((st) => st.rows.length)) === nD, `back on lens D its ${nD} lines are still there`);
  await kit.option('convex', 'C'); await kit.frames(2);
  kit.check((await kit.status()) === 'stale' || (await kit.eval((st) => st.i1Stale)) === true, 'a different convex lens: I₁ is out of date, and the bench says so');
  await kit.option('convex', 'A'); await kit.option('aperture', 'medium'); await kit.action('reset'); await kit.frames(2);
  kit.check((await kit.eval((s) => s.lens2On)) === 'out' && (await kit.tableRows()) === nD, 'a fresh bench puts the concave lens on the table again and keeps the notebook');
}
