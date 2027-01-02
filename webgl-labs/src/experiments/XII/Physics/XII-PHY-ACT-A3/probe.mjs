/**
 * Scenario probe for XII-PHY-ACT-A3: a student putting a household circuit together on the bench, through the real interface in a real GL context. The first lead is fixed by clicking two
 * binding posts, the rest by the wiring panel; the zeros are noted, a lamp is switched on and both needles are read from the PICTURE; all three are lit; then the circuit is rebuilt with
 * the switches in the neutral (the tester finds the holder live), and a heater with a live wire on its case is tried with and without the earth lead.
 */
import { seeDial } from '../../../../shared/circuit/eyes.mjs';

const SUPPLY = [['mains.L', 'am.+'], ['am.-', 'fu.1'], ['fu.2', 'bl.1'], ['bn.6', 'mains.N']];
const branch = (k, neutral = false) => (neutral
  ? [[`bl.${k + 1}`, `l${k}.1`], [`l${k}.2`, `s${k}.1`], [`s${k}.2`, `bn.${k}`]]
  : [[`bl.${k + 1}`, `s${k}.1`], [`s${k}.2`, `l${k}.1`], [`l${k}.2`, `bn.${k}`]]);
const CIRCUIT = [...SUPPLY, ...branch(1), ...branch(2), ...branch(3)];
const adv = (kit, sec) => kit.eval((s, [t]) => s.advance(t), sec);

/** Click a binding post on the bench, where it is drawn. */
async function clickPost(kit, name) {
  const at = await kit.page.evaluate((n) => window.__circuitScreen(n), name);
  const hit = await kit.page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, at);
  if (hit !== 'CANVAS') kit.check(false, `the post ${name} is drawn at (${at.map(Math.round)}) but ${hit} is on top of it`);
  await kit.page.mouse.click(at[0], at[1]); await kit.frames(2);
}
async function wire(kit, leads) { for (const [a, b] of leads) { await kit.select('wire-from', a); await kit.select('wire-to', b); await kit.action('connect'); } }
const sw = (kit, n, on) => kit.option(`sw-${n}`, on ? 'on' : 'off');

export default async function scenario(kit) {
  await kit.option('speed', '0');
  await kit.page.setViewportSize({ width: 1600, height: 900 }); await kit.frames(4);
  kit.check((await kit.status()) === 'bare', 'a bare bench says nothing is connected');
  kit.check(/fuse/.test((await kit.text('diagram')) ?? '') && /earth/.test((await kit.text('diagram')) ?? ''), 'the circuit to set up is drawn beside the bench');
  kit.check(/Nothing yet/.test((await kit.text('res-empty')) ?? ''), 'the notebook comes to nothing yet');

  /* ── Every post is on the bench and not behind a panel ───────────────────────────────────────── */
  const hidden = await kit.page.evaluate(() => {
    const ids = ['mains.L', 'mains.N', 'mains.E', 'am.+', 'am.-', 'vm.+', 'vm.-', 'fu.1', 'fu.2', 'bl.1', 'bl.6', 'bn.1', 'bn.6', 's1.1', 's3.2', 'l1.1', 'l3.2', 'ht.1', 'ht.2', 'ht.m'];
    return ids.filter((n) => { const p = window.__circuitScreen(n); return !p || document.elementFromPoint(p[0], p[1])?.tagName !== 'CANVAS'; });
  });
  kit.check(hidden.length === 0, `every binding post is in view (hidden: ${hidden.join(', ') || 'none'})`);

  /* ── The circuit, by clicking posts and by the wiring panel ──────────────────────────────────── */
  await clickPost(kit, 'mains.L'); await clickPost(kit, 'am.+');
  kit.check((await kit.eval((s) => s.leads.length)) === 1, 'two clicks on two binding posts fix a lead between them');
  await wire(kit, CIRCUIT.slice(1));
  kit.check((await kit.eval((s) => s.leads.length)) === 13, 'thirteen leads: the sheet’s circuit');

  /* ── The zeros on all three ranges ──────────────────────────────────────────────────────────── */
  for (const k of ['0', '1', '2']) { await kit.option('am-range', k); await kit.option('vm-range', k); await adv(kit, 1.5); await kit.action('read-zeros'); }
  kit.check(/A1\s+-?\d/.test((await kit.text('zero-rows')) ?? '') && /V3\s+-?\d/.test((await kit.text('zero-rows')) ?? ''), 'the zeros of both meters on all three ranges are written down');

  /* ── One lamp: both needles read from the picture, and recorded ─────────────────────────────── */
  await kit.option('am-range', '0'); await kit.option('vm-range', '1');
  await wire(kit, [['vm.+', 'l1.1'], ['vm.-', 'l1.2']]);
  await sw(kit, 1, true); await adv(kit, 4);
  kit.check(/1 on · 2 off · 3 off/.test((await kit.text('r-switches')) ?? ''), 'the switches are in the readouts');
  kit.check((await kit.status()) === 'reading', `the lamp is lit and the needles have settled (status ${await kit.status()})`);
  const sA = await seeDial(kit, 'am'); const rA = await kit.eval((s) => s.p.am.theta); const sV = await seeDial(kit, 'vm'); const rV = await kit.eval((s) => s.p.vm.theta);
  kit.check(Math.abs(sA - rA) < 0.25 && Math.abs(sV - rV) < 0.25, `both needles read from the picture (${sA.toFixed(1)} and ${sV.toFixed(1)} divisions) are where the meters put them (${rA.toFixed(1)}, ${rV.toFixed(1)})`);
  await kit.action('read-meters'); const r1 = await kit.eval((s) => s.rows[0]);
  kit.check(r1 && r1.ok && Math.abs(r1.ia - sA) < 0.6 && Math.abs(r1.vd - sV) < 0.6 && r1.vAt === 'lamp 1' && r1.aAt === 'main line', `the row has the needles as read (${r1?.ia}, ${r1?.vd} divisions = ${r1?.I} A, ${r1?.V} V across lamp 1)`);

  /* ── Each of the other lamps alone, then all three: the currents add ─────────────────────────── */
  for (const n of [2, 3]) {
    for (const l of await kit.eval((s) => s.leads.filter((x) => x.a.startsWith('vm.') || x.b.startsWith('vm.')).map((x) => x.id))) await kit.eval((s, [id]) => s.disconnect(id), l);
    await wire(kit, [['vm.+', `l${n}.1`], ['vm.-', `l${n}.2`]]); await sw(kit, n - 1, false); await sw(kit, n, true); await adv(kit, 4); await kit.action('read-meters');
  }
  await sw(kit, 1, true); await sw(kit, 2, true); await kit.option('am-range', '1'); await adv(kit, 4);
  await kit.action('read-meters');
  kit.check((await kit.tableRows()) === 4, 'four lines in the notebook table');
  kit.check(!/record each of these lamps/.test((await kit.text('res-lamps')) ?? ''), 'and the comparison with the lamps alone is complete');
  const tot = await kit.eval((s) => s.analysis.totals?.[0]);
  kit.check(tot && Math.abs(tot.diff) < 0.05 && tot.I > 0.75 && tot.I < 0.95, `all three lit: ${tot?.I?.toFixed(3)} A in the main line against ${tot?.expect?.toFixed(3)} A added from the lamps alone`);
  kit.check(/Lamp 1/.test((await kit.text('res-lamps')) ?? '') && /P = V·I/.test((await kit.text('res-lamps')) ?? ''), 'and the notebook gives P = V·I for the lamp');
  await kit.action('inspect');
  kit.check((await kit.text('verdict')) === 'safe', `the electrician passes the circuit of the sheet (verdict ${await kit.text('verdict')})`);

  /* ── The switches moved to the neutral: the holder is live with the switch off ──────────────── */
  await kit.action('clear-leads');
  await wire(kit, [...SUPPLY, ...branch(1, true), ...branch(2, true), ...branch(3, true)]);
  for (const n of [1, 2, 3]) await sw(kit, n, false);
  await adv(kit, 2);
  await kit.select('probe-point', 'l1.1'); await kit.action('neon');
  kit.check(/glows/.test((await kit.text('tests')) ?? ''), 'the neon tester glows on a lamp holder that is switched off');
  await kit.action('touch');
  const mA = await kit.eval((s) => s.tests.at(-1)?.mA);
  kit.check(mA > 100, `and a hand in that holder would take ${mA?.toFixed(0)} mA`);
  await kit.action('inspect');
  kit.check((await kit.text('verdict')) === 'unsafe' && /neutral/.test((await kit.text('inspection')) ?? ''), 'the electrician calls it unsafe and says why');

  /* ── A live wire on the heater’s case: with no earth lead, then with one ───────────────────── */
  await kit.action('clear-leads'); await wire(kit, [...CIRCUIT, ['bl.5', 'ht.1'], ['bn.4', 'ht.2']]);
  for (const n of [1, 2, 3]) await sw(kit, n, true);
  await kit.option('am-range', '2'); await kit.option('fuse', '3'); await kit.option('heater-on', 'on'); await adv(kit, 2);
  await kit.option('defect', '2'); await adv(kit, 2);
  kit.check((await kit.eval((s) => s.power)) === 'live', 'with no earth lead the defect goes unnoticed: the fuse holds');
  await kit.select('probe-point', 'ht.m'); await kit.action('neon');
  kit.check(/glows/.test(((await kit.text('tests')) ?? '').split('#').at(-1) ?? ''), 'and the metal case is at the supply');
  await kit.option('defect', '0'); await wire(kit, [['mains.E', 'ht.m']]); await adv(kit, 1); await kit.option('defect', '2'); await adv(kit, 2);
  kit.check((await kit.eval((s) => s.power)) === 'tripped' && (await kit.eval((s) => s.p.fu.blown)) === true && (await kit.status()) === 'fuse-fu', `with the earth lead the same defect blows the fuse, and the bench says so (status ${await kit.status()})`);
  kit.check(/blown/.test((await kit.text('r-fuse')) ?? ''), 'and the readout says so');
  await kit.option('defect', '0'); await kit.action('replace'); await adv(kit, 1);
  kit.check((await kit.eval((s) => s.p.fu.blown)) === false && (await kit.eval((s) => s.power)) === 'live', 'a new fuse goes in once the fault is taken away');

  /* ── The truth, asked for ───────────────────────────────────────────────────────────────────── */
  await kit.action('reveal');
  const t = (await kit.text('res-truth')) ?? '';
  kit.check(/as it really was/.test(t) && /supply was/.test(t) && /filament/.test(t), 'asked, the bench shows the real supply and what each filament did');
}
