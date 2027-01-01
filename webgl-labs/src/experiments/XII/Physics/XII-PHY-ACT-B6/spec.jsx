import { makeResults } from '../../../../shared/station/results.jsx';
import { eyeControl, recordControls, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { ImageBench } from './three/ImageBench.jsx';
import { CandleView, CardPicture, RuleLens } from './lenses.jsx';
import { useLab } from './engine/useImage.js';
import { H0, ITEMS, claimText, itemOf, look, seen } from './engine/bench.js';

const f = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '—');
const seg = (id, label, options, set, extra = {}) => ({ id, type: 'segmented', label, get: (s) => s[id], set, options: options.map(([value, text]) => ({ value, label: text })), ...extra });
const nudges = (tag, action) => ({ id: `${tag}-nudge`, type: 'actions', items: [[-1, '− 1 cm'], [-0.1, '− 1 mm'], [0.1, '+ 1 mm'], [1, '+ 1 cm']].map(([d, label]) => ({ id: `${tag}${d}`, label, run: action, args: [d], tone: 'ghost' })) });
const h05 = (v) => (Math.round(v * 20) / 20).toFixed(2);
const claim = (key) => (s) => s.claim[key];

const Results = makeResults({
  lines: (a) => [
    ['f', `f = uv/(u + v), mean of ${a.real} picture${a.real === 1 ? '' : 's'}`, Number.isFinite(a.f) ? `${f(a.f, 2)} cm` : null],
    ['sd', 'Scatter', Number.isFinite(a.sd) && a.real > 1 ? `${f(a.sd, 2)} cm` : null],
    ['fm', 'f from the magnification and u alone', Number.isFinite(a.fm) ? `${f(a.fm, 2)} cm` : null],
    ['fx', 'f from where the curve crosses v = u (u = 2f)', Number.isFinite(a.fx) ? `${f(a.fx, 2)} cm` : null],
    ['m2', 'Magnification near u = 2f', Number.isFinite(a.mAt2f) ? f(a.mAt2f, 2) : null],
    ['ratio', 'Height ratio ÷ (v/u)', Number.isFinite(a.ratio) ? f(a.ratio, 3) : null],
    ['virt', 'Virtual images noted', a.virtual ? String(a.virtual) : null],
  ],
  truth: (s) => {
    const it = itemOf(s); const V = look(s);
    return [`${it.label}: its focal length is really ${it.def.f} cm.`, `The holders’ pointers are ${s.hidden.du > 0 ? 'long' : 'short'} by ${Math.abs(s.hidden.du).toFixed(2)} cm at the candle and ${Math.abs(s.hidden.dv).toFixed(2)} cm at the card: every u and v is off by that.`,
      `The flame is ${s.hidden.ho.toFixed(2)} cm tall (it flickers about that). With the candle ${V.u.toFixed(1)} cm away the sharpest picture is ${V.img.real ? `${V.img.real.v.toFixed(2)} cm from the ${s.element}, ${Math.abs(V.img.real.m).toFixed(2)} times the flame, ${V.nature.orient}` : V.img.virtual ? `virtual, ${Math.abs(V.img.virtual.m).toFixed(2)} times the flame, erect` : 'nowhere: there is no image at this distance'}.`];
  },
});

export const spec = {
  code: 'XII-PHY-ACT-B6', title: 'Image formation: lens and mirror', subtitle: 'real or virtual, erect or inverted, big or small',
  store: useLab, Scene: () => <ImageBench useStore={useLab} />,
  camera: { position: [0.62, 0.3, 1.6], fov: 36, target: [0.62, 0.08, 0], min: 0.5, max: 6 },
  glow: 'rgba(251,191,36,0.06)',
  status: (s) => stationStatus(s, (t) => {
    const V = look(t);
    if (t.candle !== 'lit') return { key: 'unlit', tone: 'info', title: 'Light the candle', detail: 'Keep paper, hair and sleeves well away from the flame. Put it out before taking the bench apart.' };
    if (t.room === 'lit') return { key: 'lit', tone: 'warn', title: 'Darken the room', detail: 'A candle’s picture is faint: in a lit room it is washed out and you cannot judge the focus.' };
    if (!V.img.real && V.img.virtual) return { key: 'virtual', tone: 'info', title: 'The card stays blank', detail: `The light leaves the ${t.element} still spreading. Look through it: the image is on the flame’s side (virtual). Read u, say what you see, and note it.` };
    if (!V.img.real) return { key: 'none', tone: 'warn', title: 'No picture anywhere', detail: 'The flame is about at the focus: the light leaves parallel and never comes together. Move the flame.' };
    if (V.onCard === false) return { key: 'off', tone: 'warn', title: 'The picture is off the card', detail: 'The flame, the lens and the card must be at one height. Read the three heights and bring them level.' };
    if (!seen(t, V)) return { key: 'glow', tone: 'info', title: 'Only a glow on the card', detail: 'Slide the card to where the picture comes together.' };
    return V.sigma - V.sharp > 0.05 ? { key: 'soft', tone: 'info', title: 'The picture is not sharp yet', detail: 'Slide the card slowly: stop where the edges of the flame are thinnest.' } : { key: 'sharp', tone: 'ok', title: 'The picture is sharp', detail: 'Read u, v, the flame and its picture. Say what the image is. Then record.' };
  }),
  controls: [
    seg('element', 'Element', [['lens', 'Convex lens'], ['mirror', 'Concave mirror']], 'setElement'),
    { ...seg('item', 'Lens in the holder', Object.entries(ITEMS.lens).map(([k, x]) => [k, `${x.mark} cm`]), 'setItem'), when: (s) => s.element === 'lens' },
    { ...seg('item-m', 'Mirror in the holder', Object.entries(ITEMS.mirror).map(([k, x]) => [k, `${x.mark} cm`]), 'setItem'), get: (s) => s.item, when: (s) => s.element === 'mirror' },
    { id: 'candle-act', type: 'actions', items: [{ id: 'light', label: 'Light the candle', run: 'light', tone: 'primary' }, { id: 'snuff', label: 'Snuff it', run: 'snuff', tone: 'ghost' }] },
    seg('air', 'Air in the room', [['still', 'still'], ['draught', 'a draught']], 'setAir'),
    seg('room', 'Room', [['lit', 'lit'], ['dark', 'dark']], 'setRoom'),
    { id: 'u', type: 'slider', min: 5, max: 75, step: 0.1, get: (s) => s.u, set: 'setU', label: (s) => `Candle ${s.u.toFixed(1)} cm from the ${s.element} (by the rule)` },
    nudges('u', 'nudgeU'),
    { id: 'v', type: 'slider', min: 4, max: 85, step: 0.1, get: (s) => s.v, set: 'setV', label: (s) => `Card ${s.v.toFixed(1)} cm from the ${s.element} (by the rule)` },
    nudges('v', 'nudgeV'),
    { id: 'lensH', type: 'slider', min: -2, max: 2, step: 0.05, get: (s) => s.lensH, set: 'setLensH', label: (s) => `Raise the ${s.element} ${s.lensH >= 0 ? '+' : '−'}${Math.abs(s.lensH).toFixed(2)} cm` },
    { id: 'screenH', type: 'slider', min: -2, max: 2, step: 0.05, get: (s) => s.screenH, set: 'setScreenH', label: (s) => `Raise the card ${s.screenH >= 0 ? '+' : '−'}${Math.abs(s.screenH).toFixed(2)} cm` },
    seg('ruler', 'Rule reads to', [[0.1, '1 mm'], [0.05, '0.5 mm']], 'setRuler'),
    seg('from', 'Distances taken from', [['centre', 'the holders’ marks'], ['edge', 'the holders’ edges']], 'setFrom'),
    seg('measure', 'Measure', [['u', 'u'], ['v', 'v'], ['ho', 'the flame'], ['hi', 'its picture']], 'setMeasure'),
    { id: 'curT', type: 'slider', min: 0, max: 1000, step: 1, get: (s) => s.curT, set: 'setCurT', label: () => 'Top cursor', when: (s) => s.measure === 'ho' || s.measure === 'hi' },
    { id: 'curB', type: 'slider', min: 0, max: 1000, step: 1, get: (s) => s.curB, set: 'setCurB', label: () => 'Bottom cursor', when: (s) => s.measure === 'ho' || s.measure === 'hi' },
    { ...seg('which', 'Read the ruler at the', [['T', 'top cursor'], ['B', 'bottom cursor']], 'setWhich'), when: (s) => s.measure === 'ho' || s.measure === 'hi' },
    eyeControl('Your eye, when you read the rule.'),
    { id: 'reading', type: 'actions', items: [{ id: 'read', label: 'Read it', run: 'readIt', tone: 'ghost' }, { id: 'read-both', label: 'Read both cursors', run: 'readBoth', tone: 'ghost' }] },
    { id: 'kind', type: 'segmented', label: 'The image is', get: claim('kind'), set: 'setKind', options: [{ value: 'real', label: 'real' }, { value: 'virtual', label: 'virtual' }] },
    { id: 'orient', type: 'segmented', label: 'It stands', get: claim('orient'), set: 'setOrient', options: [{ value: 'erect', label: 'erect' }, { value: 'inverted', label: 'inverted' }] },
    { id: 'size', type: 'segmented', label: 'It is', get: claim('size'), set: 'setSize', options: [{ value: 'enlarged', label: 'enlarged' }, { value: 'same size', label: 'same size' }, { value: 'diminished', label: 'diminished' }] },
    { id: 'virt', type: 'actions', items: [{ id: 'note-virtual', label: 'Note a virtual image', run: 'observeVirtual', tone: 'ghost' }] },
    recordControls('Record this picture'),
  ],
  instruments: [
    { type: 'custom', id: 'card', Component: (p) => <CardPicture {...p} /> },
    { type: 'custom', id: 'candle', Component: (p) => <CandleView {...p} /> },
    { type: 'custom', id: 'rule', Component: (p) => <RuleLens {...p} /> },
    { type: 'readouts', items: [
      { id: 'r-set', label: 'Set up', value: (s) => `${itemOf(s).label}; candle ${s.candle}; ${s.air === 'draught' ? 'a draught' : 'still air'}; ${s.room === 'dark' ? 'dark room' : 'room lit'}` },
      { id: 'r-heights', label: 'Heights above the bench: flame, centre, card (cm)', value: (s) => `${h05(H0)} · ${h05(H0 + s.hidden.ly + s.lensH)} · ${h05(H0 + s.hidden.sy + s.screenH)}` },
      { id: 'r-claim', label: 'What you have written for this picture', value: (s) => claimText(s.claim) },
      { id: 'r-reads', label: 'Read so far', value: (s) => `u ${s.reads.u ? s.reads.u.v : '—'} · v ${s.reads.v ? s.reads.v.v : '—'} · picture ${s.reads.iT ? s.reads.iT.v : '—'}/${s.reads.iB ? s.reads.iB.v : '—'} · flame ${s.reads.oT ? s.reads.oT.v : '—'}/${s.reads.oB ? s.reads.oB.v : '—'}` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'vu', title: 'Image distance against object distance', series: (s) => s.analysis.series, xLabel: 'u / cm', yLabel: 'v / cm' },
  ],
  table: stationTable([['n', 'No.'], ['u', 'u (cm)'], ['v', 'v (cm)'], ['ho', 'Flame (cm)'], ['hi', 'Picture (cm)'], ['m', 'm = hi/ho'], ['f', 'f (cm)'], ['claimed', 'The image']], 'xii-phy-act-b6.csv', 'Nothing recorded yet.'),
};
