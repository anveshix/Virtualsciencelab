/**
 * robot.mjs — a student for XII-CHE-F01, made of the same actions the buttons call. Used by verify.mjs (many students, one deliberate mistake each)
 * and by probe.mjs (the one student who is shown the real picture).
 *
 *   const r = makeRobot(useStore, ENGINE);
 *   r.weigh('fe7', 7.0); r.weigh('as', 3.5);
 *   r.prepare({ water: 20, drops: 5 }); r.heatToRod(); r.cool({ mode: 'bench', minutes: 240 });
 *   r.filter(); r.wash({ kind: 'ethanol', ml: 5 }); r.dry({ press: true, minutes: 30 }); r.weighProduct();
 */
export function makeRobot(S, E) {
  const get = () => S.getState();
  const call = (name, ...args) => get()[name](...args);
  /** Real seconds at the clock the store is running at (×1 unless the caller changed it): the balance settles in these. */
  const settle = (sec = 8) => { for (let i = 0; i < Math.round(sec * 20); i += 1) get().tick(1 / 20); };

  /** Weigh `target` g of a salt into the dish the way a person does: big spoonfuls, then small ones, and stop within a few hundredths. */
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
  const prepare = ({ water = 20, drops = 5, plate = 'on' } = {}) => { call('setWater', water); call('setAcidDrops', drops); call('setPlate', plate); };

  /** Put the dish on the bath and heat it, a minute at a time, dipping the rod every minute once it has dissolved. */
  function heatToRod({ maxMin = 60, rodFrom = 3, minMin = 0 } = {}) {
    call('place');
    let rod = null;
    for (let m = 0; m < maxMin; m += 1) {
      call('wait', 1);
      const s = get();
      if (m + 1 >= rodFrom && m + 1 >= minMin && s.dish && s.dish.nC < 1e-6 && s.dish.tC > 55) {
        call('rodTest');
        rod = get().rod;
        if (rod && rod.look === 'crystals') return { minutes: m + 1, rod };
      }
    }
    return { minutes: maxMin, rod };
  }
  const heatFor = (minutes) => { call('place'); call('wait', minutes); };
  const cool = ({ mode = 'bench', minutes = 240 } = {}) => { call('lift'); call('setCooling', mode); call('wait', minutes); };
  const filter = () => call('filter');
  const wash = ({ kind = 'ethanol', ml = 5 } = {}) => { call('setWashKind', kind); call('setWashMl', ml); call('wash'); };
  const dry = ({ press = true, minutes = 30, oven = 0 } = {}) => { if (press) call('press'); if (oven) call('oven', oven); if (minutes) call('wait', minutes); };
  function weighProduct() {
    if (!get().pan.includes('glass')) call('toggleGlass');
    settle(8); call('tare'); call('transfer'); settle(12);
    call('noteProduct');
    return get().log[get().log.length - 1];
  }
  /** The textbook preparation, end to end. */
  function textbook(opts = {}) {
    const { fe = 7.0, as = 3.5, water = 20, drops = 5, cooling = 'bench', coolMin = 240, washKind = 'ethanol', washMl = 5 } = opts;
    weigh('fe7', fe); weigh('as', as); prepare({ water, drops });
    const heat = heatToRod(opts.heat ?? {});
    cool({ mode: cooling, minutes: coolMin });
    filter(); if (washMl > 0) wash({ kind: washKind, ml: washMl });
    dry(opts.dry ?? {});
    const row = weighProduct();
    return { heat, row };
  }
  return { get, call, settle, weigh, prepare, heatToRod, heatFor, cool, filter, wash, dry, weighProduct, textbook };
}
