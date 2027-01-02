/**
 * A systematic student for XII-CHE-H01, for the verifier and the probe: it works the bench through the store, as the sheet's procedure says, and decides from what its NOTEBOOK says
 * about each test (the Reading column: positive, negative, or inconclusive and why) — never from which compound is in the bottle. A test that comes back inconclusive is run again,
 * done properly, as a student would. Order: hydrogencarbonate (acid), neutral FeCl₃ (phenol), 2,4-DNP (carbonyl) and then Tollens' (aldehyde against ketone), ceric ammonium nitrate
 * (alcohol), bromine water and Baeyer's (unsaturation) and, if those two are positive, diazotisation and coupling (an aromatic amine) to tell it from an alkene.
 */
export function student(S, { timeScale = 30 } = {}) {
  const get = () => S.getState();
  const tick = (sec) => { for (let i = 0; i < Math.ceil(sec / (0.05 * get().timeScale)); i += 1) get().tick(0.05); };
  const add = (reagent, n) => { get().setReagent(reagent); get().setDrops(n); get().addPicked(); };
  const fresh = (id) => { get().select(id); get().fresh(); };
  const row = () => get().log.at(-1);
  const rec = () => { get().record(); return row(); };

  /** Tollens' reagent, made in the tube: silver oxide with a drop of alkali, then ammonia a drop at a time until the brown precipitate has just dissolved. */
  const tollens = () => {
    fresh('D'); add('agno3', 40); add('naoh', 1);
    for (let k = 0; k < 80 && get().tubes.find((t) => t.id === 'D').obs.allSolids.some((s) => s.id === 'Ag2O' && s.mg > 0.05); k += 1) add('nh3', 1);
    add('sample', 5); get().shake(); get().setPlate('60'); get().setBath('hot'); tick(300);
    return rec();
  };

  const run = {
    nahco3: () => { fresh('A'); add('nahco3', 20); add('sample', 5); tick(20); return rec(); },
    fecl3: () => { fresh('B'); add('water', 40); add('sample', 5); add('fecl3', 3); get().shake(); tick(10); return rec(); },
    dnp: () => { fresh('C'); add('dnp', 20); add('sample', 5); get().shake(); tick(60); return rec(); },
    tollens,
    can: () => { fresh('E'); add('can', 20); add('sample', 5); get().shake(); tick(60); return rec(); },
    br2: () => { fresh('F'); add('sample', 5); add('br2', 20); get().shake(); tick(60); return rec(); },
    baeyer: () => { fresh('A'); add('sample', 5); add('baeyer', 20); get().shake(); tick(60); return rec(); },
    azo: () => { fresh('B'); add('sample', 1); add('hcl', 25); get().setBath('ice'); tick(150); add('nano2', 9); tick(60); add('naphthol', 25); get().shake(); tick(20); return rec(); },
  };
  /** A test, run until it is conclusive (at most three goes), and whether it was positive. */
  const test = (id) => { let r = run[id](); for (let i = 0; i < 2 && r.faults.length; i += 1) r = run[id](); return r; };

  function identify(bottle) {
    get().reset(); get().setTimeScale(timeScale); get().setBottle(bottle); get().clearLog();
    get().look();
    const seen = {};
    const pos = (id) => { seen[id] = test(id); return seen[id].positive === true; };
    let answer;
    if (pos('nahco3')) answer = 'acid';
    else if (pos('fecl3')) answer = 'phenol';
    else if (pos('dnp')) answer = pos('tollens') ? 'aldehyde' : 'ketone';
    else if (pos('can')) answer = 'alcohol';
    else if (pos('br2') && pos('baeyer')) answer = pos('azo') ? 'amine' : 'alkene';
    else answer = 'alkane';
    get().setAnswer(answer);
    return { answer, seen };
  }
  return { identify, test, run, tick, add, fresh, rec, get };
}
