import { makeResults } from '../../../../shared/station/results.jsx';
import { eyeControl, recordControls, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { SlitBench } from './three/SlitBench.jsx';
import { PatternScreen, RulerLens } from './lenses.jsx';
import { useLab } from './engine/useSlit.js';
import { ROOMS, RULERS, SLITS, SOURCES, fresnelNumber, frame, visibility } from './engine/slit.js';

const f = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '—');
const seg = (id, label, options, set, extra = {}) => ({ id, type: 'segmented', label, get: (s) => s[id], set, options: options.map(([value, text]) => ({ value, label: text })), ...extra });
const Results = makeResults({
  lines: (a) => [['lam', `λ = w a / 2D, mean of ${a.n} reading${a.n === 1 ? '' : 's'}`, Number.isFinite(a.lam) ? `${f(a.lam, 0)} nm` : null], ['sd', 'Scatter', Number.isFinite(a.sd) && a.n > 1 ? `${f(a.sd, 0)} nm` : null],
    ['slope', 'From the slope of w against D/a', Number.isFinite(a.lamSlope) ? `${f(a.lamSlope, 0)} nm` : null], ['wide', 'A narrower slit gave a wider pattern', a.narrower === null ? null : a.narrower ? 'yes' : 'no']],
  truth: (s) => { const fr = frame(s); return [`${SOURCES[s.source].label}: λ = ${(fr.lam * 1e9).toFixed(1)} nm.`, `This slit is really ${SLITS[s.slit].real} mm, marked ${SLITS[s.slit].nominal} mm; the slit plane is ${(s.hidden.dz * 100).toFixed(1)} cm from where the rail says, so D is not quite ${s.dist} m.`, `Here the first minima are ${(2 * fr.y1).toFixed(3)} mm apart; a²/λD = ${fresnelNumber(fr.a, fr.lam, fr.D).toFixed(3)}, so the far-field formula holds to a hair.`]; },
});

export const spec = {
  code: 'XII-PHY-ACT-B5', title: 'Single-slit diffraction', subtitle: 'w = 2λD / a', store: useLab, Scene: () => <SlitBench useStore={useLab} />,
  camera: { position: [-0.15, 0.5, 1.6], fov: 38, target: [0.5, 0.05, 0], min: 0.5, max: 5 },
  glow: 'rgba(244,63,94,0.06)',
  status: (s) => stationStatus(s, (t) => {
    if (visibility(t.source, t.room) < 1.3) return { key: 'dark', tone: 'warn', title: 'Darken the room', detail: 'The side fringes are below the stray light. Never look into the beam.' };
    if (t.reads.L && t.reads.R) return { key: 'both', tone: 'note', title: 'Both cursors are read', detail: 'Record the reading.' };
    return { key: 'cursors', tone: 'info', title: 'Put the cursors on the dark fringes either side of the central band', detail: 'Then read each against the ruler.' };
  }),
  controls: [
    seg('source', 'Source', Object.entries(SOURCES).map(([k, x]) => [k, x.label.split(' behind')[0].replace(' diode', '')]), 'setSource'),
    seg('slit', 'Slit marked', Object.entries(SLITS).map(([k, x]) => [k, `${x.nominal} mm`]), 'setSlit'),
    { id: 'dist', type: 'slider', min: 0.5, max: 3, step: 0.1, get: (s) => s.dist, set: 'setDist', label: (s) => `Screen ${s.dist.toFixed(1)} m along the rail` },
    seg('room', 'Room', Object.entries(ROOMS).map(([k, x]) => [k, x.label]), 'setRoom'),
    seg('ruler', 'Ruler reads to', RULERS.map((x) => [x, `${x} mm`]), 'setRuler'),
    { id: 'curL', type: 'slider', min: 0, max: 1000, step: 1, get: (s) => s.curL, set: 'setCurL', label: () => 'Left cursor' },
    { id: 'curR', type: 'slider', min: 0, max: 1000, step: 1, get: (s) => s.curR, set: 'setCurR', label: () => 'Right cursor' },
    seg('which', 'Read the ruler at the', [['L', 'left cursor'], ['R', 'right cursor']], 'setWhich'),
    eyeControl('Your eye, when you read the ruler.'),
    { id: 'reading', type: 'actions', items: [{ id: 'read', label: 'Read the ruler', run: 'readIt', tone: 'ghost' }] },
    recordControls('Record the width'),
  ],
  instruments: [
    { type: 'custom', id: 'screen', Component: (p) => <PatternScreen {...p} /> },
    { type: 'custom', id: 'ruler', Component: (p) => <RulerLens {...p} /> },
    { type: 'readouts', items: [
      { id: 'r-set', label: 'Set up', value: (s) => `${SOURCES[s.source].label}; slit ${SLITS[s.slit].nominal} mm; screen ${s.dist.toFixed(1)} m; ${ROOMS[s.room].label.toLowerCase()}` },
      { id: 'r-reads', label: 'Read so far', value: (s) => `left ${s.reads.L ? s.reads.L.v : '—'} · right ${s.reads.R ? s.reads.R.v : '—'} mm` },
      { id: 'r-ruler', label: 'Ruler', value: (s) => `reads to ${s.ruler} mm` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'wd', title: 'Width of the central band against D / a', series: (s) => s.analysis.series, xLabel: 'D/a (thousands)', yLabel: 'w / mm' },
  ],
  table: stationTable([['n', 'No.'], ['a', 'a (mm)'], ['D', 'D (m)'], ['L', 'Left (mm)'], ['R', 'Right (mm)'], ['w', 'w (mm)'], ['lam', 'λ (nm)']], 'xii-phy-act-b5.csv', 'Nothing recorded yet.'),
};
