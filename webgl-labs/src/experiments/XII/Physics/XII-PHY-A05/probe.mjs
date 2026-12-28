/**
 * Scenario probe for XII-PHY-A05: a student at the conversion bench, through the real interface in a real GL context. The working is read from the panel and given an impossible
 * range; the shunt board is wired by clicking its binding posts in the picture; the standard ammeter and the converted one are read from the PICTURE of their dials at several places
 * along the range; the shunt cut to the sheet's length reads high and is said to, and trimmed it agrees; the same for a voltmeter with the box turned from the panel; the true values
 * are kept back until asked; a galvanometer left with no shunt burns out.
 */
import { seeDial } from '../../../../shared/circuit/eyes.mjs';
import { adv, num, clickPost, wire } from '../../../../shared/bridge/probeKit.mjs';

const AM_REST = [['k1.2', 'pr.A'], ['pr.B', 'rh.A'], ['rh.C', 'sa.+'], ['sa.-', 'g.+'], ['g.-', 'cell.-']];
const VM = [['cell.+', 'k1.1'], ['k1.2', 'rh.A'], ['rh.B', 'cell.-'], ['rh.C', 'sv.+'], ['sv.-', 'cell.-'], ['rh.C', 'rb.A'], ['rb.B', 'g.+'], ['g.-', 'cell.-']];
/* kit.eval hands the function its extra arguments as an ARRAY */
const settle = async (kit, std, sec = 7) => { await adv(kit, sec); await kit.action('tap-g'); await kit.action(`tap-${std}`); await adv(kit, 0.4); };
/** The rheostat slider that gives `want` in the circuit as it stands (the current from the cell, or the volts across the standard voltmeter), found by bisection on the true circuit
 *  (each look is a fresh call: a state handed to one kit.eval does not change under it). */
async function aim(kit, mode, want) {
  const read = () => kit.eval((s, a) => (a[0] === 'ammeter' ? s.sol.src : Math.abs(s.sol.cur['sv:R']) * 3000), mode);
  let lo = 0; let hi = 1;
  for (let i = 0; i < 16; i += 1) { const x = (lo + hi) / 2; await kit.eval((s, a) => s.setSlider(a[0]), x); if ((await read()) > want) lo = x; else hi = x; }
}

/** A pair of readings at about `want`: the rheostat set, the needles waited for, both read from the picture, and recorded; the picture must agree with the row. */
async function pair(kit, mode, want) {
  const std = mode === 'ammeter' ? 'sa' : 'sv';
  await aim(kit, mode, want); await settle(kit, std);
  const g = await seeDial(kit, 'g'); const sd = await seeDial(kit, std);
  await kit.action('read-pair'); const row = await kit.eval((s) => s.rows.at(-1));
  kit.check(row.ok && Math.abs(row.g - g) < 0.5 && Math.abs(row.stdDiv - sd) < 0.5, `pair at ${want.toFixed(2)}: the picture says galvanometer ${g.toFixed(2)} and standard ${sd.toFixed(2)} div; the row has ${row.g} and ${row.stdDiv}`);
  return row;
}

export default async function scenario(kit) {
  await kit.option('speed', '0');
  await kit.page.setViewportSize({ width: 1600, height: 900 }); await kit.frames(4);
  kit.check((await kit.status()) === 'bare', 'a bare bench says nothing is connected');

  /* ── The working, from G and k ──────────────────────────────────────────────────────────────── */
  kit.check(Math.abs(num(await kit.text('w-Ig'), /([\d.]+)\s*mA/) - 0.75) < 0.002, 'Ig = n k: 30 divisions of 25.0 µA is 0.750 mA');
  const S1 = num(await kit.text('w-need'), /([\d.]+)\s*Ω/); const len = num(await kit.text('w-length'), /([\d.]+)\s*cm/);
  kit.check(Math.abs(S1 - 0.0451) < 0.0003 && Math.abs(len - 12) < 0.3, `S = Ig G / (I − Ig) = ${S1} Ω for 1 A, which is ${len} cm of the spool at its label`);
  await kit.option('am-target', '0.0005');
  kit.check(/negative shunt/.test((await kit.text('w-impossible')) ?? ''), 'a range of 0.5 mA is below what the coil takes for itself: the formula gives a negative shunt, and it says so');
  await kit.option('am-target', '1'); kit.check(!(await kit.text('w-impossible')), 'and says nothing for a range that can be made');
  await kit.option('mode', 'voltmeter');
  kit.check(Math.abs(num(await kit.text('w-need'), /([\d.]+)\s*Ω/) - 3940) < 3 && !(await kit.text('w-length')), 'for a 3 V voltmeter, R = V/Ig − G = 3940 Ω from these G and k; no wire length is asked for');
  await kit.option('vm-target', '0.03');
  kit.check(/negative resistance/.test((await kit.text('w-impossible')) ?? ''), 'a voltmeter of 0.03 V cannot be made either');
  await kit.option('vm-target', '3'); await kit.option('mode', 'ammeter');

  /* ── The shunt board across the galvanometer: two posts clicked in the picture, the rest from the lists ──────── */
  await clickPost(kit, 'cell.+'); await clickPost(kit, 'k1.1'); await clickPost(kit, 'sw.A'); await clickPost(kit, 'g.+'); await clickPost(kit, 'sw.B'); await clickPost(kit, 'g.-');
  kit.check((await kit.eval((s) => s.leads.length)) === 3, 'six clicks on six binding posts fix three leads, the shunt board’s two among them');
  await wire(kit, [['k1.2', 'pr.A'], ['pr.B', 'rh.A'], ['rh.C', 'sa.+'], ['sa.-', 'g.+'], ['g.-', 'cell.-']]);
  kit.check((await kit.eval((s) => s.leads.length)) === 8 && /ammeter/.test((await kit.text('r-wired')) ?? ''), 'eight leads, and the bench says the galvanometer is wired as an ammeter');
  await adv(kit, 3); await kit.action('read-zeros');
  kit.check((await kit.status()) === 'k1-out' && (await kit.eval((s) => s.zeroRows.length)) === 3, 'with the plug out the rests of the three needles are written down');

  /* ── The shunt cut to the sheet's length reads high ─────────────────────────────────────────────── */
  await kit.slider('cm', 12); await kit.option('k1', 'closed'); await adv(kit, 1);
  kit.check(/12\.0 cm/.test((await kit.text('r-wire')) ?? ''), 'the sliding clamp stands at 12 cm on the ruler');
  for (const I of [0.2, 0.4, 0.55, 0.7]) await pair(kit, 'ammeter', I);   // not above 0.7: at 1.3 times the standard the converted needle would be on its stop
  const slope1 = num(await kit.text('res-best'), /reads\s+([\d.]+)\s+times/);
  kit.check(slope1 > 1.2 && slope1 < 1.45 && /high/.test((await kit.text('res-flags')) ?? ''), `the converted ammeter reads ${slope1} times the standard, and the notebook says high and what to do`);

  /* ── Trimmed ───────────────────────────────────────────────────────────────────────────────── */
  await kit.option('k1', 'open'); const cm2 = Math.round((12 - (slope1 - 1) * 12) * 10) / 10; await kit.slider('cm', cm2); await kit.option('k1', 'closed');
  for (const I of [0.2, 0.45, 0.65, 0.85]) await pair(kit, 'ammeter', I);
  const slope2 = num(await kit.text('res-best'), /reads\s+([\d.]+)\s+times/);
  kit.check(Math.abs(slope2 - 1) < 0.035, `the wire shortened to ${cm2} cm: the converted ammeter reads ${slope2} times the standard`);
  kit.check((await kit.tableRows()) === 8, 'eight lines in the notebook table');
  kit.check((await kit.page.evaluate(() => document.querySelectorAll('[data-probe="plot"] circle').length)) >= 4, 'the graph of converted against standard is drawn from the points of the latest set-up');
  kit.check(!/The bench, as it really was/.test((await kit.text('results')) ?? ''), 'the true values are kept back until asked');
  await kit.action('reveal'); const shown = (await kit.text('res-truth')) ?? '';
  kit.check(/G was 60\.00 Ω/.test(shown) && /clamps, strips and leads/.test(shown), 'asked, it shows what the bench really was: G, and the clamps and leads inside the shunt');
  await kit.option('k1', 'open');

  /* ── A voltmeter ───────────────────────────────────────────────────────────────────────────── */
  await kit.action('reset'); await kit.action('clear-notebook'); await kit.option('mode', 'voltmeter');
  await wire(kit, VM); await adv(kit, 3); await kit.action('read-zeros');
  for (let i = 0; i < 3; i += 1) await kit.action('rb-up-0');
  for (let i = 0; i < 9; i += 1) await kit.action('rb-up-1');
  for (let i = 0; i < 4; i += 1) await kit.action('rb-up-2');
  kit.check(/3940 Ω/.test((await kit.text('rb-total')) ?? ''), 'the ▲ buttons turn the box to 3940 Ω, the R of the working');
  await kit.option('k1', 'closed');
  for (const V of [0.4, 0.9, 1.4, 1.9]) await pair(kit, 'voltmeter', V);
  const sv = num(await kit.text('res-best'), /reads\s+([\d.]+)\s+times/);
  kit.check(sv > 0.93 && sv < 1.0, `the voltmeter made to the sheet reads ${sv} times the standard: the k of the half-deflection run carries straight through`);
  kit.check((await kit.eval((s) => s.rows.every((r) => r.mode === 'voltmeter' && r.unit === 'V'))), 'every row is a voltmeter row, in volts');
  await kit.option('k1', 'open');

  /* ── The shelf is refused while the plug is in ─────────────────────────────────────────────────── */
  await kit.option('k1', 'closed'); await kit.option('galv', '1');
  kit.check((await kit.status()) === 'key-first' && (await kit.eval((s) => s.galv)) === 0, 'another galvanometer is refused while K1 is in');
  await kit.option('k1', 'open'); await kit.option('galv', '1');
  kit.check((await kit.eval((s) => s.galv)) === 1 && Math.abs((await kit.eval((s) => s.gIn)) - 117.9) < 0.01, 'with K1 out, Galvanometer 2 is on the bench and the G and k of its own half-deflection run are on the sliders');

  /* ── No shunt: the coil burns ──────────────────────────────────────────────────────────────────── */
  await kit.action('reset'); await kit.action('clear-notebook'); await kit.option('mode', 'ammeter');
  await wire(kit, [['cell.+', 'k1.1'], ...AM_REST]);
  await kit.slider('slider', 0.3); await kit.option('k1', 'closed'); await adv(kit, 3);
  kit.check((await kit.eval((s) => s.power)) === 'tripped' && (await kit.eval((s) => s.p.g.burnt)) && /burnt/.test((await kit.text('status')) ?? (await kit.status()) ?? ''), 'a galvanometer in a loop of an ampere with no shunt across it burns out, and the bench says that something has failed');
  await kit.option('k1', 'open'); await kit.action('replace');
  kit.check(!(await kit.eval((s) => s.p.g.burnt)), 'a new galvanometer is put in');
}
