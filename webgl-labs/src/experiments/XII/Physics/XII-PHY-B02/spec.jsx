/** The interface for XII-PHY-B02, as data: the mirror, the mask on the lens, the four uprights and their marks, the needle, the notebook. */
import { MIRRORS, STOPS } from '../../../../shared/lensbench/createAuxLensBench.js';
import { touching } from '../../../../shared/lensbench/auxlens.js';
import { makeAuxScales, makeAuxViews } from '../../../../shared/lensbench/LensBenchPanels.jsx';
import { makeOpticsResults } from '../../../../shared/optics/OpticsPanels.jsx';
import { CFG, useConvexMirror } from './engine/convexmirror.js';
import { ConvexBench } from './three/ConvexBench.jsx';

const Scales = makeAuxScales(useConvexMirror);
const Views = makeAuxViews(useConvexMirror);
const Results = makeOpticsResults(useConvexMirror);

const sgn = (x) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(2)}`;
const nudges = (which, tag) => ({
  id: `${tag}-nudge`, type: 'actions', items: [
    { id: `${tag}-m1cm`, label: '− 1 cm', run: 'nudge', args: [which, -1], tone: 'ghost' }, { id: `${tag}-m1mm`, label: '− 1 mm', run: 'nudge', args: [which, -0.1], tone: 'ghost' },
    { id: `${tag}-p1mm`, label: '+ 1 mm', run: 'nudge', args: [which, 0.1], tone: 'ghost' }, { id: `${tag}-p1cm`, label: '+ 1 cm', run: 'nudge', args: [which, 1], tone: 'ghost' },
  ],
});

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: useConvexMirror,
  Scene: ConvexBench,
  camera: CFG.camera,
  fog: [20, 44],
  glow: 'rgba(167,139,250,0.06)',

  status: (s) => {
    if (s.message && s.message.at === s.acts) return { key: s.message.key, tone: s.message.tone ?? 'warn', title: s.message.title, detail: s.message.detail };
    const { lv, rv, pin1, pin2 } = s.vw;
    if (s.needle) return { key: 'needle', tone: 'info', title: 'The knitting needle is in place', detail: 'Read the two marks it joins and note them. The gap between the marks will not be exactly the needle’s 20.0 cm: what is missing is the two uprights’ index errors together.' };
    const level = (p) => (Math.abs(p.dy) > 0.5 ? { key: 'level', tone: 'info', title: `The image is ${Math.abs(p.dy).toFixed(1)} cm ${p.dy > 0 ? 'above' : 'below'} the pin`, detail: 'The lens, the mirror and the pins must be at one height, on the axis through the tip of the pin O. Set the heights, watching the tips come level.' } : null);
    if (!s.mirrorOn) {
      if (!lv.real) return { key: 'no-image', tone: 'warn', title: 'The lens makes no real image of the pin O', detail: 'The pin is inside the focal length of the lens, so the light leaves it spreading. Move the pin O farther from the lens.' };
      if (!pin1.seen[0]) return { key: 'pin-lost', tone: 'warn', title: 'The image is lost from the eye’s place', detail: 'The beam is narrower than the eye can follow: the farther the image, the narrower it is at your eye, and the smaller the mask the narrower it is. Open the mask on the lens, or bring the pin O nearer the lens so that the image forms nearer.' };
      return level(pin1) ?? (touching(pin1)
        ? { key: 'pin-on', tone: 'ok', title: 'The pin I is at the lens’s image of the pin O', detail: 'Leave the pin where it is. Now put the mirror on the bench between the lens and the pin I.' }
        : { key: 'pin-off', tone: 'info', title: 'The pin I seems to move against the image', detail: 'Change sides: if the pin slides one way against the image, it is nearer or farther than the image. Move it until it stays put on both sides.' });
    }
    if (!rv || rv.none) return { key: 'no-return', tone: 'warn', title: 'No light comes back', detail: 'The beam does not reach the mirror, or the mirror throws it where the lens does not catch it. Check the heights, and keep the mirror between the lens and the image.' };
    if (!rv.real) return { key: 'return-spread', tone: 'warn', title: 'The light comes back spreading, to no point', detail: 'Wherever the mirror is, the light it throws back is not coming to a focus beside the pin O. Move the mirror along the bench and watch the picture.' };
    if (!pin2.seen[0]) return { key: 'return-lost', tone: 'warn', title: 'The image is lost from the eye’s place', detail: 'Your eye is outside the returned beam, which is narrow when the mask on the lens is small or the image is far from the pin. Open the mask, or bring the mirror nearer its place.' };
    return level(pin2) ?? (touching(pin2)
      ? { key: 'return-on', tone: 'ok', title: 'The image of the pin O has come back on the pin O', detail: 'The light is striking the mirror along its radii: the image I is at its centre of curvature. Record the marks, then do it again for a different distance of the pin O.' }
      : { key: 'return-off', tone: 'info', title: 'The image has not come back on the pin O', detail: 'Change sides: if the pin slides against its image, the image is not at the pin. Move the mirror along the bench to bring it there. If the mirror reaches the lens and the image is still not back, the pin O is too far from the lens: bring it nearer, so that the lens’s image forms farther away.' });
  },

  controls: [
    { id: 'mirror', type: 'segmented', label: 'Convex mirror', get: (s) => s.mirrorId, set: 'setMirror', options: Object.values(MIRRORS).map((m) => ({ value: m.id, label: m.id, hint: m.label })), note: () => 'Its radius of curvature is the thing to find; the three are not alike.' },
    {
      id: 'stop', type: 'segmented', label: 'Cardboard mask on the lens', get: (s) => s.stop, set: 'setStop',
      options: Object.values(STOPS).map((a) => ({ value: a.id, label: a.label.split(' ')[0] + ' cm', hint: a.label })),
      note: (s) => ({ small: 'A 2 cm opening: hardly any aberration, a dim image, and a beam too narrow for the head to follow.', medium: 'A 4 cm opening: a fair compromise.', full: 'The whole 5 cm of the lens: the brightest image, the widest beam, and a little spherical aberration of the glass.' })[s.stop],
    },
    { id: 'mirror-on', type: 'segmented', label: 'The convex mirror is', get: (s) => (s.mirrorOn ? 'in' : 'out'), set: 'setMirrorOn', options: [{ value: 'out', label: 'put away' }, { value: 'in', label: 'on the bench' }], note: (s) => (s.mirrorOn ? 'In the beam, between the lens and the pin I, its shining face to the lens.' : 'Away on the table: the lens alone makes its image of the pin O, and the pin I is put there.') },
    {
      id: 'positions', type: 'group', label: 'The uprights on the bench',
      children: [
        { id: 'pin-o-x', type: 'slider', min: 2, max: 60, step: 0.05, get: (s) => s.pinOX, set: 'setPinOX', label: 'Pin O upright', accent: 'bg-gradient-to-r from-slate-700 to-amber-400' },
        nudges('pin', 'pino'),
        { id: 'lens-x', type: 'slider', min: 8, max: 70, step: 0.05, get: (s) => s.lensX, set: 'setLensX', label: 'Lens upright', accent: 'bg-gradient-to-r from-slate-700 to-sky-300' },
        nudges('lens', 'lens'),
        { id: 'mirror-x', type: 'slider', min: 12, max: 92, step: 0.05, get: (s) => s.mirrorX, set: 'setMirrorX', label: 'Mirror upright', when: (s) => s.mirrorOn, accent: 'bg-gradient-to-r from-slate-700 to-slate-300' },
        { ...nudges('mirror', 'mirror'), when: (s) => s.mirrorOn },
        { id: 'pin-i-x', type: 'slider', min: 14, max: 98, step: 0.05, get: (s) => s.pinIX, set: 'setPinIX', label: 'Pin I upright', disabled: (s) => s.needle === 'r', accent: 'bg-gradient-to-r from-slate-700 to-violet-300' },
        nudges('image', 'pini'),
      ],
    },
    {
      id: 'alignment', type: 'group', label: 'Heights — the tip of the pin O is the reference',
      children: [
        { id: 'lens-y', type: 'slider', min: -2.5, max: 2.5, step: 0.05, get: (s) => s.lensY, set: 'setLensY', label: (s) => `Middle of the lens above the pin O’s tip — ${sgn(s.lensY)} cm`, accent: 'bg-gradient-to-r from-slate-700 to-sky-300' },
        { id: 'mirror-y', type: 'slider', min: -2.5, max: 2.5, step: 0.05, get: (s) => s.mirrorY, set: 'setMirrorY', label: (s) => `Middle of the mirror above the pin O’s tip — ${sgn(s.mirrorY)} cm`, when: (s) => s.mirrorOn, accent: 'bg-gradient-to-r from-slate-700 to-slate-300' },
        { id: 'pin-y', type: 'slider', min: -2.5, max: 2.5, step: 0.05, get: (s) => s.pinY, set: 'setPinY', label: (s) => `Tip of the pin I above the pin O’s tip — ${sgn(s.pinY)} cm`, accent: 'bg-gradient-to-r from-slate-700 to-violet-300' },
      ],
    },
    {
      id: 'index', type: 'group', label: 'Index correction with the knitting needle',
      children: [
        { id: 'needle', type: 'segmented', label: 'The 20.0 cm needle is', get: (s) => s.needle ?? 'off', set: 'setNeedle', options: [{ value: 'off', label: 'put away' }, { value: 'r', label: 'pole ↔ pin I' }], note: (s) => (s.needle ? 'Its ends touch the pole of the mirror and the tip of the pin I. Read the two marks, note them, and do it again.' : 'The mark on an upright is not exactly under the plane that matters. A needle of known length between the pole and the pin I shows by how much the two marks are out together.') },
        { id: 'index-actions', type: 'actions', items: [{ id: 'note-index', label: 'Note the two marks', run: 'noteIndex', tone: 'primary', title: 'The needle’s length less the gap between the marks is the correction' }] },
      ],
    },
    { id: 'rays', type: 'segmented', label: 'Light paths (a teaching aid: no one can see them at a bench)', get: (s) => (s.showRays ? 'on' : 'off'), set: 'setShowRays', options: [{ value: 'off', label: 'hidden' }, { value: 'on', label: 'shown' }] },
    {
      id: 'take', type: 'actions', items: [
        { id: 'record', label: 'Record the marks', run: 'record', tone: 'good', title: 'Note the four marks and the state of the two parallax tests' },
        { id: 'reveal', label: 'Show the true values', run: 'reveal', tone: 'ghost', title: 'After three good readings' },
        { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost', title: 'Everything back where it began; the notebook stays' },
      ],
    },
  ],

  instruments: [
    { id: 'scales', type: 'custom', Component: Scales },
    { id: 'views', type: 'custom', Component: Views },
    {
      id: 'hands', type: 'readouts',
      items: [
        { id: 'mirror-name', label: 'Mirror', value: (s) => MIRRORS[s.mirrorId].label },
        { id: 'opening', label: 'Mask on the lens', value: (s) => STOPS[s.stop].label },
        { id: 'where', label: 'The mirror is', value: (s) => (s.mirrorOn ? 'on the bench' : 'put away') },
        { id: 'index-e', label: 'Index correction, pole ↔ pin I', value: (s) => (s.analysis.e === null ? 'not measured' : `${s.analysis.e >= 0 ? '+' : '−'}${Math.abs(s.analysis.e).toFixed(2)} cm (${s.analysis.n})`), hint: 'Added to the difference of the marks to get R' },
        { id: 'readings', label: 'Readings', value: (s) => `${s.analysis.nGood} good of ${s.analysis.nRows}` },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'graph', type: 'plot', title: 'd against v₁ (d = v₁ − R)', series: (s) => s.analysis.graph, xLabel: 'v₁ (lens to I) / cm', yLabel: 'd (lens to mirror) / cm', height: 170 },
    { id: 'spread', type: 'plot', title: 'R from each reading', series: (s) => s.analysis.spread, xLabel: 'reading', yLabel: 'R / cm', height: 130 },
  ],

  table: {
    columns: [['trial', '#'], ['rO', 'Pin O mark'], ['rL', 'Lens mark'], ['rI', 'Pin I mark'], ['rM', 'Mirror mark'], ['v1', 'v₁ = I − lens'], ['d', 'd = mirror − lens'], ['R', 'R = I − mirror + corr.'], ['f', 'f = R/2'], ['note', 'Notes']],
    select: (s) => s.rows, clear: 'clearRows',
    csv: 'XII-PHY-B02-convex-mirror.csv',
    empty: 'Measure the index correction with the needle first. Then, with the mirror away, put the pin O about 20 cm from the lens, find the lens’s image with the pin I by parallax, bring the mirror in between and move it until the image comes back on the pin O. Record the marks, and repeat for four or five distances of the pin O.',
  },
};

export default spec;
