/**
 * Scenario probe for XII-PHY-A02: a student at the metre bridge, through the real interface in a real GL context. Leads are fixed by clicking the binding posts on the bench or by
 * choosing the two ends; a plug is taken out of the box by clicking it in the scene; the galvanometer needle, the jockey's place on the scale, the screw gauge and the board's ruler
 * are read from the PICTURE; and the mistake the sheet warns about most — dragging the pressed jockey — is made on purpose.
 */
import { seeDial, seeGauge, seeRuler, seeJockey } from '../../../../shared/circuit/eyes.mjs';
import { CLAMP_MM } from '../../../../shared/circuit/wireKit.js';

const CELL = [['bat.+', 'key.1'], ['key.2', 'br.L1'], ['br.R2', 'bat.-']];
const STANDARD = [...CELL, ['box.A', 'br.L2'], ['box.B', 'br.M1'], ['w.A', 'br.M3'], ['w.B', 'br.R1'], ['g.+', 'br.M2'], ['g.-', 'br.J']];
const SWAPPED = [...CELL, ['box.A', 'br.M3'], ['box.B', 'br.R1'], ['w.A', 'br.L2'], ['w.B', 'br.M1'], ['g.+', 'br.M2'], ['g.-', 'br.J']];
const adv = (kit, sec) => kit.eval((s, t) => s.advance(t), sec);
const num = (t, re) => { const m = re.exec(t ?? ''); return m ? Number(m[1]) : NaN; };
const truth = (kit) => kit.eval((s) => s.truth());

async function clickPost(kit, name) {
  const at = await kit.page.evaluate((n) => window.__circuitScreen(n), name);
  const hit = await kit.page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, at);
  if (hit !== 'CANVAS') kit.check(false, `the post ${name} is drawn at (${at.map(Math.round)}) but ${hit} is on top of it`);
  await kit.page.mouse.click(at[0], at[1]); await kit.frames(2);
}
async function wire(kit, leads) { for (const [a, b] of leads) { await kit.select('wire-from', a); await kit.select('wire-to', b); await kit.action('connect'); } }

/** Press the jockey for an instant at `cm`, let the needle settle, and say where it is, from the picture, relative to where it rests. */
async function look(kit, cm, rest) {
  await kit.option('jockey-press', 'up'); await kit.slider('jockey', cm); await kit.option('jockey-press', 'down'); await adv(kit, 2.5);
  const g = await seeDial(kit, 'g'); await kit.option('jockey-press', 'up');
  return g - rest;
}

export default async function scenario(kit) {
  await kit.option('speed', '0');
  await kit.page.setViewportSize({ width: 1600, height: 900 }); await kit.frames(4);
  kit.check((await kit.status()) === 'bare', 'a bare bench says nothing is connected');

  /* ── Wiring: by clicking the posts in the picture, then by the lists ─────────────────────────── */
  await clickPost(kit, 'bat.+'); await clickPost(kit, 'key.1');
  kit.check((await kit.eval((s) => s.leads.length)) === 1, 'two clicks on two binding posts of the bench fix a lead between them');
  await wire(kit, STANDARD.slice(1));
  kit.check((await kit.eval((s) => s.leads.length)) === 9, 'nine leads: eliminator, key, the strips, the box in the left gap, the wire in the right, the galvanometer to the jockey');
  kit.check(/Leads on the bench — 9/.test((await kit.text('lead-list')) ?? ''), 'the list of leads says nine');

  /* ── The box: a plug is taken out by clicking it in the picture ──────────────────────────────── */
  const plugAt = await kit.page.evaluate(() => window.__circuitPoint('box', [-0.5 + (3 * 1.0) / 7, 0.14, 0]));
  const hit = await kit.page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, plugAt);
  kit.check(hit === 'CANVAS', 'the 5 Ω plug is drawn where a click can reach it');
  await kit.page.mouse.click(plugAt[0], plugAt[1]); await kit.frames(2);
  kit.check((await kit.eval((s) => s.p.box.plugs[3])) === false && /R = 5 Ω/.test((await kit.text('box-total')) ?? ''), 'a click on the 5 Ω plug takes it out, and the box says R = 5 Ω');
  await kit.action('plug-0');
  kit.check(/R = 6 Ω/.test((await kit.text('box-total')) ?? ''), 'the 1 Ω plug out as well: R = 6 Ω');

  /* ── The galvanometer's rest, from the picture ────────────────────────────────────────────────── */
  await adv(kit, 3);
  const rest = await seeDial(kit, 'g'); const real0 = await kit.eval((s) => s.p.g.theta);
  kit.check(Math.abs(rest - real0) < 0.2 && Math.abs(rest - 30) < 1, `with the plug out the needle rests at ${rest.toFixed(2)} divisions in the picture (the middle mark is 30) — it is where the coil puts it (${real0.toFixed(2)})`);
  await kit.action('read-zeros');
  kit.check(/^3\d\.\d+/.test((await kit.text('zero-rows')) ?? ''), 'the rest is written in the notebook');

  /* ── The sheet: left end, right end, opposite ways; then the null ────────────────────────────── */
  await kit.option('key', 'closed'); await kit.option('supply', '2');
  const left = await look(kit, 3, rest); const right = await look(kit, 97, rest);
  kit.check(left < -2 && right > 2, `pressed at the left end the needle goes ${left.toFixed(1)} divisions, at the right end ${right.toFixed(1)}: opposite ways, so a null lies between`);
  const nowhere = await kit.eval((s) => s.p.g.prot);
  kit.check(nowhere === true, 'the protective resistance is in at the start (so those two looks could not hurt the coil)');
  /* bisection, as a student does it, reading the needle from the picture */
  let lo = 5; let hi = 95; let x = 50;
  for (let i = 0; i < 7; i += 1) { const d = await look(kit, x, rest); if (d > 0) hi = x; else lo = x; x = Math.round(((lo + hi) / 2) * 2) / 2; }
  await kit.option('prot', 'out');
  for (let i = 0; i < 5; i += 1) { const d = await look(kit, x, rest); if (Math.abs(d) < 0.4) break; if (d > 0) hi = x; else lo = x; x = Math.round(((lo + hi) / 2) * 2) / 2; }
  await kit.option('jockey-press', 'up'); await kit.slider('jockey', x); await kit.option('jockey-press', 'down'); await adv(kit, 3);
  const l1 = await seeJockey(kit); const real = await kit.eval((s) => s.p.br.x * 100 + 0.1);
  kit.check(Math.abs(l1 - real) < 0.07, `the jockey's index reads ${l1.toFixed(2)} cm on the scale in the lens; it is really at ${real.toFixed(2)} (a tenth is the scale's own error)`);
  await kit.action('read-balance');
  const row1 = await kit.eval((s) => s.rows.at(-1));
  kit.check(row1.ok && row1.gap === 'left' && row1.R === 6 && Math.abs(row1.l - l1) < 0.1 && row1.l > 40 && row1.l < 60, `the row says: box in the ${row1.gap} gap, R = ${row1.R} Ω, l = ${row1.l} cm (${l1.toFixed(2)} in the lens), needle ${row1.dev.toFixed(1)} from rest`);
  await kit.option('jockey-press', 'up'); await kit.option('key', 'open'); await adv(kit, 20);

  /* ── Dragging the pressed jockey scrapes the wire ───────────────────────────────────────────────── */
  await kit.option('key', 'closed'); await kit.option('jockey-press', 'down'); await kit.slider('jockey', 30); await kit.frames(2);
  kit.check((await kit.status()) === 'scraped' && (await kit.eval((s) => s.p.br.scars.length)) === 1, 'dragging the jockey along the wire while it is pressed scrapes it, and the status says so');
  await kit.option('jockey-press', 'up'); await kit.option('key', 'open');

  /* ── Interchange: the box on the right, the wire on the left ───────────────────────────────────── */
  await kit.action('clear-leads'); await wire(kit, SWAPPED);
  await kit.option('key', 'closed'); await kit.option('prot', 'in');
  lo = 5; hi = 95; x = 50;
  for (let i = 0; i < 7; i += 1) { const d = await look(kit, x, rest); if (d > 0) hi = x; else lo = x; x = Math.round(((lo + hi) / 2) * 2) / 2; }
  await kit.option('prot', 'out');
  for (let i = 0; i < 5; i += 1) { const d = await look(kit, x, rest); if (Math.abs(d) < 0.4) break; if (d > 0) hi = x; else lo = x; x = Math.round(((lo + hi) / 2) * 2) / 2; }
  await kit.option('jockey-press', 'up'); await kit.slider('jockey', x); await kit.option('jockey-press', 'down'); await adv(kit, 3);
  await kit.action('read-balance');
  const row2 = await kit.eval((s) => s.rows.at(-1));
  kit.check(row2.ok && row2.gap === 'right' && row2.l > 35 && row2.l < 65, `interchanged, the row says the box is in the ${row2.gap} gap, l = ${row2.l} cm`);
  await kit.option('jockey-press', 'up'); await kit.option('key', 'open');

  /* ── The screw gauge and the board's scale ────────────────────────────────────────────────────── */
  await kit.slider('gauge-opening', 0.8); await kit.action('gauge-close'); await kit.frames(2);
  const gz = await seeGauge(kit); await kit.action('read-gauge');
  kit.check(gz && Math.abs(gz.obs - 0.03) < 0.011, `with the jaws closed the lens shows a zero reading of ${gz ? gz.obs.toFixed(2) : '?'} mm`);
  await kit.option('gauge-wire', 'wire');
  for (const [place, angle] of [[0, 0], [1, 0], [2, 90], [3, 90]]) {
    await kit.option('gauge-place', String(place)); await kit.option('gauge-angle', String(angle));
    await kit.slider('gauge-opening', 1.0); await kit.action('gauge-close'); await kit.frames(2); await kit.action('read-gauge');
  }
  for (const c of ['A', 'B']) { await kit.option('length-clamp', c); await kit.frames(1); const e = await seeRuler(kit); kit.check(Math.abs(e - CLAMP_MM[c]) < 0.2, `the ruler shows the ${c === 'A' ? 'left' : 'right'} clamp at ${e.toFixed(1)} mm`); await kit.action('read-length'); await kit.action('read-length'); }

  /* ── What it comes to ────────────────────────────────────────────────────────────────────────── */
  const tr = await truth(kit);
  const S = num(await kit.text('res-S'), /([\d.]+)\s*±/); const rho = num(await kit.text('res-rho'), /([\d.]+)\s*×\s*10/);
  kit.check(Math.abs(S - tr.S20) < 0.04 * tr.S20, `with the interchange the notebook comes to S = ${S} Ω (the wire at 20 °C is ${tr.S20.toFixed(2)})`);
  kit.check(Math.abs(rho * 1e-7 - tr.rho) < 0.1 * tr.rho, `and ρ = ${rho} × 10⁻⁷ Ω m (the wire is ${(tr.rho * 1e7).toFixed(1)} × 10⁻⁷)`);
  kit.check(!/The bench, as it really was/.test((await kit.text('results')) ?? ''), 'the true values are kept back until asked');
  kit.check((await kit.tableRows()) === 2, 'and two lines in the notebook table');
  await kit.action('reveal');
  kit.check(/The bench, as it really was/.test((await kit.text('results')) ?? '') && /scraped the wire 1 time/.test((await kit.text('results')) ?? ''), 'asked, it shows what the bench really was — and that the jockey scraped the wire once');
}
