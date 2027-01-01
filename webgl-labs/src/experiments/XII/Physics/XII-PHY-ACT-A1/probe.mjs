/**
 * Scenario probe for XII-PHY-ACT-A1: a student finding the resistance and the impedance of a coil, through the real interface in a real GL context. The loop is made by clicking binding
 * posts on the bench and in the wiring panel; both needles are read from the PICTURE and held to the engine's; four readings are taken on direct current and three on alternating, then
 * the laminated core goes in and three more, the key is opened on a field, and the bench is asked for the truth.
 */
import { seeDial } from '../../../../shared/circuit/eyes.mjs';

const DC_LOOP = [['dc.+', 'key.1'], ['key.2', 'am.+'], ['am.-', 'coil.A'], ['coil.B', 'dc.-'], ['vm.+', 'coil.A'], ['vm.-', 'coil.B']];
const AC_LOOP = [['ac.1', 'key.1'], ['key.2', 'am.+'], ['am.-', 'coil.A'], ['coil.B', 'ac.2'], ['vm.+', 'coil.A'], ['vm.-', 'coil.B']];
const adv = (kit, sec) => kit.eval((s, t) => s.advance(t), sec);
const num = (t, re) => { const m = re.exec(t ?? ''); return m ? Number(m[1]) : NaN; };

/** Click a binding post on the bench, where it is drawn. */
async function clickPost(kit, name) {
  const at = await kit.page.evaluate((n) => window.__circuitScreen(n), name);
  const hit = await kit.page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, at);
  if (hit !== 'CANVAS') kit.check(false, `the post ${name} is drawn at (${at.map(Math.round)}) but ${hit} is on top of it`);
  await kit.page.mouse.click(at[0], at[1]); await kit.frames(2);
}
async function wire(kit, leads) { for (const [a, b] of leads) { await kit.select('wire-from', a); await kit.select('wire-to', b); await kit.action('connect'); } }

/** One reading as the sheet says: a tap, the plug in, the needles settled, both read, the tap down and the plug out. */
async function take(kit, supply, tap) {
  await kit.option(supply === 'dc' ? 'dc-tap' : 'ac-tap', String(tap)); await kit.option('key', 'closed'); await adv(kit, 4.5);
  await kit.action('read-meters');
  if (supply === 'dc') await kit.option('dc-tap', '0');
  await kit.option('key', 'open'); await adv(kit, 1.5);
}

export default async function scenario(kit) {
  await kit.option('speed', '0');
  await kit.page.setViewportSize({ width: 1600, height: 900 }); await kit.frames(4);
  kit.check((await kit.status()) === 'bare', 'a bare bench says nothing is connected');
  kit.check(/rheostat/.test((await kit.text('diagram')) ?? '') && /voltmeter/.test((await kit.text('diagram')) ?? ''), 'the circuit to set up is drawn beside the bench');
  kit.check(/Nothing yet/.test((await kit.text('res-empty')) ?? ''), 'the notebook comes to nothing yet');

  /* ── The circuit, by clicking posts and by the wiring panel ──────────────────────────────────── */
  await clickPost(kit, 'dc.+'); await clickPost(kit, 'key.1');
  kit.check((await kit.eval((s) => s.leads.length)) === 1, 'two clicks on two binding posts fix a lead between them');
  await wire(kit, DC_LOOP.slice(1));
  kit.check((await kit.eval((s) => s.leads.length)) === 6, 'six leads in all');
  await kit.eval((s) => s.setKey(false)); await adv(kit, 2);
  kit.check((await kit.status()) === 'plug-out', 'with the plug out the status asks for the zeros of the meters');

  /* ── The zeros, and a needle read from the picture ──────────────────────────────────────────── */
  const seenZ = await seeDial(kit, 'vm'); const zReal = await kit.eval((s) => s.p.vm.theta);
  kit.check(Math.abs(seenZ - zReal) < 0.15, `with nothing across it the voltmeter needle stands at ${seenZ.toFixed(2)} divisions in the picture; the coil has it at ${zReal.toFixed(2)}`);
  for (const k of ['0', '1', '2']) { await kit.option('am-range', k); await kit.option('vm-range', k); await adv(kit, 1.5); await kit.action('read-zeros'); }
  kit.check(/A1\s+-?\d/.test((await kit.text('zero-rows')) ?? '') && /V3\s+-?\d/.test((await kit.text('zero-rows')) ?? ''), 'the zeros of both meters on all three ranges are written down');

  /* ── Every setting is a readout ───────────────────────────────────────────────────────────────── */
  await kit.option('am-range', '1'); await kit.option('vm-range', '1'); await kit.option('dc-tap', '3');
  kit.check(/6 V tap/.test((await kit.text('r-dc')) ?? '') && /0–1 A/.test((await kit.text('r-ranges')) ?? ''), 'the tap and the ranges are in the readouts');
  await kit.option('key', 'closed'); await adv(kit, 5);
  kit.check((await kit.status()) === 'reading', `current flows and the needles have settled (status ${await kit.status()})`);
  const sA = await seeDial(kit, 'am'); const rA = await kit.eval((s) => s.p.am.theta); const sV = await seeDial(kit, 'vm'); const rV = await kit.eval((s) => s.p.vm.theta);
  kit.check(Math.abs(sA - rA) < 0.25 && Math.abs(sV - rV) < 0.25, `both needles read from the picture (${sA.toFixed(1)} and ${sV.toFixed(1)} divisions) are where the meters put them (${rA.toFixed(1)}, ${rV.toFixed(1)})`);
  await kit.action('read-meters'); const r1 = await kit.eval((s) => s.rows[0]);
  kit.check(r1.ok && Math.abs(r1.ia - sA) < 0.6 && Math.abs(r1.vd - sV) < 0.6 && r1.supply === 'dc' && r1.vmAt === 'coil', `the row has the needles as read (${r1.ia}, ${r1.vd} divisions = ${r1.I} A, ${r1.V} V) on the direct supply`);
  await kit.option('dc-tap', '0'); await kit.option('key', 'open'); await adv(kit, 1.5); await kit.action('drop-row');
  kit.check((await kit.eval((s) => s.rows.length)) === 0, 'a slip of the pen can be struck out');

  /* ── Four readings on direct current ─────────────────────────────────────────────────────────── */
  for (const tap of [1, 2, 3, 4]) await take(kit, 'dc', tap);
  kit.check((await kit.tableRows()) === 4, 'four lines in the notebook table');
  const Rdc = num(await kit.text('res-groups'), /R = ([\d.]+)/);
  kit.check(Rdc > 8.4 && Rdc < 9.8, `the slope of V against I comes to R = ${Rdc} Ω (the label says 8.6)`);

  /* ── Three on alternating current: the same loop, the other supply ───────────────────────────── */
  await kit.action('clear-leads'); await wire(kit, AC_LOOP); await kit.eval((s) => s.setKey(false)); await adv(kit, 1);
  const st = await kit.status(); kit.check(st === 'plug-out', `on the other supply the same loop is still the circuit of the sheet (status ${st}: ${JSON.stringify(await kit.eval((s) => s.leads.map((l) => `${l.a}-${l.b}`)))})`);
  await kit.option('ac-freq', '0'); kit.check(/mains/.test((await kit.text('r-ac')) ?? ''), 'the supply panel says “mains”');
  for (const tap of [2, 3, 4]) await take(kit, 'ac', tap);
  const t1 = (await kit.text('res-groups')) ?? '';
  const Z = num(t1, /Z = ([\d.]+)/); const L = num(t1, /→ L = ([\d.]+)/);
  kit.check(Z > 26 && Z < 32 && L > 0.075 && L < 0.1, `alternating: Z = ${Z} Ω and L = ${L} H from the same notebook (the sheet: 28 Ω, 0.085 H)`);
  kit.check(!(await kit.eval((s) => s.analysis.flags.length)), 'and the notebook has nothing to say against a careful student');
  const vmaxA = await kit.eval((s) => s.analysis.series.length); kit.check(vmaxA >= 2, 'V against I is plotted for each group');

  /* ── The laminated core, pushed in ───────────────────────────────────────────────────────────── */
  await kit.option('core', 'lam'); await kit.slider('core-x', 1); await kit.option('am-range', '0'); await kit.option('vm-range', '1'); await adv(kit, 1);
  kit.check(/laminated iron core 100 % in/.test((await kit.text('r-coil')) ?? ''), 'the coil readout says the core is all the way in');
  for (const tap of [2, 3, 4]) await take(kit, 'ac', tap);
  const lam = await kit.eval((s) => s.analysis.groups.find((g) => g.key === 'ac|medium|lam|50'));
  kit.check(lam && lam.vsAir > 7 && lam.vsAir < 11, `with the laminated core Z is ×${lam?.vsAir?.toFixed(1)} the empty coil’s (the sheet: about 9)`);
  kit.check(/the empty coil/.test((await kit.text('res-groups')) ?? ''), 'the notebook sets it against the empty coil');

  /* ── The key opened on a field ─────────────────────────────────────────────────────────────────── */
  await kit.action('clear-leads'); await wire(kit, DC_LOOP); await kit.option('am-range', '2'); await kit.option('vm-range', '2'); await kit.option('dc-tap', '4');
  await kit.option('key', 'closed'); await adv(kit, 4); await kit.option('key', 'open');
  kit.check((await kit.eval((s) => s.message?.key)) === 'kick', 'opening the key on 0.9 A in the iron-cored coil sparks, and the bench says so');
  kit.check(/sparks at the contacts/.test((await kit.text('res-flags')) ?? ''), 'and so does the notebook');
  await kit.option('dc-tap', '0');

  /* ── The truth, asked for ───────────────────────────────────────────────────────────────────── */
  await kit.action('reveal');
  const t = (await kit.text('res-truth')) ?? '';
  kit.check(/as it really was/.test(t) && /mains were/.test(t) && /iron loss/.test(t), 'asked, the bench shows what it really was: the coil’s R, the iron’s loss, the mains frequency');
}
