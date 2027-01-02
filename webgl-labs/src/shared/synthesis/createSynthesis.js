/** The store of an organic preparation: weigh out, react, pour, filter, dry, weigh, recrystallise, take the melting point. */
import { createStation, parallaxOf } from '../station/createStation.js';
import { BATHS, RECIPES, molesOf } from './recipes.js';
import { dry, filterAndWash, heatTube, mass, meltingRange, pour, recrystallise } from './physics.js';

const PREP = { initial: 'ready', states: { ready: { on: { ADD: 'reacting' } }, reacting: { on: { POUR: 'poured', NEW: 'ready' } }, poured: { on: { FILTER: 'filtered', NEW: 'ready' } }, filtered: { on: { RECRYSTALLISE: 'purified', NEW: 'ready' } }, purified: { on: { RECRYSTALLISE: 'purified', NEW: 'ready' } } } };
const TUBE = { initial: 'empty', states: { empty: { on: { LOAD: 'loaded' } }, loaded: { on: { HEAT: 'heating', LOAD: 'loaded', CLEAR: 'empty' } }, heating: { on: { STOP: 'stopped', CLEAR: 'empty' } }, stopped: { on: { HEAT: 'heating', LOAD: 'loaded', CLEAR: 'empty' } } } };
const noMarks = { low: null, high: null, markedFast: false, markEarly: false, markLate: false, tube: null };
const blankRun = { T: 25, peak: 25, fed1: 0, fed2: 0, dumped: false, reactS: 0, solid: null, purified: 0, conversion: 0, undissolved: false, excess: false, weighed: null, weighedWet: false, ...noMarks };
export const round = (v, lc) => +(Math.round(v / lc) * lc).toFixed(2);

export function createSynthesis({ code, id, seed }) {
  const recipe = RECIPES[id];
  const amounts = Object.fromEntries(['a1', 'a2', 'a3'].map((f) => [f, recipe.amounts.find((a) => a.field === f)?.def ?? 0]));
  const feed = (s, i, dt, out) => {
    const add = recipe.adds[i]; if (!add) return;
    const key = `fed${i + 1}`; const p = out[key] ?? s[key];
    if (p <= 0 || p >= 1) return;
    const q = Math.min(1, p + dt / ((s.pace === 'all' ? 0.08 : add.slow) * 60));
    const n = molesOf(recipe, s);
    for (const [species, field] of Object.entries(add.feeds)) out.y[species] += n[field] * (q - Math.max(p, 0));
    out[key] = q;
  };
  return createStation({
    code, seed, sub: 2, speed: 60, machines: { prep: PREP, mpt: TUBE },
    fresh: () => {
      const s = { recipeId: id, ...amounts, bath: 'room', pace: 'drop', washMl: 20, solventMl: recipe.solvent.def, cooling: 'slow', rate: 'slow', mpBath: 25, thermo: 25, capT: 25, ...blankRun };
      return { ...s, y: recipe.charge(molesOf(recipe, s)) };
    },
    step: (s, dt) => {
      const out = {};
      if (s.prep === 'reacting') {
        out.y = { ...s.y };
        for (let i = 0; i < recipe.adds.length; i += 1) feed(s, i, dt, out);
        const bath = BATHS[s.bath];
        const rise = recipe.react(out.y, s.T, dt / 60, molesOf(recipe, s));
        out.T = bath.T + (s.T - bath.T) * Math.exp(-dt / 60 / bath.tau) + rise;
        out.peak = Math.max(s.peak, out.T);
        out.reactS = s.reactS + dt;
      } else {
        /* Before anything is added the flask sits in whichever bath it is put in; once worked up it drifts back to room temperature. */
        const rest = s.prep === 'ready' ? BATHS[s.bath] : { T: 25, tau: 7 };
        out.T = rest.T + (s.T - rest.T) * Math.exp(-dt / 60 / rest.tau);
      }
      if (s.solid && (s.prep === 'filtered' || s.prep === 'purified')) out.solid = dry(s.solid, dt, s.prep === 'purified' ? recipe.solvent.dryTau : 600);
      return { ...out, ...heatTube(s, dt) };
    },
    analyse: (rows) => analyse(recipe, rows),
    read: (s) => {
      if (s.weighed === null) return { refuse: ['noweigh', 'Weigh the product first', 'Filter it off, dry it and put it on the balance.'] };
      const theory = recipe.theoretical(molesOf(recipe, s)) * recipe.product.M;
      const lowHigh = s.low === null ? '—' : s.high === null ? `${s.low}–` : `${s.low}–${s.high}`;
      return {
        row: {
          n: s.rows.length + 1, stage: s.purified ? `recrystallised ×${s.purified}` : 'crude', mass: s.weighed, yieldPct: +((100 * s.weighed) / theory).toFixed(1), melts: lowHigh, low: s.low, high: s.high, theory: +theory.toFixed(2),
          truth: { wet: s.weighedWet, hot: s.peak > recipe.maxT, dumped: s.dumped, short: s.conversion < 0.75, undissolved: s.undissolved, excess: s.excess, fast: s.markedFast, early: s.markEarly, late: s.markLate, nomp: s.low === null || s.high === null, acid: (s.solid?.acid ?? 0) > 0.03 * s.weighed },
        },
      };
    },
    extend: ({ get, act, say, fsm, g }) => {
      const renew = (patch = {}) => {
        if (!fsm.prep.matches('ready')) fsm.prep.send('NEW');
        if (!fsm.mpt.matches('empty')) fsm.mpt.send('CLEAR');
        const s = { ...get(), ...patch };
        act({ ...patch, ...blankRun, y: recipe.charge(molesOf(recipe, s)) });
      };
      const addReagent = (i) => () => {
        const s = get(); const key = `fed${i + 1}`;
        if (s.prep !== 'ready' && s.prep !== 'reacting') { act(); say('late-add', 'muted', 'This batch has been worked up', 'Start a new one.'); return; }
        if (s[key] > 0) { act(); say('added', 'muted', 'Already in the flask', ''); return; }
        const first = s.prep === 'ready';
        if (first) fsm.prep.send('ADD');
        act({ [key]: 1e-6, dumped: s.dumped || s.pace === 'all', peak: first ? s.T : s.peak }); say(key, 'info', recipe.adds[i].label, s.pace === 'all' ? 'All at once.' : 'Drop by drop, with swirling.');
      };
      const mark = (which) => () => {
        const s = get();
        if (s.mpt !== 'heating' && s.mpt !== 'stopped') { act(); say('mark', 'muted', 'Heat the tube first', ''); return; }
        const v = round(s.thermo + parallaxOf(s.eye, 0.5) + g() * 0.15, 0.5);
        const extra = which === 'low' ? { markEarly: s.capT < s.tube.onset - 0.4 } : { markLate: s.capT > s.tube.end + 2.5 };
        act({ [which]: v, markedFast: s.markedFast || s.rate === 'fast', ...extra }); say(which, 'ok', which === 'low' ? `First drop at ${v} °C` : `All liquid at ${v} °C`, '');
      };
      return {
        ...Object.fromEntries(recipe.amounts.map((a) => [`set${a.field.toUpperCase()}`, (v) => renew({ [a.field]: v })])),
        add1: addReagent(0), add2: addReagent(1),
        setBath: (bath) => act({ bath }), setPace: (pace) => act({ pace }), setWash: (washMl) => act({ washMl }), setSolventMl: (solventMl) => act({ solventMl }), setCooling: (cooling) => act({ cooling }), setRate: (rate) => act({ rate }),
        newBatch: () => { renew(); say('new', 'muted', 'A clean flask and fresh reagents', ''); },
        pourIce: () => {
          const s = get();
          if (!fsm.prep.send('POUR')) { act(); say('pour', 'warn', 'Nothing is reacting', ''); return; }
          const solid = pour(recipe, s.y); const th = recipe.theoretical(molesOf(recipe, s));
          act({ solid, conversion: th > 0 ? recipe.crude(s.y).product / recipe.product.M / th : 0 }); say('poured', 'info', 'Poured into ice water', 'A solid comes down. Filter it off.');
        },
        filterIt: () => {
          const s = get();
          if (!fsm.prep.send('FILTER')) { act(); say('filter', 'muted', s.prep === 'reacting' ? 'Pour it into ice water first' : 'Nothing to filter', ''); return; }
          act({ solid: filterAndWash(recipe, s.solid, s.washMl) }); say('filtered', 'ok', `Collected and washed with ${s.washMl} mL`, 'Let it dry before you weigh it.');
        },
        weigh: () => {
          const s = get();
          if (s.prep !== 'filtered' && s.prep !== 'purified') { act(); say('weigh', 'muted', 'Collect the solid first', ''); return; }
          const w = round(mass(s.solid) + g() * 0.01, 0.01); const damp = s.solid.moisture / Math.max(mass(s.solid), 1e-9) > 0.04;
          act({ weighed: w, weighedWet: damp }); say('weighed', 'ok', `${w.toFixed(2)} g on the balance`, '');
        },
        purify: () => {
          const s = get();
          if (!fsm.prep.send('RECRYSTALLISE')) { act(); say('recryst', 'muted', 'Filter off a solid first', ''); return; }
          if (!fsm.mpt.matches('empty')) fsm.mpt.send('CLEAR');
          const r = recrystallise(recipe, s.solid, s.solventMl, s.cooling);
          act({ solid: r.solid, undissolved: r.undissolved, excess: r.excess, purified: s.purified + 1, weighed: null, weighedWet: false, ...noMarks });
          say('recryst', r.undissolved ? 'warn' : 'info', r.undissolved ? 'Some would not dissolve' : 'Dissolved hot and left to crystallise', r.undissolved ? 'Lost on the hot filter.' : `Cooled ${s.cooling === 'ice' ? 'in ice' : 'slowly'}.`);
        },
        loadTube: () => {
          const s = get();
          if (s.prep !== 'filtered' && s.prep !== 'purified') { act(); say('load', 'muted', 'Collect the solid first', ''); return; }
          if (!fsm.mpt.send('LOAD')) { act(); say('load', 'muted', 'Stop the heating first', ''); return; }
          act({ ...noMarks, tube: meltingRange(recipe, s.solid), capT: 25 }); say('loaded', 'info', 'Capillary packed and tied to the thermometer', 'Heat fast at first, slowly near the melting point.');
        },
        heat: () => {
          if (get().mpt === 'heating') { fsm.mpt.send('STOP'); act(); say('stop', 'muted', 'Burner off', ''); return; }
          if (!fsm.mpt.send('HEAT')) { act(); say('heat', 'warn', 'Load a capillary first', ''); return; }
          act(); say('heat', 'info', 'Heating the bath', 'Watch the capillary.');
        },
        markLow: mark('low'), markHigh: mark('high'),
      };
    },
  });
}

export function analyse(recipe, rows) {
  if (!rows.length) return { n: 0, flags: [] };
  const has = (f) => rows.some((r) => r.truth[f]);
  const crude = rows.filter((r) => r.stage === 'crude').at(-1); const pure = rows.filter((r) => r.stage !== 'crude').at(-1);
  const flags = Object.entries({
    hot: `The flask went above ${recipe.maxT} °C: side products and colour.`, dumped: 'A reagent was added all at once: a rush of heat.',
    short: 'Poured too soon: much of the starting material had not reacted.', wet: 'Weighed damp: the mass and yield are too high and the solid melts low.',
    acid: 'Acid is still on the crystals: wash them more.', undissolved: 'Too little hot solvent: product was left on the filter.', excess: 'Far too much solvent: product stayed in the mother liquor.',
    fast: 'Marked while heating fast: the thermometer lags and the readings are off.', early: 'The first mark was made before anything had melted.', late: 'The clear point was marked well after the sample had melted.',
    nomp: 'A melting point was not fully recorded: purity cannot be judged.',
  }).filter(([k]) => has(k)).map(([, t]) => t);
  return { n: rows.length, crude, pure, flags };
}
