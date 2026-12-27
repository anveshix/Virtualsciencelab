/** The interface for XI-PHY-A05, as data: the balance, its lever and case, the levelling feet, the weight box, the pointer's scale and the notebook. */
import { BALANCES, BODIES, WEIGHT, bubbleMm, edgeCondition, tiltOf } from '../../../../shared/beam/beam.js';
import { SPEEDS } from '../../../../shared/beam/createBeamBalance.js';
import { makeScaleWindow, makeLevelPanel, makeWeightBox, makeMarksPanel, makeBeamResults } from '../../../../shared/beam/BeamPanels.jsx';
import { CFG, useBeamBalance } from './engine/beambalance.js';
import { BeamBench } from './three/BeamBench.jsx';

const ScaleWindow = makeScaleWindow(useBeamBalance);
const LevelPanel = makeLevelPanel(useBeamBalance);
const WeightBox = makeWeightBox(useBeamBalance);
const MarksPanel = makeMarksPanel(useBeamBalance);
const BeamResults = makeBeamResults(useBeamBalance);

const sideText = (s, k) => {
  const p = s.pans[k];
  const parts = [p.body ? BODIES[p.body].short : null, ...p.weights.map((id) => WEIGHT[id].label), s.rider.mg > 0 && s.rider.side === k ? `rider ${s.rider.mg} mg` : null].filter(Boolean);
  return parts.length ? parts.join(' + ') : 'empty';
};
const SHORT = { standard: 'Standard', sensitive: 'Sensitive', offset: 'Zero error', unequal: 'Unequal arms' };

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: useBeamBalance,
  Scene: BeamBench,
  camera: CFG.camera,
  fog: [18, 40],
  glow: 'rgba(251,191,36,0.07)',

  status: (s) => {
    if (s.message && s.message.at === s.acts) return { key: s.message.key, tone: s.message.tone ?? 'warn', title: s.message.title, detail: s.message.detail };
    const tilt = Math.abs(tiltOf(s)) * 1000;
    if (tilt > 1.5) return { key: 'level', tone: 'info', title: 'The balance is not level', detail: `The bubble is ${Math.abs(bubbleMm(s)).toFixed(1)} mm off-centre. Turn the front feet until it sits between the lines: a tilted base shifts the zero and changes the sensitivity.` };
    if (s.arrest !== 'arrested' && s.doors === 'open') return { key: 'draught', tone: 'warn', title: 'The case is open', detail: 'Draughts from the room push the pointer about, and the turning points will wander. Close the doors before you release the beam.' };
    if (s.arrest === 'arrested') {
      return { key: 'arrested', tone: 'info', title: 'The beam is arrested', detail: 'Load the pans only now, with the beam held. Then raise the lever half-way to see which way the pointer wants to go, and all the way to let it swing.' };
    }
    if (s.arrest === 'half') return { key: 'half', tone: 'info', title: 'Half-released', detail: 'The pointer can move only a little: it goes to the side of the heavier pan. Use it to choose the next weight, and arrest the beam before changing the load.' };
    const n = s.marks.length;
    return n >= 5
      ? { key: 'five', tone: 'ok', title: 'Five turning points noted', detail: 'Record the resting point: R = ½ [mean of 1, 3, 5 + mean of 2, 4].' }
      : { key: 'swinging', tone: 'info', title: n ? `Turning points noted: ${n} of 5` : 'The beam is swinging', detail: 'Note the pointer at the end of each swing — three on one side and two on the other. Slow the time down to catch the end of a swing.' };
  },

  controls: [
    {
      id: 'balance', type: 'segmented', label: 'Balance', get: (s) => s.balance, set: 'setBalance',
      options: Object.values(BALANCES).map((b) => ({ value: b.id, label: SHORT[b.id], hint: b.label })),
      note: (s) => ({ standard: 'A physical balance, 200 g. Its pointer moves about 0.9 division for a milligram.', sensitive: 'A more sensitive balance: slower swings and a bigger deflection for a milligram.', offset: 'This one reads off zero with the pans empty. Find out by how much.', unequal: 'The arms are very slightly unequal. Weigh the same body in each pan and see.' })[s.balance],
    },
    {
      id: 'arrest', type: 'segmented', label: 'Beam lever', get: (s) => s.arrest, set: 'setArrest',
      options: [{ value: 'arrested', label: 'Arrested', hint: 'Beam and pans held clear of the knife edges' }, { value: 'half', label: 'Half-released', hint: 'The beam can move only a little' }, { value: 'free', label: 'Released', hint: 'The beam swings freely' }],
      note: (s) => (s.arrest === 'arrested' ? 'Change the load only in this position.' : s.arrest === 'half' ? 'The pointer is held within a division or two: it goes to the heavier side.' : 'Free: the pointer swings about its resting point.'),
    },
    { id: 'doors', type: 'segmented', label: 'Case doors', get: (s) => s.doors, set: 'setDoors', options: [{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }], note: (s) => (s.doors === 'open' ? 'Draughts and your breath disturb the beam.' : 'Closed: the air in the case is still.') },
    { id: 'level', type: 'custom', Component: LevelPanel },
    { id: 'foot-l', type: 'slider', min: -3, max: 3, step: 0.05, get: (s) => s.feet.L, set: 'setFootL', label: (s) => `Left foot — ${s.feet.L.toFixed(2)} mm`, accent: 'bg-gradient-to-r from-slate-700 to-slate-400' },
    { id: 'foot-r', type: 'slider', min: -3, max: 3, step: 0.05, get: (s) => s.feet.R, set: 'setFootR', label: (s) => `Right foot — ${s.feet.R.toFixed(2)} mm`, accent: 'bg-gradient-to-r from-slate-700 to-slate-400' },
    {
      id: 'body', type: 'group', label: 'The body',
      children: [
        { id: 'body-which', type: 'segmented', label: 'Body', get: (s) => s.bodyId, set: 'setBody', options: Object.values(BODIES).map((b) => ({ value: b.id, label: b.short, hint: b.label })), note: (s) => BODIES[s.bodyId].label },
        {
          id: 'body-actions', type: 'actions', items: [
            { id: 'body-left', label: 'Put it on the left pan', run: 'placeBody', args: ['L'], tone: 'primary' },
            { id: 'body-right', label: 'Put it on the right pan', run: 'placeBody', args: ['R'], tone: 'primary' },
            { id: 'body-off', label: 'Take it off', run: 'placeBody', args: [null], tone: 'ghost' },
            { id: 'swap', label: 'Interchange the pans', run: 'interchange', tone: 'warn', title: 'Body and weights change sides, for the double weighing' },
          ],
        },
      ],
    },
    { id: 'weight-box', type: 'custom', Component: WeightBox },
    { id: 'side', type: 'segmented', label: 'New weights, and the rider, go on the', get: (s) => s.weightSide, set: 'setSide', options: [{ value: 'L', label: 'left' }, { value: 'R', label: 'right' }] },
    {
      id: 'rider', type: 'slider', min: 0, max: 10, step: 0.5, get: (s) => s.rider.mg, set: 'setRider', accent: 'bg-gradient-to-r from-slate-700 to-amber-400',
      label: (s) => `Rider on the ${s.rider.side === 'L' ? 'left' : 'right'} arm — ${s.rider.mg.toFixed(1)} mg`,
      note: () => 'A 10 mg wire on the graduated arm: at the end of the arm it counts for the whole 10 mg, halfway for 5. It is how the last milligrams are added without a weight.',
    },
    { id: 'grip', type: 'segmented', label: 'You handle things with', get: (s) => s.grip, set: 'setGrip', options: [{ value: 'forceps', label: 'forceps' }, { value: 'fingers', label: 'fingers' }], note: (s) => (s.grip === 'forceps' ? 'Weights and bodies are lifted with forceps or a clean cloth.' : 'Fingers leave moisture on a weight and warm a body: both change what the balance reads.') },
    { id: 'eye', type: 'segmented', label: 'Your eye is', get: (s) => s.eye, set: 'setEye', options: [{ value: 'left', label: 'to the left' }, { value: 'centre', label: 'straight on' }, { value: 'right', label: 'to the right' }], note: () => 'Look from the side and the pointer seems to slide over the scale: parallax.' },
    { id: 'speed', type: 'segmented', label: 'Bench time', get: (s) => s.speed, set: 'setSpeed', options: SPEEDS.map((v) => ({ value: v, label: v === 0 ? 'paused' : `×${v}` })), note: (s) => (s.speed === 0 ? 'Time is stopped.' : `Time runs ${s.speed} times faster than the clock on the wall: slow it to catch the end of a swing.`), observable: false },
    {
      id: 'swing-actions', type: 'actions', items: [
        { id: 'swing', label: 'Gentle push on a pan', run: 'swing', tone: 'ghost', title: 'Sets a beam that has hardly moved swinging, about three divisions each way' },
        { id: 'note-point', label: 'Note the pointer', run: 'notePoint', tone: 'primary', title: 'Read the pointer now: do it at the end of a swing' },
        { id: 'clear-marks', label: 'Clear noted points', run: 'clearMarks', tone: 'ghost' },
        { id: 'record-series', label: 'Record resting point', run: 'recordSeries', tone: 'good', title: 'Five turning points make one resting point' },
      ],
    },
    {
      id: 'record-actions', type: 'actions', items: [
        { id: 'reveal', label: 'Show the true values', run: 'reveal', tone: 'ghost', title: 'After three resting points' },
        { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost' },
      ],
    },
  ],

  instruments: [
    { id: 'scale', type: 'custom', Component: ScaleWindow },
    { id: 'marks', type: 'custom', Component: MarksPanel },
    {
      id: 'hands', type: 'readouts',
      items: [
        { id: 'balance-name', label: 'Balance', value: (s) => BALANCES[s.balance].label },
        { id: 'body-name', label: 'Body', value: (s) => BODIES[s.bodyId].label },
        { id: 'left-pan', label: 'Left pan', value: (s) => sideText(s, 'L') },
        { id: 'right-pan', label: 'Right pan', value: (s) => sideText(s, 'R') },
        { id: 'zero', label: 'Zero R₀ (pans empty)', value: (s) => (s.analysis.R0 === null ? 'not found yet' : `${s.analysis.R0.toFixed(2)} div`), hint: 'The resting point with nothing on either pan' },
        { id: 'case', label: 'Case', value: (s) => (s.doors === 'open' ? 'open — draughts' : 'closed — still air') },
        { id: 'handling', label: 'Handling', value: (s) => (s.grip === 'forceps' ? 'forceps' : 'fingers') },
        { id: 'viewing', label: 'Your eye', value: (s) => ({ left: 'left of the line of sight — the pointer seems shifted', centre: 'straight on', right: 'right of the line of sight — the pointer seems shifted' })[s.eye], hint: 'Parallax: the pointer and the scale are not in one plane' },
        { id: 'edges', label: 'Knife edges', value: (s) => (s.revealed ? edgeCondition(s.wearMg) : 'not visible without taking the case apart'), hint: 'A knock never heals' },
      ],
    },
    { id: 'results', type: 'custom', Component: BeamResults },
    { id: 'trace', type: 'plot', title: 'The pointer against time', series: (s) => s.traceSeries, xLabel: 't / s', yLabel: 'pointer / div', yDomain: [-12, 12], height: 150 },
    { id: 'graph', type: 'plot', title: 'Mass found, by trial', series: (s) => s.analysis.series, xLabel: 'trial', yLabel: 'mass / g', height: 130 },
  ],

  table: {
    columns: [['trial', '#'], ['left', 'Left pan'], ['right', 'Right pan'], ['tp1', 'T.P. 1'], ['tp2', 'T.P. 2'], ['tp3', 'T.P. 3'], ['tp4', 'T.P. 4'], ['tp5', 'T.P. 5'], ['R', 'R / div'], ['note', 'Notes']],
    csv: 'XI-PHY-A05-beam-balance.csv',
    empty: 'Level the balance and close the case; with the pans empty note five turning points to find the zero; then put the body on a pan, weights on the other, and note five turning points for each weighing.',
  },
};

export default spec;
