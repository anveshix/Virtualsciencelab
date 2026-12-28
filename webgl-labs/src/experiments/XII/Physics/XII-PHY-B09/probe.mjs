/**
 * Scenario probe for XII-PHY-B09: a student at the diode bench, through the real interface in a real GL context. The working is read from the panel; the first leads are fixed by
 * clicking binding posts in the picture and the rest from the lists; the forward readings are taken from the PICTURE of the milliammeter and the voltmeter (the row must agree with the
 * needle) at ten currents, and the characteristic is drawn from them with its knee; the diode is turned round for the reverse run, the microammeter and the 15 V voltmeter are read the
 * same way; the true values are kept back until asked; the protective box left at zero burns the milliammeter and the bench trips; the diode on the shelf changes only with the plug out.
 */
import { seeDial } from '../../../../shared/circuit/eyes.mjs';
import { adv, num, clickPost, wire } from '../../../../shared/bridge/probeKit.mjs';

const SUPPLY = [['bat.+', 'k1.1'], ['k1.2', 'rh.A'], ['bat.-', 'rh.B'], ['rh.A', 'pr.A']];
const FWD = [...SUPPLY, ['pr.B', 'ma.+'], ['ma.-', 'd.1'], ['d.2', 'rh.C'], ['vf.+', 'd.1'], ['vf.-', 'd.2']];
const REV = [...SUPPLY, ['pr.B', 'ua.+'], ['ua.-', 'd.1'], ['d.2', 'rh.C'], ['vr.+', 'ua.+'], ['vr.-', 'd.2']];
/** The least count of each scale, in SI, by meter and range. */
const LC = { ma: [1e-3, 1e-4], ua: [1e-6], vf: [0.02, 0.1], vr: [0.5] };
const lcOf = async (kit, id) => LC[id][await kit.eval((s, a) => s.p[a[0]].range, id)];

/** The slider that puts `want` amperes through the diode, forward, found by bisection on the true circuit (each look is a fresh call: a state handed to one kit.eval does not change under it). */
async function aimI(kit, want) {
  let lo = 0; let hi = 1;
  for (let i = 0; i < 16; i += 1) {
    const x = (lo + hi) / 2; await kit.eval((s, a) => s.setSlider(a[0]), x);
    const I = await kit.eval((s) => (s.sol.cur['d:D'] ?? 0) + (s.sol.cur['d:leak'] ?? 0));
    if (I < want) lo = x; else hi = x;
  }
}
/** The slider that puts `want` volts across the diode, turned round (the voltage between its clips is then the reverse voltage). */
async function aimV(kit, want) {
  let lo = 0; let hi = 1;
  for (let i = 0; i < 16; i += 1) {
    const x = (lo + hi) / 2; await kit.eval((s, a) => s.setSlider(a[0]), x);
    const V = await kit.eval((s) => s.sol.node['d.1'] - s.sol.node['d.2']);
    if (V < want) lo = x; else hi = x;
  }
}

/** Wait for the needles, tap the cases, read both from the picture, record the pair; the picture and the row must say the same. */
async function pair(kit, am, vm, label) {
  await adv(kit, 8); await kit.action(`tap-${am}`); await kit.action(`tap-${vm}`); await adv(kit, 0.4);
  const a = await seeDial(kit, am); const v = await seeDial(kit, vm);
  await kit.action('read-point'); const row = await kit.eval((s) => s.rows.at(-1));
  const lcA = await lcOf(kit, am); const lcV = await lcOf(kit, vm);
  kit.check(row.ok && Math.abs(row.Ia / lcA - a) < 0.6 && Math.abs(row.Vv / lcV - v) < 0.6, `${label}: the picture says ${a.toFixed(2)} div on the ammeter and ${v.toFixed(2)} on the voltmeter; the row has ${(row.Ia / lcA).toFixed(2)} and ${(row.Vv / lcV).toFixed(2)}${row.ok ? '' : ` and is not used (${row.note})`}`);
  return row;
}

export default async function scenario(kit) {
  await kit.option('speed', '0');
  await kit.page.setViewportSize({ width: 1600, height: 900 }); await kit.frames(4);
  kit.check((await kit.status()) === 'bare', 'a bare bench says nothing is connected');

  /* ── The working: what this supply and this box allow ───────────────────────────────────────── */
  kit.check(/3 V, 200 Ω/.test((await kit.text('w-supply')) ?? ''), 'the panel shows the supply and the protective box as they stand: 3 V, 200 Ω');
  kit.check(Math.abs(num(await kit.text('w-imax'), /([\d.]+)\s*mA/) - 11.3) < 0.8, 'and the most the divider could force through a silicon diode: about 11 mA (3 V less the 0.7 V knee, over the 200 Ω and the 4 Ω of the meter and the diode)');
  await kit.option('volts', '3'); await kit.action('pr-up-1');
  kit.check(/12 V, 300 Ω/.test((await kit.text('w-supply')) ?? '') && /more than/.test((await kit.text('w-warn')) ?? ''), '12 V into 300 Ω: the panel works it out again (38 mA) and warns that it is more than the milliammeter reads');
  await kit.option('volts', '1'); await kit.action('pr-down-1'); await kit.action('pr-up-1'); await kit.action('pr-down-1');
  kit.check(/6 V, 200 Ω/.test((await kit.text('w-supply')) ?? ''), '6 V into 200 Ω is the set-up of the sheet, and the buttons put the box back where it was');

  /* ── The forward circuit: two posts clicked in the picture, the rest from the lists ─────────── */
  await clickPost(kit, 'bat.+'); await clickPost(kit, 'k1.1');
  kit.check((await kit.eval((s) => s.leads.length)) === 1, 'two clicks on two binding posts fix one lead');
  await wire(kit, FWD.slice(1));
  kit.check((await kit.eval((s) => s.leads.length)) === 9 && /the diode alone/.test((await kit.text('r-vpos')) ?? ''), `nine leads, and the bench says the voltmeter is across ${await kit.text('r-vpos')}`);
  await adv(kit, 3); await kit.action('read-zeros');
  const st0 = await kit.status(); kit.check(st0 === 'k1-out' && (await kit.eval((s) => s.zeroRows.length)) === 4, `with the plug out the rests of the four needles are noted, and the bench says the plug is out (${st0})`);
  await kit.option('k1', 'closed'); await adv(kit, 1);
  kit.check((await kit.status()) === 'no-current', 'plug in, divider at its end A: no voltage across the diode, and the bench says so');

  /* ── The forward readings, from the picture ─────────────────────────────────────────────────── */
  const rows = [];
  for (const I of [0.2e-3, 0.5e-3, 1e-3, 2e-3, 4e-3, 8e-3, 12e-3, 16e-3, 20e-3, 24e-3]) {
    await kit.option('ma-range', I < 2.6e-3 ? '1' : '0'); await aimI(kit, I);
    rows.push(await pair(kit, 'ma', 'vf', `${(I * 1e3).toFixed(1)} mA`));
  }
  kit.check((await kit.status()) === 'forward', 'with current flowing forward the bench says so');
  kit.check(rows.every((r, i) => i === 0 || (r.Vv > rows[i - 1].Vv && r.Ia > rows[i - 1].Ia)), 'each reading is higher in both volts and amperes than the one before: a rising curve');
  kit.check(rows[0].Vv > 0.45 && rows[0].Vv < 0.6 && rows[5].Vv > 0.66 && rows[5].Vv < 0.76, `silicon: ${rows[0].Vv.toFixed(2)} V at about 0.2 mA, ${rows[5].Vv.toFixed(2)} V at 8 mA`);
  const dots = await kit.page.evaluate(() => document.querySelectorAll('[data-probe="iv-plot"] circle[data-q="fwd"]').length);
  kit.check(dots >= 8, `the characteristic is drawn from what was recorded: ${dots} forward points`);
  const knee = num(await kit.text('res-knee'), /axis:\s*([\d.]+)\s*V/);
  kit.check(knee > 0.64 && knee < 0.74 && (await kit.page.evaluate(() => Boolean(document.querySelector('[data-probe="knee-mark"]')))), `the steep part run back to the voltage axis: knee ${knee} V (silicon, about 0.7 V), and marked on the plot`);
  const eta = num(await kit.text('res-eta'), /mV\) = ([\d.]+)/);
  kit.check(eta > 1.6 && eta < 2.4, `the bend gives the ideality factor, ${eta}`);
  kit.check(/static resistance/.test((await kit.text('res-op')) ?? '') && /dynamic resistance/.test((await kit.text('res-op')) ?? ''), 'a static and a dynamic resistance are worked out at the top of the run');
  kit.check((await kit.tableRows()) === 10, 'ten lines in the notebook table');
  kit.check(!/The bench, as it really was|true diode|really was/.test((await kit.text('results')) ?? ''), 'the true values are kept back until asked');
  await kit.option('k1', 'open');

  /* ── The reverse run: the diode turned round, the microammeter, the 15 V voltmeter ─────────── */
  await kit.action('flip'); await kit.option('bias', 'reverse');
  kit.check(/left clip/.test((await kit.text('r-orient')) ?? ''), 'the diode is turned round in its clips: the band is at the left one');
  await kit.eval((s) => { s.clearLeads(); });
  await wire(kit, REV);
  await kit.option('am', 'ua'); await kit.option('vm', 'vr'); await kit.option('volts', '3'); await kit.option('k1', 'closed');
  const revs = [];
  for (const V of [3, 6, 9]) { await aimV(kit, V); revs.push(await pair(kit, 'ua', 'vr', `reverse ${V} V`)); }
  kit.check((await kit.status()) === 'reverse', 'with the diode turned round the bench says reverse');
  kit.check(revs.every((r) => r.dir === 'reverse' && r.I > 0 && r.I < 3), `the reverse readings are microamperes (${revs.map((r) => r.Itxt).join(', ')}), a thousand times less than the forward ones`);
  const rd = await kit.page.evaluate(() => document.querySelectorAll('[data-probe="iv-plot"] circle[data-q="rev"]').length);
  kit.check(rd === 3, `and three points are drawn below the axis, ${rd}`);
  await kit.option('k1', 'open');

  /* ── The true values, when asked ─────────────────────────────────────────────────────────────── */
  await kit.action('reveal'); const shown = (await kit.text('res-truth')) ?? '';
  kit.check(/silicon|1N4007/i.test(shown) && /ideality|n =|knee/i.test(shown), 'asked, it shows the diode as it really was: its ideality factor and its knee');

  /* ── No protective resistor: the milliammeter burns, the bench trips, a new meter is put in ──── */
  await kit.action('reset'); await kit.action('clear-notebook');
  for (let i = 0; i < 8; i += 1) await kit.action('pr-up-1');
  await kit.option('volts', '1'); await wire(kit, FWD); await kit.slider('slider', 1); await kit.option('k1', 'closed'); await adv(kit, 3);
  kit.check((await kit.eval((s) => s.power)) === 'tripped' && (await kit.eval((s) => s.p.ma.burnt)), 'the box at zero and the divider at its top: over an ampere through a milliammeter, and it burns out, and the bench trips');
  await kit.option('k1', 'open'); await kit.action('replace');
  kit.check(!(await kit.eval((s) => s.p.ma.burnt)), 'a new milliammeter is put in');

  /* ── The shelf: the diode is changed only with the plug out ───────────────────────────────────── */
  await kit.option('k1', 'closed'); await kit.option('diode', '2');
  kit.check((await kit.eval((s) => s.dk)) === 0, 'another diode is refused while the plug is in');
  await kit.option('k1', 'open'); await kit.option('diode', '2');
  kit.check((await kit.eval((s) => s.dk)) === 2 && /LED/.test((await kit.text('r-diode')) ?? ''), 'with the plug out the LED is in the holder');
}
