/** The interface for XII-PHY-B04, as data: the two lenses and the mask, the uprights and their marks, the needle, the card or the pin, I₁ and the notebook. */
import { CARD, PIN_SEEN } from '../../../../shared/optics/optics.js';
import { SOFT, BLURRED } from '../../../../shared/optics/createOpticalBench.js';
import { makeScreenPanel, makePinPanel, makeOpticsResults } from '../../../../shared/optics/OpticsPanels.jsx';
import { makeConcaveScales } from '../../../../shared/lensbench/ConcavePanels.jsx';
import { CONVEXES, CONCAVES, APERTURES } from '../../../../shared/lensbench/concavelens.js';
import { CFG, useConcaveLens } from './engine/concavelens.js';
import { ConcaveBench } from './three/ConcaveBench.jsx';

const ScalePanel = makeConcaveScales(useConcaveLens);
const ScreenPanel = makeScreenPanel(useConcaveLens, { from: 'lens' });
const PinPanel = makePinPanel(useConcaveLens);
const Results = makeOpticsResults(useConcaveLens);

const sgn = (x) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(2)}`;
const nudges = (which, tag) => ({
  id: `${tag}-nudge`, type: 'actions', items: [
    { id: `${tag}-m1cm`, label: '− 1 cm', run: 'nudge', args: [which, -1], tone: 'ghost' }, { id: `${tag}-m1mm`, label: '− 1 mm', run: 'nudge', args: [which, -0.1], tone: 'ghost' },
    { id: `${tag}-p1mm`, label: '+ 1 mm', run: 'nudge', args: [which, 0.1], tone: 'ghost' }, { id: `${tag}-p1cm`, label: '+ 1 cm', run: 'nudge', args: [which, 1], tone: 'ghost' },
  ],
});
const MASK = { small: 'A 2 cm opening on the convex lens: hardly any aberration, a dim picture that looks sharp over a long stretch — and I₁ lies farther from the lens than with the whole lens.', medium: 'A 3.6 cm opening: a fair compromise between brightness and sharpness.', full: 'The whole convex lens: the brightest picture, the shortest depth of focus, and some spherical aberration that pulls I₁ a little nearer the lens.' };

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: useConcaveLens,
  Scene: ConcaveBench,
  camera: CFG.camera,
  fog: [24, 52],
  glow: 'rgba(56,189,248,0.06)',

  status: (s) => {
    if (s.message && s.message.at === s.acts) return { key: s.message.key, tone: s.message.tone ?? 'warn', title: s.message.title, detail: s.message.detail };
    const vw = s.vw; const inn = s.lens2On === 'in';
    if (s.needle) return { key: 'needle', tone: 'info', title: 'The knitting needle is in place', detail: 'Read the two marks it joins — the concave lens and the card — and note them. The gap will not be exactly the needle’s 20.0 cm: what is missing is the index correction for both.' };
    if (inn && vw.beyond) return { key: 'past-i1', tone: 'warn', title: 'The concave lens is past I₁', detail: 'The light has already come together and is spreading again when it reaches the concave lens, which only spreads it more: no real image, wherever the card is. Put the concave lens between the convex lens and I₁.' };
    if (!vw.real) {
      return inn
        ? { key: 'no-final', tone: 'warn', title: 'No sharp picture anywhere', detail: 'The light leaves the concave lens still spreading, so the card shows only a glow. A concave lens can only gather light that is converging on a point nearer to it than |f|: move it nearer to where I₁ was.' }
        : { key: 'no-image', tone: 'warn', title: 'No sharp picture anywhere', detail: 'The lamp is nearer the convex lens than its focus (or about at it), so there is no real image I₁. Move the lamp farther away.' };
    }
    if (vw.focus.x > 99.5) return { key: 'beyond', tone: 'warn', title: 'The picture is beyond the end of the bench', detail: inn ? 'u is so close to |f| that the new picture falls past the end of the bench. Move the concave lens farther from I₁, to a smaller u.' : 'The lamp is so near the focus that the light comes together only past the card’s farthest mark. Move the lamp farther from the convex lens.' };
    if (inn && s.i1Stale) return { key: 'stale', tone: 'warn', title: 'I₁ is out of date', detail: 'The lamp, the convex lens or its mask has been moved since I₁ was noted. u is measured to I₁: take the concave lens out, find the convex lens’s picture again and note it.' };
    if (s.screenKind === 'pin') {
      if (!s.pin.seen[0]) return { key: 'pin-lost', tone: 'warn', title: 'The image is lost when you move your head', detail: 'Your eye has left the beam: with the convex lens stopped down this far it is narrower than your head’s movement. Open the lens, or use the card.' };
      return Math.abs(s.pin.shifts[0]) > PIN_SEEN / 2
        ? { key: 'pin-off', tone: 'info', title: 'The pin seems to move against the image', detail: 'Change sides: if the pin slides one way against the image, it is nearer or farther than the image. Move it until it stays put on both sides.' }
        : { key: 'pin-on', tone: 'ok', title: 'The pin stays on the image from both sides', detail: inn ? 'No parallax: the tip is at I₂. Record u and v.' : 'No parallax: the tip is at I₁. Note it.' };
    }
    if (Math.abs(vw.off) > CARD.h / 2 - 0.4) return { key: 'off-card', tone: 'warn', title: 'The picture is not on the card', detail: 'The lamp and the lenses are not at one height (or the card is not), so the light lands above or below the card. Bring them to one height.' };
    if (vw.sigmaBest > SOFT && vw.sigma < vw.sigmaBest + 0.006) return { key: 'aberrated', tone: 'info', title: 'This is as sharp as the lenses can make it here', detail: 'The rim of the glass brings the light together nearer than its middle does (spherical aberration), so no position of the card is quite sharp. Put a smaller opening against the convex lens: it keeps the middle and loses brightness.' };
    if (vw.sigma > BLURRED) return { key: 'blur', tone: 'info', title: 'The picture on the card is blurred', detail: 'Slide the card nearer or farther until the wires are as thin and dark as they will go.' };
    if (vw.sigma > SOFT) return { key: 'soft', tone: 'info', title: 'The picture is almost sharp', detail: 'A little more to either side: the sharpest place is where the wires are thinnest and darkest.' };
    return inn
      ? { key: 'sharp', tone: 'ok', title: 'The final picture I₂ is as sharp as the card can show', detail: 'Find where it begins to soften on both sides and take the middle — or use the pin. Then record u and v.' }
      : { key: s.i1 ? 'sharp-noted' : 'sharp', tone: 'ok', title: 'The convex lens’s picture I₁ is as sharp as the card can show', detail: s.i1 ? 'I₁ is noted. Put the concave lens in, between the convex lens and I₁.' : 'Find where it begins to soften on both sides and take the middle — or use the pin. Then note it: that is I₁.' };
  },

  controls: [
    { id: 'convex', type: 'segmented', label: 'Convex lens', get: (s) => s.convexId, set: 'setConvex', options: Object.values(CONVEXES).map((l) => ({ value: l.id, label: l.id, hint: l.label })), note: () => 'It forms the real image I₁. A shorter one leaves more room on the bench.' },
    { id: 'concave', type: 'segmented', label: 'Concave lens under test', get: (s) => s.concaveId, set: 'setConcave', options: Object.values(CONCAVES).map((l) => ({ value: l.id, label: l.id, hint: l.label })), note: () => 'Its focal length is the thing to find; the three are not alike.' },
    {
      id: 'aperture', type: 'segmented', label: 'Cardboard mask against the convex lens', get: (s) => s.aperture, set: 'setAperture',
      options: Object.values(APERTURES).map((a) => ({ value: a.id, label: a.id === 'full' ? 'none' : a.label, hint: a.label })),
      note: (s) => MASK[s.aperture],
    },
    { id: 'lens2-on', type: 'segmented', label: 'The concave lens is', get: (s) => s.lens2On, set: 'setLens2On', options: [{ value: 'out', label: 'on the table' }, { value: 'in', label: 'on the bench' }], note: (s) => (s.lens2On === 'in' ? 'Between the convex lens and the card. Its marks are u and v’s zero.' : 'Take it away to find I₁ with the convex lens alone.') },
    {
      id: 'positions', type: 'group', label: 'The uprights on the bench',
      children: [
        { id: 'lamp-x', type: 'slider', min: 3, max: 90, step: 0.05, get: (s) => s.objectX, set: 'setObjectX', label: 'Lamp upright', accent: 'bg-gradient-to-r from-slate-700 to-amber-400' },
        nudges('object', 'lamp'),
        { id: 'lens-x', type: 'slider', min: 8, max: 90, step: 0.05, get: (s) => s.lensX, set: 'setLensX', label: 'Convex lens upright', accent: 'bg-gradient-to-r from-slate-700 to-sky-300' },
        nudges('lens', 'lens'),
        { id: 'lens2-x', type: 'slider', min: 12, max: 96, step: 0.05, get: (s) => s.lens2X, set: 'setLens2X', label: 'Concave lens upright', when: (s) => s.lens2On === 'in', accent: 'bg-gradient-to-r from-slate-700 to-rose-300' },
        { ...nudges('lens2', 'lens2'), when: (s) => s.lens2On === 'in' },
        { id: 'screen-x', type: 'slider', min: 11, max: 99, step: 0.05, get: (s) => s.screenX, set: 'setScreenX', label: 'Screen upright', disabled: (s) => s.needle === 'v', accent: 'bg-gradient-to-r from-slate-700 to-sky-400' },
        nudges('screen', 'screen'),
      ],
    },
    { id: 'screen-kind', type: 'segmented', label: 'On the screen upright', get: (s) => s.screenKind, set: 'setScreenKind', options: [{ value: 'card', label: 'white card' }, { value: 'pin', label: 'image pin' }], note: (s) => (s.screenKind === 'card' ? 'The picture is caught on the card. Judge where it is sharpest.' : 'Look at the real image in the air beyond the pin, moving your head from side to side: the pin that stays still against the image is at it.') },
    {
      id: 'alignment', type: 'group', label: 'Heights — the lamp is the reference',
      children: [
        { id: 'lens-y', type: 'slider', min: -2.5, max: 2.5, step: 0.05, get: (s) => s.lensY, set: 'setLensY', label: (s) => `Convex lens axis above the lamp’s — ${sgn(s.lensY)} cm`, accent: 'bg-gradient-to-r from-slate-700 to-sky-300' },
        { id: 'lens2-y', type: 'slider', min: -2.5, max: 2.5, step: 0.05, get: (s) => s.lens2Y, set: 'setLens2Y', label: (s) => `Concave lens axis above the lamp’s — ${sgn(s.lens2Y)} cm`, when: (s) => s.lens2On === 'in', accent: 'bg-gradient-to-r from-slate-700 to-rose-300' },
        { id: 'screen-y', type: 'slider', min: -2.5, max: 2.5, step: 0.05, get: (s) => s.screenY, set: 'setScreenY', label: (s) => `${s.screenKind === 'pin' ? 'Pin tip' : 'Middle of the card'} above the lamp’s axis — ${sgn(s.screenY)} cm`, accent: 'bg-gradient-to-r from-slate-700 to-sky-400' },
      ],
    },
    {
      id: 'index', type: 'group', label: 'Index correction with the knitting needle',
      children: [
        { id: 'needle', type: 'segmented', label: 'The 20.0 cm needle is', get: (s) => s.needle ?? 'off', set: 'setNeedle', options: [{ value: 'off', label: 'put away' }, { value: 'v', label: 'concave lens ↔ card' }], note: (s) => (s.needle ? 'Its ends touch the middle of the concave lens and the plane of the card (or the tip of the pin). Read the two marks and note them.' : 'With the concave lens on the bench: the needle’s length, less the gap between the two marks, is the correction for u and v both.') },
        { id: 'index-actions', type: 'actions', items: [{ id: 'note-index', label: 'Note the two marks', run: 'noteIndex', tone: 'primary', title: 'The needle’s length less the gap between the marks is the correction' }] },
      ],
    },
    { id: 'rays', type: 'segmented', label: 'Light paths (a teaching aid: no one can see them at a bench)', get: (s) => (s.showRays ? 'on' : 'off'), set: 'setShowRays', options: [{ value: 'off', label: 'hidden' }, { value: 'on', label: 'shown' }] },
    {
      id: 'take', type: 'actions', items: [
        { id: 'note-i1', label: 'Note I₁ (the card’s mark)', run: 'noteImage1', tone: 'primary', when: (s) => s.lens2On === 'out', title: 'With the concave lens away: where the convex lens alone makes its sharp picture' },
        { id: 'record', label: 'Record u and v', run: 'record', tone: 'good', when: (s) => s.lens2On === 'in', title: 'Note the concave lens’s mark and the card’s mark, with I₁ already noted' },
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
        { id: 'convex-name', label: 'Convex lens', value: (s) => CONVEXES[s.convexId].label },
        { id: 'concave-name', label: 'Concave lens', value: (s) => `${CONCAVES[s.concaveId].label}${s.lens2On === 'in' ? '' : ' (away)'}` },
        { id: 'opening', label: 'Mask on the convex lens', value: (s) => (s.aperture === 'full' ? 'none' : `${APERTURES[s.aperture].label} opening`) },
        { id: 'screen-name', label: 'On the screen upright', value: (s) => (s.screenKind === 'card' ? 'white card' : 'image pin') },
        { id: 'i1', label: 'I₁ noted at', value: (s) => (s.i1 ? `${s.i1.mark.toFixed(2)} cm${s.i1Stale ? ' — out of date' : ''}` : 'not noted yet'), hint: 'The card’s mark at the convex lens’s sharp picture' },
        { id: 'index-v', label: 'Index correction', value: (s) => (s.analysis.ev === null ? 'not measured' : `${s.analysis.ev >= 0 ? '+' : '−'}${Math.abs(s.analysis.ev).toFixed(2)} cm (${s.analysis.nv})`), hint: 'Added to the difference of the marks, for u and for v' },
        { id: 'readings', label: 'Readings', value: (s) => `${s.analysis.nGood} good of ${s.analysis.n}` },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'uv', type: 'plot', title: 'v against u', series: (s) => s.analysis.uvGraph, xLabel: 'u / cm', yLabel: 'v / cm', height: 170 },
    { id: 'graph', type: 'plot', title: '1/v against 1/u', series: (s) => s.analysis.graph, xLabel: '1/u / cm⁻¹', yLabel: '1/v / cm⁻¹', height: 170 },
    { id: 'spread', type: 'plot', title: 'f from each reading', series: (s) => s.analysis.spread, xLabel: 'reading', yLabel: 'f / cm', height: 130 },
  ],

  table: {
    columns: [['trial', '#'], ['s1', 'I₁ / cm'], ['lens2', 'Concave lens / cm'], ['s2', 'I₂ / cm'], ['u', 'u / cm'], ['v', 'v / cm'], ['f', 'f = uv/(u − v)'], ['P', 'P = 100/f / D'], ['method', 'On screen'], ['note', 'Notes']],
    select: (s) => s.rows, clear: 'clearRows',
    csv: 'XII-PHY-B04-concave-lens.csv',
    empty: 'Measure the index correction with the needle (concave lens on the bench), set the heights, take the concave lens away, find the convex lens’s sharp picture and note I₁. Then put the concave lens in between, find the new sharp picture and record u and v. Repeat for five positions, with u from a third to three quarters of what you take |f| to be.',
  },
};

export default spec;
