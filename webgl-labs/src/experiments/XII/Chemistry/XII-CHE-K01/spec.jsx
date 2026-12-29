/**
 * The interface for XII-CHE-K01, as data: the shared salt-analysis spec (shared/saltbench/makeSaltSpec.jsx) with this lab's words, plus the notebook's notes on how the permanganate
 * test was done. SpecHUD renders it and the generic render check sweeps every control in it.
 */
import { makeSaltSpec } from '../../../../shared/saltbench/makeSaltSpec.jsx';
import { useSalt } from './engine/useSalt.js';
import { engine } from './engine/salt.js';
import { SaltBench } from './three/SaltBench.jsx';

export const spec = makeSaltSpec({
  code: 'XII-CHE-K01',
  title: 'Salt analysis (Class XII): one cation, one anion',
  subtitle: 'CBSE Class XII · Qualitative analysis with oxalate · warm acidified permanganate, calcium oxalate in acetic acid, every observation solved from the ions in the tube',
  engine,
  store: useSalt,
  Scene: SaltBench,
  glow: 'rgba(167,139,250,0.08)',
  extraInstruments: [
    {
      id: 'technique', type: 'readouts',
      items: [
        { id: 'perm-rows', label: 'Permanganate tests, warm + acid', dp: 0, value: (s) => `${s.analysis.mn?.proper ?? 0} of ${s.analysis.mn?.tried ?? 0}`, hint: 'Warm (60 °C or more) and acidified: oxalate reduces permanganate only so' },
        { id: 'tech-notes', label: 'Notes on your technique', value: (s) => (s.analysis.notes?.length ? s.analysis.notes.join(' ') : 'none yet') },
      ],
    },
  ],
});
export default spec;
