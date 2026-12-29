/**
 * The store of XII-PHY-ACT-A4: the circuit kit's bench (wiring, parts, solver, meters, the machine) with the notebook of V and I on it and the check of the leads against
 * the diagram. Nothing is worked out for the student: `analysis` is what their own notebook comes to, and `check` is only a comparison of two lists of leads.
 */
import { createCircuitBench } from '../../../../../shared/circuit/createCircuitBench.js';
import { meterActions } from '../../../../../shared/circuit/meterKit.js';
import { compareLeads } from '../../../../../shared/circuit/diagram.js';
import { termShort } from '../../../../../shared/circuit/parts.js';
import { DEFS, AM, VM, CFG, DIAGRAM, ALIKE, R_TRUE, EMPTY_ANALYSIS, analyse } from './assembly.js';

const NOTEBOOK = ['rows', 'zeroRows', 'liveEdits', 'analysis'];
const nb = (s) => ({ rows: s.rows, zeroRows: s.zeroRows, liveEdits: s.liveEdits });
const nameOf = (post) => { const dot = post.indexOf('.'); const d = DEFS.find((x) => x.id === post.slice(0, dot)); return d ? termShort(d, post.slice(dot + 1)) : post; };
const pair = ([a, b]) => `${nameOf(a)} to ${nameOf(b)}`;

export const BENCH = createCircuitBench({
  code: CFG.code, seed: 0xac7a0004, defs: DEFS, speed: 4, keep: NOTEBOOK,
  fresh: () => ({ rows: [], zeroRows: [], liveEdits: 0, analysis: EMPTY_ANALYSIS, check: null, revealed: false }),
  extend: (api) => {
    const { set, get, say } = api;
    const renew = () => set((s) => ({ analysis: analyse(nb(s)) }));
    return {
      setKey: (closed) => get().setPart('key', { closed: closed === true || closed === 'closed' }),
      setSlider: (x) => get().setPart('rh', { x: Math.min(1, Math.max(0, Number(x))) }),
      setAmRange: (k) => get().setRange('am', k),
      setVmRange: (k) => get().setRange('vm', k),
      renew,

      /* ── the notebook: the two meters at one instant, and the zeros ─────── */
      ...meterActions(api, { AM, VM, renew, extra: (s) => ({ slider: Number(s.p.rh.x.toFixed(3)) }), noteExtra: (s) => (s.p.key.closed ? [] : ['plug out']) }),

      /* ── the sheet's last step before the plug goes in: every lead against the diagram ── */
      checkDiagram: () => {
        const s = get(); const c = compareLeads(s.leads, DIAGRAM, { alike: ALIKE });
        set({ check: { ...c, at: s.acts + 1, n: s.leads.length } });
        if (!s.leads.length) return say({ key: 'check-bare', tone: 'info', title: 'Nothing to check yet', detail: 'No lead is fixed. The diagram has seven joins; make them, then compare.' });
        if (c.same) return say({ key: 'check-ok', tone: 'ok', title: 'Every connection agrees with the diagram', detail: `All ${DIAGRAM.length} joins of the diagram are made, and there is no lead that the diagram does not have. Check the plug is out, the rheostat at its largest resistance and the meters’ ranges, then plug in.` });
        const miss = c.missing.map(pair); const extra = c.extra.map(pair);
        return say({
          key: 'check-differs', tone: 'warn', title: `${c.missing.length + c.extra.length} thing${c.missing.length + c.extra.length === 1 ? '' : 's'} differ${c.missing.length + c.extra.length === 1 ? 's' : ''} from the diagram`,
          detail: `${miss.length ? `Not joined yet: ${miss.join('; ')}.` : ''}${miss.length && extra.length ? ' ' : ''}${extra.length ? `Joined, but not in the diagram: ${extra.join('; ')}.` : ''}`,
        });
      },

      reveal: () => {
        const s = get();
        if (!s.rows.length) return say({ key: 'nothing-yet', tone: 'info', title: 'Nothing to compare yet', detail: 'Record some readings of I and V first.' });
        return set({ revealed: true, acts: s.acts + 1, message: null });
      },
      /** What the bench really is. Never shown until `reveal`; the verifier and the results panel read it. */
      truth: () => {
        const s = get(); const Rv = VM.rPerV * VM.ranges[s.p.vm.range].fs;
        return {
          R: R_TRUE, marked: 22, Rv, loaded: (R_TRUE * Rv) / (R_TRUE + Rv), E: DEFS[0].e, r: DEFS[0].r, rA: AM.ranges[s.p.am.range].r,
          zeroA: s.p.am.zero, zeroV: s.p.vm.zero, gainA: s.p.am.gain, gainV: s.p.vm.gain,
        };
      },
      clearNotebook: () => { set((s) => ({ rows: [], zeroRows: [], liveEdits: 0, revealed: false, acts: s.acts + 1, message: null })); renew(); },
    };
  },
});

export const useAssembly = BENCH.useStore;
export const machine = BENCH.machine;

/* A lead fixed or taken off while the plug is in is noted: the sheet keeps the key open while the circuit is made. */
useAssembly.subscribe((s, prev) => {
  if (s.bench === prev.bench && s.leads !== prev.leads && prev.p.key.closed) useAssembly.setState({ liveEdits: s.liveEdits + 1 });
  if (s.liveEdits !== prev.liveEdits || s.bench !== prev.bench) s.renew();
});
