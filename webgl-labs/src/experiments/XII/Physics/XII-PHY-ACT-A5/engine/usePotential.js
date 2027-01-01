/**
 * The store of XII-PHY-ACT-A5: the circuit kit's bench (wiring, parts, solver, meters, the machine) with the jockey of the bridge kit and the notebook of l and V on it. Nothing is worked out for
 * the student: `analysis` is what their own notebook comes to, and each row carries the bench's truth for the reveal.
 */
import { createCircuitBench } from '../../../../../shared/circuit/createCircuitBench.js';
import { wireR, AMBIENT_C } from '../../../../../shared/circuit/parts.js';
import { jockeyActions, readScale } from '../../../../../shared/bridge/bridgeKit.js';
import { DEFS, CFG, PW, VM, WIRES, voltmeterEnds, tapped, EMPTY_ANALYSIS, analyse } from './potential.js';

const NOTEBOOK = ['rows', 'zeroRows', 'analysis', 'revealed'];
const nb = (s) => ({ rows: s.rows, zeroRows: s.zeroRows });

export const BENCH = createCircuitBench({
  code: CFG.code, seed: 0xac7a0005, defs: DEFS, speed: 4, keep: NOTEBOOK,
  fresh: () => ({ rows: [], zeroRows: [], analysis: EMPTY_ANALYSIS, revealed: false }),
  extend: (api) => {
    const { set, get, say, commit, rnd } = api;
    const renew = () => set((s) => ({ analysis: analyse(nb(s)) }));
    /** What the bench really is at this instant: the wire, the current in it, the p.d. between its end terminal and the jockey. Never shown until `reveal`. */
    const truthOf = (s) => {
      const ps = s.p.pw; const w = WIRES[ps.which]; const Rw = wireR({ ...w, L: PW.L }, ps.T); const I = Math.abs(s.sol.cur['pw:wA'] ?? 0);
      return { x: ps.x, T: ps.T, I, Rw, k: (I * Rw) / PW.L, V: Math.abs((s.sol.node['pw.A'] ?? 0) - (s.sol.node['pw.J'] ?? 0)), used: s.p.cell.used };
    };
    return {
      setKey: (closed) => get().setPart('key', { closed: closed === true || closed === 'closed' }),
      setSlider: (x) => get().setPart('rh', { x: Math.min(1, Math.max(0, Number(x))) }),
      setAmRange: (k) => get().setRange('am', Number(k)),
      setVmRange: (k) => get().setRange('vm', Number(k)),
      /** Put another wire on the board: a new one, cold, whose jockey scars are its own (a wire taken off and put back is the same wire). */
      setWire: (which) => { if (WIRES[which]) get().setPart('pw', { which, T: AMBIENT_C, down: false }); },
      ...jockeyActions({ get, commit, rnd }, 'pw'),
      renew,

      /* ── the notebook: where the jockey stands and what the voltmeter says ──────────────── */
      readPotential: () => {
        const s = get(); const ps = s.p.pw; const v = get().readDial('vm'); const a = get().readDial('am'); const notes = [];
        const e = voltmeterEnds(s.leads); const live = s.sol.src > 1e-6; const pos = readScale(PW, ps.x, s.eye, rnd);
        if (!s.p.key.closed) notes.push('plug out'); else if (!live) notes.push('no current');
        if (!ps.down) notes.push('jockey lifted');
        if (!e) notes.push('voltmeter is not between an end terminal and the jockey');
        if (v.burnt) notes.push('voltmeter burnt out');
        if (v.moving) notes.push('needle still moving');
        if (v.stop === 'high') notes.push('needle against the right-hand stop');
        if (v.stop === 'low') notes.push('needle pressing the left-hand stop');
        if (!v.stop && v.div < 0.2 * v.n && v.range > 0) notes.push('under a fifth of the scale');
        const scars = ps.scars.filter((c) => c.w === ps.which).length; if (scars) notes.push(`jockey was dragged while pressed: wire scraped (${scars}×)`);
        if (ps.T > 55) notes.push('wire hot');
        const ok = s.p.key.closed && live && ps.down && Boolean(e) && !v.stop && !v.burnt && !v.moving;
        const I = !a.stop && !a.burnt && a.value > 3 * a.lc ? Number(a.value.toFixed(3)) : null;
        const n = s.rows.length + 1;
        const row = {
          id: `${n}`, n, wire: ps.which, wireName: WIRES[ps.which].short, pos, end: e ? e.end : null, l: e ? Number(tapped(e.end, pos).toFixed(2)) : null, rangeV: v.range, fsV: v.fs, vd: Number(v.div.toFixed(2)), V: Number(v.value.toFixed(3)), I,
          note: notes.join('; '), ok, eye: s.eye, t: Math.round(s.t), truth: truthOf(s),
        };
        set((st) => ({ rows: [...st.rows, row], acts: st.acts + 1, message: null }));
        renew();
      },
      /** The needle's place with no p.d. across the voltmeter: its zero error, on the range it is on. */
      readZero: () => {
        const s = get(); const r = get().readDial('vm'); const across = Math.abs((s.sol.node['vm.+'] ?? 0) - (s.sol.node['vm.-'] ?? 0));
        set((st) => ({ zeroRows: [...st.zeroRows, { id: `z${st.zeroRows.length + 1}`, range: r.range, div: Number(r.div.toFixed(2)), current: across > 1e-3 }], acts: st.acts + 1, message: null }));
        renew();
      },
      dropRow: () => { if (!get().rows.length) return; set((s) => ({ rows: s.rows.slice(0, -1), acts: s.acts + 1, message: null })); renew(); },
      clearRows: () => { set((s) => ({ rows: [], zeroRows: [], acts: s.acts + 1, message: null })); renew(); },
      clearNotebook: () => { set((s) => ({ rows: [], zeroRows: [], revealed: false, acts: s.acts + 1, message: null })); renew(); },
      reveal: () => {
        const s = get();
        if (!s.rows.length) return say({ key: 'nothing-yet', tone: 'info', title: 'Nothing to compare yet', detail: 'Record some readings of V against l first.' });
        return set({ revealed: true, acts: s.acts + 1, message: null });
      },
      /** What the bench really is. The verifier and the results panel read it after `reveal`. */
      truth: () => {
        const s = get(); const ps = s.p.pw; const w = WIRES[ps.which];
        return {
          now: truthOf(s), wire: w, ohmPerM: wireR({ ...w, L: 1 }, AMBIENT_C), endA: PW.endA, endB: PW.endB, contact: PW.contact, scaleZero: PW.scaleZero,
          zeroV: s.p.vm.zero, gainV: s.p.vm.gain, Rv: VM.rPerV * VM.ranges[s.p.vm.range].fs, E: DEFS[0].e, r: DEFS[0].r,
          scars: ps.scars.filter((c) => c.w === ps.which).length,
        };
      },
    };
  },
});

export const usePotential = BENCH.useStore;
export const machine = BENCH.machine;
