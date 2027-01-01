/** The spec of a calorimeter bench: one bench, three things to mix. */
import { ScaleLens } from '../station/lens.jsx';
import { makeResults } from '../station/results.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../station/spec.js';
import { parallaxOf, stationStatus } from '../station/createStation.js';
import { CalorimeterBench } from './CalorimeterBench.jsx';
import { CALORIMETERS, ROOM, SALTS, SCALES, STRONG_NEUTRAL, mixingH, neutralH } from './physics.js';

const WORDS = {
  dissolution: { add: 'Tip in the salt', first: 'the water', second: null },
  neutralisation: { add: 'Pour in the alkali', first: 'the acid', second: 'the alkali' },
  mixing: { add: 'Pour in the acetone', first: 'the chloroform', second: 'the acetone' },
};
const kj = (v) => `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)} kJ/mol`;
const seg = (id, label, options, set, get = (s) => s[id]) => ({ id, type: 'segmented', label, get, set, options: options.map(([value, text]) => ({ value, label: text })) });

function lens(field, title, probe) {
  return function Thermo({ useStore }) {
    const lc = useStore((s) => SCALES[s.scale]); const v = useStore((s) => s[field] + parallaxOf(s.eye, SCALES[s.scale]));
    return <ScaleLens value={v} major={lc === 1 ? 10 : lc === 0.5 ? 5 : 1} minor={lc} span={lc === 1 ? 24 : lc === 0.5 ? 10 : 2.4} unit="°C" title={title} probe={probe} digits={0} />;
  };
}

function results(mode) {
  return makeResults({
    lines: (a) => {
      const by = Object.fromEntries((a.groups ?? []).map((g) => [g.key, g]));
      const lines = (a.groups ?? []).map((g) => [`g-${g.key}`, `ΔH, ${g.label} (${g.n} run${g.n > 1 ? 's' : ''})`, kj(g.mean)]);
      if (mode === 'dissolution' && by.cuso4 && by.cuso4_5h2o) lines.push(['hess', 'Hydration of anhydrous CuSO₄ (Hess)', kj(by.cuso4.mean - by.cuso4_5h2o.mean)]);
      if (mode === 'neutralisation' && by['hcl-naoh']) for (const g of a.groups) if (g.key !== 'hcl-naoh') lines.push([`ion-${g.key}`, `Spent ionising the weak partner in ${g.label}`, kj(g.mean - by['hcl-naoh'].mean)]);
      if (mode === 'mixing' && (a.groups ?? []).length > 1) { const top = a.groups.reduce((m, g) => (Math.abs(g.mean) > Math.abs(m.mean) ? g : m)); lines.push(['peak', 'Most heat so far', `at ${top.label}`]); }
      return lines;
    },
    truth: (s, a) => {
      const g = a.groups ?? [];
      if (mode === 'dissolution') return [...g.map((x) => `${x.label}: the accepted value is ${kj(SALTS[x.key].dH)}.`), ...(g.some((x) => x.key.startsWith('cuso4')) ? [`By Hess, anhydrous salt to pentahydrate is ${kj(SALTS.cuso4.dH - SALTS.cuso4_5h2o.dH)}, which cannot be measured directly.`] : [])];
      if (mode === 'neutralisation') return [...g.map((x) => `${x.label}: the accepted value is ${kj(neutralH(...x.key.split('-')))}.`), `Every strong acid with every strong base gives ${kj(STRONG_NEUTRAL)}: the only reaction is H⁺ + OH⁻ → H₂O.`];
      return [...g.map((x) => `${x.label}: ${kj(mixingH(x.x))} of mixture.`), 'The two molecules hydrogen-bond to each other, so the heat is greatest when there are equal numbers of each.'];
    },
  });
}

export function makeSpec({ code, mode, title, subtitle, store }) {
  const w = WORDS[mode];
  const Scene = () => <CalorimeterBench useStore={store} />;
  const own = {
    dissolution: [
      { id: 'solute', type: 'select', label: 'Salt', get: (s) => s.solute, set: 'setSolute', options: Object.entries(SALTS).map(([value, x]) => ({ value, label: x.label })) },
      { id: 'mass', type: 'slider', min: 1, max: 12, step: 0.5, get: (s) => s.mass, set: 'setMass', label: (s) => `Salt weighed out: ${s.mass.toFixed(1)} g` },
      { id: 'volume', type: 'slider', min: 50, max: 200, step: 10, get: (s) => s.volume, set: 'setVolume', label: (s) => `Water: ${s.volume} cm³` },
    ],
    neutralisation: [
      seg('acid', 'Acid', [['hcl', 'HCl'], ['ch3cooh', 'CH₃COOH']], 'setAcid'),
      seg('base', 'Alkali', [['naoh', 'NaOH'], ['nh4oh', 'NH₄OH']], 'setBase'),
      { id: 'molarity', type: 'slider', min: 0.25, max: 2, step: 0.25, get: (s) => s.molarity, set: 'setMolarity', label: (s) => `Both solutions: ${s.molarity} M` },
      { id: 'volume', type: 'slider', min: 50, max: 150, step: 10, get: (s) => s.volume, set: 'setVolume', label: (s) => `Volume of each: ${s.volume} cm³` },
      seg('place', 'The alkali stands', [['bench', 'on the bench'], ['bath', 'in a bath with the acid']], 'setPlace'),
    ],
    mixing: [
      { id: 'fraction', type: 'slider', min: 0, max: 1, step: 0.05, get: (s) => s.fraction, set: 'setFraction', label: (s) => `Acetone ${Math.round(s.volume * s.fraction)} cm³ + chloroform ${Math.round(s.volume * (1 - s.fraction))} cm³` },
      { id: 'volume', type: 'slider', min: 50, max: 200, step: 10, get: (s) => s.volume, set: 'setVolume', label: (s) => `Total volume: ${s.volume} cm³` },
      seg('place', 'The acetone stands', [['bench', 'on the bench'], ['bath', 'in a bath with the cup']], 'setPlace'),
      seg('stopper', 'Its cylinder is', [['stoppered', 'stoppered'], ['open', 'open']], 'setStopper'),
      seg('where', 'You are working', [['bench', 'on the open bench'], ['hood', 'in the fume cupboard']], 'setWhere'),
    ],
  }[mode];
  const readouts = [
    { id: 'r-start', label: 'Starting temperature', value: (s) => (s.t0 === null ? 'not noted' : `${s.t0.toFixed(2)} °C`) },
    { id: 'r-cal', label: 'Calorimeter', value: (s) => `${CALORIMETERS[s.calorimeter].label}, water equivalent ${CALORIMETERS[s.calorimeter].w} g` },
    { id: 'r-cup', label: 'Lid and stirrer', value: (s) => `lid ${s.lid}, ${s.stirrer}` },
    { id: 'r-corr', label: 'Water equivalent', value: (s) => (s.correct ? 'counted in q' : 'left out of q') },
    { id: 'r-room', label: 'Room', value: () => `${ROOM} °C` },
    {
      dissolution: { id: 'r-set', label: 'To mix', value: (s) => `${s.mass.toFixed(1)} g ${SALTS[s.solute].label} into ${s.volume} cm³ water` },
      neutralisation: { id: 'r-set', label: 'To mix', value: (s) => `${s.volume} cm³ each of ${s.molarity} M ${s.acid === 'hcl' ? 'HCl' : 'CH₃COOH'} and ${s.base === 'naoh' ? 'NaOH' : 'NH₄OH'}; alkali ${s.place === 'bath' ? 'in the bath' : 'on the bench'}` },
      mixing: { id: 'r-set', label: 'Acetone cylinder', value: (s) => `${s.stopper}, ${s.place === 'bath' ? 'in the bath' : 'on the bench'}; ${s.where === 'hood' ? 'fume cupboard' : 'open bench'}` },
    }[mode],
    ...(mode === 'mixing' ? [{ id: 'r-data', label: 'Bottle labels', value: () => 'acetone 0.784 g/cm³, 2.17 J/g K, 58.08 g/mol · chloroform 1.489 g/cm³, 0.957 J/g K, 119.38 g/mol' }] : []),
  ];
  return {
    code, title, subtitle, store, Scene,
    camera: { position: [0.1, 1.15, 3.2], fov: 40, target: [0.08, 0.5, 0], min: 1.2, max: 7 },
    glow: 'rgba(45,212,191,0.07)',
    status: (s) => stationStatus(s, (t) => {
      if (t.cup === 'mixed') return { key: 'read', tone: 'info', title: mode === 'dissolution' ? 'Dissolving' : 'Mixed', detail: 'Cover, stir, and read the temperature at its extreme.' };
      if (t.t0 === null) return { key: 'note', tone: 'info', title: 'Note the starting temperature', detail: `Of ${w.first}${w.second ? ` and of ${w.second}` : ''}.` };
      return { key: 'add', tone: 'info', title: w.add, detail: '' };
    }),
    controls: [
      ...own,
      seg('calorimeter', 'Calorimeter', [['polystyrene', 'Polystyrene'], ['vacuum', 'Vacuum flask'], ['glass', 'Glass beaker']], 'setCalorimeter'),
      seg('scale', 'Thermometer', [['t1', '1 °C'], ['t05', '0.5 °C'], ['t01', '0.1 °C']], 'setScale'),
      seg('lid', 'Lid', [['off', 'off'], ['on', 'on']], 'setLid'),
      seg('stir', 'Stirrer', [['still', 'still'], ['stirring', 'stirring']], 'setStir', (s) => s.stirrer),
      { id: 'go', type: 'actions', items: [{ id: 'note', label: 'Note the starting temperature', run: 'note', tone: 'primary' }, { id: 'add', label: w.add, run: 'add', tone: 'primary' }, { id: 'empty', label: 'Empty and dry the cup', run: 'newRun', tone: 'ghost' }] },
      seg('correct', 'Calorimeter’s water equivalent', [[true, 'allowed for'], [false, 'ignored']], 'setCorrect'),
      eyeControl('Your eye level with the mercury thread, or above or below it.'),
      speedControl(),
      recordControls('Record the temperature'),
    ],
    instruments: [
      { type: 'custom', id: 'therm', Component: lens('th', 'Thermometer in the calorimeter', 'therm-lens') },
      ...(w.second ? [{ type: 'custom', id: 'therm2', Component: lens('th2', `Thermometer in ${w.second}`, 'therm2-lens') }] : []),
      { type: 'readouts', items: readouts },
      { type: 'custom', id: 'results', Component: results(mode) },
      { type: 'plot', id: 'trace', title: 'The thermometer after adding', series: (s) => s.traceSeries, xLabel: 't / s', yLabel: '°C' },
      ...(mode === 'mixing' ? [{ type: 'plot', id: 'hx', title: 'ΔH of mixing against mole fraction', series: (s) => s.analysis.series, xLabel: 'x(acetone)', yLabel: 'kJ/mol' }] : []),
    ],
    table: stationTable([['n', 'No.'], ['system', 'System'], ['initialC', 'Start (°C)'], ['finalC', 'Final (°C)'], ['deltaC', 'ΔT (K)'], ['moles', 'n (mol)'], ['enthalpyKJ', 'ΔH (kJ/mol)']], `${code.toLowerCase()}.csv`, 'No runs recorded yet.'),
  };
}
