/**
 * Scenario probe for XI-PHY-ACT-A7: a student at the damping bench, through the real interface in a real GL context. The scale below the bob is read from the PICTURE of it through its lens
 * (the ticks that stand under the hair), for the rest position and at the ends of the swing, from three places for the eye; the bob is drawn aside and let go with the slider and the
 * buttons, the watch started, the scale read at the next end of the swing with a button at regular intervals; the table, the results, the two graphs and the verdicts must agree with what
 * was done; the true values are kept back until asked.
 */
const PX = 13;

/** What the picture of the scale says: the tick under the red hair and how far the hair is from it, in millimetres of the scale. */
async function seeScale(kit) {
  return kit.page.evaluate((px) => {
    const svg = document.querySelector('[data-probe="scale-window"]'); if (!svg) return NaN;
    const x = Number(svg.getAttribute('data-hair-x'));
    const ticks = [...svg.querySelectorAll('line[data-mm]')].map((l) => ({ mm: Number(l.getAttribute('data-mm')), x: Number(l.getAttribute('x1')) }));
    const near = ticks.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
    return near.mm + (x - near.x) / px;
  }, PX);
}
const plotLabel = (kit, label) => kit.page.evaluate((l) => { const el = document.querySelector(`svg[data-probe="plot"][aria-label^="${l}"]`); return el ? el.textContent : null; }, label);
const fromText = (t, re) => Number(String(t ?? '').match(re)?.[1]);

export default async function scenario(kit) {
  await kit.select('bob', 'wood');
  await kit.option('speed', '0');
  await kit.page.setViewportSize({ width: 1600, height: 900 }); await kit.frames(4);
  kit.check((await kit.status()) === 'rest', 'a hanging pendulum with no rest position read says what to read first');

  /* ── The rest position, from the picture, from three places for the eye ──────────────────────── */
  const place = await kit.eval((s) => s.place);
  const centre = await seeScale(kit);
  kit.check(Math.abs(centre - (500 + place * 1000)) < 0.05, `through the lens the bob hangs at ${centre.toFixed(2)} mm of the scale: 500 mm and the scale's placement (${(place * 1000).toFixed(1)} mm)`);
  await kit.option('eye', 'left'); const left = await seeScale(kit); await kit.option('eye', 'right'); const right = await seeScale(kit); await kit.option('eye', 'centre');
  kit.check(Math.abs(left - centre + 3) < 0.05 && Math.abs(right - centre - 3) < 0.05, `from the left the bob seems to stand at ${left.toFixed(1)}, from the right at ${right.toFixed(1)}: 3 mm either way of ${centre.toFixed(1)}`);
  await kit.action('note-rest');
  const rest = await kit.eval((s) => s.rest.at(-1).x * 1000); kit.check(Math.abs(rest - centre) < 0.8, `the rest position noted, ${rest.toFixed(1)} mm, is what the picture shows (${centre.toFixed(2)})`);
  kit.check(/cm \(1 note\)/.test((await kit.text('r-rest')) ?? ''), 'and the bench says it was read once');
  await kit.action('note-rest'); await kit.action('note-rest');

  /* ── Draw the bob aside, let go, start the watch, read at the ends ──────────────────────────── */
  await kit.slider('pull', 12);
  kit.check((await kit.status()) === 'held', 'drawn aside it is held');
  await kit.action('read-end'); kit.check((await kit.status()) === 'not-swinging', 'a bob that is only held has no swing to read');
  await kit.action('release'); await kit.action('read-end'); kit.check((await kit.status()) === 'no-watch', 'a reading needs the watch');
  await kit.action('watch-start');
  const half = await kit.eval((s) => s.params().T0 / 2);
  for (let i = 0; i < 8; i += 1) {
    if (i > 0) await kit.eval((s, a) => s.advance(a[0]), 20);
    await kit.action('read-end');
    if (i === 0 || i === 4) {
      const pic = await seeScale(kit); const recorded = await kit.eval((s) => s.rows.at(-1).x * 1000);
      kit.check(Math.abs(pic - recorded) < 1.9, `reading ${i + 1}: the picture at the end of the swing shows ${pic.toFixed(1)} mm, the notebook has ${recorded.toFixed(1)} (an eye judges a bob that is turning back to a millimetre or so)`);
    }
  }
  void half;
  kit.check((await kit.tableRows()) === 8, 'eight rows in the table');
  const A = await kit.eval((s) => s.analysis.rows.map((r) => r.Acm)); kit.check(A[0] > 11.4 && A[0] < 12.3 && A.at(-1) < A[0] * 0.7, `the amplitudes fall from ${A[0].toFixed(2)} to ${A.at(-1).toFixed(2)} cm`);
  const b = fromText(await kit.text('res-b'), /b = ([\d.]+)/); kit.check(b > 0.003 && b < 0.006, `the notebook gives b = ${b} s⁻¹ for a wooden bob`);
  kit.check(/ln 2 ÷ 2b = \d+\.\d s/.test((await kit.text('res-half')) ?? '') && /energy lost .* \d+ %/.test((await kit.text('res-lost')) ?? ''), 'with the half-life and the energy lost');
  kit.check(/r² .* 0\.9\d+/.test((await kit.text('res-r2')) ?? ''), `and a straight line through ln A²: ${await kit.text('res-r2')}`);
  const sqText = await plotLabel(kit, 'A² / cm²'); const lnText = await plotLabel(kit, 'ln(A²');
  kit.check(sqText !== null && lnText !== null, 'both graphs are drawn: A² and ln A² against t');
  kit.check(!(await kit.text('truth')), 'what the pendulum really did stays hidden');

  /* ── A reading between the ends is flagged ─────────────────────────────────────────────────── */
  await kit.eval((s) => s.advance(7.3)); await kit.action('read-now');
  kit.check(await kit.page.locator('[data-flag="now"]').count() === 1, 'a reading taken between the ends is flagged');
  await kit.action('drop'); kit.check((await kit.tableRows()) === 8 && (await kit.page.locator('[data-flag="now"]').count()) === 0, 'and dropping the row takes the flag away');

  /* ── Reveal ────────────────────────────────────────────────────────────────────────────────── */
  await kit.action('reveal');
  const tb = fromText(await kit.text('truth-b'), /b = ([\d.]+)/); kit.check(Math.abs(tb - b) < Math.max(0.0006, 0.1 * tb), `asked, the bench says that with the real amplitudes the line gives b = ${tb} (yours ${b})`);
  kit.check(/% to the air dragging the bob/.test((await kit.text('truth-where')) ?? ''), 'and where the energy went');

  /* ── The stand, with the bob swinging ──────────────────────────────────────────────────────── */
  await kit.option('stand', 'light'); kit.check((await kit.status()) === 'catch-first' && (await kit.eval((s) => s.standId)) === 'heavy', 'the stand cannot be changed while the bob swings');
  await kit.action('catch'); await kit.option('stand', 'light'); kit.check((await kit.eval((s) => s.standId)) === 'light', 'caught, it can');
}
