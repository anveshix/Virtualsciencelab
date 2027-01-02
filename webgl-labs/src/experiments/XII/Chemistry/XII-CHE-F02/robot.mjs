/**
 * robot.mjs — a student for XII-CHE-F02, made of the same actions the buttons call. Used by verify.mjs (many students, one deliberate mistake each)
 * and by probe.mjs (the one student who is shown the real picture).
 *
 *   const r = makeRobot(useStore, ENGINE);
 *   r.weigh('mohr', 5.0); r.weigh('oxA', 2.5); r.weigh('kox', 3.5); r.dissolve();
 *   r.precipitate(); r.washPpt(); r.oxidise(); r.dissolveBrown(); r.toDish(); r.concentrate(); r.cool(); r.filter(); r.washCrystals(); r.dry(); r.weighProduct();
 */
export function makeRobot(S, E) {
  const get = () => S.getState();
  const call = (name, ...args) => get()[name](...args);
  /** Real seconds at the clock the store is running at (×1 unless the caller changed it): the balance settles in these. */
  const settle = (sec = 8) => { for (let i = 0; i < Math.round(sec * 20); i += 1) get().tick(1 / 20); };

  /** Weigh `target` g of a solid into its beaker the way a person does: big spoonfuls, then small ones, and stop within a few hundredths. */
  function weigh(reagent, target, { tare = true, noTip = false } = {}) {
    call('setReagent', reagent);
    if (!get().pan.includes('boat')) call('toggleBoat');
    settle(8);
    if (tare) call('tare');
    for (let i = 0; i < 80; i += 1) {
      settle(5);
      const left = target - E.display(get()).value;
      if (left < 0.012) break;
      call('setSpoon', left > 1.5 ? 1.0 : left > 0.4 ? 0.3 : left > 0.1 ? 0.1 : 0.05);
      call('scoop');
    }
    settle(8);
    const shown = E.display(get());
    if (!noTip) call('tipIn');
    return shown;
  }
  const weighAll = ({ mohr = 5.0, oxA = 2.5, kox = 3.5, water = 15, tare = true } = {}) => { weigh('mohr', mohr, { tare }); weigh('oxA', oxA, { tare }); weigh('kox', kox, { tare }); call('setWater', water); };
  const dissolve = () => call('dissolve');

  /** Oxalic acid in, boiled with the plate just above the boil, settled, and the liquid poured off. */
  function precipitate({ boilMin = 5, plate = 110, settleMin = 6 } = {}) {
    call('pourBottle', 'oxA'); call('setPlate', plate); call('wait', boilMin); call('setPlate', 0); call('wait', settleMin);
    call('decant');
  }
  /** `n` washes with hot water: add, let it settle, decant. */
  function washPpt({ n = 2, ml = 20, settleMin = 4 } = {}) {
    for (let i = 0; i < n; i += 1) { call('addHotWater', ml); call('wait', settleMin); call('decant'); }
  }
  /** Potassium oxalate in, the beaker held near `holdC`, peroxide a mL at a time with a pause between. */
  function oxidise({ holdC = 45, warmMin = 8, steps = 5, ml = 1, pauseMin = 1.25, settleMin = 2, topUp = 10 } = {}) {
    call('pourBottle', 'kox'); call('setPlate', holdC); call('wait', warmMin);
    for (let i = 0; i < steps; i += 1) { call('addH2O2', ml); call('wait', pauseMin); }
    /* Peroxide that is lost to decomposition does not oxidise: a student watches the yellow and keeps adding a mL at a time until it has gone. */
    for (let i = 0; i < topUp && get().world.bview.yellowMmol > 0.05; i += 1) { call('addH2O2', ml); call('wait', pauseMin); }
    call('wait', settleMin);
  }
  /** Heat to the boil and add the saturated oxalic acid a mL at a time until the brown has gone. */
  function dissolveBrown({ plate = 112, boilMin = 3, maxMl = 14, pause = 0.7, extra = 0 } = {}) {
    call('setPlate', plate); call('wait', boilMin);
    let k = 0;
    while (!get().world.bview.clearGreen && k < maxMl) { call('addSatOx', 1); call('wait', pause); k += 1; }
    if (extra > 0) { call('addSatOx', extra); call('wait', 1); k += extra; }
    return k;
  }
  const toDish = (filter = true) => call('toDish', filter);

  /** Put the dish on the bath and heat it, a minute at a time, dipping the rod every minute once it has dissolved. */
  function concentrate({ maxMin = 60, rodFrom = 3, plate = 125 } = {}) {
    call('setPlate', plate);
    let rod = null;
    for (let m = 0; m < maxMin; m += 1) {
      call('wait', 1);
      const s = get();
      if (m + 1 >= rodFrom && s.dish && s.dish.nC < 1e-9 && s.dish.tC > 55) {
        call('rodTest');
        rod = get().rod;
        if (rod && rod.look === 'crystals') return { minutes: m + 1, rod };
      }
    }
    return { minutes: maxMin, rod };
  }
  const cool = ({ mode = 'bench', minutes = 240, light = 'dark' } = {}) => { call('lift'); call('setCooling', mode); call('setLight', light); call('wait', minutes); };
  const filter = () => call('filter');
  const washCrystals = ({ kind = 'ethanol', ml = 5 } = {}) => { call('setWashKind', kind); call('setWashMl', ml); call('wash'); };
  const dry = ({ press = true, minutes = 30, oven = 0 } = {}) => { if (press) call('press'); if (oven) call('oven', oven); if (minutes) call('wait', minutes); };
  function weighProduct() {
    if (!get().pan.includes('glass')) call('toggleGlass');
    settle(8); call('tare'); call('transfer'); settle(12);
    call('noteProduct');
    return get().log[get().log.length - 1];
  }
  /** The textbook preparation, end to end. */
  function textbook(opts = {}) {
    const { mohr = 5.0, oxA = 2.5, kox = 3.5, water = 15, cooling = 'bench', coolMin = 240, light = 'dark', washKind = 'ethanol', washMl = 5, filterHot = true } = opts;
    weighAll({ mohr, oxA, kox, water }); dissolve();
    precipitate(opts.ppt ?? {}); washPpt(opts.wash ?? {}); oxidise(opts.ox ?? {});
    const k = dissolveBrown(opts.brown ?? {});
    toDish(filterHot);
    const heat = concentrate(opts.heat ?? {});
    cool({ mode: cooling, minutes: coolMin, light });
    filter(); if (washMl > 0) washCrystals({ kind: washKind, ml: washMl });
    dry(opts.dry ?? {});
    const row = weighProduct();
    return { heat, row, oxalicMl: k };
  }
  return { get, call, settle, weigh, weighAll, dissolve, precipitate, washPpt, oxidise, dissolveBrown, toDish, concentrate, cool, filter, washCrystals, dry, weighProduct, textbook };
}
