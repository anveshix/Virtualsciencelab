/** The interface for XII-PHY-B07, as data: the two places of work (needle stand, spherometer), the lens and the drops, the pictures to read and the two notebooks. */
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { PIN_SEEN } from '../../../../shared/optics/optics.js';
import { makePinPanel, makeOpticsResults } from '../../../../shared/optics/OpticsPanels.jsx';
import { Gauge } from '../../../../shared/needlestand/StandPanels.jsx';
import { makeSpheroWindow, makeLegsPanel } from '../../../../shared/measure/SpheroPanels.jsx';
import { SPHEROMETERS } from '../../../../shared/measure/instruments.js';
import { CFG, useLiquidLens, patchWord, TOUCH, SEE_SIDE, TOP, SLIDE } from './engine/useLiquidLens.js';
import { LENSES, LIQUIDS, FACES, DRY_SHARE, fullVolume, DROPS } from './engine/liquidlens.js';
import { LiquidLensBench } from './three/LiquidLensBench.jsx';

const TITLE = 'mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';
const stand = (s) => s.station === 'stand';
const sphero = (s) => s.station === 'sphero';
const inst = (s) => SPHEROMETERS[s.instrument];
const lastOf = (s, kind) => { for (let i = s.log.length - 1; i >= 0; i -= 1) { const e = s.log[i]; if (e.kind === kind && (kind === 'mirror' || (e.lensId === s.lensId && e.down === s.down))) return e; } return null; };
const dryOf = (s) => { for (let i = s.log.length - 1; i >= 0; i -= 1) { const e = s.log[i]; if (e.kind === 'coincide' && e.V <= 0 && e.lensId === s.lensId && e.down === s.down) return e; } return null; };
const cm = (e, none = 'not noted yet') => (e ? `${e.r.toFixed(2)} cm` : none);

const PinPanel = makePinPanel(useLiquidLens, {
  title: 'The needle’s tip against the tip of its image', thing: 'tip',
  hint: 'Look down at the tip and its image from the left and from the right. If they seem to slide against each other they are at different heights: move the clamp until the tip stays put.',
});
const Results = makeOpticsResults(useLiquidLens);
const SpheroWindow = makeSpheroWindow(useLiquidLens);
const LegsPanel = makeLegsPanel(useLiquidLens);

function StandPanel() {
  const mark = useLiquidLens((s) => s.clamp); const slide = useLiquidLens((s) => s.slide); const lensId = useLiquidLens((s) => s.lensId); const down = useLiquidLens((s) => s.down);
  const on = useLiquidLens((s) => s.lensOn); const patch = useLiquidLens((s) => (s.V > 0 ? `${LIQUIDS[s.liquidId].label}: ${patchWord(s)}` : 'none — the mirror is dry'));
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="gauge">
      <div className={TITLE}><span>The stand’s scale at the clamp</span><span className="normal-case tracking-normal text-slate-500">1 mm divisions</span></div>
      <div className="flex items-center gap-3">
        <Gauge mark={mark} />
        <div className="flex-1 space-y-1 text-[11px] text-slate-400">
          <div>Read where the red line crosses the scale. Half a division is as fine as the eye can go.</div>
          <div className="text-slate-300" data-probe="lens">{on ? `${LENSES[lensId].label} (f ≈ ${LENSES[lensId].fLabel} cm) on the mirror, face ${FACES[down]} down` : `${LENSES[lensId].label} lifted off the mirror`}</div>
          <div className="text-slate-300" data-probe="layer">Liquid: <span className="text-sky-200">{patch}</span></div>
          <div className="text-slate-500" data-probe="slide">The stand’s slide reads {slide.toFixed(2)} cm.</div>
        </div>
      </div>
    </div>
  );
}

function RadiusPanel() {
  const radii = useLiquidLens((s) => s.radii); const revealed = useLiquidLens((s) => s.revealed);
  const ref = useLiquidLens((s) => s.sAnalysis.ref); const l = useLiquidLens((s) => s.sAnalysis.l);
  const notes = useLiquidLens((s) => s.sAnalysis.notes);
  const flags = [notes.misread ? `${notes.misread} misread` : null, notes.lcWrong ? `${notes.lcWrong} with the wrong least count` : null, notes.clear ? `${notes.clear} with the tip clear of the surface` : null, notes.pushed ? `${notes.pushed} pushed past contact` : null].filter(Boolean);
  const keys = Object.keys(radii);
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="radius">
      <div className={TITLE}><span>Radius of the lens’s faces</span><span className="normal-case tracking-normal text-slate-500">R = l²/6h + h/2</span></div>
      <div className="text-[11px] text-slate-400">
        Plane glass: {ref === null ? 'not read yet' : `${ref.toFixed(3)} mm`} · legs: {l === null ? 'not measured yet' : `l = ${l.toFixed(2)} mm`}
      </div>
      {keys.length ? (
        <ul className="mt-1 space-y-0.5 text-[12px] text-slate-200">
          {keys.map((k) => { const e = radii[k]; const L = LENSES[e.lensId]; return <li key={k}>{L.label}, face {FACES[e.face]}: <span className="font-mono">R = {e.R.toFixed(2)} cm</span><span className="text-slate-400"> (h = {e.h.toFixed(3)} mm, {e.n} reading{e.n === 1 ? '' : 's'})</span>{revealed ? <span className="text-sky-300"> — actual {L.faces[e.face].toFixed(2)}</span> : null}</li>; })}
        </ul>
      ) : <p className="mt-1 text-[12px] text-slate-400">Measure the legs, read the plane glass, then stand the spherometer on the face that will lie on the mirror.</p>}
      {flags.length ? <div className="mt-2 text-[12px] text-amber-200">Of the spherometer readings: {flags.join('; ')}.</div> : null}
    </div>
  );
}

const LENS_COLS = [['trial', '#'], ['lens', 'Lens'], ['face', 'Face down'], ['liquid', 'Liquid'], ['zm', 'Mirror / cm'], ['zt', 'Lens top / cm'], ['ra', 'No liquid / cm'], ['rl', 'With liquid / cm'], ['f1', 'f₁ / cm'], ['F', 'F / cm'], ['f2x', 'f₂ / cm'], ['R', 'R / cm'], ['mu', 'μ = 1 + R/|f₂|'], ['note', 'Notes']];
const SPH_COLS = [['trial', '#'], ['lensName', 'Lens'], ['label', 'On'], ['a', 'Ruler A / mm'], ['b', 'Ruler B / mm'], ['length', 'l / mm'], ['major', 'Scale / mm'], ['minor', 'Disc div.'], ['observed', 'Reading / mm'], ['h', 'h / mm'], ['note', 'Notes']];
const entryStr = (s) => { const i = inst(s); const lc = Number(s.lcEntry) || i.lc; return `${s.entry.major} + ${s.entry.minor} × ${lc} = ${(s.entry.major + s.entry.minor * lc).toFixed(3)} mm`; };
const nudges = (which, tag) => ({
  id: `${tag}-nudge`, type: 'actions', when: stand, items: [
    { id: `${tag}-m1cm`, label: '− 1 cm', run: 'nudge', args: [which, -1], tone: 'ghost' }, { id: `${tag}-m1mm`, label: '− 1 mm', run: 'nudge', args: [which, -0.1], tone: 'ghost' },
    { id: `${tag}-p1mm`, label: '+ 1 mm', run: 'nudge', args: [which, 0.1], tone: 'ghost' }, { id: `${tag}-p1cm`, label: '+ 1 cm', run: 'nudge', args: [which, 1], tone: 'ghost' },
  ],
});
const LCS = [{ value: '', label: '— work it out —' }, ...['0.1', '0.05', '0.02', '0.01', '0.005', '0.001'].map((v) => ({ value: v, label: `${v} mm` }))];
const LIQ = { water: 'Clear and common: about 1.33.', glycerine: 'Thick and dense: its index is well above water’s.', kerosene: 'It evaporates between one reading and the next.', turpentine: 'It evaporates faster than kerosene does.' };

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: useLiquidLens,
  Scene: LiquidLensBench,
  camera: CFG.camera,
  fog: [18, 40],
  glow: 'rgba(56,189,248,0.06)',

  status: (s) => {
    if (s.message && s.message.at === s.acts) return { key: s.message.key, tone: s.message.tone ?? 'warn', title: s.message.title, detail: s.message.detail };
    if (s.station === 'sphero') {
      return s.surface === 'plane'
        ? { key: 'plane', tone: 'info', title: 'Spherometer on the plane glass', detail: 'Lower the screw until the instrument just rocks, read the scales: that is the reference. Measure the legs on paper too.' }
        : { key: 'face', tone: 'info', title: `Spherometer on face ${s.surface === 'faceA' ? 'A' : 'B'} of the lens`, detail: 'Raise the screw clear, lower it a division at a time, press, until it just rocks. Read the scales there.' };
    }
    if (!s.lensOn) {
      return s.above <= TOUCH
        ? { key: 'touching-mirror', tone: 'ok', title: 'The tip is touching the mirror', detail: 'Note this reading: it is the zero for the heights.' }
        : { key: 'mirror-bare', tone: 'info', title: 'The lens is off the mirror', detail: 'Lower the needle until its tip touches the mirror, and note the reading. A flat mirror alone never returns an image to the needle.' };
    }
    if (s.V <= 0 && s.above <= TOUCH) return { key: 'touching-lens', tone: 'ok', title: 'The tip is touching the top of the lens', detail: 'Note this reading: with the mirror reading it gives the lens’s thickness.' };
    const wet = s.V > 0;
    if (wet && s.V > fullVolume(LENSES[s.lensId].faces[s.down], LENSES[s.lensId].ap) + DROPS) return { key: 'flooded', tone: 'warn', title: 'Too much liquid: the lens is floating', detail: 'It has run out round the lens and lifted it. Wipe and use a few drops.' };
    const vw = s.vw;
    if (wet && vw.share > DRY_SHARE) return { key: 'two-images', tone: 'warn', title: 'The drops have not spread over the lens', detail: 'Light through the dry part and through the wet part make two images of the tip. Add a few drops more.' };
    if (!vw.real) return { key: 'no-image', tone: 'info', title: 'No real image of the tip', detail: 'From here the light does not come together above the lens: the needle is nearer than the focus. Raise the clamp.' };
    if (Math.abs(vw.off) > SEE_SIDE) return { key: 'side', tone: 'warn', title: 'The image is beside the tip, not on it', detail: 'Slide the stand until the tip is over the middle of the lens, then look again.' };
    if (!s.pin.seen[0]) return { key: 'unseen', tone: 'warn', title: 'The image is lost when you move your head', detail: 'Your eye has left the beam of light from the lens and mirror.' };
    if (Math.abs(s.pin.shifts[0]) > PIN_SEEN / 2) return { key: 'parallax', tone: 'info', title: 'The tip seems to move against its image', detail: 'Change sides: if the tip slides one way against the image, it is above or below it. Move the clamp until it stays put from both sides.' };
    return { key: 'coincide', tone: 'ok', title: `The tip and its image coincide — no parallax${wet ? ' (with the liquid)' : ''}`, detail: wet ? 'Note this reading: it gives F.' : 'The tip is at the focus of the lens. Note this reading: it gives f₁.' };
  },

  controls: [
    { id: 'station', type: 'segmented', label: 'Where you are working', get: (s) => s.station, set: 'setStation', options: [{ value: 'stand', label: 'needle stand' }, { value: 'sphero', label: 'spherometer' }] },
    { id: 'lens', type: 'segmented', when: stand, label: 'Convex lens', get: (s) => s.lensId, set: 'setLens', options: Object.values(LENSES).map((L) => ({ value: L.id, label: L.label, hint: `label f ≈ ${L.fLabel} cm` })), note: (s) => `The label says f ≈ ${LENSES[s.lensId].fLabel} cm. Changing the lens wipes the mirror.` },
    { id: 'face', type: 'segmented', when: stand, label: 'Face lying on the mirror', get: (s) => s.down, set: 'setFace', options: [{ value: 'a', label: 'face A down' }, { value: 'b', label: 'face B down' }], note: () => 'The liquid lens takes the shape of this face: measure this one’s radius.' },
    { id: 'lens-on', type: 'segmented', when: stand, label: 'The lens', get: (s) => (s.lensOn ? 'on' : 'off'), set: 'setLensOn', options: [{ value: 'on', label: 'on the mirror' }, { value: 'off', label: 'lifted off' }] },
    { id: 'liquid', type: 'segmented', when: stand, label: 'Liquid in the dropper', get: (s) => s.liquidId, set: 'setLiquid', options: Object.values(LIQUIDS).map((l) => ({ value: l.id, label: l.label.replace(' oil', ''), hint: l.label })), note: (s) => LIQ[s.liquidId] },
    {
      id: 'drops', type: 'group', when: stand, label: 'Drops under the lens',
      children: [
        { id: 'drop-actions', type: 'actions', items: [{ id: 'add-drops', label: 'Add a few drops', run: 'addDrops', tone: 'primary', title: 'About 0.3 cm³, under the lens' }, { id: 'wipe', label: 'Wipe dry', run: 'wipe', tone: 'ghost' }] },
        { id: 'drop-note', type: 'note', text: (s) => (s.V > 0 ? `${LIQUIDS[s.liquidId].label}: ${patchWord(s)}.` : 'The mirror is dry. A few drops only: the liquid must reach over the part you look through.') },
      ],
    },
    {
      id: 'needle', type: 'group', when: stand, label: 'The needle stand',
      children: [
        { id: 'clamp', type: 'slider', min: 0, max: TOP, step: 0.01, get: (s) => s.clamp, set: 'setClamp', label: 'Clamp on the stand (scale reading)', accent: 'bg-gradient-to-r from-slate-700 to-sky-300' },
        nudges('clamp', 'clamp'),
        { id: 'slide', type: 'slider', min: SLIDE[0], max: SLIDE[1], step: 0.01, get: (s) => s.slide, set: 'setSlide', label: 'Stand across the bench (slide reading)', accent: 'bg-gradient-to-r from-slate-700 to-cyan-300' },
        nudges('slide', 'slide'),
      ],
    },
    { id: 'rays', type: 'segmented', when: stand, label: 'Light paths (a teaching aid: no one can see them at a bench)', get: (s) => (s.showRays ? 'on' : 'off'), set: 'setShowRays', options: [{ value: 'off', label: 'hidden' }, { value: 'on', label: 'shown' }] },
    {
      id: 'take', type: 'actions', when: stand, items: [
        { id: 'note-mirror', label: 'Note: tip on the mirror', run: 'noteMirror', tone: 'primary', when: (s) => !s.lensOn },
        { id: 'note-top', label: 'Note: tip on the lens', run: 'noteTop', tone: 'primary', when: (s) => s.lensOn && s.V <= 0 },
        { id: 'note-coincide', label: 'Note: tip on its image', run: 'noteCoincidence', tone: 'good', when: (s) => s.lensOn, title: 'The reading at which the tip and its image coincide' },
      ],
    },

    { id: 'instrument', type: 'segmented', when: sphero, label: 'Spherometer', get: (s) => s.instrument, set: 'setInstrument', options: [{ value: 'sp100', label: '1 mm / 100' }, { value: 'sp50', label: '0.5 mm / 50' }], note: (s) => `${inst(s).label}. Its reading on plane glass is not zero: find it.` },
    { id: 'surface', type: 'segmented', when: sphero, label: 'It stands on', get: (s) => s.surface, set: 'setSurface', options: [{ value: 'plane', label: 'plane glass' }, { value: 'faceA', label: 'face A of the lens' }, { value: 'faceB', label: 'face B of the lens' }] },
    { id: 'screw', type: 'slider', when: sphero, min: 0, max: 14, step: 0.05, get: (s) => s.y, set: 'setScrew', label: 'Turn the screw (coarse)', accent: 'bg-gradient-to-r from-slate-700 to-slate-400', note: () => 'Down is a larger reading. Come to contact a least count at a time.' },
    {
      id: 'fine', type: 'actions', when: sphero, items: [
        { id: 'step-10-', label: '−10 L.C.', run: 'step', args: [-10], tone: 'ghost' }, { id: 'step-1-', label: '−1 L.C.', run: 'step', args: [-1], tone: 'ghost' },
        { id: 'step-1+', label: '+1 L.C.', run: 'step', args: [1], tone: 'ghost' }, { id: 'step-10+', label: '+10 L.C.', run: 'step', args: [10], tone: 'ghost' },
        { id: 'retract', label: 'Raise the screw clear', run: 'retract', tone: 'warn' }, { id: 'press', label: 'Press on the instrument', run: 'press', tone: 'good' },
      ],
    },
    { id: 'eye', type: 'segmented', when: sphero, label: 'Your eye is', get: (s) => s.eye, set: 'setEye', options: [{ value: 'left', label: 'to the left' }, { value: 'centre', label: 'straight on' }, { value: 'right', label: 'to the right' }] },
    { id: 'lc', type: 'select', when: sphero, label: 'The least count is', get: (s) => s.lcEntry, set: 'setLc', options: LCS },
    { id: 'major', type: 'slider', when: sphero, min: 0, max: 15, step: 0.5, get: (s) => s.entry.major, set: 'setMajor', label: (s) => `Last mark uncovered on the scale — ${s.entry.major} mm`, accent: 'bg-gradient-to-r from-slate-700 to-sky-500' },
    { id: 'minor', type: 'slider', when: sphero, min: 0, max: (s) => inst(s).n - 1, step: 1, get: (s) => s.entry.minor, set: 'setMinor', label: (s) => `Disc division at the line — ${s.entry.minor}`, accent: 'bg-gradient-to-r from-slate-700 to-amber-400' },
    {
      id: 'legs', type: 'group', when: sphero, label: 'The legs on paper',
      children: [
        { id: 'legs-actions', type: 'actions', items: [{ id: 'impress', label: 'Press the legs on the paper', run: 'impress', tone: 'primary' }] },
        { id: 'pair', type: 'segmented', when: (s) => s.paper, label: 'Ruler against', get: (s) => s.pair, set: 'setPair', options: [{ value: 'ab', label: 'A – B' }, { value: 'bc', label: 'B – C' }, { value: 'ca', label: 'C – A' }] },
        { id: 'ruler-a', type: 'slider', when: (s) => s.paper, min: 0, max: 70, step: 0.5, get: (s) => s.rulerA, set: 'setRulerA', label: (s) => `Ruler at the first impression — ${s.rulerA.toFixed(1)} mm`, accent: 'bg-gradient-to-r from-slate-700 to-sky-500' },
        { id: 'ruler-b', type: 'slider', when: (s) => s.paper, min: 0, max: 70, step: 0.5, get: (s) => s.rulerB, set: 'setRulerB', label: (s) => `Ruler at the second — ${s.rulerB.toFixed(1)} mm`, accent: 'bg-gradient-to-r from-slate-700 to-sky-500' },
        { id: 'leg-actions', type: 'actions', when: (s) => s.paper, items: [{ id: 'record-leg', label: 'Record this distance', run: 'recordLeg', tone: 'primary' }] },
      ],
    },
    {
      id: 'record-actions', type: 'actions', when: sphero, items: [
        { id: 'record-ref', label: 'Record reference (plane glass)', run: 'recordReference', tone: 'primary', when: (s) => s.surface === 'plane' },
        { id: 'record', label: 'Record this reading', run: 'record', tone: 'primary', when: (s) => s.surface !== 'plane' },
      ],
    },
    { id: 'common', type: 'actions', items: [{ id: 'reveal', label: 'Show the true values', run: 'reveal', tone: 'ghost', title: 'After three good sets' }, { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost', title: 'Everything back where it began; the notebooks stay' }] },
  ],

  instruments: [
    { id: 'gauge', type: 'custom', when: stand, Component: StandPanel },
    { id: 'pin', type: 'custom', when: stand, Component: PinPanel },
    {
      id: 'noted', type: 'readouts', when: stand,
      items: [
        { id: 'mirror-noted', label: 'Tip on the mirror', value: (s) => cm(lastOf(s, 'mirror')) },
        { id: 'top-noted', label: 'Tip on the lens', value: (s) => cm(lastOf(s, 'top')) },
        { id: 'dry-noted', label: 'Lens alone (tip on image)', value: (s) => cm(dryOf(s)) },
        { id: 'readings', label: 'Readings', value: (s) => `${s.analysis.nGood} good of ${s.analysis.n}` },
      ],
    },
    { id: 'window', type: 'custom', when: sphero, Component: SpheroWindow },
    {
      id: 'sphero-hands', type: 'readouts', when: sphero,
      items: [
        { id: 'your-reading', label: 'You read', value: entryStr, hint: 'Last mark uncovered + disc division × least count' },
        { id: 'standing-on', label: 'Standing on', value: (s) => (s.surface === 'plane' ? 'plane glass' : `${LENSES[s.lensId].label}, face ${s.surface === 'faceA' ? 'A' : 'B'}`) },
      ],
    },
    { id: 'legs-view', type: 'custom', when: sphero, Component: LegsPanel },
    { id: 'radius', type: 'custom', Component: RadiusPanel },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'spread', type: 'plot', title: 'μ from each reading', series: (s) => s.analysis.spread, xLabel: 'reading', yLabel: 'μ', height: 130 },
  ],

  table: {
    columns: (s) => (s.station === 'sphero' ? SPH_COLS : LENS_COLS),
    select: (s) => (s.station === 'sphero' ? s.sLog : s.rows),
    clear: (s) => (s.station === 'sphero' ? 'clearLog' : 'clearRows'),
    csv: (s) => (s.station === 'sphero' ? 'XII-PHY-B07-spherometer.csv' : 'XII-PHY-B07-liquid-lens.csv'),
    empty: (s) => (s.station === 'sphero'
      ? 'Press the legs on paper and measure their separation; read the plane glass; then stand the spherometer on the face of the lens that will lie on the mirror.'
      : 'Lift the lens off and note the tip on the mirror; put the lens back and note the tip on its top; find where the tip and its image coincide; add a few drops and find the new height.'),
  },
};

export default spec;
