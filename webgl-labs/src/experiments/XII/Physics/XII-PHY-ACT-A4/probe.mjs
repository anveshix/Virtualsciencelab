/**
 * Scenario probe for XII-PHY-ACT-A4: a student making a circuit from its diagram, through the real interface in a real GL context. Every lead is fixed by clicking the binding
 * posts on the bench; the check against the diagram is the sheet's own button; the needles are read from the PICTURE; and the mistakes the sheet warns about are made on purpose.
 */
import { seeDial } from './eyes.mjs';

const STANDARD = [['cell.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.+'], ['am.-', 'load.A'], ['load.B', 'cell.-'], ['vm.+', 'load.A'], ['vm.-', 'load.B']];
const adv = (kit, sec) => kit.eval((s, t) => s.advance(t), sec);
const num = (t, re) => { const m = re.exec(t ?? ''); return m ? Number(m[1]) : NaN; };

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
  await kit.page.setViewportSize({ width: 1600, height: 900 }); await kit.frames(4);
  kit.check((await kit.status()) === 'bare', 'a bare bench says nothing is connected');
  kit.check(/rheostat/.test((await kit.text('diagram')) ?? ''), 'the circuit to set up is drawn beside the bench');

  /* ── By clicking the posts ──────────────────────────────────────────────────────────────────── */
  await clickPost(kit, 'cell.+'); await clickPost(kit, 'key.1');
  kit.check((await kit.eval((s) => s.leads.length)) === 1, 'two clicks on two binding posts fix a lead between them');
  await kit.action('check-diagram');
  kit.check(/6 things differ|differ/.test((await kit.eval((s) => s.message?.title)) ?? ''), 'the check says that the circuit still differs from the diagram');
  kit.check(/Not joined yet:/.test((await kit.eval((s) => s.message?.detail)) ?? ''), 'and which joins are still to be made, by name');
  kit.check((await kit.text('check'))?.includes('✗') && (await kit.text('check'))?.includes('✓'), 'the panel ticks the join that is made and crosses the others');

  /* ── A wrong lead is caught by the check ───────────────────────────────────────────────────────── */
  await wire(kit, [['key.2', 'rh.A'], ['rh.C', 'load.A'], ['load.B', 'cell.-'], ['am.+', 'load.A'], ['am.-', 'load.B'], ['vm.+', 'load.A'], ['vm.-', 'load.B']]);
  await kit.action('check-diagram');
  kit.check(/Joined, but not in the diagram:/.test((await kit.eval((s) => s.message?.detail)) ?? ''), 'an ammeter across the resistor: the check says which leads the diagram does not have');

  /* ── And the plug in with it: the ammeter is a short ───────────────────────────────────────────── */
  await kit.slider('slider', 0.1); await kit.option('key', 'closed'); await adv(kit, 3);
  const aSee = await seeDial(kit, 'am'); const aReal = await kit.eval((s) => s.p.am.theta);
  kit.check(await kit.eval((s) => s.readDial('am').stop === 'high'), `the ammeter needle is slammed against the stop (picture ${aSee.toFixed(1)}, coil ${aReal.toFixed(1)} divisions)`);
  const vShort = await seeDial(kit, 'vm');
  kit.check(vShort < 12, `and the voltmeter across the short shows only ${vShort.toFixed(1)} divisions of its 30`);
  kit.check(/^(bent|burnt)/.test(await kit.status()), `the bench status names the bent ammeter (${await kit.status()})`);
  await kit.option('key', 'open'); await adv(kit, 2);

  /* ── The sheet's circuit, made again, checked, zeros, readings ──────────────────────────────────── */
  await kit.action('clear-leads'); await kit.action('reset'); await kit.frames(2);
  await kit.action('clear-notebook');
  for (const [a, b] of STANDARD) { await clickPost(kit, a); await clickPost(kit, b); }
  kit.check((await kit.eval((s) => s.leads.length)) === 7, 'seven leads fixed by clicking posts');
  await kit.action('check-diagram');
  kit.check((await kit.eval((s) => s.message?.key)) === 'check-ok', `the check agrees: “${await kit.eval((s) => s.message?.title)}”`);
  kit.check(!(await kit.text('check'))?.includes('✗'), 'and every line of the panel is ticked');

  await adv(kit, 3);
  const seenA = await seeDial(kit, 'am'); const seenV = await seeDial(kit, 'vm');
  const tz = await kit.eval((s) => ({ a: s.p.am.zero, v: s.p.vm.zero }));
  kit.check(Math.abs(seenA - tz.a) < 0.12 && Math.abs(seenV - tz.v) < 0.12, `with the plug out the needles stand at ${seenA.toFixed(2)} and ${seenV.toFixed(2)} divisions in the picture: the zero errors are there (${tz.a.toFixed(2)}, ${tz.v.toFixed(2)})`);
  await kit.action('read-zeros');
  kit.check(/A1\s+-?\d/.test((await kit.text('zero-rows')) ?? ''), 'the zeros are written down');

  for (const x of [1, 0.65, 0.35, 0.1]) {
    await kit.slider('slider', x); await kit.option('key', 'closed'); await adv(kit, 4);
    const a = await seeDial(kit, 'am'); const v = await seeDial(kit, 'vm');
    const real = await kit.eval((s) => ({ a: s.p.am.theta, v: s.p.vm.theta }));
    kit.check(Math.abs(a - real.a) < 0.2 && Math.abs(v - real.v) < 0.2, `needles read from the picture (${a.toFixed(1)}, ${v.toFixed(1)}) are where the coils put them (${real.a.toFixed(1)}, ${real.v.toFixed(1)})`);
    await kit.action('read-meters');
    await kit.option('key', 'open'); await adv(kit, 1);
  }
  const rows = await kit.eval((s) => s.rows);
  kit.check(rows.length === 4 && rows.every((r) => r.ok && !r.note), `four clean readings: ${rows.map((r) => `${r.I.toFixed(3)} A, ${r.V.toFixed(2)} V`).join(' · ')}`);
  kit.check((await kit.tableRows()) === 4, 'and four lines in the notebook table');
  const R = num(await kit.text('res-R'), /([\d.]+)\s*±/);
  kit.check(R > 20.4 && R < 22.2, `the notebook comes to ${R} Ω for a resistor marked 22 Ω`);
  kit.check(!/The bench, as it really was/.test((await kit.text('results')) ?? ''), 'the true values are kept back until asked');
  kit.check((await kit.eval((s) => s.analysis.series[0]?.points.length)) === 4, 'four points are plotted for V against I');
  kit.check(!(await kit.text('res-flags')), 'nothing in the notebook is flagged');

  /* ── The reveal ───────────────────────────────────────────────────────────────────────────────── */
  await kit.action('reveal');
  kit.check(/The bench, as it really was/.test((await kit.text('results')) ?? ''), 'asked, it shows what the bench really was');
  kit.check(/21\.60 Ω/.test((await kit.text('res-truth')) ?? ''), 'including the resistor’s true value');
}
