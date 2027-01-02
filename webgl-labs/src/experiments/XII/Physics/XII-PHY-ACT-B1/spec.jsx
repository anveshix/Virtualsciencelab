import { makeResults } from '../../../../shared/station/results.jsx';
import { recordControls, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { DmmPanel } from '../../../../shared/dmm/DmmPanel.jsx';
import { JigBench } from '../../../../shared/dmm/JigBench.jsx';
import { dmmControls, dmmProbeActions } from '../../../../shared/dmm/bench.js';
import { fullName } from '../../../../shared/dmm/meter.js';
import { SpecimenLens } from './lenses.jsx';
import { useLab } from './engine/useComponents.js';
import { KINDS, KIND_SHORT, LABEL, SLOTS, describe, glowOf } from './engine/specimens.js';

const seg = (id, label, options, get, set, extra = {}) => ({ id, type: 'segmented', label, get, set, options: options.map(([value, text, hint]) => ({ value, label: text, ...(hint ? { hint } : {}) })), ...extra });
const hist = (t, func) => t.slice(-7).map((v) => (v === Infinity ? 'OL' : func === 'diode' ? `${v.toPrecision(3)} V` : v >= 1e6 ? `${(v / 1e6).toPrecision(3)} MΩ` : v >= 1e3 ? `${(v / 1e3).toPrecision(3)} kΩ` : `${v.toPrecision(3)} Ω`)).join(' → ');

const Results = makeResults({
  lines: (a) => [
    ['identified', 'Specimens identified', `${a.n} (${a.correct} right)`],
    ['kinds', 'Kinds found, and named correctly', `${a.kinds} of 4${a.found.length ? ` — ${a.found.map((k) => KIND_SHORT[k]).join(', ')}` : ''}`],
  ],
  truth: (s) => SLOTS.map((id) => { const p = s.hidden.specs[id]; const m = p.model; const d = p.kind === 'resistor' ? `${(m.R / 1000).toFixed(2)} kΩ` : p.kind === 'capacitor' ? `${(m.C * 1e6).toFixed(1)} µF` : `${m.vf1.toFixed(2)} V at 1 mA`; return `${LABEL[id]}: ${KINDS[p.kind]}, ${d}.`; }).concat([`Your body across the legs: about ${(s.hidden.body / 1e6).toFixed(2)} MΩ.`]),
});

export const spec = {
  code: 'XII-PHY-ACT-B1', title: 'Identify the components', subtitle: 'resistor · diode · LED · capacitor',
  store: useLab,
  Scene: () => <JigBench useStore={useLab} ids={SLOTS} visualOf={(s, id) => s.hidden.specs[id].visual} selected={(s) => s.spec} polarity={(s) => s.polarity} glow={glowOf} fingers={(s) => s.fingers} />,
  camera: { position: [-0.02, 0.5, 0.8], fov: 40, target: [-0.02, 0.03, 0.0], min: 0.4, max: 3 },
  glow: 'rgba(167,139,250,0.05)',
  status: (s) => stationStatus(s, (t) => {
    const sh = t.shown;
    if (t.func === 'off') return { key: 'off', tone: 'info', title: 'The meter is off', detail: 'Look at the specimen, set the meter, clip it on and read it both ways round. Appearance alone will mislead you.' };
    if (t.probes !== 'touching') return { key: 'apart', tone: 'info', title: `${fullName(t.func, t.range)}: not clipped on`, detail: 'Clip the meter on, then watch the display for a few seconds before you note anything: a reading that moves is evidence.' };
    if (sh.overload) return { key: 'ol', tone: 'note', title: `OL (${t.polarity === 'forward' ? 'way 1' : 'way 2'})`, detail: 'Nothing conducts enough to read on this range. An open part, a junction held off by a low test voltage, a capacitor that has finished charging: OL alone does not say which.' };
    return { key: 'reads', tone: 'ok', title: `${sh.text} ${sh.unit}`, detail: 'Does it stay put, or climb? Note it, turn the part round, and read the other way.' };
  }),
  controls: [
    seg('spec', 'Specimen on the jig (S1 to S8)', SLOTS.map((id, k) => [id, String(k + 1)]), (s) => s.spec, 'setSpec'),
    ...dmmControls(),
    seg('polarity', 'Clipped', [['forward', 'way 1', 'marked end to the black clip'], ['reverse', 'way 2 · turned round', 'marked end to the red clip']], (s) => s.polarity, 'setPolarity'),
    seg('fingers', 'Legs held in the fingers', [[false, 'no'], [true, 'yes']], (s) => s.fingers, 'setFingers'),
    dmmProbeActions('Clip the meter on the part'),
    { id: 'note-acts', type: 'actions', items: [{ id: 'note', label: (s) => `Note the ${s.polarity === 'forward' ? 'way 1' : 'way 2'} reading`, run: 'noteIt', tone: 'ghost' }, { id: 'discharge', label: 'Short its legs (discharge)', run: 'discharge', tone: 'ghost', title: 'A capacitor keeps the charge it was given' }] },
    seg('identification', 'You say it is', Object.entries(KIND_SHORT).map(([k, v]) => [k, v]), (s) => s.claim, 'setIdentification'),
    recordControls('Record this identification'),
  ],
  instruments: [
    { type: 'custom', id: 'specimen', Component: SpecimenLens },
    { type: 'custom', id: 'dmm-panel', Component: DmmPanel },
    { type: 'readouts', items: [
      { id: 'r-jig', label: 'On the jig', value: (s) => `${LABEL[s.spec]} · ${s.polarity === 'forward' ? 'way 1' : 'way 2, turned round'} · fingers ${s.fingers ? 'on the legs' : 'clear'} · ${s.probes === 'touching' ? 'clipped on' : 'not clipped'}` },
      { id: 'r-history', label: 'The display since the clips went on', value: (s) => (s.probes === 'touching' ? (s.trace.length ? hist(s.trace, s.func) : 'waiting for the first reading') : '—') },
      { id: 'r-noted', label: 'Noted so far', value: (s) => `way 1 ${describe(s.reads.forward)} · way 2 ${describe(s.reads.reverse)}` },
      { id: 'r-claim', label: 'You say', value: (s) => (s.claim ? KINDS[s.claim] : '—') },
    ] },
    { type: 'custom', id: 'results', Component: Results },
  ],
  table: stationTable([['n', 'Trial'], ['specLabel', 'Specimen'], ['way1', 'Reading, way 1'], ['way2', 'Reading, way 2'], ['kick', 'Reading climbed'], ['idLabel', 'Identified as']], 'xii-phy-act-b1.csv', 'Nothing recorded yet.'),
};
