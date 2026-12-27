/**
 * Scenario probe for XII-CHE-J02: permanganate against Mohr's salt, through the real interface in a real GL context — the burette read from the
 * picture in the lens, the air cleared from the tip, a drop that flashes pink and is gone at once, the flask going yellow, the end point by colour on
 * a yellow flask, the readings typed in, the row in the notebook; then the brown of too little acid, the hot plate that should not be used, a deep magenta.
 */
import { seeBurette, flaskHex, pinkness, rgb, wait } from '../../../../shared/permanganate/eyes.mjs';

export default async function scenario(kit) {
  await kit.option('clock', '4');
  kit.check((await kit.status()) === 'ready', 'the bench starts ready to titrate');
  const base = await flaskHex(kit);
  kit.check(pinkness(base) < 3, `a flask of Mohr's salt and acid has no pink in it (${base})`);

  /* The burette is READ, from a picture. */
  const r0 = await seeBurette(kit);
  const rim0 = await kit.eval((s) => s.r0 + s.delivered - 0.09);
  kit.check(Math.abs(r0 - rim0) <= 0.03, `the upper rim read from the lens is ${r0.toFixed(2)} mL (true rim ${rim0.toFixed(2)})`);
  await kit.option('eye', 'above'); const above = await seeBurette(kit);
  await kit.option('eye', 'below'); const below = await seeBurette(kit);
  await kit.option('eye', 'level');
  kit.check(above < r0 - 0.05 && below > r0 + 0.05, `eye above ${above.toFixed(2)}, level ${r0.toFixed(2)}, below ${below.toFixed(2)}: parallax in the picture`);

  /* Air in the tip, cleared; the initial reading noted. */
  kit.check((await kit.eval((s) => s.bubble)) > 0.05, 'the first fill has air in the tip');
  await kit.action('clear-tip');
  const init = await seeBurette(kit);
  await kit.slider('entry', init); await kit.action('note-initial');
  kit.check(Math.abs((await kit.eval((s) => s.initialEntry)) - init) < 0.01, `initial reading ${init.toFixed(2)} mL noted`);

  /* A drop: a pink streak where it lands, gone in a couple of seconds (Fe²⁺ is oxidised at once), and the bulk of the flask hardly marked. */
  await kit.option('stirrer', 'on');
  await kit.action('add-drop'); await wait(kit, 0.2);
  const streak = await kit.eval((s) => (s.world.plume ? s.world.plume.hex : null));
  kit.check(streak && pinkness(streak) > 40, `the first drop leaves a pink streak where it fell (${streak})`);
  await wait(kit, 4);
  kit.check(!(await kit.eval((s) => s.world.plume)) && pinkness(await flaskHex(kit)) < 3, 'and it is gone within four seconds, the flask as clear as before');
  kit.check((await kit.status()) === 'titrating', `the bench says titrating (${await kit.status()})`);

  /* Lumps, then drops; the flask turns yellow as Fe³⁺ forms. */
  for (const a of ['add-5', 'add-5', 'add-5', 'add-1', 'add-1', 'add-1', 'add-1']) { await kit.action(a); await wait(kit, 8); }
  const yellowish = rgb(await flaskHex(kit));
  kit.check(yellowish[2] < yellowish[0] - 12 && yellowish[2] < yellowish[1] - 12, `the flask has gone yellow with Fe³⁺ (${await flaskHex(kit)})`);
  kit.check(pinkness(await flaskHex(kit)) < 3, `at ${(await kit.eval((s) => s.liquid)).toFixed(1)} mL it is yellow, not pink: the permanganate is being used`);
  let drops = 0;
  for (; drops < 60; drops += 1) {
    await kit.action('add-drop'); await wait(kit, 3);
    if (pinkness(await flaskHex(kit)) > 6) { await wait(kit, 31); if (pinkness(await flaskHex(kit)) > 6) break; }
  }
  kit.check(drops < 60, `a pink that stays for half a minute after ${drops + 1} drops, on a yellow flask (${await flaskHex(kit)})`);
  kit.check((await kit.status()) === 'held', `the bench says the pink has held (${await kit.status()})`);

  /* Read the burette again, type it in, note it. */
  const fin = await seeBurette(kit);
  await kit.slider('entry', fin); await kit.action('note-final');
  const row = await kit.eval((s) => s.log[s.log.length - 1]);
  const ideal = await kit.eval((s) => s.chem.redE0 / (5 * 0.02043));
  kit.check(row && Math.abs(row.used - (fin - init)) < 0.01 && Math.abs(row.used - ideal) < 0.15, `the titre is ${row?.used} mL from the two readings you took (ideal ${ideal.toFixed(2)}): ${row?.note || 'no flags'}`);
  kit.check((await kit.tableRows()) === 1, 'the row is in the notebook');
  await kit.action('reveal');
  kit.check((await kit.status()) === 'need-rows', 'the bottle stays shut after one titration');

  /* The plate is the wrong thing here: Fe²⁺ is oxidised by air when hot. */
  await kit.action('fresh-flask');
  await kit.option('heater', 'on'); await wait(kit, 130); await kit.option('heater', 'off');
  kit.check((await kit.read('temp')) > 55, `the plate warms the flask (${await kit.read('temp')} °C) — it does not need it`);

  /* Too little acid: brown. */
  await kit.action('fresh-flask'); await kit.select('acid', 'none');
  await kit.action('add-5'); await kit.action('add-1'); await wait(kit, 60);
  const brown = rgb(await flaskHex(kit));
  kit.check(brown[0] > brown[2] + 25 && (await kit.status()) === 'brown', `no acid: the flask is brown (${await flaskHex(kit)}) and the bench calls it`);

  /* Far too much: a deep magenta. */
  await kit.action('fresh-flask'); await kit.action('refill'); await kit.select('acid', 'h2so4');
  for (let i = 0; i < 5; i += 1) await kit.action('add-5');
  await wait(kit, 60);
  kit.check((await kit.status()) === 'deep' && pinkness(await flaskHex(kit)) > 60, `25 mL into a flask that needs 20 is a deep magenta (${await flaskHex(kit)})`);
}
