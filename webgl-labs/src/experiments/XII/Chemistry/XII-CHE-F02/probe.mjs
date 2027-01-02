/**
 * Scenario probe for XII-CHE-F02 through the real interface in a real GL context: the balance read from its display, three solids weighed and noted, Mohr's salt
 * dissolved, the yellow precipitate boiled, settled, decanted and washed, the peroxide added near 40 °C, the brown dissolved in oxalic acid to a clear green, the
 * solution filtered into the dish, the glass rod, the crystals that come out of a cooling dish, the paper, the weighing of the product; then a second bench taken to the paper
 * to press the buttons that only exist there.
 */
const num = (t) => Number(String(t).replace(/[^0-9.\-]/g, ''));
const wait = (kit, sec) => kit.eval((s, a) => { for (let i = 0; i < Math.round(a[0] / 0.05); i += 1) s.tick(0.05); }, sec);
const balance = async (kit) => num(await kit.read('balance'));
const shot = (kit, name) => (process.env[`F02_SHOT_${name}`] ? kit.page.screenshot({ path: process.env[`F02_SHOT_${name}`] }) : null);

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
const stage = (kit) => kit.eval((s) => s.stage);
/** Minutes of bench time at the clock the store is running at: the buttons below are the ones a student presses. */
const minutes = async (kit, n) => { for (let i = 0; i < n; i += 1) await kit.action('bwait-1'); };

export default async function scenario(kit) {
  kit.check((await kit.status()) === 'weigh', `the bench starts by asking for the solids (${await kit.status()})`);
  kit.check((await stage(kit)) === 'weighing', 'the bench is in the weighing stage');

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

  /* Weigh the three solids. The beaker cannot be made up with only some of them. */
  await weigh(kit, 'mohr', 5.0);
  const mo = await balance(kit);
  kit.check(Math.abs(mo - 5.0) < 0.06, `Mohr's salt on the display: ${mo} g`);
  await kit.action('tip-in');
  kit.check((await kit.status()) === 'tipped', `the bench says it is noted and tipped (${await kit.status()})`);
  const refused = await kit.action('dissolve').then(() => false, () => true);
  kit.check(refused && (await stage(kit)) === 'weighing', 'Mohr’s salt cannot be dissolved with the other two still in their jars (the button is disabled)');
  await weigh(kit, 'oxA', 2.5); await kit.action('tip-in');
  await weigh(kit, 'kox', 3.5); await kit.action('tip-in');
  kit.check((await kit.eval((s) => s.log.filter((r) => r.kind === 'reagent').length)) === 3, 'three masses are in the notebook');
  kit.check(Number.isFinite(await kit.read('mohr-noted')) && Number.isFinite(await kit.read('kox-noted')), `the notebook shows ${await kit.read('mohr-noted')} and ${await kit.read('kox-noted')}`);
  kit.check(Number.isFinite(await kit.read('theory')) && (await kit.text('limiting')) !== '—', `the theoretical yield is calculated from the masses: ${await kit.read('theory')} g (${await kit.text('limiting')} is limiting)`);
  await shot(kit, 'WEIGHED');

  /* Dissolve it. The plate heats the water bath that is not needed yet; the clock runs at ×60. */
  await kit.option('clock', '60');
  await kit.action('dissolve');
  kit.check((await stage(kit)) === 'beaker', 'Mohr’s salt is dissolved in the reaction beaker on the plate');
  kit.check(/clear/.test(await kit.text('solids')) && /no solid/.test(await kit.text('solids')), `the beaker holds ${await kit.text('solids')}`);
  const lvl0 = num(await kit.text('level'));

  /* The oxalic acid: a yellow precipitate. */
  await kit.action('pour-oxA');
  kit.check(/yellow precipitate/.test(await kit.text('solids')), `the oxalic acid solution makes ${await kit.text('solids')}`);
  kit.check((await kit.eval((s) => s.beaker.bottles.oxA.used)), 'the small beaker of oxalic acid is empty');
  kit.check(await kit.action('pour-oxA').then(() => false, () => true), 'it cannot be poured twice (the button is disabled)');
  /* Heat it to the boil with the slider a student would use. */
  await kit.slider('plate', 110); await minutes(kit, 5);
  const boilT = num(await kit.read('vessel-temp'));
  kit.check(boilT > 97 && boilT <= 100.5, `the thermometer in the beaker reads ${boilT} °C after five minutes on the plate`);
  await shot(kit, 'BOILING');
  await kit.slider('plate', 0); await minutes(kit, 6);
  await kit.action('decant');
  kit.check((await kit.status()) === 'decanted', `decanted: ${await kit.status()}`);
  kit.check(num(await kit.text('level')) <= 5, `only the damp solid is left (${await kit.text('level')})`);
  kit.check((await kit.eval((s) => s.beaker.decants)) === 1 && /1 time/.test(await kit.text('decants')), 'one decant is counted');
  for (let i = 0; i < 2; i += 1) { await kit.action('water-hot'); await minutes(kit, 4); await kit.action('decant'); }
  kit.check(/washed|Decanted 2|Decanted: /.test(await kit.status()) || (await kit.eval((s) => s.beaker.decants)) === 3, `washed twice (${await kit.status()})`);
  kit.check((await kit.eval((s) => s.beaker.mmol.SO4)) < 0.1, 'sulphate has gone down the sink with the washings');

  /* The potassium oxalate, 40 °C, the peroxide. */
  await kit.action('pour-kox');
  kit.check(/yellow precipitate/.test(await kit.text('solids')), `the potassium oxalate does not dissolve the precipitate (${await kit.text('solids')})`);
  await kit.slider('plate', 45); await minutes(kit, 8);
  const warm = num(await kit.read('vessel-temp'));
  kit.check(warm > 38 && warm < 47, `the beaker holds ${warm} °C on a plate set to 45`);
  await kit.action('ph-paper');
  const pH1 = await kit.eval((s) => s.log[s.log.length - 1].reading);
  kit.check(pH1 > 5.5 && pH1 < 8, `pH paper in the oxalate suspension: ${pH1}`);
  for (let i = 0; i < 5; i += 1) { await kit.action('h2o2-1'); await minutes(kit, 1); }
  /* Some of it is lost to decomposition on the iron(III) that forms: a student watches the yellow and keeps adding until it has gone. */
  for (let i = 0; i < 8 && (await kit.eval((s) => s.world.bview.yellowMmol)) > 0.05; i += 1) { await kit.action('h2o2-1'); await minutes(kit, 1); }
  await minutes(kit, 2);
  kit.check(/brown flocs/.test(await kit.text('solids')) && !/yellow/.test(await kit.text('solids')), `the peroxide has made brown flocs and the yellow has gone: ${await kit.text('solids')}`);
  const mlH2O2 = await kit.read('peroxide');
  kit.check(mlH2O2 >= 5 && mlH2O2 <= 9, `${mlH2O2} mL of peroxide are recorded (${await kit.text('peroxide')})`);
  await shot(kit, 'BROWN');

  /* Boil and add oxalic acid until the brown goes. */
  await kit.slider('plate', 112); await minutes(kit, 3);
  let n = 0;
  while (!(await kit.eval((s) => s.world.bview.clearGreen)) && n < 14) { await kit.action('satox-1'); await minutes(kit, 1); n += 1; }
  kit.check(n >= 3 && n <= 12, `${n} mL of saturated oxalic acid took the brown to a clear green`);
  kit.check((await kit.status()) === 'clear', `the bench says the solution is clear green (${await kit.status()})`);
  await shot(kit, 'CLEAR');
  await kit.action('ph-paper');
  const pH2 = await kit.eval((s) => s.log[s.log.length - 1].reading);
  kit.check(pH2 > 3.8 && pH2 < 8.5, `pH paper in the clear green solution: ${pH2} (a nearly neutral K3[Fe(C2O4)3] solution: the pH is set by a few tenths of a mmol of oxalate)`);
  kit.check((await kit.tableRows()) === 5, 'five rows in the notebook: three masses and two pH readings');

  /* Into the dish through the filter, on the bath. */
  await kit.action('to-dish-filter');
  kit.check((await stage(kit)) === 'onBath', 'the solution is in the evaporating dish on the bath');
  kit.check((await kit.status()) === 'filtered-hot', `the bench says it was filtered hot (${await kit.status()})`);
  await kit.slider('plate', 125);
  await kit.action('rod'); await shot(kit, 'DISH');
  let positive = null;
  for (let m = 0; m < 40; m += 1) {
    await kit.action('wait-1'); await kit.action('rod');
    if (/within seconds/.test(await kit.text('rod'))) { positive = m + 1; break; }
  }
  kit.check(positive !== null && positive > 0, `crystals show on the rod after ${positive} more minutes on the bath`);
  kit.check((await kit.status()) === 'rod-crystals', `the bench says that is the crystallisation point (${await kit.status()})`);
  kit.check(/about \d+ mL/.test(await kit.text('level-dish')), `the level in the dish is ${await kit.text('level-dish')}`);

  /* Off the bath, to cool in the dark. */
  await kit.action('lift');
  kit.check((await stage(kit)) === 'standing', 'the dish is off the bath');
  for (let i = 0; i < 4; i += 1) await kit.action('wait-60');
  const grown = await kit.text('xtals');
  kit.check(grown !== 'no crystals', `after four hours the dish holds ${grown}`);
  const swatch = await kit.page.evaluate(() => document.querySelector('[data-probe="vessel-colour"]')?.getAttribute('data-hex'));
  kit.check(/^#[0-9a-f]{6}$/.test(swatch), `the liquor over them is ${swatch}`);
  await shot(kit, 'STANDING');

  /* The light: the same dish on a window sill goes yellow. */
  await kit.option('light', 'window');
  const before = await kit.eval((s) => s.dish.photoMmol);
  await kit.action('wait-60');
  const after = await kit.eval((s) => s.dish.photoMmol);
  kit.check(after > before + 0.01, `an hour on the window sill photoreduces ${(after - before).toFixed(2)} mmol of the complex`);
  await kit.option('light', 'dark');

  /* Filter, wash, dry. */
  await kit.action('filter');
  kit.check((await stage(kit)) === 'cake', 'the crystals are on the Buchner funnel');
  kit.check(/wet/.test(await kit.text('wet')), 'the cake is wet with mother liquor');
  await kit.select('wash-kind', 'ethanol'); await kit.slider('wash-ml', 5); await kit.action('wash');
  await kit.action('press'); await kit.action('wait-60');
  kit.check((await kit.text('wet')) === 'dry', `after pressing and an hour in the air the crystals are ${await kit.text('wet')}`);
  await shot(kit, 'CAKE');

  /* Weigh the product and note it. */
  await kit.action('glass'); await wait(kit, 8); await kit.action('tare-glass'); await wait(kit, 4);
  await kit.action('transfer'); await wait(kit, 10);
  const product = await balance(kit);
  kit.check(product > 1.2 && product < 5.5, `the crystals on the watch glass read ${product} g`);
  await kit.action('note-product');
  kit.check((await kit.tableRows()) === 6, 'six rows in the notebook: three masses, two pH readings and the product');
  const y = num(await kit.read('yield'));
  kit.check(y > 20 && y < 75, `the notebook works out a percentage yield of ${y} %`);

  /* The truth stays shut until asked for. */
  kit.check(!(await kit.page.evaluate(() => Boolean(document.querySelector('[data-probe="true-purity"]')))), 'no true purity on the screen before the results are opened');
  await kit.action('reveal');
  kit.check(/\d/.test(await kit.read('true-purity')), `opened: purity ${await kit.read('true-purity')}, ${await kit.read('true-product')}`);
  await shot(kit, 'RESULT');

  /* A fresh bench keeps the notebook. */
  await kit.action('reset');
  kit.check((await stage(kit)) === 'weighing' && (await kit.tableRows()) === 6, 'a fresh bench keeps the notebook');

  /* A second bench, taken quickly to the paper, for the buttons that only exist there and for the mistakes that show in the picture: a button that works on the first
     screen and dies after the filter is exactly what a sweep of the first screen cannot see (the oven's minutes once shared a name with the oven's button in F01). */
  await kit.option('clock', '1');
  await weigh(kit, 'mohr', 5.0); await kit.action('tip-in'); await weigh(kit, 'oxA', 2.5); await kit.action('tip-in'); await weigh(kit, 'kox', 3.5); await kit.action('tip-in');
  await kit.option('clock', '60'); await kit.action('dissolve');
  await kit.action('pour-oxA'); await kit.slider('plate', 110); await minutes(kit, 4); await kit.slider('plate', 0); await minutes(kit, 5); await kit.action('decant');
  await kit.action('pour-kox'); await kit.slider('plate', 45); await minutes(kit, 8);
  for (let i = 0; i < 3; i += 1) { await kit.action('h2o2-3'); await minutes(kit, 1); }                        // the whole peroxide at once, and no washing
  await kit.slider('plate', 112); await minutes(kit, 3);
  for (let i = 0; i < 12 && !(await kit.eval((s) => s.world.bview.clearGreen)); i += 1) { await kit.action('satox-3'); await minutes(kit, 1); }
  await kit.action('to-dish-pour');
  await kit.slider('plate', 125);
  for (let m = 0; m < 40; m += 1) { await kit.action('wait-1'); await kit.action('rod'); if (/within seconds/.test(await kit.text('rod'))) break; }
  await kit.action('lift'); await kit.option('cooling', 'ice'); await kit.option('light', 'window'); await kit.action('wait-60');
  await kit.action('add-ethanol');
  kit.check((await kit.read('ethanol')) === 5, `five mL of ethanol are recorded (${await kit.text('ethanol')})`);
  await kit.action('filter');
  kit.check((await stage(kit)) === 'cake', 'the second bench is on the paper');
  await kit.select('wash-kind', 'water'); await kit.slider('wash-ml', 15); await kit.action('wash');
  await kit.action('oven');
  kit.check((await kit.status()) === 'ovened', `the oven button still works after the filter (${await kit.status()})`);
  kit.check(/oven 10 min/.test(await kit.text('dried')), `the paper says how it was dried: ${await kit.text('dried')}`);
  await kit.action('press'); await kit.action('wait-10');
  await kit.action('glass'); await wait(kit, 8); await kit.action('tare-glass'); await kit.action('transfer'); await wait(kit, 10); await kit.action('note-product');
  const note = await kit.eval((s) => s.log[s.log.length - 1].note);
  kit.check(/sulphate/.test(note) && /water of crystallisation/.test(note) && /dissolved/.test(note), `the notebook writes down what went wrong: ${note}`);
  await shot(kit, 'MISTAKES');
  void lvl0;
}
