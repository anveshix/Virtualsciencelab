/**
 * A systematic student for XII-CHE-I01, for the verifier and the probe: it works the bench through the store, as the sheet's procedures say, and decides from what its NOTEBOOK says about
 * each test (the Reading column: positive, negative, weak, or inconclusive and why) — never from which sample is in the bottle. A test that comes back inconclusive is run again, done
 * properly, as a student would. For each bottle it asks the five questions the answer has: carbohydrate (Molisch), reducing sugar (Fehling's), starch (iodine), fat or oil (grease spot, then
 * acrolein) and protein (biuret, then xanthoproteic).
 */
export function student(S, { timeScale = 30 } = {}) {
  const get = () => S.getState();
  const tick = (sec) => { for (let i = 0; i < Math.ceil(sec / (0.05 * get().timeScale)); i += 1) get().tick(0.05); };
  const add = (reagent, n) => { get().setReagent(reagent); get().setDrops(n); get().addPicked(); };
  const fresh = (id) => { get().select(id); get().fresh(); };
  const rec = () => { get().record(); return get().log.at(-1); };
  const hot = (T = 96) => { get().setPlate(String(T)); get().setBath('hot'); };

  const run = {
    /** Concentrated sulfuric acid, run down the side of the tube to lie under the water; not shaken. */
    molisch: () => { fresh('A'); add('sample', 20); add('molisch', 2); add('h2so4c', 20); tick(90); return rec(); },
    fehling: () => { fresh('B'); add('fehA', 20); add('fehB', 20); add('sample', 5); get().shake(); hot(96); tick(300); return rec(); },
    /** Boil with acid, neutralise, then Fehling's. */
    invert: () => { fresh('C'); add('sample', 10); add('hcl', 5); hot(96); tick(360); add('naoh', 5); add('fehA', 20); add('fehB', 20); get().shake(); tick(300); return rec(); },
    iodine: () => { fresh('D'); add('sample', 20); add('iodineD', 2); tick(10); return rec(); },
    grease: () => {
      get().blot(); get().setPaperAt('hot'); tick(240);
      get().readSpot(); const r = get().log.at(-1);
      return r;
    },
    acrolein: () => { fresh('E'); get().tip(); add('khso4', 1); add('sample', 5); get().setBath('flame'); tick(120); const r = rec(); get().setBath('air'); return r; },
    biuret: () => { fresh('F'); add('sample', 20); add('naoh', 20); add('cuso4', 2); get().shake(); tick(30); return rec(); },
    xanthoproteic: () => { fresh('A'); add('sample', 20); add('hno3', 10); hot(96); tick(150); get().setBath('air'); tick(300); add('naohc', 30); tick(20); return rec(); },
  };
  /** A test, run until it is conclusive (at most three goes). */
  const test = (id) => { let r = run[id](); for (let i = 0; i < 2 && r.faults.length; i += 1) r = run[id](); return r; };

  function identify(bottle) {
    get().reset(); get().setTimeScale(timeScale); get().setBottle(bottle); get().clearLog();
    get().look();
    const seen = {};
    const yes = (id) => { seen[id] = test(id); return seen[id].positive === true; };
    const carb = yes('molisch');
    const reducing = yes('fehling');
    if (carb && !reducing) yes('invert');
    const starch = yes('iodine');
    const fat = yes('grease') || yes('acrolein');
    const protein = yes('biuret');
    if (protein) yes('xanthoproteic');
    const answer = { carb, reducing, starch, fat, protein };
    for (const [k, v] of Object.entries(answer)) get()[`setAns_${k}`](v ? 'yes' : 'no');
    get().check();
    return { answer, seen, ok: get().verdicts[bottle]?.ok === true };
  }
  return { identify, test, run, tick, add, fresh, rec, get };
}
