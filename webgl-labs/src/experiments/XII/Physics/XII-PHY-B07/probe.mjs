/**
 * Scenario probe for XII-PHY-B07: a student at the needle stand and the spherometer, through the real interface in a real GL context. The reading under the
 * clamp's index line, the tip of the needle against the cross of its image, the spherometer's scale and disc and the ruler on the legs' impressions are all read
 * from the PICTURES; everything is moved with the controls and written down with the buttons.
 */
import { seeHeight, pinGap, seeOffset } from '../../../../shared/needlestand/eyes.mjs';
import { seeScrew, seeRuler } from '../../../../shared/measure/eyes.mjs';
import { SPHEROMETERS } from '../../../../shared/measure/instruments.js';

const ro = (x) => Math.round(x * 100) / 100;
const inst = SPHEROMETERS.sp100;
const putClamp = async (kit, x) => { await kit.slider('clamp', Math.min(62, Math.max(0, ro(x)))); await kit.frames(1); };
const putSlide = async (kit, x) => { await kit.slider('slide', Math.min(16.5, Math.max(5.5, ro(x)))); await kit.frames(1); };
const bodyText = (kit) => kit.page.evaluate(() => document.body.textContent ?? '');
const layerText = (kit) => kit.page.evaluate(() => document.querySelector('[data-probe="layer"]')?.textContent ?? '');
const rows = (kit) => kit.eval((s) => s.rows.map((r) => ({ f1: r.f1N, F: r.FN, R: r.RN, mu: r.muN, valid: r.valid, note: r.note })));
const truth = (kit) => kit.eval((s) => { const g = s.peek(); return { cen: g.d.cen, top: g.top, h: g.h }; });

/** Slide the stand until the image is not beside the tip, from the picture. */
async function centre(kit) {
  const at = async (x) => { await putSlide(kit, x); return seeOffset(kit); };
  const a = 8; const b = 14; const oa = await at(a); const ob = await at(b);
  if (oa === null || ob === null) return null;
  let x = a + ((0 - oa) * (b - a)) / (ob - oa);
  for (let i = 0; i < 2; i += 1) { const o = await at(x); x -= o / ((ob - oa) / (b - a)); }
  await putSlide(kit, x); return ro(x);
}
/** Move the clamp until the tip stays put against its image from both head positions (the views agree to a pixel and a half): the middle of the stretch where they do. */
async function catchTip(kit, lo, hi) {
  const gap = async (x) => { await putClamp(kit, x); return pinGap(kit); };
  let best = { x: lo, g: Infinity };
  for (let x = lo; x <= hi + 1e-9; x += 2.0) { const g = await gap(x); if (g !== null && Math.abs(g) < best.g) best = { x, g: Math.abs(g) }; }
  if (!Number.isFinite(best.g)) return null;
  let at = best.x; let still = [];
  for (let pass = 0; pass < 3; pass += 1) {
    still = [];
    for (let x = Math.max(lo, at - 1.2); x <= Math.min(hi, at + 1.2) + 1e-9; x += 0.1) { const g = await gap(ro(x)); if (g !== null && Math.abs(g) <= 1.5) still.push(ro(x)); }
    if (!still.length) return null;
    const mid = (still[0] + still.at(-1)) / 2; const done = Math.abs(mid - at) < 0.15; at = mid; if (done) break;
  }
  await putClamp(kit, at); await kit.frames(1);
  return { x: ro(at), stretch: still.at(-1) - still[0] + 0.1 };
}

/** Raise the screw clear; lower it ten divisions at a time, pressing, until it rocks; back off; a division at a time until it rocks. */
async function toContact(kit) {
  await kit.action('retract');
  const rocks = async () => { await kit.action('press'); return (await kit.status()) === 'rocks'; };
  for (let i = 0; i < 80 && !(await rocks()); i += 1) await kit.action('step-10+');
  await kit.action('step-10-');
  for (let i = 0; i < 40 && !(await rocks()); i += 1) await kit.action('step-1+');
}
async function enter(kit, seen) { await kit.slider('major', seen.psr); await kit.slider('minor', seen.csr); await kit.select('lc', String(inst.lc)); }

export default async function scenario(kit) {
  /* ── The bench as it starts ───────────────────────────────────────────────────────────────── */
  await kit.action('reset'); await kit.frames(3);
  const o0 = await seeOffset(kit);
  kit.check((await kit.status()) === 'side' && o0 !== null && Math.abs(o0) > 20, `the bench starts untidy: the stand is not over the middle, and the picture shows the image ${o0 === null ? '?' : (Math.abs(o0) / 140).toFixed(1)} cm beside the tip`);
  let agree = 0; const seen = [];
  for (const x of [7.3, 22.35, 31.07, 48.9]) { await putClamp(kit, x); const m = await seeHeight(kit); const st = await kit.eval((s) => s.clamp); seen.push(m?.toFixed(2)); if (m !== null && Math.abs(m - st) < 0.02) agree += 1; }
  kit.check(agree === 4, `the stand's scale under the index line, read off the picture, agrees with the clamp at four heights (${seen.join(', ')})`);

  /* ── The tip on the mirror and on the lens ────────────────────────────────────────────────── */
  await kit.option('lens-on', 'off'); await putClamp(kit, 0); await kit.frames(1);
  kit.check((await kit.hasAction('note-mirror')) && !(await kit.hasAction('note-coincide')), 'with the lens lifted off only the mirror reading can be noted');
  await kit.action('note-mirror'); await kit.frames(1);
  const mm = await seeHeight(kit); const nm = await kit.eval((s) => s.log.filter((e) => e.kind === 'mirror').at(-1)?.r ?? null);
  kit.check(nm !== null && mm !== null && Math.abs(mm - nm) < 0.08, `the tip resting on the mirror: the gauge reads ${mm?.toFixed(2)}, the notebook has ${nm}`);
  await kit.option('lens-on', 'on'); await kit.frames(1); await putClamp(kit, 0); await kit.action('note-top');
  const mt = await seeHeight(kit); const thick = mt - mm;
  kit.check(thick > 0.5 && thick < 0.75, `on the lens the gauge reads ${mt.toFixed(2)}: the lens is ${(thick * 10).toFixed(1)} mm thick`);

  /* ── f₁ from the lens alone ───────────────────────────────────────────────────────────────── */
  await putClamp(kit, mm + 24); const cm = await centre(kit); const t0 = await truth(kit);
  kit.check(cm !== null && Math.abs(cm - t0.cen) < 0.05, `the stand slid until the image of the tip is not beside it: the slide reads ${cm}, the middle of the lens is at ${t0.cen}`);
  const dry = await catchTip(kit, mm + 12, mm + 45);
  kit.check(dry !== null && (await kit.status()) === 'coincide', `the clamp found where the tip stays put against its image from both sides ("${await kit.status()}"), the stretch about ${dry ? (dry.stretch * 10).toFixed(1) : '?'} mm`);
  const ma = await seeHeight(kit); await kit.action('note-coincide');
  const f1 = ((ma - mt) + (ma - mm)) / 2;
  kit.check(Math.abs(f1 - 19.65) < 0.25, `f₁, the mean of the heights above the lens and the mirror: ${f1.toFixed(2)} cm (label 20 cm; the lens’s true focal length is 19.66)`);

  /* ── The drops, and F ─────────────────────────────────────────────────────────────────────── */
  await kit.action('add-drops'); await kit.frames(1);
  kit.check(/small patch/.test(await layerText(kit)), `one lot of drops is ${(await layerText(kit)).replace(/^Liquid:\s*/, '')}`);
  await kit.action('clamp-p1mm'); kit.check((await kit.status()) === 'two-images', `and the bench says there are two images ("${await kit.status()}")`);
  await kit.action('add-drops'); await kit.action('add-drops'); await kit.frames(2);
  kit.check(/spread/.test(await layerText(kit)), `three lots: ${(await layerText(kit)).replace(/^Liquid:\s*/, '')}`);
  const still = await pinGap(kit); const was = await kit.status();
  kit.check(was !== 'coincide' && (still === null || Math.abs(still) > 20), `with the liquid under the lens the old height is no longer the place: ${still === null ? 'the image is lost from one side' : `the tip slides ${still.toFixed(0)} px against it`} ("${was}")`);
  const wetRun = await catchTip(kit, mm + 14, mm + 48);
  kit.check(wetRun !== null && (await kit.status()) === 'coincide', `a new height where the tip stays put ("${await kit.status()}"), the stretch about ${wetRun ? (wetRun.stretch * 10).toFixed(1) : '?'} mm`);
  const mw = await seeHeight(kit); await kit.action('note-coincide');
  const F = ((mw - mt) + (mw - mm)) / 2; const f2 = (F * f1) / (f1 - F);
  kit.check(F > f1 && f2 < 0, `F = ${F.toFixed(2)} cm is longer than f₁, so f₂ = F f₁/(f₁ − F) = ${f2.toFixed(1)} cm: a diverging liquid lens`);

  /* ── R of the face, on the spherometer ────────────────────────────────────────────────────── */
  await kit.option('station', 'sphero'); await kit.frames(3);
  kit.check((await seeRuler(kit)) === null, 'before the legs are pressed on paper there is no ruler to read');
  await kit.action('impress');
  const sides = [];
  for (const p of ['ab', 'bc', 'ca']) { await kit.option('pair', p); await kit.frames(2); const r = await seeRuler(kit); await kit.slider('ruler-a', r.a); await kit.slider('ruler-b', r.b); await kit.action('record-leg'); sides.push(r.b - r.a); }
  const l = sides.reduce((x, y) => x + y, 0) / 3;
  kit.check(Math.abs(l - 40) < 0.6, `the legs' sides from the ruler: ${sides.join(', ')} mm, mean l = ${l.toFixed(2)} mm`);
  await kit.option('surface', 'plane'); await toContact(kit); const plane = await seeScrew(kit, inst); await enter(kit, plane); await kit.action('record-ref');
  await kit.option('surface', 'faceA'); await toContact(kit); const face = await seeScrew(kit, inst); await enter(kit, face); await kit.action('record');
  const h = Math.abs(face.observed - plane.observed); const R = (l * l) / (6 * h * 10) + h / 20;   // cm
  kit.check(Math.abs(R - 18.6) < 0.6, `on the lens face the screw goes ${h.toFixed(2)} mm less far than on plane glass, so R = l²/6h + h/2 = ${R.toFixed(2)} cm (true 18.6)`);
  kit.check(/face A: R =/.test((await kit.text('radius')) ?? '') && (await kit.tableRows()) === 5, `the spherometer notebook: ${await kit.tableRows()} lines, and the radius panel gives the face`);

  /* ── μ ────────────────────────────────────────────────────────────────────────────────────── */
  await kit.option('station', 'stand'); await kit.frames(2);
  const mu = 1 + R / Math.abs(f2); const rw = await rows(kit);
  kit.check(Math.abs(mu - 1.333) < 0.02, `from the student’s own readings μ = 1 + ${R.toFixed(2)}/${Math.abs(f2).toFixed(1)} = ${mu.toFixed(3)}`);
  kit.check(rw.length === 1 && rw[0].valid && rw[0].note === '' && Math.abs(rw[0].mu - 1.333) < 0.015 && (await kit.tableRows()) === 1, `the notebook agrees: one clean line, μ = ${rw[0]?.mu.toFixed(4)}`);

  /* ── Where it goes wrong ──────────────────────────────────────────────────────────────────── */
  await kit.action('wipe'); await kit.frames(1); kit.check(/none/.test(await layerText(kit)), 'wiped, the mirror is dry again');
  await putClamp(kit, mm + 30); await putSlide(kit, t0.cen + 1.2); await kit.action('clamp-p1mm'); await kit.frames(1);
  const od = await seeOffset(kit);
  kit.check((await kit.status()) === 'side' && od !== null && Math.abs(od) > 100, `the stand 1.2 cm off the middle: the image is ${od === null ? '?' : (Math.abs(od) / 140).toFixed(1)} cm beside the tip`);
  await putSlide(kit, t0.cen);
  for (let i = 0; i < 11; i += 1) await kit.action('add-drops');
  await kit.action('clamp-p1mm'); kit.check((await kit.status()) === 'flooded', 'too many drops float the lens, and the bench says so');
  await kit.action('wipe');

  /* ── The table, the results, the true values ──────────────────────────────────────────────── */
  await kit.option('liquid', 'glycerine'); await kit.frames(1);
  kit.check((await kit.eval((s) => s.rows.length)) === 0, 'another liquid: the table is for the liquid in the dropper');
  await kit.option('liquid', 'water'); await kit.frames(1);
  await kit.action('reveal'); kit.check((await kit.status()) === 'reveal-early', 'one set is not enough to see the true values');
  /* The tip has been caught from the pictures once; two more sets are taken at the heights found. */
  for (let i = 0; i < 2; i += 1) {
    await kit.eval((s) => { s.wipe(); return 0; }); await putClamp(kit, ma); await kit.action('note-coincide');
    for (let k = 0; k < 3; k += 1) await kit.action('add-drops'); await putClamp(kit, mw); await kit.action('note-coincide');
  }
  const good = await kit.eval((s) => s.analysis.nGood); kit.check(good === 3, `three good sets (${good})`);
  await kit.action('reveal'); await kit.frames(1);
  const res = (await kit.text('results')) ?? '';
  const m = /Refractive index[^:]*:\s*([\d.]+)/.exec(res);
  kit.check(!!m && Math.abs(Number(m[1]) - 1.333) < 0.015 && /actual 1\.333/.test(res), `the results give μ = ${m ? m[1] : '?'} beside the true 1.333`);
  const plots = await kit.page.evaluate(() => document.querySelectorAll('[data-probe="plot"]').length);
  kit.check(plots === 1, 'one graph: μ from each reading');

  /* ── The light paths ──────────────────────────────────────────────────────────────────────── */
  await putClamp(kit, mm + 30); const px0 = await kit.canvasStats([0.3, 0.2, 0.4, 0.5]);
  await kit.option('rays', 'on'); await kit.frames(4); const px1 = await kit.canvasStats([0.3, 0.2, 0.4, 0.5]);
  kit.check(JSON.stringify(px0) !== JSON.stringify(px1), 'switching the light paths on draws them over the stand');
  await kit.option('rays', 'off');

  /* ── A volatile liquid ────────────────────────────────────────────────────────────────────── */
  await kit.option('liquid', 'turpentine'); await kit.action('add-drops'); await kit.action('add-drops'); await kit.action('add-drops');
  const v0 = await kit.eval((s) => s.V); await putClamp(kit, mm + 30); await kit.action('note-coincide'); const v1 = await kit.eval((s) => s.V);
  kit.check(v1 < v0 && /evaporating/.test(await bodyText(kit)), `turpentine goes while it is read: ${v0.toFixed(2)} cm³, then ${v1.toFixed(3)}`);
}
