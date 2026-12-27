/**
 * Scenario probe for XII-CHE-J01: permanganate against oxalic acid, through the real interface in a real GL context — the burette read from the picture
 * in the lens (rim, eye above), the flask warmed on the plate with the thermometer, the tip cleared, a drop that stays pink and fades, the end point by
 * colour, the readings typed in, the row in the notebook; then the brown of too little acid and the magenta of an overshoot.
 */
import { seeBurette, flaskHex, greenDrop, rgb, wait, waitWarm } from '../../../../shared/permanganate/eyes.mjs';

export default async function scenario(kit) {
  await kit.option('clock', '4');
  kit.check((await kit.status()) === 'ready', 'the bench starts ready to titrate');
  const clear0 = await flaskHex(kit);

  /* The burette is READ, from a picture: the rim of the dark liquid against the ticks. */
  const r0 = await seeBurette(kit);
  const rim0 = await kit.eval((s) => s.r0 + s.delivered - 0.09);
  kit.check(Math.abs(r0 - rim0) <= 0.03, `the upper rim read from the lens is ${r0.toFixed(2)} mL (true rim ${rim0.toFixed(2)})`);
  await kit.option('eye', 'above'); const above = await seeBurette(kit);
  await kit.option('eye', 'below'); const below = await seeBurette(kit);
  await kit.option('eye', 'level');
  kit.check(above < r0 - 0.05 && below > r0 + 0.05, `the eye above reads ${above.toFixed(2)}, level ${r0.toFixed(2)}, below ${below.toFixed(2)}: parallax in the picture`);

  /* The plate and the thermometer. */
  await kit.option('heater', 'on'); await wait(kit, 85);
  const T = await kit.read('temp'); const Tt = await kit.eval((s) => s.tempC);
  kit.check(T >= 62 && T <= 70 && Math.abs(T - Tt) <= 1, `the thermometer reads ${T} °C after 85 s on the plate (true ${Tt.toFixed(1)})`);

  /* Clear the air from the tip; read the burette; note it. */
  kit.check((await kit.eval((s) => s.bubble)) > 0.05, 'the first fill has air in the tip');
  await kit.action('clear-tip');
  kit.check((await kit.status()) === 'tip', 'the bench says the tip is cleared and to read the initial reading now');
  const init = await seeBurette(kit);
  await kit.slider('entry', init); await kit.action('note-initial');
  kit.check(Math.abs((await kit.read('entry-read')) - init) < 0.01 && Math.abs((await kit.eval((s) => s.initialEntry)) - init) < 0.01, `initial reading ${init.toFixed(2)} mL noted`);

  /* A drop: pink at first, then it fades (oxalate and permanganate are slow, even hot). */
  await kit.action('add-drop'); await kit.action('swirl'); await wait(kit, 2);
  const pinkHex = await flaskHex(kit);
  kit.check(greenDrop(pinkHex, clear0) > 8, `the first drop is pink in the swatch (${clear0} → ${pinkHex})`);
  kit.check((await kit.status()) !== 'ready', 'the bench has moved on from ready');
  await waitWarm(kit, 80);
  kit.check(greenDrop(await flaskHex(kit), clear0) < 5, 'and it has faded again after a minute and a half');

  /* Lumps, each left to fade, then drops. The stirrer keeps the clock short. */
  await kit.option('stirrer', 'on');
  for (const a of ['add-5', 'add-5', 'add-5', 'add-1', 'add-1', 'add-1', 'add-1']) { await kit.action(a); await waitWarm(kit, 60); }
  kit.check(greenDrop(await flaskHex(kit), clear0) < 5, `at ${(await kit.eval((s) => s.liquid)).toFixed(1)} mL the flask has taken it all (the swatch is back to ${await flaskHex(kit)})`);
  let drops = 0;
  for (; drops < 60; drops += 1) {
    await kit.action('add-drop'); await waitWarm(kit, 3);
    if (greenDrop(await flaskHex(kit), clear0) > 8) { await waitWarm(kit, 31); if (greenDrop(await flaskHex(kit), clear0) > 8) break; }
  }
  kit.check(drops < 60, `a pink that stays for half a minute after ${drops + 1} drops`);
  kit.check((await kit.status()) === 'held', `the bench says the pink has held (${await kit.status()})`);

  /* Read the burette again, type it in, note it. */
  const fin = await seeBurette(kit);
  await kit.slider('entry', fin); await kit.action('note-final');
  const row = await kit.eval((s) => s.log[s.log.length - 1]);
  const ideal = await kit.eval((s) => s.chem.redE0 / (5 * 0.01958));
  kit.check(row && Math.abs(row.used - (fin - init)) < 0.01 && Math.abs(row.used - ideal) < 0.15, `the titre is ${row?.used} mL from the two readings you took (ideal ${ideal.toFixed(2)}): ${row?.note || 'no flags'}`);
  kit.check((await kit.tableRows()) === 1 && /KMnO/.test((await kit.text('table')) ?? ''), 'the row is in the notebook');
  await kit.action('reveal');
  kit.check((await kit.status()) === 'need-rows', 'the bottle stays shut after one titration');

  /* Too little acid: a brown flask. */
  await kit.action('fresh-flask'); await kit.select('acid', 'none');
  await kit.option('heater', 'on'); await wait(kit, 85); await kit.option('heater', 'off');
  await kit.action('add-1'); await kit.action('add-1'); await wait(kit, 120);
  const brown = rgb(await flaskHex(kit));
  kit.check(brown[0] > brown[2] + 25 && (await kit.status()) === 'brown', `no acid: the flask is brown (${await flaskHex(kit)}) and the bench calls it`);

  /* Far too much: a deep magenta. */
  await kit.action('fresh-flask'); await kit.action('refill'); await kit.select('acid', 'h2so4');
  await kit.action('add-5'); await kit.action('add-5'); await kit.action('add-5'); await kit.action('add-5'); await kit.action('add-5'); await wait(kit, 600);
  kit.check((await kit.status()) === 'deep' && greenDrop(await flaskHex(kit), clear0) > 60, `25 mL into a cold flask is a deep magenta (${await flaskHex(kit)})`);
}
