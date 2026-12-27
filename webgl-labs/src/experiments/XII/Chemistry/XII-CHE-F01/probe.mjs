/**
 * Scenario probe for XII-CHE-F01 through the real interface in a real GL context: the balance read from its display, the salts weighed and noted, the
 * dish on the boiling bath, the glass rod, the crystals that come out of a cooling dish, the paper, the weighing of the product; then the mistakes
 * that show in the picture — no acid, ice, water for a wash, an oven.
 */
const num = (t) => Number(String(t).replace(/[^0-9.\-]/g, ''));
const wait = (kit, sec) => kit.eval((s, a) => { for (let i = 0; i < Math.round(a[0] / 0.05); i += 1) s.tick(0.05); }, sec);
const balance = async (kit) => num(await kit.read('balance'));

/** Scoop until the display shows `target`: the same big-then-small scoops a person takes. */
async function weigh(kit, reagent, target) {
  await kit.option('reagent', reagent);
  if (!(await kit.eval((st) => st.pan.includes('boat')))) await kit.action('boat');
  await wait(kit, 8); await kit.action('tare');
  for (let i = 0; i < 80; i += 1) {
    await wait(kit, 5);
    const left = target - (await balance(kit));
    if (left < 0.012) break;
    await kit.slider('spoon', left > 1.5 ? 1.0 : left > 0.4 ? 0.3 : left > 0.1 ? 0.1 : 0.05);
    await kit.action('scoop');
  }
  await wait(kit, 8);
}

export default async function scenario(kit) {
  kit.check((await kit.status()) === 'weigh', `the bench starts by asking for the salts (${await kit.status()})`);
  kit.check((await kit.eval((s) => s.stage)) === 'weighing', 'the dish is in the weighing stage');

  /* The balance is read, not assumed. */
  await kit.action('boat'); await wait(kit, 10);
  const empty = await balance(kit);
  kit.check(empty > 1.4 && empty < 1.8, `the empty boat reads ${empty} g on the display (1.62 g)`);
  await kit.action('tare'); await wait(kit, 8);
  kit.check(Math.abs(await balance(kit)) < 0.011, `tared: the display reads ${await kit.read('balance')}`);
  await kit.slider('spoon', 0.4); await kit.action('scoop'); await wait(kit, 8);
  const one = await balance(kit);
  kit.check(one > 0.3 && one < 0.5, `one scoop of about 0.4 g shows ${one} g`);
  await kit.action('tip-back'); await wait(kit, 8);
  kit.check(Math.abs(await balance(kit)) < 0.011, 'tipped back into the jar: the display is at zero again');
  await kit.action('boat');

  /* Weigh both salts. The bench cannot be started with only one. */
  await weigh(kit, 'fe7', 7.0);
  const fe = await balance(kit);
  kit.check(Math.abs(fe - 7.0) < 0.06, `ferrous sulphate on the display: ${fe} g`);
  await kit.action('tip-in');
  kit.check((await kit.status()) === 'tipped', `the bench says it is noted and tipped (${await kit.status()})`);
  kit.check(!(await kit.eval((s) => s.pan.includes('boat'))), 'the boat has left the pan');
  const refused = await kit.action('place').then(() => false, () => true);
  kit.check(refused && (await kit.eval((s) => s.stage)) === 'weighing', 'the dish cannot go on the bath with only one salt in it (the button is disabled)');
  await weigh(kit, 'as', 3.5); await kit.action('tip-in');
  kit.check((await kit.eval((s) => s.log.filter((r) => r.kind === 'reagent').map((r) => r.reading))).join(' ').length > 0, 'both masses are in the notebook');
  kit.check((await kit.read('fe-noted')) !== '—' && (await kit.read('as-noted')) !== '—', `the notebook shows ${await kit.read('fe-noted')} and ${await kit.read('as-noted')}`);
  kit.check((await kit.read('theory')) !== '—', `the theoretical yield is calculated from the two masses: ${await kit.read('theory')}`);

  /* Light the plate, put the dish on. At ×60 a second of ours is a minute on the bench. */
  await kit.option('plate', 'on'); await kit.option('clock', '60');
  await kit.action('place');
  kit.check((await kit.eval((s) => s.stage)) === 'onBath', 'the dish is on the bath');
  const t1 = await kit.read('dish-temp');
  await wait(kit, 4);
  const t2 = await kit.read('dish-temp');
  kit.check(num(t2) > num(t1) + 15, `the thermometer in the dish climbs as the bath warms (${t1} → ${t2} °C)`);
  const early = await kit.eval((s) => s.dish.nC * 392.14);
  kit.check(early < 3.5, `the salts that came down cold (${(3.7).toFixed(1)} g at the start) are going back into solution as it warms (${early.toFixed(2)} g left)`);
  await wait(kit, 2);

  /* The rod: negative or faint while dilute, positive later. */
  await kit.action('rod');
  const first = await kit.text('rod');
  kit.check(/clear|faint/.test(first), `the first dip of the glass rod, ${((await kit.eval((s) => s.dish.bathS)) / 60).toFixed(0)} min in: ${first}`);
  let positive = null;
  for (let m = 0; m < 40; m += 1) {
    await wait(kit, 1); await kit.action('rod');
    if (/within seconds/.test(await kit.text('rod'))) { positive = m + 1; break; }
  }
  kit.check(positive !== null && positive > 0, `crystals show on the rod after ${positive} more dips, a minute apart`);
  kit.check((await kit.status()) === 'rod-crystals', `the bench says that is the crystallisation point (${await kit.status()})`);
  const level = await kit.text('level');
  kit.check(/about \d+ mL/.test(level), `the level in the dish is ${level}`);

  /* Off the bath, to cool. */
  await kit.action('lift');
  kit.check((await kit.eval((s) => s.stage)) === 'standing', 'the dish is off the bath');
  for (let i = 0; i < 6; i += 1) { await kit.action('wait-60'); }
  const grown = await kit.text('xtals');
  kit.check(grown !== 'no crystals', `after six hours the dish holds ${grown}`);
  const swatch = await kit.page.evaluate(() => document.querySelector('[data-probe="dish-colour"]')?.getAttribute('data-hex'));
  kit.check(/^#[0-9a-f]{6}$/.test(swatch), `the liquor over them is ${swatch}`);
  await kit.page.screenshot({ path: process.env.F01_SHOT_STANDING ?? '/tmp/f01-standing.png' });

  /* Filter, wash, dry. */
  await kit.action('filter');
  kit.check((await kit.eval((s) => s.stage)) === 'cake', 'the crystals are on the Buchner funnel');
  kit.check(/wet/.test(await kit.text('wet')), 'the cake is wet with mother liquor');
  await kit.select('wash-kind', 'ethanol'); await kit.slider('wash-ml', 5); await kit.action('wash');
  await kit.action('press'); await kit.action('wait-60');
  kit.check((await kit.text('wet')) === 'dry', `after pressing and an hour in the air the crystals are ${await kit.text('wet')}`);
  await kit.page.screenshot({ path: process.env.F01_SHOT_CAKE ?? '/tmp/f01-cake.png' });

  /* Weigh the product and note it. */
  await kit.action('glass'); await wait(kit, 8); await kit.action('tare-glass'); await wait(kit, 4);
  await kit.action('transfer'); await wait(kit, 10);
  const product = await balance(kit);
  kit.check(product > 3 && product < 8.5, `the crystals on the watch glass read ${product} g`);
  await kit.action('note-product');
  kit.check((await kit.tableRows()) === 3, 'three rows in the notebook: two salts and the product');
  const y = num(await kit.read('yield'));
  kit.check(y > 40 && y < 95, `the notebook works out a percentage yield of ${y} %`);

  /* The truth stays shut until asked for. */
  kit.check(!(await kit.page.evaluate(() => Boolean(document.querySelector('[data-probe="true-purity"]')))), 'no true purity on the screen before the results are opened');
  await kit.action('reveal');
  kit.check(/\d/.test(await kit.read('true-purity')), `opened: purity ${await kit.read('true-purity')}, ${await kit.read('true-mohr')}`);
  await kit.page.screenshot({ path: process.env.F01_SHOT_RESULT ?? '/tmp/f01-result.png' });

  /* A fresh bench keeps the notebook. */
  await kit.action('reset');
  kit.check((await kit.eval((s) => s.stage)) === 'weighing' && (await kit.tableRows()) === 3, 'a fresh bench keeps the notebook');

  /* A second bench, taken to the paper in ice, for the buttons that only exist there: a button that works on the first screen and dies after the filter is
     exactly what a sweep of the first screen cannot see (the oven's minutes once shared a name with the oven's button). */
  await kit.option('plate', 'on'); await kit.option('clock', '1');
  await weigh(kit, 'fe7', 7.0); await kit.action('tip-in'); await weigh(kit, 'as', 3.5); await kit.action('tip-in');
  await kit.option('clock', '60'); await kit.action('place');
  for (let m = 0; m < 40; m += 1) { await wait(kit, 1); await kit.action('rod'); if (/within seconds/.test(await kit.text('rod'))) break; }
  await kit.action('lift'); await kit.option('cooling', 'ice'); await kit.action('wait-60'); await kit.action('filter');
  kit.check((await kit.eval((s) => s.stage)) === 'cake', 'the second bench is on the paper');
  await kit.action('oven');
  kit.check((await kit.status()) === 'ovened', `the oven button still works after the filter (${await kit.status()})`);
  kit.check(/oven 10 min/.test(await kit.text('dried')), `the paper says how it was dried: ${await kit.text('dried')}`);
  await kit.action('press'); await kit.action('wait-10');
  await kit.action('glass'); await wait(kit, 8); await kit.action('tare-glass'); await kit.action('transfer'); await wait(kit, 10); await kit.action('note-product');
  const note = await kit.eval((s) => s.log[s.log.length - 1].note);
  kit.check(/water of crystallisation/.test(note) && /oven 10 min/.test(await kit.eval((s) => s.log[s.log.length - 1].conditions)), `the notebook writes down what the oven did: ${note}`);
}
