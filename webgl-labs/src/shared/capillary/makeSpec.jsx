/** The HUD both capillary benches share. */
import { ScaleLens } from '../station/lens.jsx';
import { makeResults } from '../station/results.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../station/spec.js';
import { stationStatus } from '../station/createStation.js';
import { CFG as VIEW } from './view.js';
import { makeCapillaryBench } from './CapillaryBench.jsx';
import { makeFieldView } from './FieldView.jsx';
import { waterT } from './physics.js';

export function makeCapillarySpec(kit, { title, subtitle, columns, csv, extra, plot, truthText }) {
  const useStore = kit.useStore;
  function Micro({ useStore: u }) { const v = u((s) => kit.scale(s)); return <ScaleLens value={v} major={0.01} minor={0.001} span={0.03} unit="cm" title="Microscope scale (least count 0.001 cm)" probe="micro-lens" digits={2} />; }
  const Results = makeResults({
    lines: (a) => [
      ['T', 'Mean surface tension', Number.isFinite(a.T) ? `${a.T.toFixed(1)} mN/m` : null],
      ['slope', 'Slope of h against 1/r', a.slope ? `${a.slope.toFixed(4)} cm²` : null],
    ],
    truth: truthText ?? ((s) => [`Water at ${s.temp} °C has a surface tension of ${(waterT(s.temp) * 1000).toFixed(1)} mN/m.`]),
  });
  return {
    code: kit.cfg.code,
    title,
    subtitle,
    store: useStore,
    Scene: makeCapillaryBench(kit),
    camera: VIEW.camera,
    glow: 'rgba(56,189,248,0.07)',
    status: (s) => stationStatus(s, (t) => {
      if (!kit.settled(t)) return { key: 'rising', tone: 'info', title: 'The liquid is moving in the tube', detail: '' };
      if (t.meniscus === null) return { key: 'find', tone: 'info', title: 'Find the meniscus in the microscope', detail: 'Coarse motion first, then fine: set the cross-wire on its lowest point.' };
      if (t.surface === null) return { key: 'surface', tone: 'info', title: 'Now the pointer at the free surface', detail: 'Bring the cross-wire to its tip.' };
      return { key: 'ready', tone: 'ok', title: 'Both levels noted', detail: 'Record.' };
    }),
    controls: [
      ...extra,
      { id: 'prepare', type: 'actions', items: [{ id: 'wet', label: 'Wet the bore', run: 'wet', tone: 'ghost' }, { id: 'bore', label: 'Measure the bore', run: 'measureBore', tone: 'ghost' }] },
      { id: 'coarse', type: 'slider', min: 0, max: 10, step: 0.05, get: (s) => s.coarse, set: 'setCoarse', label: () => 'Microscope, coarse motion (cm)' },
      { id: 'fine', type: 'slider', min: -0.06, max: 0.06, step: 0.001, get: (s) => s.fine, set: 'setFine', label: () => 'Microscope, fine motion (cm)' },
      { id: 'note', type: 'actions', items: [{ id: 'meniscus', label: 'Note the meniscus', run: 'noteMeniscus', tone: 'primary' }, { id: 'surface', label: 'Note the pointer tip', run: 'noteSurface', tone: 'primary' }] },
      eyeControl('Your eye square to the eyepiece, or to one side.'),
      speedControl(),
      recordControls('Record this tube'),
    ],
    instruments: [
      { type: 'custom', id: 'field', Component: makeFieldView(kit) },
      { type: 'custom', id: 'micro', Component: Micro },
      { type: 'readouts', items: [
        { id: 'r-temp', label: 'Liquid', value: (s) => `at ${s.temp} °C` },
        { id: 'r-bore', label: 'Bore radius', value: (s) => (s.bore === null ? 'not measured' : `${s.bore.toFixed(4)} cm`) },
        { id: 'r-wet', label: 'Bore', value: (s) => `${s.tubeState === 'greasy' ? 'greasy' : 'clean'}, ${s.wetted ? 'wetted' : 'dry'}` },
        { id: 'r-men', label: 'Meniscus', value: (s) => (s.meniscus === null ? '—' : `${s.meniscus.z.toFixed(3)} cm`) },
        { id: 'r-surf', label: 'Free surface', value: (s) => (s.surface === null ? '—' : `${s.surface.z.toFixed(3)} cm`) },
      ] },
      { type: 'custom', id: 'results', Component: Results },
      { type: 'plot', id: 'rise', ...plot, series: (s) => s.analysis.series },
    ],
    table: stationTable(columns, csv, 'No readings yet.'),
  };
}
