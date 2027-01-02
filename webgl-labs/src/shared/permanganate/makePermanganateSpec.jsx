/**
 * makePermanganateSpec — the interface of every KMnO₄ bench, as data. SpecHUD renders it and the generic render check
 * sweeps every control in it. Getters are total: SpecHUD reads a control's value and label even while it is hidden.
 */
import { ACIDS, tingeName, HOLD_S } from './permanganate.js';
import { makePermanganatePanels } from './PermanganatePanels.jsx';

const mL = (v) => `${v.toFixed(2)} mL`;
const nudge = (id, label, dv) => ({ id, label, run: 'nudgeEntry', args: [dv], tone: 'ghost' });

export function makePermanganateSpec(cfg, useStore, eng, Scene) {
  const { remaining, locked, agitation, statusOf } = eng;
  const { BuretteWindow } = makePermanganatePanels(useStore);
  const res = (s) => s.analysis;
  const acidOptions = Object.values(ACIDS).map((a) => ({ value: a.id, label: a.short === 'none' ? 'No acid' : a.short, hint: a.label }));

  return {
    code: cfg.code,
    title: cfg.title,
    subtitle: cfg.subtitle,
    store: useStore,
    Scene,
    camera: { position: [1.7, 2.0, 6.4], fov: 36, target: [0, 1.85, 0], min: 1.6, max: 10 },
    fog: [9, 24],
    glow: 'rgba(192,38,211,0.07)',

    status: statusOf,

    controls: [
      {
        id: 'standard', type: 'slider', min: cfg.standard.min, max: (s) => eng.maxStandard(s), step: 0.01, disabled: locked,
        label: (s) => `Standard ${cfg.flask.short} — ${s.standardN.toFixed(2)} N`, get: (s) => s.standardN, set: 'setStandardN',
        note: (s) => (locked(s) ? 'Fixed once titrating: press “Fresh flask” to change it.' : cfg.standard.note),
        accent: 'bg-gradient-to-r from-slate-700 to-sky-500',
      },
      {
        id: 'analyte', type: 'slider', min: cfg.analyteMl.min, max: cfg.analyteMl.max, step: 1, disabled: locked,
        label: (s) => `${cfg.flask.short} pipetted into the flask — ${s.analyteMl} mL`, get: (s) => s.analyteMl, set: 'setAnalyteMl',
        note: () => cfg.analyteMl.note,
        accent: 'bg-gradient-to-r from-slate-700 to-sky-600',
      },
      { id: 'acid', type: 'select', label: 'Acid added to the flask', get: (s) => s.acid, set: 'setAcid', options: acidOptions, disabled: locked, note: () => cfg.acidNote },
      {
        id: 'acid-ml', type: 'slider', min: 0, max: 30, step: 1, when: (s) => s.acid !== 'none', disabled: locked,
        label: (s) => `${ACIDS[s.acid].short} — ${s.acidMl} mL`, get: (s) => s.acidMl, set: 'setAcidMl',
        note: () => 'A test-tube full is about 20 mL. Permanganate needs eight H⁺ for every MnO₄⁻.',
        accent: 'bg-gradient-to-r from-slate-700 to-amber-500',
      },
      {
        id: 'heater', type: 'segmented', label: 'Hot plate', get: (s) => s.heater, set: 'setHeater',
        options: [{ value: 'off', label: 'Off' }, { value: 'on', label: 'On', hint: 'About 110 W reaches the flask; the thermometer shows what it does' }],
        note: () => cfg.heatNote,
      },
      {
        id: 'stirrer', type: 'segmented', label: 'Stirrer', get: (s) => s.stirrer, set: 'setStirrer',
        options: [{ value: 'off', label: 'Off — swirl by hand' }, { value: 'on', label: 'On', hint: 'Fresh titrant is blended in within a second or so' }],
      },
      {
        id: 'flow', type: 'slider', min: 0.05, max: 1.5, step: 0.05, observable: false,
        label: (s) => `Stopcock flow — ${s.flow.toFixed(2)} mL/s`, get: (s) => s.flow, set: 'setFlow',
        note: () => '0.05 mL/s is a drop a second. A stream cannot be stopped in the middle of a drop.',
      },
      { id: 'additions', type: 'actions', items: [
        { id: 'add-drop', label: '+ 1 drop', run: 'addDrop', tone: 'primary', title: '0.05 mL: twenty to the mL', disabled: (s) => remaining(s) <= 0 },
        { id: 'add-half', label: '+ 0.5 mL', run: 'addMl', args: [0.5], tone: 'primary', disabled: (s) => remaining(s) <= 0 },
        { id: 'add-1', label: '+ 1 mL', run: 'addMl', args: [1], tone: 'primary', disabled: (s) => remaining(s) <= 0 },
        { id: 'add-5', label: '+ 5 mL', run: 'addMl', args: [5], tone: 'ghost', disabled: (s) => remaining(s) <= 0 },
      ] },
      { id: 'hands', type: 'actions', items: [
        { id: 'stopcock', label: (s) => (s.stopcock === 'open' ? 'Close stopcock' : 'Open stopcock'), run: 'toggleStopcock', tone: 'warn' },
        { id: 'swirl', label: 'Swirl the flask', run: 'swirl', tone: 'good', title: 'Three seconds of swirling blends the fresh titrant into the whole flask' },
        { id: 'clear-tip', label: 'Clear the tip', run: 'clearTip', tone: 'ghost', title: 'Run a little titrant to waste so the jet below the stopcock is full of liquid, not air' },
        { id: 'refill', label: 'Refill burette', run: 'refill', tone: 'ghost' },
        { id: 'fresh-flask', label: 'Fresh flask', run: 'freshFlask', tone: 'ghost', title: 'A new pipetted portion in a clean flask at room temperature, the burette exactly as it was' },
      ] },
      {
        id: 'clock', type: 'segmented', label: 'Clock', observable: false, get: (s) => String(s.timeScale), set: 'setTimeScaleStr',
        options: [{ value: '1', label: '×1' }, { value: '2', label: '×2' }, { value: '4', label: '×4' }],
      },
      {
        id: 'eye', type: 'segmented', label: 'Your eye, reading the burette', get: (s) => s.eye, set: 'setEye',
        options: [{ value: 'above', label: 'Above' }, { value: 'level', label: 'Level' }, { value: 'below', label: 'Below' }],
        note: () => 'Parallax: the scale is on the front of the tube and the rim is in the middle of it.',
      },
      {
        id: 'entry', type: 'slider', min: 0, max: 50, step: 0.05,
        label: (s) => `Your reading — ${s.entry.toFixed(2)} mL`, get: (s) => s.entry, set: 'setEntry',
        note: () => 'What you read from the lens above, to half a division.',
        accent: 'bg-gradient-to-r from-slate-700 to-violet-500',
      },
      { id: 'entry-nudges', type: 'actions', items: [
        nudge('entry-m1', '− 1', -1), nudge('entry-m01', '− 0.1', -0.1), nudge('entry-m005', '− 0.05', -0.05),
        nudge('entry-p005', '+ 0.05', 0.05), nudge('entry-p01', '+ 0.1', 0.1), nudge('entry-p1', '+ 1', 1),
      ] },
      { id: 'notebook', type: 'actions', items: [
        { id: 'note-initial', label: 'Note initial reading', run: 'noteInitial', tone: 'good', title: 'Before the first drop' },
        { id: 'note-final', label: 'Note final reading', run: 'noteFinal', tone: 'good', title: 'At the end point' },
        { id: 'reveal', label: 'Open the bottle', run: 'reveal', tone: 'warn', title: 'After three titrations, two of them concordant: what the bottle really holds' },
        { id: 'clear-rows', label: 'Clear notebook', run: 'clearRows', tone: 'ghost' },
        { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost' },
      ] },
    ],

    instruments: [
      { id: 'burette-window', type: 'custom', Component: BuretteWindow },
      {
        id: 'entry-read', type: 'hero', label: 'Your reading', unit: 'mL', value: (s) => s.entry.toFixed(2),
        sub: (s) => (s.initialEntry === null ? 'no initial reading noted for this flask' : `initial reading noted: ${mL(s.initialEntry)}`),
      },
      {
        id: 'temp', type: 'hero', label: 'Thermometer in the flask', unit: '°C', value: (s) => String(Math.round(s.tempC)),
        sub: (s) => `${s.heater === 'on' ? 'hot plate on' : 'hot plate off'} · ${eng.red.needsHeat ? 'needs 60–70 °C' : 'room temperature will do'}`,
      },
      {
        id: 'flask-colour', type: 'swatch', label: 'The flask', hex: (s) => s.world.colour.hex,
        sub: (s) => `${tingeName(s.world.dE)}${s.world.plume ? ' · a cloud of fresh titrant under the tip — swirl' : ''}`,
      },
      {
        id: 'bench', type: 'readouts',
        items: [
          { id: 'since', label: 'Since the last drop', value: (s) => `${Math.floor(s.elapsed - s.lastAdd)} s`, hint: `A pink that lasts ${HOLD_S} s is the end point` },
          { id: 'plate', label: 'Hot plate', value: (s) => (s.heater === 'on' ? 'on' : 'off') },
          { id: 'mixing', label: 'Mixing', value: (s) => ({ none: 'standing', swirl: 'swirling', stir: 'stirrer on' }[agitation(s)]) },
          { id: 'in-flask', label: 'In the flask', value: (s) => mL(eng.volume(s)) },
          { id: 'run-in', label: 'Permanganate run in', value: (s) => `${mL(s.liquid)} (the burette moved ${mL(s.delivered - s.d0)})`, hint: 'These agree unless there was air in the tip' },
        ],
      },
      {
        id: 'setup', type: 'readouts',
        items: [
          { id: 'in-burette', label: 'In the burette', value: () => `${cfg.titrant.label}, about ${cfg.titrant.nominal} — to be standardised` },
          { id: 'in-flask-setup', label: 'Pipetted into the flask', value: (s) => `${s.analyteMl} mL ${cfg.flask.short}, ${s.standardN.toFixed(2)} N (standard)` },
          { id: 'acid-used', label: 'Acid', value: (s) => (s.acid === 'none' ? 'none' : `${s.acidMl} mL ${ACIDS[s.acid].label.toLowerCase()}`) },
        ],
      },
      { id: 'titres', type: 'plot', title: 'Titre against trial', series: (s) => res(s).series, xLabel: 'trial', yLabel: 'KMnO₄ used / mL' },
      {
        id: 'result', type: 'readouts',
        items: [
          { id: 'concordant', label: 'Concordant titres', value: (s) => (res(s).good ? res(s).titres.map((t) => t.toFixed(2)).join(', ') : '—'), hint: 'Within 0.2 mL of each other' },
          { id: 'mean-titre', label: 'Mean titre', value: (s) => (res(s).meanTitre === null ? '—' : mL(res(s).meanTitre)) },
          { id: 'normality', label: 'Normality of KMnO₄', value: (s) => (res(s).N === null ? '—' : `${res(s).N.toFixed(4)} N`), hint: cfg.resultHint },
          { id: 'molarity', label: 'Molarity of KMnO₄ (n = 5)', value: (s) => (res(s).M === null ? '—' : `${res(s).M.toFixed(5)} M`) },
          { id: 'true-N', label: 'What the bottle really holds', value: (s) => (res(s).actual ? `${res(s).actual.N.toFixed(4)} N (${res(s).actual.errPct === null ? '—' : `${res(s).actual.errPct >= 0 ? '+' : ''}${res(s).actual.errPct.toFixed(1)} %`})` : 'hidden until you open the bottle') },
        ],
      },
    ],

    table: {
      columns: [['flask', 'Flask'], ['trial', 'Trial'], ['initial', 'Initial / mL'], ['final', 'Final / mL'], ['used', 'KMnO₄ used / mL'], ['colour', 'End colour'], ['conditions', 'Conditions'], ['note', 'Notes']],
      csv: `${cfg.code}-permanganate.csv`,
      clear: 'clearRows',
      empty: cfg.tableEmpty,
    },
  };
}
