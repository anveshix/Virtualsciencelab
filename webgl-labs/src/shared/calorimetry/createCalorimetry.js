/** The store of a calorimeter bench: note the start, add, stir, read at the extreme, and work the enthalpy from what was read. */
import { createStation, parallaxOf } from '../station/createStation.js';
import { ACIDS, BASES, CALORIMETERS, C_WATER, ROOM, SALTS, SCALES, advance, analyse, capacities, mixture, molesOf } from './physics.js';

const CUP = { initial: 'fresh', states: { fresh: { on: { ADD: 'mixed' } }, mixed: { on: { EMPTY: 'fresh' } } } };
const STIRRER = { initial: 'still', states: { still: { on: { STIR: 'stirring' } }, stirring: { on: { STOP: 'still' } } } };
export const quantise = (v, lc) => +(Math.round(v / lc) * lc).toFixed(2);

export function createCalorimetry({ code, mode, seed }) {
  /* An empty, dry calorimeter and the two liquids as they came off the shelf. */
  const empty = (rnd) => {
    const T1 = ROOM + (rnd() - 0.5) * 0.8; const T2 = ROOM + (rnd() < 0.5 ? -1 : 1) * (0.8 + rnd() * 0.8);
    return { T: T1, Tw: T1, T2, th: T1, th2: T2, datum: T1, p: 0, f: 1, peak: 0, since: 0, t0: null, t0a: null, t0b: null, trace: [], traceSeries: [], fumed: false };
  };
  return createStation({
    code, seed, sub: 0.25, analyse, hidden: empty, machines: { cup: CUP, stirrer: STIRRER },
    fresh: (h) => ({ mode, solute: 'kno3', mass: 5, volume: 100, calorimeter: 'polystyrene', scale: 't01', lid: 'off', correct: true, acid: 'hcl', base: 'naoh', molarity: 1, place: 'bench', stopper: 'stoppered', where: 'bench', fraction: 0.5, ...h }),
    step: (s, dt) => advance(s, dt),
    read: (s, { g }) => {
      if (s.cup !== 'mixed') return { refuse: ['nothing', 'Nothing has been added yet', 'Note the starting temperature, then add.'] };
      if (s.t0 === null) return { refuse: ['nozero', 'The starting temperature was never noted', 'Empty the calorimeter and do the run again.'] };
      const lc = SCALES[s.scale];
      const finalC = quantise(s.th + parallaxOf(s.eye, lc) + g() * lc * 0.2, lc);
      const deltaC = +(finalC - s.t0).toFixed(3);
      const { c1, c2 } = capacities(s); const n = molesOf(s);
      const C = c1 + c2 + (s.correct ? CALORIMETERS[s.calorimeter].w * C_WATER : 0);
      const x = mode === 'mixing' ? mixture(s.volume, s.fraction).x : undefined;
      const group = mode === 'dissolution' ? SALTS[s.solute].label : mode === 'neutralisation' ? `${ACIDS[s.acid].label} + ${BASES[s.base].label}` : `x(acetone) = ${x.toFixed(2)}`;
      return {
        row: {
          n: s.rows.length + 1, key: mode === 'dissolution' ? s.solute : mode === 'neutralisation' ? `${s.acid}-${s.base}` : `x${s.fraction.toFixed(2)}`,
          group, x, system: mode === 'dissolution' ? `${group}, ${s.mass} g` : mode === 'neutralisation' ? `${group}, ${s.molarity} M` : group,
          initialC: +s.t0.toFixed(2), finalC, deltaC, moles: +n.toFixed(4), enthalpyKJ: +(-(C * deltaC) / n / 1000).toFixed(1),
          truth: {
            incomplete: s.p < 0.98, moving: Math.abs(s.datum + (s.T - s.datum) * s.f - s.th) > Math.max(0.15, 1.5 * lc),
            past: Math.abs(s.th - s.datum) < s.peak - Math.max(0.25, 2 * lc), unstirred: s.f < 0.95, open: s.lid === 'off', uncorrected: !s.correct,
            glass: s.calorimeter === 'glass', small: Math.abs(deltaC) < 5 * lc, unequal: mode !== 'dissolution' && Math.abs(s.t0a - s.t0b) > 0.45,
            evaporated: s.fumed, bench: mode === 'mixing' && s.where === 'bench',
          },
        },
      };
    },
    extend: ({ get, act, say, fsm, rnd, g }) => {
      /** Anything that changes what is in the cup starts the run again. */
      const wipe = (patch = {}) => { if (fsm.cup.matches('mixed')) fsm.cup.send('EMPTY'); act({ ...patch, ...empty(rnd) }); };
      return {
        setSolute: (solute) => wipe({ solute }), setMass: (mass) => wipe({ mass }), setVolume: (volume) => wipe({ volume }), setCalorimeter: (calorimeter) => wipe({ calorimeter }),
        setAcid: (acid) => wipe({ acid }), setBase: (base) => wipe({ base }), setMolarity: (molarity) => wipe({ molarity }), setFraction: (fraction) => wipe({ fraction }),
        newRun: () => { wipe(); say('emptied', 'muted', 'Calorimeter emptied, washed and dried', ''); },
        setScale: (scale) => act({ scale }), setLid: (lid) => act({ lid }), setCorrect: (correct) => act({ correct }),
        setPlace: (place) => act({ place }), setStopper: (stopper) => act({ stopper }), setWhere: (where) => act({ where }),
        setStir: (v) => { fsm.stirrer.send(v === 'stirring' ? 'STIR' : 'STOP'); act(); },
        note: () => {
          const s = get();
          if (s.cup === 'mixed') { act(); say('late', 'warn', 'Too late', 'The starting temperature is read before anything is added.'); return; }
          const lc = SCALES[s.scale]; const see = (v) => quantise(v + parallaxOf(s.eye, lc) + g() * lc * 0.2, lc);
          const t0a = see(s.th); const t0b = mode === 'dissolution' ? null : see(s.th2);
          act({ t0a, t0b, t0: t0b === null ? t0a : (t0a + t0b) / 2 });
          say('noted', 'ok', t0b === null ? `Water at ${t0a} °C` : `${t0a} °C and ${t0b} °C`, '');
        },
        add: () => {
          const s = get();
          if (!fsm.cup.send('ADD')) { act(); say('full', 'warn', 'Already added', 'Empty and dry the calorimeter for another run.'); return; }
          const { c1, c2 } = capacities(s); const T = c1 + c2 > 0 ? (c1 * s.T + c2 * s.T2) / (c1 + c2) : s.T;
          act({ T, datum: T, p: 0, f: 0.55, peak: 0, since: 0, trace: [[0, +s.th.toFixed(3)]], traceSeries: [], fumed: mode === 'mixing' && s.stopper === 'open' && s.T2 < ROOM - 1.5 });
        },
      };
    },
  });
}
