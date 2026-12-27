/** The interface for XII-PHY-B01, as data: the mirror and its opening, the object, the uprights and their marks, the needle, the card or the pin, the notebook. */
import { MIRRORS, APERTURES, CARD, PIN_SEEN } from '../../../../shared/optics/optics.js';
import { SOFT, BLURRED } from '../../../../shared/optics/createOpticalBench.js';
import { makeScalePanel, makeScreenPanel, makePinPanel, makeOpticsResults } from '../../../../shared/optics/OpticsPanels.jsx';
import { CFG, useConcaveMirror } from './engine/concavemirror.js';
import { MirrorBench } from './three/MirrorBench.jsx';

const ScalePanel = makeScalePanel(useConcaveMirror);
const ScreenPanel = makeScreenPanel(useConcaveMirror);
const PinPanel = makePinPanel(useConcaveMirror);
const Results = makeOpticsResults(useConcaveMirror);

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
  store: useConcaveMirror,
  Scene: MirrorBench,
  camera: CFG.camera,
  fog: [18, 40],
  glow: 'rgba(56,189,248,0.06)',

  status: (s) => {
    if (s.message && s.message.at === s.acts) return { key: s.message.key, tone: s.message.tone ?? 'warn', title: s.message.title, detail: s.message.detail };
    const vw = s.vw;
    if (s.needle) return { key: 'needle', tone: 'info', title: 'The knitting needle is in place', detail: 'Read the two marks it joins on the lenses and note them. The gap between the marks will not be exactly the needle’s 20.0 cm: what is missing is that upright’s index error.' };
    if (s.object === 'window') {
      return vw.sigma > SOFT
        ? { key: 'window-soft', tone: 'info', title: 'The window is not sharp on the card', detail: 'Slide the card until the window’s frame is as crisp as it will go. That distance from the mirror is about f.' }
        : { key: 'window-sharp', tone: 'ok', title: 'The distant window is sharp on the card', detail: 'Note it: the distance from the pole to the card is a rough focal length. Then put the lamp back at about 1.5 f.' };
    }
    if (!vw.real) return { key: 'no-image', tone: 'warn', title: 'No sharp picture anywhere', detail: 'The light leaves the mirror spreading out, so the card shows only a glow wherever it is put: the image is behind the mirror and cannot be caught on a screen. Move the lamp farther from the mirror.' };
    if (s.screenKind === 'pin') {
      if (!s.pin.seen[0]) return { key: 'pin-lost', tone: 'warn', title: 'The image is lost when you move your head', detail: 'Your eye has left the beam the mirror sends back: with the mirror stopped down this far it is narrower than your head’s movement. Open the mirror, or use the card.' };
      return Math.abs(s.pin.shifts[0]) > PIN_SEEN / 2
        ? { key: 'pin-off', tone: 'info', title: 'The pin seems to move against the image', detail: 'Change sides: if the pin slides one way against the image, it is nearer or farther than the image. Move it until it stays put on both sides.' }
        : { key: 'pin-on', tone: 'ok', title: 'The pin stays on the image from both sides', detail: 'No parallax: the tip is at the image. Record u and v.' };
    }
    if (Math.abs(vw.off) > CARD.h / 2 - 0.4) return { key: 'off-card', tone: 'warn', title: 'The picture is not on the card', detail: 'The mirror, the lamp and the card are not at one height, so the light lands above or below the card. Bring the three to one height.' };
    return vw.sigma > BLURRED
      ? { key: 'blur', tone: 'info', title: 'The picture on the card is blurred', detail: 'Slide the card nearer or farther until the wires are as thin and dark as they will go.' }
      : vw.sigma > SOFT
        ? { key: 'soft', tone: 'info', title: 'The picture is almost sharp', detail: 'A little more to either side: the sharpest place is where the wires are thinnest and darkest.' }
        : { key: 'sharp', tone: 'ok', title: 'The picture is as sharp as the card can show', detail: 'It stays this sharp over a stretch of the bench (the depth of focus). Find where it begins to soften on both sides and take the middle — or use the pin.' };
  },

  controls: [
    { id: 'mirror', type: 'segmented', label: 'Mirror', get: (s) => s.mirrorId, set: 'setMirror', options: Object.values(MIRRORS).map((m) => ({ value: m.id, label: m.id, hint: m.label })), note: () => 'Its focal length is the thing to find; the three are not alike.' },
    {
      id: 'aperture', type: 'segmented', label: 'Cardboard mask over the mirror', get: (s) => s.aperture, set: 'setAperture',
      options: Object.values(APERTURES).map((a) => ({ value: a.id, label: a.label.split(' ')[0] + ' cm', hint: a.label })),
      note: (s) => ({ small: 'A 2 cm opening: hardly any aberration, a dim image that looks sharp over a long stretch, and a beam too narrow to see the image from the side.', medium: 'A 4 cm opening: a fair compromise.', full: 'The whole 7 cm of the mirror: the brightest picture and the shortest depth of focus, with a little spherical aberration.' })[s.aperture],
    },
    { id: 'object', type: 'segmented', label: 'Object', get: (s) => s.object, set: 'setObject', options: [{ value: 'lamp', label: 'lamp on the bench' }, { value: 'window', label: 'distant window' }], note: (s) => (s.object === 'window' ? 'The light of a far window arrives parallel: its picture is formed at the focus, for a rough value of f.' : 'A lamp behind a gauze with a cross-wire and a bracket at one corner, to show which way up the image is.') },
    {
      id: 'positions', type: 'group', label: 'The uprights on the bench',
      children: [
        { id: 'lamp-x', type: 'slider', min: 8, max: 98, step: 0.05, get: (s) => s.objectX, set: 'setObjectX', label: 'Lamp upright', when: (s) => s.object === 'lamp', disabled: (s) => s.needle === 'u', accent: 'bg-gradient-to-r from-slate-700 to-amber-400' },
        { ...nudges('object', 'lamp'), when: (s) => s.object === 'lamp' },
        { id: 'screen-x', type: 'slider', min: 6, max: 99, step: 0.05, get: (s) => s.screenX, set: 'setScreenX', label: 'Screen upright', disabled: (s) => s.needle === 'v', accent: 'bg-gradient-to-r from-slate-700 to-sky-400' },
        nudges('screen', 'screen'),
        { id: 'mirror-x', type: 'slider', min: 3, max: 30, step: 0.05, get: (s) => s.mirrorX, set: 'setMirrorX', label: 'Mirror upright', accent: 'bg-gradient-to-r from-slate-700 to-slate-300' },
      ],
    },
    { id: 'screen-kind', type: 'segmented', label: 'On the screen upright', get: (s) => s.screenKind, set: 'setScreenKind', options: [{ value: 'card', label: 'white card' }, { value: 'pin', label: 'image pin' }], note: (s) => (s.screenKind === 'card' ? 'The picture is caught on the card. Judge where it is sharpest.' : 'Look at the real image in the air past the pin, moving your head from side to side: the pin that stays still against the image is at it.') },
    {
      id: 'alignment', type: 'group', label: 'Heights — the lamp is the reference',
      children: [
        { id: 'mirror-y', type: 'slider', min: -2.5, max: 2.5, step: 0.05, get: (s) => s.mirrorY, set: 'setMirrorY', label: (s) => `Mirror axis above the lamp’s — ${sgn(s.mirrorY)} cm`, accent: 'bg-gradient-to-r from-slate-700 to-slate-300' },
        { id: 'screen-y', type: 'slider', min: -2.5, max: 2.5, step: 0.05, get: (s) => s.screenY, set: 'setScreenY', label: (s) => `${s.screenKind === 'pin' ? 'Pin tip' : 'Middle of the card'} above the lamp’s axis — ${sgn(s.screenY)} cm`, accent: 'bg-gradient-to-r from-slate-700 to-sky-400' },
      ],
    },
    {
      id: 'index', type: 'group', label: 'Index correction with the knitting needle',
      children: [
        { id: 'needle', type: 'segmented', label: 'The 20.0 cm needle is', get: (s) => s.needle ?? 'off', set: 'setNeedle', options: [{ value: 'off', label: 'put away' }, { value: 'u', label: 'pole ↔ lamp' }, { value: 'v', label: 'pole ↔ screen' }], note: (s) => (s.needle ? 'Its ends touch the pole of the mirror and the plane of the lamp’s gauze (or of the card). Read the two marks, note them, and do it again.' : 'The mark on an upright is not exactly under the plane that matters. A needle of known length between the planes shows by how much.') },
        { id: 'index-actions', type: 'actions', items: [{ id: 'note-index', label: 'Note the two marks', run: 'noteIndex', tone: 'primary', title: 'The needle’s length less the gap between the marks is the correction' }] },
      ],
    },
    { id: 'rays', type: 'segmented', label: 'Light paths (a teaching aid: no one can see them at a bench)', get: (s) => (s.showRays ? 'on' : 'off'), set: 'setShowRays', options: [{ value: 'off', label: 'hidden' }, { value: 'on', label: 'shown' }] },
    {
      id: 'take', type: 'actions', items: [
        { id: 'note-rough', label: 'Note the rough focal length', run: 'noteRough', tone: 'primary', when: (s) => s.object === 'window', title: 'The distance from the pole to the card, with the window sharp' },
        { id: 'record', label: 'Record u and v', run: 'record', tone: 'good', when: (s) => s.object === 'lamp', title: 'Note the three marks and the state of the picture' },
        { id: 'reveal', label: 'Show the true values', run: 'reveal', tone: 'ghost', title: 'After three good readings' },
        { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost', title: 'Everything back where it began; the notebook stays' },
      ],
    },
  ],

  instruments: [
    { id: 'scales', type: 'custom', Component: ScalePanel },
    { id: 'card', type: 'custom', Component: ScreenPanel, when: (s) => s.screenKind === 'card' },
    { id: 'pin', type: 'custom', Component: PinPanel, when: (s) => s.screenKind === 'pin' },
    {
      id: 'hands', type: 'readouts',
      items: [
        { id: 'mirror-name', label: 'Mirror', value: (s) => MIRRORS[s.mirrorId].label },
        { id: 'opening', label: 'Opening', value: (s) => APERTURES[s.aperture].label },
        { id: 'object-name', label: 'Object', value: (s) => (s.object === 'window' ? 'distant window' : 'lamp with gauze') },
        { id: 'screen-name', label: 'On the screen upright', value: (s) => (s.screenKind === 'card' ? 'white card' : 'image pin') },
        { id: 'rough', label: 'Rough f', value: (s) => (s.analysis.rough ? `${s.analysis.rough.f.toFixed(1)} cm (${s.analysis.rough.n} noted)` : 'not noted yet'), hint: 'From the distant window' },
        { id: 'index-u', label: 'Index correction, lamp', value: (s) => (s.analysis.eu === null ? 'not measured' : `${s.analysis.eu >= 0 ? '+' : '−'}${Math.abs(s.analysis.eu).toFixed(2)} cm (${s.analysis.nu})`), hint: 'Added to the difference of the marks to get u' },
        { id: 'index-v', label: 'Index correction, screen', value: (s) => (s.analysis.ev === null ? 'not measured' : `${s.analysis.ev >= 0 ? '+' : '−'}${Math.abs(s.analysis.ev).toFixed(2)} cm (${s.analysis.nv})`), hint: 'Added to the difference of the marks to get v' },
        { id: 'readings', label: 'Readings', value: (s) => `${s.analysis.nGood} good of ${s.analysis.n}` },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'uv', type: 'plot', title: 'v against u, and the 45° line', series: (s) => s.analysis.uvGraph, xLabel: 'u / cm', yLabel: 'v / cm', height: 170 },
    { id: 'graph', type: 'plot', title: '1/v against 1/u', series: (s) => s.analysis.graph, xLabel: '1/u / cm⁻¹', yLabel: '1/v / cm⁻¹', height: 170 },
    { id: 'spread', type: 'plot', title: 'f from each reading', series: (s) => s.analysis.spread, xLabel: 'reading', yLabel: 'f / cm', height: 130 },
  ],

  table: {
    columns: [['trial', '#'], ['u', 'u / cm'], ['v', 'v / cm'], ['invU', '1/u'], ['invV', '1/v'], ['f', 'f = uv/(u+v)'], ['m', 'm = v/u'], ['method', 'On screen'], ['note', 'Notes']],
    select: (s) => s.rows, clear: 'clearRows',
    csv: 'XII-PHY-B01-concave-mirror.csv',
    empty: 'Note the rough f with the window, measure the two index corrections with the needle, set the three heights, then put the lamp at about 1.5 f, catch the sharp picture and record u and v. Repeat for five or six distances up to 4 f.',
  },
};

export default spec;
