/**
 * Scenario probe for XI-PHY-A07: a student at the pendulum bench, through the real interface in a real GL context. The callipers are read from the PICTURE of the two scales (zero error first,
 * then the bob), the rule against the top of the bob from the picture of the lens, from three places for the eye; the bob is drawn aside and let go with the sliders and buttons; the watch is
 * started and stopped and the swings counted with the buttons while the bench clock is made to run to the crossings; the row must agree with what was done; the thread and the stand cannot be
 * changed while the bob swings; the true values are kept back until asked.
 */
import { seeVernier } from '../../../../shared/measure/eyes.mjs';
import { seeRuler } from '../../../../shared/circuit/eyes.mjs';
import { VERNIERS } from '../../../../shared/measure/instruments.js';

const VC = VERNIERS.vc10;
const num = (t) => Number(String(t).match(/-?[\d.]+/)?.[0]);

/** One timed run through the buttons: let go, wait three swings, start the watch at a crossing, count each crossing, stop on the Nth, record. */
async function run(kit, N, pullFrac = 0.14) {
  await kit.action('catch'); await kit.action('tally-zero'); if ((await kit.eval((s) => s.watchRun)) !== 'idle') await kit.action('watch-reset');
  await kit.action('note-length');
  await kit.slider('pull', Math.round((await kit.eval((s, a) => s.params().L * a[0] * 100, pullFrac)) * 2) / 2);
  await kit.action('release'); await kit.eval((s) => s.advance(3 * s.params().T0));
  await kit.eval((s) => s.waitCross(8)); await kit.action('watch-start');
  for (let i = 0; i < N; i += 1) { await kit.eval((s) => s.waitCross(8)); await kit.action('tally-up'); }
  await kit.action('watch-stop');
}

export default async function scenario(kit) {
  await kit.option('speed', '0');
  await kit.page.setViewportSize({ width: 1600, height: 900 }); await kit.frames(4);
  kit.check((await kit.status()) === 'still', 'a hanging pendulum says it hangs still');

  /* ── The callipers, from the picture ─────────────────────────────────────────────────────────── */
  const z = await seeVernier(kit, VC); const zs = await kit.eval((s) => s.calView().display.observed);
  kit.check(Math.abs(z.observed - 0.2) < 1e-6 && Math.abs(z.observed - zs) < 1e-6, `closed on nothing the scales show the zero error: M.S.R. ${z.msr}, V.S.R. ${z.vsr} → ${z.observed.toFixed(1)} mm, as the instrument is`);
  await kit.action('read-cal'); await kit.action('read-cal');
  await kit.option('cal-hold', 'bob');
  const d = await seeVernier(kit, VC); const ds = await kit.eval((s) => s.calView().display.observed);
  kit.check(Math.abs(d.observed - ds) < 1e-6 && Math.abs(d.observed - 0.2 - 24.94) < 0.16, `on the bob the picture gives ${d.observed.toFixed(1)} mm, less the zero error ${(d.observed - 0.2).toFixed(1)}: the steel bob is 24.94 mm`);
  await kit.option('eye', 'left'); const dl = await seeVernier(kit, VC); await kit.option('eye', 'right'); const dr = await seeVernier(kit, VC); await kit.option('eye', 'centre');
  kit.check(Math.max(Math.abs(dl.observed - d.observed), Math.abs(dr.observed - d.observed)) >= 0.09 && Math.abs(dr.observed - dl.observed) >= 0.09, `from either side a coinciding line is another one: left ${dl.observed.toFixed(1)}, straight on ${d.observed.toFixed(1)}, right ${dr.observed.toFixed(1)} mm`);
  await kit.slider('cal-turn', 60); await kit.action('read-cal'); await kit.slider('cal-turn', 120); await kit.action('read-cal');
  kit.check(/zero: 0\.2 {2}0\.2/.test((await kit.text('cal-zeros')) ?? '') && /steel 25\.\d/.test((await kit.text('cal-dias')) ?? ''), 'the notebook has the two zeros and three diameters as read');

  /* ── The rule against the top of the bob, from the picture ──────────────────────────────────── */
  const lengthLook = async (eye) => { await kit.option('eye', eye); await kit.frames(2); return seeRuler(kit); };
  await kit.slider('knot', 60);
  const wantMm = await kit.eval((s) => (s.ell() + s.hidden.ruleZero) * 1000);
  const mid = await lengthLook('centre');
  kit.check(Math.abs(mid - wantMm) < 0.15, `through the lens the top of the bob stands at ${mid.toFixed(2)} mm of the rule; the bench has ${wantMm.toFixed(2)} (the rule's own zero error included)`);
  const left = await lengthLook('left'); const right = await lengthLook('right');
  kit.check(Math.abs(left - mid + 1.5) < 0.05 && Math.abs(right - mid - 1.5) < 0.05, `from the left the picture reads ${(left - mid).toFixed(2)} mm and from the right ${(right - mid).toFixed(2)} mm off: parallax of 1.5 mm`);
  await kit.option('eye', 'centre'); await kit.action('knot-p10');
  const moved = await seeRuler(kit); kit.check(Math.abs(moved - mid - 10) < 0.15, `a centimetre more thread: the picture moves by ${(moved - mid).toFixed(2)} mm`);
  await kit.action('knot-m10'); await kit.action('knot-p1'); const mm1 = await seeRuler(kit); kit.check(Math.abs(mm1 - mid - 1) < 0.15, `and a millimetre more by the small button: ${(mm1 - mid).toFixed(2)} mm`); await kit.action('knot-m1');

  /* ── A timed run through the buttons ────────────────────────────────────────────────────────── */
  await kit.action('note-length'); const noted = await kit.eval((s) => s.noted.ell * 1000);
  kit.check(Math.abs(noted - wantMm) < 0.8, `noting the length writes ${noted.toFixed(1)} mm, what the lens shows to half a millimetre`);
  await kit.slider('pull', 10); kit.check((await kit.text('r-pull')) === '10.0 cm', 'the slider draws the bob aside: 10.0 cm');
  kit.check((await kit.status()) === 'held', 'held in the hand, the bench says so');
  await kit.action('release'); kit.check((await kit.status()) === 'swinging', 'let go, it swings');
  await kit.option('stand', 'light'); kit.check((await kit.status()) === 'catch-first' && (await kit.eval((s) => s.standId)) === 'heavy', 'the stand cannot be changed while the bob swings');
  await kit.action('knot-p10'); kit.check((await kit.eval((s) => Math.abs(s.knot * 100 - 60) < 1e-6)), 'nor the thread');
  await run(kit, 10);
  const shown = num(await kit.text('watch')); const span = await kit.eval((s) => s.lastRun.span);
  kit.check(Math.abs(shown - span) < 0.006 && (await kit.text('tally')) === '10', `the watch shows ${shown.toFixed(2)} s for the 10 swings counted, as the bench timed them`);
  await kit.action('record');
  kit.check((await kit.tableRows()) === 1, 'recorded: one row in the table'); const hid = await kit.eval((s) => s.rows[0].hidden.Treal);
  const T = await kit.eval((s) => s.rows[0].t / s.rows[0].N); kit.check(Math.abs(T / hid - 1) < 0.006, `T in the row, ${T.toFixed(3)}, is the swing's ${hid.toFixed(3)} s to the thumb`);
  kit.check((await kit.text('watch')) === '0.00' && (await kit.text('tally')) === '0', 'the watch and the count are clear for the next');

  /* ── More lengths, then the graph ───────────────────────────────────────────────────────────── */
  for (const [k, N] of [[45, 10], [80, 10], [100, 10]]) {
    await kit.action('catch'); await kit.slider('knot', k); await run(kit, N); await kit.action('record');
  }
  kit.check((await kit.tableRows()) === 4, 'four lengths in the table');
  const g = Number(String(await kit.text('res-g')).match(/= ([\d.]+)/g)?.at(-1)?.slice(2)); kit.check(Math.abs(g - 9.79) < 0.35, `g from the line of T² against L: ${g} m/s²`);
  kit.check((await kit.page.locator('[data-probe="plot"]').count()) >= 1, 'the graph is drawn');
  kit.check(!(await kit.text('truth')), 'what the bench really was stays hidden');
  await kit.action('reveal'); kit.check(/local g in this laboratory is 9\.79/.test((await kit.text('truth')) ?? ''), 'asked, the bench says what it was: g = 9.79 m/s²');
  await kit.action('drop'); kit.check((await kit.tableRows()) === 3, 'the last row can be dropped');
  await kit.action('catch'); await kit.option('medium', 'draught'); await kit.option('bob', 'wood'); await kit.slider('pull', 8); await kit.action('release'); await kit.eval((s) => s.advance(12));
  kit.check(await kit.eval((s) => Math.abs(s.sw.x) > 0.001), 'in a draught a wooden bob swings on');
}
