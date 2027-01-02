import { makeResults } from '../../../../shared/station/results.jsx';
import { recordControls, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { DmmPanel } from '../../../../shared/dmm/DmmPanel.jsx';
import { JigBench } from '../../../../shared/dmm/JigBench.jsx';
import { dmmControls, dmmProbeActions } from '../../../../shared/dmm/bench.js';
import { fullName } from '../../../../shared/dmm/meter.js';
import { useLab } from './engine/useTester.js';
import { IDS, JUNCTIONS, LABEL, VERDICTS, describe, glowOf } from './engine/parts.js';

const seg = (id, label, options, get, set, extra = {}) => ({ id, type: 'segmented', label, get, set, options: options.map(([value, text, hint]) => ({ value, label: text, ...(hint ? { hint } : {}) })), ...extra });

const Results = makeResults({
  lines: (a) => [
    ['tested', 'Components tested', `${a.tested} of 6`],
    ['correct', 'Verdicts that follow from a fair test', `${a.correct} of ${a.n}`],
    ['oneway', 'One-way flow shown, on the diode range', `diode ${a.oneWayDiode ? 'yes' : 'not yet'} · LED ${a.oneWayLed ? 'yes' : 'not yet'}`],
    ['drops', 'Forward drops of the working parts you read', a.drops.length ? a.drops.map((d) => `${d.comp} ${d.v.toFixed(3)} V`).join(' · ') : null],
  ],
  truth: (s) => IDS.map((id) => { const p = s.hidden.parts[id]; return `${LABEL[id]}: ${p.name}, ${p.health === 'good' ? `working, ${p.model.vf1.toFixed(3)} V at 1 mA` : p.health === 'open' ? 'broken open inside' : `shorted through ${p.model.rShort.toFixed(1)} Ω`}.`; }).concat([`Your body across the legs: about ${(s.hidden.body / 1e6).toFixed(2)} MΩ.`]),
});

export const spec = {
  code: 'XII-PHY-ACT-B2', title: 'Diode and LED tester', subtitle: 'one-way flow · forward drop · open or short',
  store: useLab,
  Scene: () => <JigBench useStore={useLab} ids={IDS} visualOf={(s, id) => s.hidden.parts[id].visual} selected={(s) => s.comp} polarity={(s) => s.polarity} glow={glowOf} fingers={(s) => s.fingers} />,
  camera: { position: [-0.02, 0.5, 0.8], fov: 40, target: [-0.02, 0.03, 0.0], min: 0.4, max: 3 },
  glow: 'rgba(244,63,94,0.05)',
  status: (s) => stationStatus(s, (t) => {
    const sh = t.shown;
    if (t.fuse === 'blown') return { key: 'blown', tone: 'bad', title: 'The meter’s fuse is blown', detail: 'Fit a new fuse. Current ranges are for a circuit in line, never for a part on a jig.' };
    if (t.func === 'off') return { key: 'off', tone: 'info', title: 'The meter is off', detail: 'Set it to its diode-test range, clip it on a part, and read it both ways round.' };
    if (t.probes !== 'touching') return { key: 'apart', tone: 'info', title: `${fullName(t.func, t.range)}: not clipped on`, detail: 'The red clip goes to the anode for a forward test. Test a part both ways round.' };
    if (sh.live) return { key: 'live', tone: 'warn', title: 'Not a part', detail: 'The meter is reading something that is live.' };
    if (sh.overload) return { key: 'ol', tone: 'note', title: `OL ${t.polarity === 'forward' ? 'forward' : 'reversed'}`, detail: t.func === 'diode' ? 'No current flows this way at all: a junction blocking, or a break.' : 'OL on an ohms range says little about a junction: the meter drives only 0.45 V, below the knee of silicon and of an LED. The diode range drives 1 mA.' };
    return { key: 'reads', tone: 'ok', title: `${sh.text} ${sh.unit}`, detail: t.func === 'diode' ? 'A current flows and the display is the forward drop across the junction. Note it, then turn the part round.' : 'Note it, then turn the part round and read the other way.' };
  }),
  controls: [
    seg('comp', 'Component on the jig', IDS.map((id) => [id, LABEL[id]]), (s) => s.comp, 'setComp'),
    ...dmmControls(),
    seg('polarity', 'Red clip on the', [['forward', 'anode (forward)', 'red to the anode, black to the cathode'], ['reverse', 'cathode (reverse)', 'turned the other way round']], (s) => s.polarity, 'setPolarity'),
    seg('fingers', 'Legs held in the fingers', [[false, 'no'], [true, 'yes']], (s) => s.fingers, 'setFingers'),
    dmmProbeActions('Clip the meter on the part'),
    { id: 'note-acts', type: 'actions', items: [{ id: 'note', label: (s) => `Note the ${s.polarity} reading`, run: 'noteIt', tone: 'ghost' }] },
    seg('verdict', 'Your verdict', Object.entries(VERDICTS), (s) => s.claim.verdict, 'setVerdict'),
    seg('junction', 'Its forward drop suggests', [['unsaid', 'not said'], ...Object.entries(JUNCTIONS).map(([k, v]) => [k, v.replace(/^an? /, '')])], (s) => s.claim.junction, 'setJunction'),
    recordControls('Record this component'),
  ],
  instruments: [
    { type: 'custom', id: 'dmm-panel', Component: DmmPanel },
    { type: 'readouts', items: [
      { id: 'r-part', label: 'On the jig', value: (s) => `${LABEL[s.comp]} · red clip on the ${s.polarity === 'forward' ? 'anode' : 'cathode'} · fingers ${s.fingers ? 'on the legs' : 'clear'} · ${s.probes === 'touching' ? 'clipped on' : 'not clipped'}` },
      { id: 'r-noted', label: 'Noted so far', value: (s) => `forward ${describe(s.reads.forward)} · reverse ${describe(s.reads.reverse)}` },
      { id: 'r-claim', label: 'Your verdict', value: (s) => `${s.claim.verdict ? VERDICTS[s.claim.verdict] : '—'} · ${s.claim.junction === 'unsaid' ? 'material not said' : JUNCTIONS[s.claim.junction]}` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
  ],
  table: stationTable([['n', 'Trial'], ['compLabel', 'Component'], ['forward', 'Forward'], ['reverse', 'Reverse'], ['oneWay', 'One-way flow'], ['verdictLabel', 'Verdict'], ['junctionLabel', 'Junction']], 'xii-phy-act-b2.csv', 'Nothing recorded yet.'),
};
