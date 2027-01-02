/**
 * Scenario probe for XI-PHY-A08: a student at the pendulum-mass bench, through the real interface in a real GL context. The balance's figure is read from the panel (the empty pan reads its own
 * offset, the tare key takes it off, the figure rings and then settles, the bob on the thread cannot be weighed); the callipers are read from the PICTURE of their two scales; the effective
 * length is set to 100 cm from the PICTURE of the rule through its lens plus the radius from the callipers, bob after bob, with the buttons; four bobs are timed with the watch and the count
 * buttons; the verdict and the table must agree with what was done; the true values are kept back until asked.
 */
import { seeVernier } from '../../../../shared/measure/eyes.mjs';
import { seeRuler } from '../../../../shared/circuit/eyes.mjs';
import { VERNIERS } from '../../../../shared/measure/instruments.js';

const VC = VERNIERS.vc10;
const val = async (kit, id) => Number(String(await kit.text(id)).trim());

/** From the picture of the rule through the lens, bring the top of the bob to `targetMm` less the radius, with the thread buttons; returns what the picture shows. */
async function setLength(kit, targetMm, rMm) {
  await kit.action('catch');
  for (let i = 0; i < 12; i += 1) {
    const mm = await seeRuler(kit); const err = targetMm - (mm + rMm);
    if (Math.abs(err) < 0.6) return mm;
    const big = Math.trunc(err / 10); const small = Math.round(err - big * 10);
    for (let k = 0; k < Math.abs(big); k += 1) await kit.action(big > 0 ? 'knot-p10' : 'knot-m10');
    for (let k = 0; k < Math.abs(small); k += 1) await kit.action(small > 0 ? 'knot-p1' : 'knot-m1');
  }
  return seeRuler(kit);
}

/** One timed run through the buttons: let go, wait three swings, start the watch at a crossing, count each crossing, stop on the Nth, record. */
async function run(kit, N) {
  await kit.action('catch'); await kit.action('tally-zero'); if ((await kit.eval((s) => s.watchRun)) !== 'idle') await kit.action('watch-reset');
  await kit.action('note-length');
  await kit.slider('pull', Math.round((await kit.eval((s) => s.params().L * 0.14 * 100)) * 2) / 2);
  await kit.action('release'); await kit.eval((s) => s.advance(3 * s.params().T0));
  await kit.eval((s) => s.waitCross(8)); await kit.action('watch-start');
  for (let i = 0; i < N; i += 1) { await kit.eval((s) => s.waitCross(8)); await kit.action('tally-up'); }
  await kit.action('watch-stop'); await kit.action('record');
}

export default async function scenario(kit) {
  await kit.option('speed', '0');
  await kit.page.setViewportSize({ width: 1600, height: 900 }); await kit.frames(4);
  kit.check((await kit.status()) === 'still', 'a hanging pendulum says it hangs still');

  /* ── The balance: its offset, the tare key, the ringing, the stability mark ─────────────────── */
  const zeroTxt = await kit.text('balance-display'); const zero = await kit.eval((s) => s.balZero);
  kit.check(Math.abs(Number(zeroTxt) - zero) < 0.0101, `the empty pan reads ${zeroTxt} g, the balance's own offset`);
  await kit.action('tare'); kit.check((await kit.text('balance-display')) === '0.00', 'after the tare key the empty pan reads 0.00');
  await kit.select('pan', 'brass28');
  kit.check((await kit.page.locator('[data-probe="balance-display"]').getAttribute('data-stable')) === 'no' && /settling/.test((await kit.text('balance-stable')) ?? ''), 'just loaded, the display is not stable');
  await kit.eval((s) => s.advance(0.3)); const ring = Number(await kit.text('balance-display'));
  await kit.eval((s) => s.advance(2.5)); const brass = Number(await kit.text('balance-display'));
  kit.check((await kit.page.locator('[data-probe="balance-display"]').getAttribute('data-stable')) === 'yes' && Math.abs(brass - 97.9) < 0.1, `settled, the brass bob reads ${brass.toFixed(2)} g (it rang at ${ring.toFixed(2)})`);
  await kit.action('record-mass'); kit.check(/brass 97\.\d\d/.test((await kit.text('masses')) ?? ''), 'the notebook has the weighing as read');
  await kit.select('pan', 'steel28'); kit.check((await kit.status()) === 'on-thread' && (await kit.eval((s) => s.pan)) === 'brass28', 'the bob on the thread cannot be put on the pan');
  await kit.select('pan', 'none');

  /* ── The callipers, from the picture ─────────────────────────────────────────────────────────── */
  const z = await seeVernier(kit, VC); kit.check(Math.abs(z.observed - 0.2) < 1e-6, `closed on nothing the scales show the zero error ${z.observed.toFixed(1)} mm`);
  await kit.action('read-cal'); await kit.action('read-cal');
  await kit.option('cal-hold', 'bob'); const rOf = async () => (await seeVernier(kit, VC)).observed - 0.2;
  const d = await rOf(); kit.check(Math.abs(d - 27.96) < 0.16, `the steel bob is ${d.toFixed(1)} mm across, from the picture (27.96)`);
  await kit.action('read-cal'); await kit.slider('cal-turn', 90); await kit.action('read-cal'); await kit.option('cal-hold', 'none');

  /* ── The weighings: tare on an empty pan, each bob, the one on the thread last ───────────────── */
  for (const id of ['alum28', 'lead28', 'shell28']) { await kit.select('pan', 'none'); await kit.action('tare'); await kit.select('pan', id); await kit.eval((s) => s.advance(2.5)); await kit.action('record-mass'); }
  await kit.select('pan', 'none'); await kit.action('catch'); await kit.select('bob', 'lead28');
  await kit.action('tare'); await kit.select('pan', 'steel28'); await kit.eval((s) => s.advance(2.5)); await kit.action('record-mass'); await kit.select('pan', 'none');
  kit.check(/steel 89\.\d\d/.test((await kit.text('masses')) ?? '') && /hollow brass shell 17\.\d\d/.test((await kit.text('masses')) ?? ''), 'the notebook has the steel bob (weighed once it was off the thread) and the hollow shell');

  /* ── Four bobs: measure, set 100 cm from the picture, time twenty swings ─────────────────────── */
  const order = ['steel28', 'lead28', 'alum28', 'shell28'];
  for (let i = 0; i < order.length; i += 1) {
    const id = order[i];
    await kit.action('catch'); await kit.select('bob', id);
    await kit.option('cal-hold', 'bob'); const dd = await rOf(); await kit.action('read-cal'); await kit.slider('cal-turn', 30 + 30 * i); await kit.action('read-cal'); await kit.option('cal-hold', 'none');
    const mm = await setLength(kit, 1000, dd / 2);
    const wantMm = await kit.eval((s) => (s.ell() + s.hidden.ruleZero) * 1000);
    kit.check(Math.abs(mm - wantMm) < 0.15, `${id}: through the lens the top of the bob stands at ${mm.toFixed(2)} mm of the rule (the bench has ${wantMm.toFixed(2)}); with the radius ${(dd / 2).toFixed(2)} that is ${(mm + dd / 2).toFixed(1)} mm`);
    await run(kit, 20);
  }
  kit.check((await kit.tableRows()) === 4, 'four rows in the table');
  const L = await kit.eval((s) => s.analysis.rows.map((r) => r.L * 1000)); kit.check(L.every((x) => Math.abs(x - 1000) < 1.6), `every length is 100 cm to ${(Math.max(...L) - Math.min(...L)).toFixed(1)} mm (${L.map((x) => x.toFixed(1)).join(', ')})`);
  const verdict = await kit.text('res-verdict'); kit.check(/does not depend/.test(verdict ?? ''), `the notebook concludes: ${verdict}`);
  kit.check(/difference of [\d.]+ ms/.test((await kit.text('res-range')) ?? '') && /reaction ÷ 20 swings = 5\.0 ms/.test((await kit.text('res-unc')) ?? ''), 'with the periods and the error of the watch as the sheet gives it');
  kit.check((await kit.page.locator('[data-probe="plot"]').count()) >= 1, 'the graph is drawn');
  kit.check(!(await kit.text('truth')), 'what the bench really was stays hidden');
  await kit.action('reveal'); kit.check(/the mass drops out of the equation/.test((await kit.text('truth-at')) ?? ''), 'asked, the bench says the bobs of one size have periods that differ by a fraction of a millisecond');
  await kit.action('drop'); kit.check((await kit.tableRows()) === 3, 'the last row can be dropped');

  /* ── A bigger bob and a light stand: what the notebook says ──────────────────────────────────── */
  await kit.action('catch'); await kit.option('stand', 'light'); kit.check((await kit.eval((s) => s.standId)) === 'light', 'the stand can be changed with the bob in the hand');
  await kit.select('bob', 'pith'); await kit.option('cal-hold', 'bob'); const dp = await rOf(); kit.check(Math.abs(dp - 40.6) < 0.16, `the pith ball is ${dp.toFixed(1)} mm across: not the size of the others`);
  await kit.action('read-cal'); await kit.option('cal-hold', 'none'); await setLength(kit, 1000, dp / 2); await run(kit, 20);
  kit.check(await kit.page.locator('[data-flag="size"]').count() === 1, 'the notebook flags that the bobs are not all the same size');
}
