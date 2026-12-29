/**
 * Scenario probe for XI-PHY-B02: a student at the spring bench, through the real interface in a real GL context. The pointer is read from the PICTURE of it (the lens that follows the
 * tip: the millimetre tick under the hair and how far the hair is from it), from three places for the eye; the weights go on with the buttons and the slider, the clock is moved on with
 * the bench's own time, each reading is written with the button, and the table, the results, the graph and the verdicts must agree with what was done; the true values are kept back until
 * asked; and the brass spring is taken past its elastic limit and must show it in the picture as well as in the numbers.
 */
const PX = 10;

/** What the picture says: the tick under the hair and how far the hair is from it, in millimetres of the scale. */
async function seeLens(kit) {
  return kit.page.evaluate((px) => {
    const svg = document.querySelector('[data-probe="pointer-window"]'); if (!svg) return NaN;
    const hair = Number(svg.getAttribute('data-hair-y'));
    const ticks = [...svg.querySelectorAll('line[data-mm]')].map((l) => ({ mm: Number(l.getAttribute('data-mm')), y: Number(l.getAttribute('y1')) }));
    const near = ticks.reduce((a, b) => (Math.abs(b.y - hair) < Math.abs(a.y - hair) ? b : a));
    return near.mm + (hair - near.y) / px;                                          // the scale reads larger downwards
  }, PX);
}
const plotLabel = (kit, label) => kit.page.evaluate((l) => { const el = document.querySelector(`svg[data-probe="plot"][aria-label^="${l}"]`); return el ? el.textContent : null; }, label);
const num = (t, re) => Number(String(t ?? '').match(re)?.[1]);
const flags = (kit) => kit.page.evaluate(() => [...document.querySelectorAll('[data-flag]')].map((e) => e.getAttribute('data-flag')));
const advance = (kit, sec) => kit.eval((s, a) => s.advance(a[0]), sec);
const recorded = (kit) => kit.eval((s) => s.rows.at(-1).reading * 1000);

export default async function scenario(kit) {
  await kit.option('speed', '0');
  await kit.page.setViewportSize({ width: 1600, height: 900 }); await kit.frames(4);
  kit.check((await kit.status()) === 'zero', 'a hanging spring with no zero read says what to read first');

  /* ── The zero, from the picture, from three places for the eye ─────────────────────────────── */
  const truthMm = await kit.eval((s) => (s.hidden.r0 + s.st.y) * 1000);
  const level = await seeLens(kit);
  kit.check(Math.abs(level - truthMm) < 0.06, `through the lens the tip stands at ${level.toFixed(2)} mm of the scale: where the pointer is (${truthMm.toFixed(2)})`);
  await kit.option('eye', 'above'); const above = await seeLens(kit); await kit.option('eye', 'below'); const below = await seeLens(kit); await kit.option('eye', 'level');
  kit.check(Math.abs(above - level - 1.5) < 0.06 && Math.abs(below - level + 1.5) < 0.06, `from above the tip seems to stand ${above.toFixed(1)}, from below ${below.toFixed(1)}: 1.5 mm either way of ${level.toFixed(1)}`);
  await advance(kit, 20); await kit.action('read');
  kit.check(Math.abs((await recorded(kit)) - (await seeLens(kit))) < 0.8, `the zero written down, ${(await recorded(kit)).toFixed(1)} mm, is what the picture shows (${(await seeLens(kit)).toFixed(1)})`);
  kit.check((await kit.status()) === 'read' && (await kit.tableRows()) === 1, 'the reading is acknowledged and in the table');
  kit.check(/^1$/.test((await kit.text('r-rows')) ?? ''), 'and counted in the bench');

  /* ── The guards ────────────────────────────────────────────────────────────────────────────── */
  await kit.action('remove'); kit.check((await kit.status()) === 'none-on', 'no weight can come off a hanger that has none');
  await kit.action('add'); kit.check((await kit.status()) === 'loaded' && (await kit.eval((s) => s.nW)) === 1, 'one weight on');
  await kit.option('hanger', 'off'); kit.check((await kit.status()) === 'hanger-loaded' && (await kit.eval((s) => s.load)) === 'loaded', 'the hanger cannot be taken off with a weight on it');
  await kit.action('remove');

  /* ── Weights on, one at a time: each read when the pointer has stopped ─────────────────────── */
  await kit.eval((s) => { s.setStyle('gentle'); });
  for (let i = 1; i <= 7; i += 1) {
    await kit.action('add');
    if (i === 1) {
      const before = await seeLens(kit); await advance(kit, 0.3); const after = await seeLens(kit);
      kit.check(Math.abs(after - before) > 0.3, `just after a weight goes on the pointer is on the move: ${before.toFixed(1)} → ${after.toFixed(1)} mm in 0.3 s`);
    }
    await advance(kit, 90); await kit.action('read');
    if (i === 1 || i === 5) {
      const pic = await seeLens(kit); const rec = await recorded(kit);
      kit.check(Math.abs(pic - rec) < 0.8, `reading ${i + 1}: the picture shows ${pic.toFixed(1)} mm, the notebook has ${rec.toFixed(1)} (still: to half a millimetre and an eye's judgement)`);
    }
  }
  kit.check((await kit.tableRows()) === 8, 'eight rows in the table (the zero and seven loads)');
  kit.check((await kit.eval((s) => s.analysis.nLin)) === 7, `all seven loads are on the straight line: ${await kit.text('res-k')}`);
  const kText = await kit.text('res-k'); const k = num(kText, /k = ([\d.]+)/); kit.check(k > 22.5 && k < 26.5, `k = ${k} N/m for the sheet's spring (24.5 ± 2.5)`);
  kit.check(/line cuts the load axis at .* N/.test((await kit.text('res-icpt')) ?? '') && /r² = 0\.99\d+/.test((await kit.text('res-r2')) ?? ''), `the line through the origin, r²: ${await kit.text('res-r2')}`);
  kit.check((await flags(kit)).length === 0, `a careful run raises no flag (${(await flags(kit)).join(', ') || 'none'})`);
  kit.check((await plotLabel(kit, 'Load F (N) against Extension x (m)')) !== null, 'the graph of load against extension is drawn');
  kit.check(!(await kit.text('truth')), 'what the spring really was stays hidden');

  /* ── A reading taken too soon, and one taken from another place ────────────────────────────── */
  await kit.eval((s) => { s.setStyle('drop'); }); await kit.action('add');
  await advance(kit, 0.4); await kit.action('read');
  kit.check((await flags(kit)).includes('moving'), 'a weight dropped on and read at once: the pointer was swinging, flagged');
  await kit.action('drop-row'); kit.check(!(await flags(kit)).includes('moving'), 'dropping the row takes the flag away');
  await kit.eval((s) => { s.setStyle('gentle'); }); await advance(kit, 150);
  await kit.option('eye', 'above'); await kit.action('read'); await kit.option('eye', 'level');
  kit.check((await flags(kit)).includes('eye'), 'a reading from above, among the others from level, is flagged');
  await kit.action('drop-row');

  /* ── Reveal ────────────────────────────────────────────────────────────────────────────────── */
  await kit.action('reveal');
  const tk = num(await kit.text('truth-k'), /was ([\d.]+) N/);
  kit.check(Math.abs(tk - k) < 0.04 * tk + 0.3, `asked, the bench says the spring's force constant was ${tk} (yours ${k})`);
  kit.check(/weights/.test((await kit.text('truth-weights')) ?? ''), 'and what the weights really weighed');
  kit.check((await kit.page.locator('[data-truth-row]').count()) === (await kit.tableRows()), 'with a line for each row of the notebook');

  /* ── The brass spring, taken past its limit ────────────────────────────────────────────────── */
  await kit.select('spring', 'brass');
  kit.check((await kit.eval((s) => s.rows.length)) === 0 && /^0$/.test((await kit.text('r-rows')) ?? '') && (await kit.eval((s) => s.springId)) === 'brass', 'a new spring starts a new notebook');
  await advance(kit, 30); await kit.action('read'); const zero = await seeLens(kit);
  await kit.slider('load', 300); await advance(kit, 400);
  kit.check((await kit.eval((s) => s.cond)) === 'sound', 'at 300 g the brass wire is still within its elastic limit');
  await kit.slider('load', 450); await advance(kit, 400); await kit.action('read');
  kit.check((await kit.eval((s) => s.cond)) === 'stretched', 'at 450 g the wire has yielded: the spring is stretched for good');
  const p450 = await seeLens(kit); await kit.action('unload'); await advance(kit, 600);
  const pBack = await seeLens(kit); await kit.action('read');
  kit.check(pBack - zero > 20 && (await kit.eval((s) => s.st.yp * 1000)) > 20, `with every weight off the picture still shows the tip ${(await kit.eval((s) => s.st.yp * 1000)).toFixed(0)} mm below where it was (it stood at ${p450.toFixed(0)} mm under load)`);
  kit.check((await flags(kit)).includes('set'), 'and the notebook says so');
  await kit.action('new-spring'); kit.check((await kit.eval((s) => s.cond)) === 'sound' && (await kit.eval((s) => s.rows.length)) === 0, 'a new spring is sound again, with an empty notebook');
}
