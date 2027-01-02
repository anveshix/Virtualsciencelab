/**
 * A systematic student for XII-CHE-K01, for the verifier and the probe: it works the bench through the store, as the sheet's procedure says, and decides from the WORDS in its notebook —
 * never from the salt in the bottle. Preliminary test with dilute acid on the solid (effervescence: carbonate); no gas, so warm acidified permanganate for oxalate; if it stays purple,
 * barium chloride, silver nitrate and the brown ring for sulfate, chloride and nitrate. Then the cation from sodium hydroxide, litmus, ammonia, chromate and the flame.
 */
export function student(S, { timeScale = 30 } = {}) {
  const get = () => S.getState();
  const tick = (sec) => { for (let i = 0; i < Math.ceil(sec / (0.05 * get().timeScale)); i += 1) get().tick(0.05); };
  const add = (reagent, n) => { get().setReagent(reagent); get().setDrops(n); get().addPicked(); };
  const tube = (id) => { get().select(id); get().fresh(); };
  const last = () => get().log.at(-1)?.observation ?? '';
  const rec = () => { get().record(); return last(); };
  const heat = () => { get().setBath('hot'); tick(300); };
  const say = (re, text) => re.test(text);

  /** One anion, from the preliminary test and the permanganate test, then the group tests. */
  function anion() {
    const seen = {};
    tube('A'); get().tip(); add('sample', 1); get().toggleDelivery(); add('hcl', 20); seen.acid = rec(); get().toggleDelivery();
    const lime = get().tubes.find((t) => t.id === 'L').obs.mgPerMl;
    if (say(/bubbles/, seen.acid)) return { anion: 'co3', seen: { ...seen, lime } };
    tube('B'); add('h2so4', 5); heat(); add('kmno4', 1); tick(90); seen.mn = rec();
    if (say(/colourless solution/, seen.mn)) return { anion: 'ox', seen };
    tube('C'); add('bacl2', 10); add('hcl', 20); seen.ba = rec();
    if (say(/milky precipitate/, seen.ba)) return { anion: 'so4', seen };
    tube('D'); add('agno3', 10); add('hno3', 10); add('nh4oh', 40); seen.ag = rec();
    tube('E'); add('agno3', 10); add('hno3', 10); seen.agNitric = rec();
    if (say(/curdy precipitate/, seen.agNitric)) return { anion: 'cl', seen };
    tube('F'); add('feso4', 20); add('h2so4c', 10); seen.ring = rec();
    if (say(/brown ring/, seen.ring)) return { anion: 'no3', seen };
    return { anion: '', seen };
  }

  /** One cation: sodium hydroxide first (ammonia, the coloured hydroxides), then what the white ones do in excess, ammonia, chromate and the flame. */
  function cation() {
    const seen = {};
    tube('A'); add('naoh', 10); seen.naoh = rec(); get().holdLitmus('red'); seen.litmus = last();
    if (say(/turns blue/, seen.litmus)) return { cation: 'nh4', seen };
    if (say(/reddish-brown/, seen.naoh)) return { cation: 'fe3', seen };
    if (say(/pale blue/, seen.naoh)) return { cation: 'cu2', seen };
    if (say(/white/, seen.naoh)) {
      add('naoh', 60); seen.excess = rec();
      if (say(/precipitate/, seen.excess)) { tube('B'); get().flameTest(); seen.flame = last(); return { cation: say(/brick-red/, seen.flame) ? 'ca2' : '', seen }; }
      tube('B'); add('nh4oh', 10); add('nh4ohc', 20); seen.nh3 = rec();
      return { cation: say(/precipitate/, seen.nh3) ? 'al3' : 'zn2', seen };
    }
    tube('B'); add('k2cro4', 5); seen.chromate = rec();
    return { cation: say(/yellow/, seen.chromate) ? 'ba2' : '', seen };
  }

  /** The whole analysis of a bottle, as a notebook and an answer. */
  function identify(bottle) {
    get().reset(); get().setTimeScale(timeScale); get().setBottle(bottle); get().clearLog();
    get().look();
    const a = anion(); const c = cation();
    get().setCation(c.cation); get().setAnion(a.anion);
    return { cation: c.cation, anion: a.anion, seen: { anion: a.seen, cation: c.seen } };
  }

  return { identify, anion, cation, tick, add, tube, heat, rec, last, get };
}
