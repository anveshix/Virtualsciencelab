/**
 * Scenario probe for XII-PHY-B08: a student at the needle stand over a concave mirror, through the real interface in a real GL context. The reading under
 * the clamp's index line, the tip of the needle against the cross of its image from the two head positions and how far the image is beside the tip are read
 * from the PICTURES; the clamp and the stand are moved with the sliders; the numbers go in with the buttons.
 */
import { seeHeight, seePin, pinGap, seeOffset } from '../../../../shared/needlestand/eyes.mjs';

const ro = (x) => Math.round(x * 100) / 100;
const putClamp = async (kit, x) => { await kit.slider('clamp', Math.min(62, Math.max(0, ro(x)))); await kit.frames(1); };
const putSlide = async (kit, x) => { await kit.slider('slide', Math.min(16.5, Math.max(5.5, ro(x)))); await kit.frames(1); };
const truth = (kit) => kit.eval((s) => { const g = s.peek(); return { R: g.R, n: g.n, h: g.h, cen: g.d.cen, depth: g.t, mirror: s.mirrorId, cover: g.cover, pole0: g.d.pole[s.mirrorId] }; });

/** Slide the stand until the image is not beside the tip, from the picture: the vertical offset of the tip from the cross, read at two places and the line between them followed. */
async function centre(kit) {
  const at = async (x) => { await putSlide(kit, x); const o = await seeOffset(kit); return o; };
  const a = 8; const b = 14; const oa = await at(a); const ob = await at(b);
  if (oa === null || ob === null) return null;
  let x = a + ((0 - oa) * (b - a)) / (ob - oa);
  for (let i = 0; i < 2; i += 1) { const o = await at(x); const slope = (ob - oa) / (b - a); x -= o / slope; }
  await putSlide(kit, x); return ro(x);
}
/** Move the clamp until the tip stays put against its image from both head positions (the two views agree to a pixel and a half): the middle of the stretch where they do. */
async function catchTip(kit, lo, hi) {
  const gap = async (x) => { await putClamp(kit, x); return pinGap(kit); };
  let best = { x: lo, g: Infinity };
  for (let x = lo; x <= hi + 1e-9; x += 2.0) { const g = await gap(x); if (g !== null && Math.abs(g) < best.g) best = { x, g: Math.abs(g) }; }
  if (!Number.isFinite(best.g)) return null;
  let centreAt = best.x; let still = [];
  for (let pass = 0; pass < 3; pass += 1) {
    still = [];
    for (let x = Math.max(lo, centreAt - 1.2); x <= Math.min(hi, centreAt + 1.2) + 1e-9; x += 0.1) { const g = await gap(ro(x)); if (g !== null && Math.abs(g) <= 1.5) still.push(ro(x)); }
    if (!still.length) return null;
    const mid = (still[0] + still.at(-1)) / 2; const done = Math.abs(mid - centreAt) < 0.15; centreAt = mid; if (done) break;
  }
  await putClamp(kit, centreAt); await kit.frames(1);
  return { x: ro(centreAt), stretch: still.at(-1) - still[0] + 0.1 };
}
const rows = (kit) => kit.eval((s) => s.rows.map((r) => ({ R: r.RN, Rp: r.RpN, mu: r.muN, valid: r.valid, note: r.note })));
const layerText = (kit) => kit.page.evaluate(() => document.querySelector('[data-probe="layer"]')?.textContent ?? '');

/** A quick set at the store level (the robot has already shown it can do it from the pictures): pole, R, two pours, R′. */
async function quickSet(kit, mirrorId) {
  await kit.eval((s, [m]) => { s.setMirror(m); s.pourOut(); s.setClamp(0); s.notePole(); return 0; }, mirrorId);
  const t = await truth(kit);
  const bis = async (lo, hi) => {
    for (let i = 0; i < 34; i += 1) { const mid = (lo + hi) / 2; await kit.eval((s, [x]) => { s.setClamp(x); return 0; }, mid); const sh = await kit.eval((s) => s.pin.shifts[0]); if (sh > 0) hi = mid; else lo = mid; }
  };
  const base = await kit.eval((s) => s.d.pole[s.mirrorId] + s.d.z0 + s.d.ci);
  await kit.eval((s, [c]) => { s.setSlide(c); return 0; }, t.cen);
  await bis(base + 18, base + 50); await kit.eval((s) => { s.noteCoincidence(); s.pour(); s.pour(); return 0; });
  await bis(base + 8, base + 40); await kit.eval((s) => { s.noteCoincidence(); return 0; });
}

export default async function scenario(kit) {
  /* ── An untidy bench ──────────────────────────────────────────────────────────────────────── */
  await kit.option('mirror', 'c'); await kit.option('liquid', 'water'); await kit.action('reset'); await kit.frames(3);
  const s0 = await kit.status();
  kit.check(s0 === 'side', `the bench starts untidy: the stand is not over the middle of the mirror ("${s0}")`);
  const o0 = await seeOffset(kit);
  kit.check(o0 !== null && Math.abs(o0) > 20, `and the picture shows it: the image of the tip is ${o0 === null ? '?' : (Math.abs(o0) / 140).toFixed(1)} cm beside the tip`);

  /* ── The gauge is the instrument ──────────────────────────────────────────────────────────── */
  let agree = 0; const seen = [];
  for (const x of [7.3, 22.35, 31.07, 48.9]) { await putClamp(kit, x); const m = await seeHeight(kit); const st = await kit.eval((s) => s.clamp); seen.push(`${m?.toFixed(2)}`); if (m !== null && Math.abs(m - st) < 0.02) agree += 1; }
  kit.check(agree === 4, `the stand's scale under the index line, read off the picture, agrees with the clamp at four heights (${seen.join(', ')})`);
  const tx = await kit.text('gauge'); kit.check(/mm divisions/.test(tx ?? '') && /slide reads/.test(tx ?? ''), 'the gauge panel carries the scale and the slide reading');

  /* ── The tip on the pole ──────────────────────────────────────────────────────────────────── */
  await putClamp(kit, 0); await kit.action('note-pole'); await kit.frames(1);
  const pm = await seeHeight(kit); const tp = await kit.eval((s) => s.log.filter((e) => e.kind === 'pole').at(-1)?.r ?? null);
  kit.check(tp !== null && pm !== null && Math.abs(pm - tp) < 0.08, `with the tip resting on the pole the gauge reads ${pm?.toFixed(2)}; the notebook has ${tp}`);
  await kit.action('clamp-p1mm'); await kit.frames(1);
  kit.check((await kit.status()) === 'touching', 'one millimetre up the tip is still touching the pole, and the bench says so');
  await putClamp(kit, 20); await kit.action('note-pole');
  kit.check((await kit.status()) === 'pole-far' && (await kit.eval((s) => s.log.filter((e) => e.kind === 'pole').length)) === 1, 'a pole reading taken with the tip in the air is refused');

  /* ── The stand over the middle, from the picture ─────────────────────────────────────────── */
  await putClamp(kit, pm + 22); const cm = await centre(kit); const t0 = await truth(kit);
  kit.check(cm !== null && Math.abs(cm - t0.cen) < 0.05, `the stand slid until the image of the tip is not beside it: the slide reads ${cm}, the middle of the mirror is at ${t0.cen}`);
  const o1 = await seeOffset(kit); kit.check(o1 !== null && Math.abs(o1) < 5, `the tip and the cross of its image are level in the picture (${o1?.toFixed(1)} px)`);

  /* ── R: the tip on its own image ──────────────────────────────────────────────────────────── */
  const sweep = []; for (const x of [pm + 20, pm + 40]) { await putClamp(kit, x); sweep.push(await pinGap(kit)); }
  kit.check(sweep.every((g) => g !== null) && sweep[0] * sweep[1] < 0 && Math.abs(sweep[0]) > 20, `the tip slides against its image one way below the centre of curvature and the other way above it (${sweep.map((g) => g?.toFixed(0)).join(', ')} px)`);
  const dry = await catchTip(kit, pm + 14, pm + 50);
  kit.check(dry !== null && (await kit.status()) === 'coincide', `the clamp found where the tip stays put against its image from both sides ("${await kit.status()}"), the stretch about ${dry ? (dry.stretch * 10).toFixed(1) : '?'} mm`);
  const am = await seeHeight(kit); await kit.action('note-coincide');
  const R = am - pm;
  kit.check(Math.abs(R - t0.R) < 0.15, `R from the two readings of the gauge: ${am.toFixed(2)} − ${pm.toFixed(2)} = ${R.toFixed(2)} cm (the mirror's true radius ${t0.R}); read by itself the coincidence mark is ${(am - t0.R).toFixed(2)} cm out`);

  /* ── The liquid ───────────────────────────────────────────────────────────────────────────── */
  await kit.action('pour'); await kit.frames(1);
  const sp1 = await kit.status(); const l1 = await layerText(kit);
  kit.check(sp1 === 'pour' && /Water/.test(l1) && /does not cover/.test(l1), `one pour is a film that does not cover the mirror (${l1.replace(/^.*Liquid in the mirror: /, '')})`);
  await kit.action('clamp-p1mm'); kit.check((await kit.status()) === 'bare', 'and the bench keeps saying so: the light that meets the bare mirror never crosses the liquid');
  await kit.action('pour'); await kit.action('clamp-p1mm'); await kit.frames(2);
  const l2 = await layerText(kit); kit.check(/thin layer covering/.test(l2), `two pours: ${l2.replace(/^.*Liquid in the mirror: /, '')}`);
  const stillAtR = await pinGap(kit);
  kit.check(stillAtR !== null && Math.abs(stillAtR) > 20, `with the liquid in, the tip at the old height slides against its image (${stillAtR?.toFixed(0)} px): the centre has moved`);
  const wet = await catchTip(kit, pm + 8, pm + 48);
  kit.check(wet !== null && (await kit.status()) === 'coincide', `a new height where the tip stays put ("${await kit.status()}"), the stretch about ${wet ? (wet.stretch * 10).toFixed(1) : '?'} mm`);
  const wm = await seeHeight(kit); await kit.action('note-coincide');
  const Rp = wm - pm; const mu = R / Rp;
  kit.check(Rp < R && Math.abs(mu - 1.333) < 0.03, `R′ from the gauge: ${wm.toFixed(2)} − ${pm.toFixed(2)} = ${Rp.toFixed(2)} cm, nearer than R; μ = ${R.toFixed(2)} / ${Rp.toFixed(2)} = ${mu.toFixed(3)}`);
  const rw = await rows(kit);
  kit.check(rw.length === 1 && rw[0].valid && rw[0].note === '' && Math.abs(rw[0].mu - 1.333) < 0.015 && (await kit.tableRows()) === 1, `the notebook has the line: R = ${rw[0]?.R.toFixed(2)}, R′ = ${rw[0]?.Rp.toFixed(2)}, μ = ${rw[0]?.mu.toFixed(4)}, nothing flagged, one line in the table`);

  /* ── Where it goes wrong ──────────────────────────────────────────────────────────────────── */
  for (let i = 0; i < 9; i += 1) await kit.action('pour');
  await kit.action('clamp-p1mm'); await kit.frames(1);
  kit.check((await kit.status()) === 'thick' && /deep layer|not thin/.test(await layerText(kit)), 'a deep layer: the bench says it is not thin');
  const thick = await catchTip(kit, pm + 8, pm + 48); await kit.action('note-coincide');
  const rt = await rows(kit);
  kit.check(rt.length === 2 && /not thin/.test(rt[1].note) && rt[1].mu < rw[0].mu - 0.015, `read on the deep layer the line is flagged and μ comes out low: ${rt[1]?.mu.toFixed(4)} against ${rw[0].mu.toFixed(4)} ("${rt[1]?.note}")`);
  await kit.action('pour-out'); await kit.frames(1);
  kit.check(/dry/.test(await layerText(kit)), 'poured out, the mirror is dry again');
  await putClamp(kit, pm + 30); await putSlide(kit, t0.cen + 1.2); await kit.action('clamp-p1mm'); await kit.frames(1);
  const sd = await kit.status(); const od = await seeOffset(kit);
  kit.check(sd === 'side' && od !== null && Math.abs(od) > 100, `the stand slid 1.2 cm off the middle: the image is ${(Math.abs(od) / 140).toFixed(1)} cm beside the tip, and no height makes them touch ("${sd}")`);
  await putSlide(kit, t0.cen); await kit.frames(1);

  /* ── The other liquids and the other mirrors ──────────────────────────────────────────────── */
  const before = await kit.eval((s) => s.log.length);
  await kit.option('liquid', 'glycerine'); await kit.frames(1);
  kit.check((await kit.eval((s) => s.rows.length)) === 0 && /none/.test(await layerText(kit)), 'a new liquid: the mirror is emptied and the table is for the liquid in the bottle');
  await kit.option('liquid', 'water'); await kit.frames(1);
  kit.check((await kit.tableRows()) === 2 && (await kit.eval((s) => s.log.length)) === before, 'back on water the two lines are there');
  await kit.eval((s) => { s.clearRows(); return 0; }); await kit.frames(1);
  kit.check((await kit.eval((s) => s.rows.length)) === 0 && (await kit.eval((s) => s.log.filter((e) => e.kind === 'pole').length)) === 1, 'clearing the table keeps the pole reading');
  for (const id of ['a', 'b']) await quickSet(kit, id);
  await kit.option('mirror', 'c'); await kit.frames(1);
  await quickSet(kit, 'c');
  const good = await kit.eval((s) => s.analysis.nGood); const rs = await rows(kit);
  kit.check(good >= 3 && rs.filter((r) => r.valid).every((r) => Math.abs(r.mu - 1.333) < 0.015 && r.Rp < r.R), `three mirrors, three sets: μ = ${rs.filter((r) => r.valid).map((r) => r.mu.toFixed(3)).join(', ')}`);

  /* ── The results, the graphs, the true values ─────────────────────────────────────────────── */
  const plots = await kit.page.evaluate(() => document.querySelectorAll('[data-probe="plot"]').length);
  kit.check(plots === 2, `two graphs: R′ against R with its line through the origin, and μ from each reading (${plots} drawn)`);
  const revealedBefore = await kit.eval((s) => s.revealed);
  await kit.action('reveal'); await kit.frames(1);
  const res = (await kit.text('results')) ?? '';
  kit.check(revealedBefore === false && (await kit.eval((s) => s.revealed)) === true && /actual/.test(res), 'asked after three good sets, the results show the true values beside the student\'s own');
  const mm = /Refractive index[^:]*:\s*([\d.]+)/.exec(res);
  kit.check(!!mm && Math.abs(Number(mm[1]) - 1.333) < 0.015, `the results give μ as ${mm ? mm[1] : 'nothing'}`);

  /* ── The light paths ──────────────────────────────────────────────────────────────────────── */
  await kit.eval((s) => { s.pourOut(); return 0; }); await kit.frames(2);
  const px0 = await kit.canvasStats([0.3, 0.2, 0.4, 0.5]);
  await kit.option('rays', 'on'); await kit.frames(4);
  const px1 = await kit.canvasStats([0.3, 0.2, 0.4, 0.5]);
  kit.check(JSON.stringify(px0) !== JSON.stringify(px1), 'switching the light paths on draws them over the stand');
  await kit.option('rays', 'off');

  /* ── The volatile liquid ──────────────────────────────────────────────────────────────────── */
  await kit.action('reset'); await kit.frames(2); await kit.option('mirror', 'c'); await kit.option('liquid', 'turpentine'); await kit.frames(1);
  await kit.eval((s) => { s.setClamp(0); s.notePole(); s.pour(); s.pour(); return 0; });
  const d0 = await kit.eval((s) => s.depth); await kit.action('note-coincide'); const d1 = await kit.eval((s) => s.depth);
  kit.check(d1 < d0 - 0.04 && /evaporating/.test((await kit.page.evaluate(() => document.body.textContent)) ?? ''), `turpentine goes on evaporating while it is read: the layer is ${d0.toFixed(2)} cm, then ${d1.toFixed(2)} cm, and the bench says so`);
}
