/**
 * The store of XII-PHY-ACT-A1: the circuit kit's bench (wiring, parts, the direct and the alternating solution, meters, the machine) with the notebook of V and I on it. Nothing is
 * worked out for the student: `analysis` is what their own notebook comes to, and each row carries the bench's truth for the reveal.
 */
import { createCircuitBench } from '../../../../../shared/circuit/createCircuitBench.js';
import { meterActions } from '../../../../../shared/circuit/meterKit.js';
import { coilAt } from '../../../../../shared/circuit/inductor.js';
import { nets } from '../../../../../shared/circuit/diagram.js';
import { DEFS, COILS, DC, AC, AM, VM, CFG, EMPTY_ANALYSIS, analyse, supplyOf, fNominal, truthOf, coreKey, coreName, vmAt } from './coilbench.js';

const NOTEBOOK = ['rows', 'zeroRows', 'analysis', 'revealed', 'kicks'];
const nb = (s) => ({ rows: s.rows, zeroRows: s.zeroRows, kicks: s.kicks });
const KICK_J = 0.15;                                                   // below this much field energy the break at the key is not worth a remark

/** What a student can see of the wiring that bears on a reading. */
function wiringNotes(s) {
  const n = nets(s.leads.map((l) => [l.a, l.b])); const notes = []; const at = vmAt(s.leads);
  if (at === 'am+coil') notes.push('voltmeter across the ammeter and the coil');
  else if (at === 'other') notes.push('voltmeter is not across the coil');
  if (n.same('coil.A', 'coil.B')) notes.push('the coil is short-circuited by a lead');
  return notes;
}
const warmth = (T) => (T > 70 ? 'coil too hot to hold' : T > 45 ? 'coil hot to the touch' : T > 33 ? 'coil warm' : '');

export const BENCH = createCircuitBench({
  code: CFG.code, seed: 0xac7a0001, defs: DEFS, speed: 4, keep: NOTEBOOK,
  fresh: () => ({ rows: [], zeroRows: [], analysis: EMPTY_ANALYSIS, revealed: false, kicks: [] }),
  extend: (api) => {
    const { set, get, say } = api;
    const renew = () => set((s) => ({ analysis: analyse(nb(s)) }));
    const kit = meterActions(api, {
      AM, VM, renew, truthOf,
      extra: (s) => {
        const sup = supplyOf(s);
        const x = Number(s.p.coil.x.toFixed(2)); const core = s.p.coil.core;
        return { coil: s.p.coil.which, core, x, coreText: coreName(coreKey({ core, x })), vmAt: vmAt(s.leads), supply: sup, f: sup === 'ac' || sup === 'both' ? fNominal(s) : null, tap: sup === 'dc' ? DC.volts[s.p.dc.k] : sup === 'ac' ? AC.volts[s.p.ac.k] : null, t: Math.round(s.t) };
      },
      noteExtra: (s) => {
        const notes = wiringNotes(s); const sup = supplyOf(s);
        if (sup === 'both') notes.push('both supplies are in the circuit'); if (sup === 'none') notes.push('no current');
        const w = warmth(s.p.coil.T[s.p.coil.which]); if (w) notes.push(w);
        return notes;
      },
    });
    return {
      ...kit,
      setKey: (closed) => {
        const s = get(); const on = closed === true || closed === 'closed'; const c = s.p.coil;
        let msg = null;
        if (!on && s.p.key.closed && supplyOf(s) === 'dc') {            // opening the circuit with a current in a coil: the field has nowhere to go but a spark
          const I = Math.abs(s.sol.cur['coil:Z'] ?? 0); const { L } = coilAt(COILS[c.which], c.k[c.which], c.T[c.which], c.core, c.x, 0, I); const E = 0.5 * L * I * I;
          if (E > KICK_J) {
            set({ kicks: [...s.kicks, { t: Math.round(s.t), I, L, E }] }); renew();
            msg = { key: 'kick', tone: 'warn', title: 'A spark at the key', detail: `You opened the circuit with ${I.toFixed(2)} A in a coil of ${L.toFixed(2)} H: its field held ${E.toFixed(2)} J, and that went into a spark at the contacts and a spike across the coil of some hundreds of volts. Turn the supply down to its lowest tap before you open the key.` };
          }
        }
        get().setPart('key', { closed: on }, msg);
      },
      setDcTap: (k) => get().setPart('dc', { k: Math.min(DC.volts.length - 1, Math.max(0, Number(k))) }),
      setAcTap: (k) => get().setPart('ac', { k: Math.min(AC.volts.length - 1, Math.max(0, Number(k))) }),
      setAcFreq: (k) => get().setPart('ac', { fk: Math.min(AC.freqs.length - 1, Math.max(0, Number(k))) }),
      setSlider: (x) => get().setPart('rh', { x: Math.min(1, Math.max(0, Number(x))) }),
      setCoil: (which) => { if (COILS[which] && get().p.coil.which !== which) get().setPart('coil', { which }); },
      setCore: (kind) => get().setPart('coil', { core: kind }),
      setCoreX: (x) => get().setPart('coil', { x: Math.min(1, Math.max(0, Number(x))) }),
      setAmRange: (k) => get().setRange('am', Number(k)),
      setVmRange: (k) => get().setRange('vm', Number(k)),
      renew,
      clearNotebook: () => { set((s) => ({ rows: [], zeroRows: [], kicks: [], revealed: false, acts: s.acts + 1, message: null })); renew(); },
      reveal: () => {
        const s = get();
        if (!s.rows.length) return say({ key: 'nothing-yet', tone: 'info', title: 'Nothing to compare yet', detail: 'Record some readings of V and I first.' });
        return set({ revealed: true, acts: s.acts + 1, message: null });
      },
      /** What the bench really is. The verifier and the results panel read it after `reveal`. */
      truth: () => { const s = get(); return { now: truthOf(s), fTrue: AC.freqs[s.p.ac.fk] * (1 + s.p.ac.ferr[s.p.ac.fk]), k: s.p.coil.k, zeroA: s.p.am.zero, gainA: s.p.am.gain, zeroV: s.p.vm.zero, gainV: s.p.vm.gain }; },
    };
  },
});

export const useInductor = BENCH.useStore;
export const machine = BENCH.machine;
