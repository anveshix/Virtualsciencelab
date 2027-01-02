/**
 * Scenario probe for XII-PHY-A01: a student at the resistivity bench, through the real interface in a real GL context. Every lead is fixed the way a student does it — by
 * clicking the binding posts on the bench, or by choosing the two ends; the needles, the screw gauge and the board's ruler are read from the PICTURE; and the mistakes
 * the sheet warns about are made on purpose.
 */
import { seeDial, seeGauge, seeRuler } from './eyes.mjs';
import { CLAMP_MM } from '../../../../shared/circuit/wireKit.js';

const STANDARD = [['bat.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.+'], ['am.-', 'w.A'], ['w.B', 'bat.-'], ['vm.+', 'w.A'], ['vm.-', 'w.B']];
const adv = (kit, sec) => kit.eval((s, t) => s.advance(t), sec);
const num = (t, re) => { const m = re.exec(t ?? ''); return m ? Number(m[1]) : NaN; };
const truth = (kit) => kit.eval((s) => s.truth());

/** Click a binding post on the bench, where it is drawn. */
async function clickPost(kit, name) {
  const at = await kit.page.evaluate((n) => window.__circuitScreen(n), name);
  const hit = await kit.page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, at);
  if (hit !== 'CANVAS') kit.check(false, `the post ${name} is drawn at (${at.map(Math.round)}) but ${hit} is on top of it`);
  await kit.page.mouse.click(at[0], at[1]); await kit.frames(2);
}
async function wire(kit, leads) {
  for (const [a, b] of leads) { await kit.select('wire-from', a); await kit.select('wire-to', b); await kit.action('connect'); }
}

export default async function scenario(kit) {
  await kit.option('speed', '0');

  /* ── Wiring: by clicking the posts in the picture, then by the lists ─────────────────────────── */
  await kit.page.setViewportSize({ width: 1600, height: 900 }); await kit.frames(4);
  kit.check((await kit.status()) === 'bare', 'a bare bench says nothing is connected');
  await clickPost(kit, 'bat.+');
  kit.check((await kit.eval((s) => s.sel.a)) === 'bat.+', 'a click on the red terminal of the eliminator chooses it (the bench shows it chosen)');
  await clickPost(kit, 'key.1');
  const n1 = await kit.eval((s) => s.leads.length);
  kit.check(n1 === 1, 'a click on the first block of the plug key fixes a lead between the two');
  await clickPost(kit, 'key.1'); await clickPost(kit, 'key.1');
  kit.check((await kit.eval((s) => s.leads.length)) === 1, 'clicking one post twice lets go of it and never makes a lead from a post to itself');
  await wire(kit, STANDARD.slice(1));
  kit.check((await kit.eval((s) => s.leads.length)) === 7, 'seven leads: eliminator, key, rheostat, ammeter, wire, back; the voltmeter across the wire');
  kit.check(/Leads on the bench — 7/.test((await kit.text('lead-list')) ?? ''), 'the list of leads says seven');

  /* ── The zero of each meter, with the plug out ────────────────────────────────────────────────── */
  await adv(kit, 3);
  const trueZ = await truth(kit);
  const seenA = await seeDial(kit, 'am'); const seenV = await seeDial(kit, 'vm');
  kit.check(Math.abs(seenA - trueZ.zeroA) < 0.12 && Math.abs(seenV - trueZ.zeroV) < 0.12, `the needles stand at ${seenA.toFixed(2)} and ${seenV.toFixed(2)} divisions in the picture with no current: the zero errors are really there (${trueZ.zeroA.toFixed(2)}, ${trueZ.zeroV.toFixed(2)})`);
  await kit.action('read-zeros');
  kit.check(/A1\s+-?\d/.test((await kit.text('zero-rows')) ?? ''), 'the zeros are written in the notebook');

  /* ── The screw gauge: zero error first, read from the lens ─────────────────────────────────────── */
  await kit.slider('gauge-opening', 0.8); await kit.action('gauge-close'); await kit.frames(2);
  const gz = await seeGauge(kit);
  kit.check(gz && Math.abs(gz.obs - 0.03) < 0.011, `with the jaws closed the lens shows a zero reading of ${gz ? gz.obs.toFixed(2) : '?'} mm (the gauge has a positive zero error)`);
  await kit.action('read-gauge');
  const rz = await kit.eval((s) => s.gaugeRows.at(-1));
  kit.check(rz.kind === 'zero' && Math.abs(rz.obs - gz.obs) < 0.011, `recorded as a zero reading: ${rz.obs.toFixed(2)} mm — the same as the picture`);
  await kit.option('gauge-wire', 'wire');
  let worst = 0;
  for (const [place, angle] of [[0, 0], [1, 0], [2, 90], [3, 90]]) {
    await kit.option('gauge-place', String(place)); await kit.option('gauge-angle', String(angle));
    await kit.slider('gauge-opening', 1.0); await kit.action('gauge-close'); await kit.frames(2);
    const see = await seeGauge(kit); await kit.action('read-gauge');
    const row = await kit.eval((s) => s.gaugeRows.at(-1));
    worst = Math.max(worst, Math.abs(see.obs - row.obs));
  }
  kit.check(worst < 0.011, `four diameters read from the lens agree with the notebook to ${worst.toFixed(3)} mm`);
  const hand = await kit.eval((s) => s.gaugeRows.filter((r) => r.kind === 'wire'));
  kit.check(hand.length === 4 && hand.every((r) => r.gripped && r.ratchet), 'closed on the wire with the ratchet, every reading is of the wire, gripped');

  /* ── The board's scale ──────────────────────────────────────────────────────────────────────── */
  await kit.option('length-clamp', 'A'); await kit.frames(1);
  const ea = await seeRuler(kit); const ta = await truth(kit);
  kit.check(Math.abs(ea - CLAMP_MM.A) < 0.2, `the ruler shows the wire entering the left clamp at ${ea.toFixed(1)} mm`);
  for (let i = 0; i < 2; i += 1) await kit.action('read-length');
  await kit.option('length-clamp', 'B'); await kit.frames(1);
  const eb = await seeRuler(kit);
  kit.check(Math.abs(eb - CLAMP_MM.B) < 0.2, `and the right clamp at ${eb.toFixed(1)} mm (the board is ${(eb - ea).toFixed(1)} mm between clamps; the truth ${ta.L.toFixed(1)})`);
  for (let i = 0; i < 2; i += 1) await kit.action('read-length');

  /* ── Readings of I and V, through the interface ──────────────────────────────────────────────── */
  await kit.option('supply', '3');
  for (const x of [0.55, 0.42, 0.3, 0.2, 0.1, 0.04]) {
    await kit.slider('slider', x); await kit.option('key', 'closed'); await adv(kit, 3);
    const a = await seeDial(kit, 'am'); const v = await seeDial(kit, 'vm');
    const real = await kit.eval((s) => ({ a: s.p.am.theta, v: s.p.vm.theta }));
    kit.check(Math.abs(a - real.a) < 0.2 && Math.abs(v - real.v) < 0.2, `needles read from the picture (${a.toFixed(1)}, ${v.toFixed(1)}) are where the coils put them (${real.a.toFixed(1)}, ${real.v.toFixed(1)})`);
    await kit.action('read-meters');
    await kit.option('key', 'open'); await adv(kit, 50);
  }
  const rows = await kit.eval((s) => s.rows);
  kit.check(rows.length === 6 && rows.every((r) => r.ok && !r.note), `six clean readings: ${rows.map((r) => r.V.toFixed(2)).join(', ')} V`);
  kit.check((await kit.tableRows()) === 6, 'and six lines in the notebook table');
  const rho = num(await kit.text('res-rho'), /([\d.]+)\s*×\s*10/);
  const tr = await truth(kit);
  kit.check(Math.abs(rho * 1e-7 - tr.rho) < 0.1 * tr.rho, `the notebook comes to ρ = ${rho} × 10⁻⁷ Ω m (the wire is ${(tr.rho * 1e7).toFixed(1)} × 10⁻⁷)`);
  kit.check(!/The bench, as it really was/.test((await kit.text('results')) ?? ''), 'the true values are kept back until asked');
  kit.check((await kit.eval((s) => s.analysis.series[0]?.points.length)) === 6, 'six points are plotted for V against I');

  /* ── A mistake: the ammeter across the wire ────────────────────────────────────────────────────── */
  await kit.action('clear-leads');
  await wire(kit, [['bat.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.+'], ['am.-', 'bat.-']]);
  await kit.slider('slider', 0); await kit.option('supply', '9'); await kit.option('key', 'closed'); await adv(kit, 3);
  const tripped = await kit.eval((s) => s.power);
  kit.check(tripped === 'tripped' && /burnt|fuse/.test(await kit.status()), `an ammeter put straight across the supply trips the bench (${tripped}) and the status names the failure (${await kit.status()})`);
    await kit.option('key', 'open'); await kit.action('replace');
  kit.check((await kit.eval((s) => s.power)) === 'dead', 'replacing what failed (with the plug out) lets the bench start again');

  /* ── The reveal ───────────────────────────────────────────────────────────────────────────────── */
  await kit.action('reveal');
  kit.check(/The bench, as it really was/.test((await kit.text('results')) ?? ''), 'asked, it shows what the bench really was');
}
