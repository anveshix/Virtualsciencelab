/** The interface for XII-PHY-B08, as data: the mirror and the liquid, the pouring, the clamp and the stand, the gauge, the needle against its image, and the notebook. */
import { PIN_SEEN } from '../../../../shared/optics/optics.js';
import { makePinPanel, makeOpticsResults } from '../../../../shared/optics/OpticsPanels.jsx';
import { makeStandPanels } from '../../../../shared/needlestand/StandPanels.jsx';
import { MIRRORS, LIQUIDS, coverDepth } from '../../../../shared/needlestand/stand.js';
import { TOUCH, SEE_SIDE, THIN, TOP, SLIDE, layerWord } from '../../../../shared/needlestand/createMirrorStandBench.js';
import { CFG, useMirrorStand } from './engine/mirrorstand.js';
import { StandBench } from './three/StandBench.jsx';

const StandPanel = makeStandPanels(useMirrorStand);
const PinPanel = makePinPanel(useMirrorStand, {
  title: 'The needle’s tip against the tip of its image', thing: 'tip',
  hint: 'Look down at the tip and its image from the left and from the right. If they seem to slide against each other, they are at different heights: the one nearer your eye seems to move the opposite way to your head. Move the clamp until the tip stays put.',
});
const Results = makeOpticsResults(useMirrorStand);

const nudges = (which, tag) => ({
  id: `${tag}-nudge`, type: 'actions', items: [
    { id: `${tag}-m1cm`, label: '− 1 cm', run: 'nudge', args: [which, -1], tone: 'ghost' }, { id: `${tag}-m1mm`, label: '− 1 mm', run: 'nudge', args: [which, -0.1], tone: 'ghost' },
    { id: `${tag}-p1mm`, label: '+ 1 mm', run: 'nudge', args: [which, 0.1], tone: 'ghost' }, { id: `${tag}-p1cm`, label: '+ 1 cm', run: 'nudge', args: [which, 1], tone: 'ghost' },
  ],
});
const coverOf = (s) => coverDepth(MIRRORS[s.mirrorId].R, MIRRORS[s.mirrorId].ap);
const lastOf = (s, kind) => { for (let i = s.log.length - 1; i >= 0; i -= 1) { const e = s.log[i]; if (e.kind === kind && e.mirrorId === s.mirrorId && (kind === 'pole' || e.depth <= 0)) return e; } return null; };
const LIQ = {
  water: 'Clear and common: about 1.33.', glycerine: 'Thick and dense: its index is well above water’s.', kerosene: 'It evaporates: a layer thins between one reading and the next.', turpentine: 'It evaporates faster than kerosene does.',
};

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: useMirrorStand,
  Scene: StandBench,
  camera: CFG.camera,
  fog: [18, 40],
  glow: 'rgba(56,189,248,0.06)',

  status: (s) => {
    if (s.message && s.message.at === s.acts) return { key: s.message.key, tone: s.message.tone ?? 'warn', title: s.message.title, detail: s.message.detail };
    const vw = s.vw; const wet = s.depth > 0;
    if (!wet && s.tipH <= TOUCH) return { key: 'touching', tone: 'ok', title: 'The tip is touching the pole of the mirror', detail: 'Note this reading: it is the zero from which R and R′ are measured.' };
    if (wet && s.depth < coverOf(s) - 1e-9) return { key: 'bare', tone: 'warn', title: 'The liquid does not cover the whole mirror', detail: 'Light that reaches the bare part does not cross the liquid, so the tip has two images and neither is the one you want. Pour a little more.' };
    if (wet && s.depth > THIN) return { key: 'thick', tone: 'warn', title: 'The layer is not thin', detail: 'The formula μ = R/R′ assumes the liquid is thin beside the radius. A deep layer pulls the apparent centre in further and μ comes out low. Pour some out and start again.' };
    if (!vw.real) return { key: 'no-image', tone: 'info', title: 'No real image of the tip', detail: 'From here the light does not come together above the mirror: the needle is nearer than the focus, so the tip’s image is behind the mirror. Raise the clamp.' };
    if (Math.abs(vw.off) > SEE_SIDE) return { key: 'side', tone: 'warn', title: 'The image is beside the tip, not on it', detail: 'The image of a point on one side of the middle is on the other side. Slide the stand until the tip is over the middle of the mirror, then look again.' };
    if (!s.pin.seen[0]) return { key: 'unseen', tone: 'warn', title: 'The image is lost when you move your head', detail: 'Your eye has left the beam of light from the mirror.' };
    if (Math.abs(s.pin.shifts[0]) > PIN_SEEN / 2) return { key: 'parallax', tone: 'info', title: 'The tip seems to move against its image', detail: 'Change sides: if the tip slides one way against the image, it is above or below it. Move the clamp until it stays put from both sides.' };
    return { key: 'coincide', tone: 'ok', title: `The tip and its image coincide — no parallax${wet ? ' (with the liquid)' : ''}`, detail: wet ? 'Note this reading: it gives R′ once the pole is taken away.' : 'The tip is at the centre of curvature. Note this reading: it gives R once the pole is taken away.' };
  },

  controls: [
    { id: 'mirror', type: 'segmented', label: 'Concave mirror', get: (s) => s.mirrorId, set: 'setMirror', options: Object.values(MIRRORS).map((m) => ({ value: m.id, label: m.id.toUpperCase(), hint: `${m.label}, label f ≈ ${m.fLabel} cm` })), note: (s) => `The maker’s label says f ≈ ${MIRRORS[s.mirrorId].fLabel} cm. The radius of curvature is a little different from twice that: you are to find it. Changing the mirror empties the dish.` },
    { id: 'liquid', type: 'segmented', label: 'Liquid in the bottle', get: (s) => s.liquidId, set: 'setLiquid', options: Object.values(LIQUIDS).map((l) => ({ value: l.id, label: l.label.replace(' oil', ''), hint: l.label })), note: (s) => LIQ[s.liquidId] },
    {
      id: 'layer', type: 'group', label: 'The layer of liquid',
      children: [
        { id: 'layer-actions', type: 'actions', items: [{ id: 'pour', label: 'Pour a little in', run: 'pour', tone: 'primary', title: 'A quarter of a centimetre deeper' }, { id: 'pour-out', label: 'Pour it out', run: 'pourOut', tone: 'ghost', title: 'Empty and wipe the mirror' }] },
        { id: 'layer-note', type: 'note', text: (s) => (s.depth > 0 ? `${layerWord(s.depth, coverOf(s))}.` : 'The mirror is dry. The layer must cover the whole mirror and be thin beside the radius.') },
      ],
    },
    {
      id: 'stand', type: 'group', label: 'The needle stand',
      children: [
        { id: 'clamp', type: 'slider', min: 0, max: TOP, step: 0.01, get: (s) => s.clamp, set: 'setClamp', label: 'Clamp on the stand (scale reading)', accent: 'bg-gradient-to-r from-slate-700 to-sky-300' },
        nudges('clamp', 'clamp'),
        { id: 'slide', type: 'slider', min: SLIDE[0], max: SLIDE[1], step: 0.01, get: (s) => s.slide, set: 'setSlide', label: 'Stand across the bench (slide reading)', accent: 'bg-gradient-to-r from-slate-700 to-cyan-300' },
        nudges('slide', 'slide'),
      ],
    },
    { id: 'rays', type: 'segmented', label: 'Light paths (a teaching aid: no one can see them at a bench)', get: (s) => (s.showRays ? 'on' : 'off'), set: 'setShowRays', options: [{ value: 'off', label: 'hidden' }, { value: 'on', label: 'shown' }] },
    {
      id: 'take', type: 'actions', items: [
        { id: 'note-pole', label: 'Note: tip on the pole', run: 'notePole', tone: 'primary', when: (s) => s.depth <= 0, title: 'With the empty mirror: the tip just touching the middle of it' },
        { id: 'note-coincide', label: 'Note: tip on its image', run: 'noteCoincidence', tone: 'good', title: 'The reading at which the tip and its image coincide' },
        { id: 'reveal', label: 'Show the true values', run: 'reveal', tone: 'ghost', title: 'After three good sets' },
        { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost', title: 'Everything back where it began; the notebook stays' },
      ],
    },
  ],

  instruments: [
    { id: 'gauge', type: 'custom', Component: StandPanel },
    { id: 'pin', type: 'custom', Component: PinPanel },
    {
      id: 'hands', type: 'readouts',
      items: [
        { id: 'mirror-name', label: 'Mirror', value: (s) => `${MIRRORS[s.mirrorId].label} (label f ≈ ${MIRRORS[s.mirrorId].fLabel} cm)` },
        { id: 'liquid-name', label: 'Liquid', value: (s) => `${LIQUIDS[s.liquidId].label}${s.depth > 0 ? ' in the mirror' : ' in the bottle'}` },
        { id: 'pole-noted', label: 'Pole reading noted', value: (s) => { const e = lastOf(s, 'pole'); return e ? `${e.r.toFixed(2)} cm` : 'not noted yet'; }, hint: 'The stand’s reading with the tip touching the empty mirror' },
        { id: 'air-noted', label: 'Empty-mirror reading noted', value: (s) => { const e = lastOf(s, 'coincide'); return e ? `${e.r.toFixed(2)} cm` : 'not noted yet'; }, hint: 'The stand’s reading at the centre of curvature, no liquid' },
        { id: 'readings', label: 'Readings', value: (s) => `${s.analysis.nGood} good of ${s.analysis.n}` },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'rr', type: 'plot', title: 'R′ against R (through the origin: slope 1/μ)', series: (s) => s.analysis.rr, xLabel: 'R / cm', yLabel: 'R′ / cm', height: 170 },
    { id: 'spread', type: 'plot', title: 'μ from each reading', series: (s) => s.analysis.spread, xLabel: 'reading', yLabel: 'μ', height: 130 },
  ],

  table: {
    columns: [['trial', '#'], ['mirror', 'Mirror'], ['liquid', 'Liquid'], ['p', 'Pole / cm'], ['ra', 'Empty / cm'], ['rl', 'With liquid / cm'], ['R', 'R / cm'], ['Rp', 'R′ / cm'], ['mu', 'μ = R/R′'], ['note', 'Notes']],
    select: (s) => s.rows, clear: 'clearRows',
    csv: 'XII-PHY-B08-refractive-index-mirror.csv',
    empty: 'Lower the clamp until the tip touches the middle of the dry mirror and note the pole reading. Raise it until the tip and its image coincide with no parallax and note that for R. Pour in a thin layer that covers the whole mirror and find the new coincidence height for R′. Pour it out and repeat for another set.',
  },
};

export default spec;
