/**
 * Scenario probe for XII-PHY-ACT-A5: a student tapping a potentiometer wire, through the real interface in a real GL context. The circuit is made by clicking the binding posts on
 * the bench and in the wiring panel; the voltmeter needle and the jockey's index are read from the PICTURE and held to the engine's; seven readings are taken, one slip is made on
 * purpose (a dragged jockey), and another wire is put on the board.
 */
import { seeDial, seeJockey } from './eyes.mjs';

const LOOP = [['cell.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.+'], ['am.-', 'pw.A'], ['pw.B', 'cell.-'], ['vm.+', 'pw.A'], ['vm.-', 'pw.J']];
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

/** One reading as the sheet says: lift, move, press for an instant, wait for the needle, record, lift, plug out. */
async function take(kit, cm) {
  await kit.option('jockey-press', 'up'); await kit.slider('jockey', cm); await kit.option('key', 'closed'); await kit.option('jockey-press', 'down'); await adv(kit, 3.5);
  await kit.action('read-v'); await kit.option('jockey-press', 'up'); await kit.option('key', 'open'); await adv(kit, 1);
}

export default async function scenario(kit) {
  await kit.option('speed', '0');
  await kit.page.setViewportSize({ width: 1600, height: 900 }); await kit.frames(4);
  kit.check((await kit.status()) === 'bare', 'a bare bench says nothing is connected');
  kit.check(/wire AB/.test((await kit.text('diagram')) ?? ''), 'the circuit to set up is drawn beside the bench');
  kit.check((await kit.text('res-k')) === '—', 'the notebook comes to nothing yet');

  /* ── The circuit, by clicking posts and by the wiring panel ──────────────────────────────────── */
  await clickPost(kit, 'cell.+'); await clickPost(kit, 'key.1');
  kit.check((await kit.eval((s) => s.leads.length)) === 1, 'two clicks on two binding posts fix a lead between them');
  await wire(kit, LOOP.slice(1));
  kit.check((await kit.eval((s) => s.leads.length)) === 7, 'seven leads in all');
  await kit.eval((s) => s.setKey(false)); await adv(kit, 2);
  kit.check((await kit.status()) === 'plug-out', 'with the plug out the status says to check the leads and note the zero');

  /* ── The voltmeter's zero, and the needle read from the picture ─────────────────────────────────── */
  const seenZ = await seeDial(kit, 'vm'); const zReal = await kit.eval((s) => s.p.vm.theta);
  kit.check(Math.abs(seenZ - zReal) < 0.12, `with no p.d. across it the needle stands at ${seenZ.toFixed(2)} divisions in the picture; the coil has it at ${zReal.toFixed(2)}`);
  await kit.action('read-zero');
  kit.check(/V1\s+-?\d/.test((await kit.text('zero-rows')) ?? ''), 'the zero is written down');

  /* ── The bench set once, and the jockey read against the scale ────────────────────────────────── */
  await kit.slider('slider', 0.15); await kit.option('vm-range', '0'); await kit.option('am-range', '1');
  await kit.option('key', 'closed'); await adv(kit, 3);
  kit.check((await kit.status()) === 'jockey-up', 'current flows with the jockey lifted: the status says the voltmeter reads nothing until it is pressed');
  await kit.slider('jockey', 40); await adv(kit, 1);
  const idx = await seeJockey(kit); const real = await kit.eval((s) => s.p.pw.x * 100 + 0.1);
  kit.check(Math.abs(idx - real) < 0.06, `the jockey's index on the scale in the lens reads ${idx.toFixed(2)} cm; the carriage is at ${real.toFixed(2)} cm of wire (the scale reads 1 mm high)`);
  await kit.option('jockey-press', 'down'); await adv(kit, 4);
  const sV = await seeDial(kit, 'vm'); const rV = await kit.eval((s) => s.p.vm.theta);
  kit.check(Math.abs(sV - rV) < 0.2, `the voltmeter needle read from the picture (${sV.toFixed(1)} divisions) is where the coil put it (${rV.toFixed(1)})`);
  kit.check((await kit.status()) === 'pressed', 'pressed, the status asks for the reading');
  await kit.action('read-v');
  const r1 = await kit.eval((s) => s.rows[0]);
  kit.check(r1.ok && Math.abs(r1.pos - idx) < 0.1 && Math.abs(r1.vd - sV) < 0.5, `the row has the scale as read (${r1.pos} cm) and the needle as read (${r1.vd} divisions = ${r1.V} V)`);
  await kit.option('jockey-press', 'up'); await kit.option('key', 'open'); await kit.action('drop-row');
  kit.check((await kit.eval((s) => s.rows.length)) === 0, 'a slip of the pen can be struck out');

  /* ── Seven readings ─────────────────────────────────────────────────────────────────────────── */
  for (const cm of [10, 25, 40, 55, 70, 85, 99.5]) await take(kit, cm);
  const rows = await kit.eval((s) => s.rows);
  kit.check(rows.length === 7 && rows.every((r) => r.ok && r.end === 'A'), `seven good readings: ${rows.map((r) => `${r.l.toFixed(0)} cm ${r.V.toFixed(2)} V`).join(' · ')}`);
  kit.check((await kit.tableRows()) === 7, 'and seven lines in the notebook table');
  const k = num(await kit.text('res-k'), /([\d.]+)\s*±/);
  kit.check(k > 0.66 && k < 0.71, `the slope of the line comes to ${k} V/m`);
  kit.check(num(await kit.text('res-r2'), /([\d.]+)/) > 0.999, 'and the line is straight');
  const kpi = num(await kit.text('res-kpi'), /([\d.]+)\s*Ω\/m/);
  kit.check(kpi > 1.6 && kpi < 1.75, `k / I = ${kpi} Ω/m, the resistance per metre the tables and the spool’s label give`);
  kit.check(/cuts the V axis/.test((await kit.text('res-flags')) ?? ''), 'the notebook asks why the line does not pass through the origin');
  kit.check(!/The bench, as it really was/.test((await kit.text('results')) ?? ''), 'the true values are kept back until asked');
  kit.check((await kit.eval((s) => s.analysis.series[0]?.points.length)) === 7, 'seven points are plotted for V against l');

  /* ── A slip: the jockey dragged while pressed ───────────────────────────────────────────────── */
  await kit.option('key', 'closed'); await kit.option('jockey-press', 'down'); await kit.slider('jockey', 30); await kit.slider('jockey', 75); await adv(kit, 3);
  kit.check((await kit.eval((s) => s.message?.key)) === 'scraped', 'dragged while pressed, the jockey says that it has scraped the wire');
  await kit.action('read-v');
  kit.check(/scraped/.test((await kit.eval((s) => s.rows.at(-1).note)) ?? ''), 'and the row written after it says so');
  kit.check(/dragged along while pressed/.test((await kit.text('res-flags')) ?? ''), 'and so does the notebook');
  await kit.option('jockey-press', 'up'); await kit.option('key', 'open');

  /* ── Another wire on the board ────────────────────────────────────────────────────────────────── */
  const before = await kit.text('r-wire');
  await kit.select('wire', 'n23'); await kit.slider('slider', 0.5); await kit.option('am-range', '0'); await adv(kit, 2);
  kit.check((await kit.text('r-wire')) !== before && /nichrome/.test((await kit.text('r-wire')) ?? ''), 'the nichrome wire is on the board (it has 2.2 times the resistance: the rheostat is set to keep the whole wire within the 1 V range)');
  for (const cm of [20, 45, 70, 95]) await take(kit, cm);
  kit.check(/nichrome/.test((await kit.text('res-wires')) ?? '') && /constantan/.test((await kit.text('res-wires')) ?? ''), 'the notebook sets the two wires against each other');
  const nic = await kit.eval((s) => s.analysis.byWire.find((g) => g.which === 'n23'));
  kit.check(nic.n === 4 && nic.kPerI > 3.5 && nic.kPerI < 3.95, `k/I for nichrome comes to ${nic.kPerI.toFixed(2)} Ω/m from ${nic.n} readings`);

  /* ── The truth, asked for ───────────────────────────────────────────────────────────────────── */
  await kit.action('reveal');
  const t = (await kit.text('res-truth')) ?? '';
  kit.check(/as it really was/.test(t) && /end clamp at A has 0.05/.test(t), 'asked, the bench shows what it really was, and what the end clamp did');
}
