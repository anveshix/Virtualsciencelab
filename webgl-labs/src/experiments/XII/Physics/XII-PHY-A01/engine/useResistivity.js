/**
 * The store of XII-PHY-A01: the circuit kit's bench (the wiring, the parts, the solver, the meters, the machine) with the lab's own notebook on it — the readings of I
 * and V, the zeros of the two meters, the screw gauge and what it reads, and the board's scale — and its own actions. Nothing is worked out for the student: `analysis` is
 * only what their own notebook comes to.
 */
import { createCircuitBench } from '../../../../../shared/circuit/createCircuitBench.js';
import { gaussian } from '../../../../../shared/numerics.js';
import { EYES, PARALLAX_DIV } from '../../../../../shared/circuit/meters.js';
import { DEFS, AM, VM, WIRES, CFG, GAUGE, GAUGE_ZERO_MM, CLAMP_MM, L_TRUE, EMPTY_ANALYSIS, analyse, gaugeView } from './resistivity.js';

const NOTEBOOK = ['rows', 'zeroRows', 'gaugeRows', 'lengthRows', 'analysis'];
const nb = (s) => ({ rows: s.rows, zeroRows: s.zeroRows, gaugeRows: s.gaugeRows, lengthRows: s.lengthRows });

export const BENCH = createCircuitBench({
  code: CFG.code, seed: 0x5ee0a011, defs: DEFS, speed: 4, keep: NOTEBOOK,
  fresh: () => ({
    rows: [], zeroRows: [], gaugeRows: [], lengthRows: [], analysis: EMPTY_ANALYSIS, revealed: false, clamp: 'A',
    gauge: { opening: 0, side: -1, place: 0, angle: 0, ratchet: true, inJaws: false },
  }),
  extend: ({ set, get, commit, say, rnd }) => {
    const renew = () => set((s) => ({ analysis: analyse(nb(s), s.p.w.which) }));
    const setGauge = (patch, move = false) => set((s) => {
      const opening = patch.opening === undefined ? s.gauge.opening : Math.min(1.5, Math.max(0, patch.opening));
      const dir = Math.sign(opening - s.gauge.opening);
      return { gauge: { ...s.gauge, ...patch, opening, side: patch.side ?? (move && dir !== 0 ? dir : s.gauge.side) }, acts: s.acts + 1, message: null };
    });
    return {
      /* ── the circuit ────────────────────────────────────────────────────── */
      setWire: (which) => {
        const s = get(); if (!WIRES[which] || s.p.w.which === which) return;
        if (s.p.key.closed) return say({ key: 'key-first', tone: 'warn', title: 'Take the plug out first', detail: 'Change the wire only with the key open: a wire in a live circuit can burn your fingers.' });
        commit({ p: { ...s.p, w: { ...s.p.w, which, T: 25 } }, gauge: { ...s.gauge, inJaws: false, opening: 0, side: -1 } });
        return renew();
      },
      setKey: (closed) => get().setPart('key', { closed: closed === true || closed === 'closed' }),
      /** The eliminator's switch, by the volts it says. */
      setSupply: (volts) => { const k = DEFS[0].volts.indexOf(Number(volts)); if (k >= 0) get().setPart('bat', { k }); },
      setSlider: (x) => get().setPart('rh', { x: Math.min(1, Math.max(0, Number(x))) }),
      setAmRange: (k) => get().setRange('am', k),
      setVmRange: (k) => get().setRange('vm', k),

      /* ── the notebook: the two meters at one instant ───────────────────── */
      readMeters: () => {
        const s = get(); const a = get().readDial('am'); const v = get().readDial('vm'); const notes = [];
        if (a.burnt || v.burnt) notes.push('a meter is burnt out');
        if (a.moving || v.moving) notes.push('a needle is still moving');
        if (a.stop === 'high' || v.stop === 'high') notes.push('needle against the right-hand stop');
        if (a.stop === 'low' || v.stop === 'low') notes.push('needle pressing the left-hand stop');
        if (!a.stop && a.div < 0.2 * a.n) notes.push('ammeter under a fifth of its scale');
        if (!v.stop && v.div < 0.2 * v.n) notes.push('voltmeter under a fifth of its scale');
        if (s.p.w.T > 65) notes.push('wire hot to the touch'); else if (s.p.w.T > 42) notes.push('wire warm');
        if (!s.p.key.closed) notes.push('key open');
        const ok = !(a.stop || v.stop || a.burnt || v.burnt);
        const n = s.rows.length + 1; const T = s.p.w.T;
        const row = {
          id: `${n}`, n, wire: s.p.w.which, rangeA: a.range, rangeV: v.range, fsA: AM.ranges[a.range].fs, fsV: VM.ranges[v.range].fs, ia: Number(a.div.toFixed(2)), vd: Number(v.div.toFixed(2)),
          I: Number(a.value.toFixed(4)), V: Number(v.value.toFixed(3)), ratio: a.value > 1e-9 ? Number((v.value / a.value).toFixed(2)) : null, note: notes.join('; '), ok, warm: T > 42,
          truth: { I: Math.abs(s.sol.cur['w:W'] ?? 0), V: Math.abs((s.sol.node['w.A'] ?? 0) - (s.sol.node['w.B'] ?? 0)), T },
        };
        set((st) => ({ rows: [...st.rows, row], acts: st.acts + 1, message: null }));
        renew();
      },
      /** The needle's place with nothing flowing: the zero error of each meter, on the range it is on. */
      readZeros: () => {
        const s = get(); const current = s.sol.src > 1e-6;
        const mk = (meter) => { const r = get().readDial(meter); return { id: `${meter}${s.zeroRows.length + 1}`, meter, range: r.range, div: Number(r.div.toFixed(2)), current }; };
        const rows = [mk('am'), mk('vm')];
        set((st) => ({ zeroRows: [...st.zeroRows, ...rows], acts: st.acts + 1, message: null }));
        renew();
      },
      clearRows: () => { set((s) => ({ rows: [], zeroRows: [], acts: s.acts + 1, message: null })); renew(); },

      /* ── the screw gauge ────────────────────────────────────────────────── */
      setOpening: (v) => setGauge({ opening: Number(v) }, true),
      closeJaws: () => setGauge({ opening: 0, side: -1 }),
      setPlace: (k) => setGauge({ place: Number(k) }),
      setAngle: (a) => setGauge({ angle: Number(a) }),
      setRatchet: (v) => setGauge({ ratchet: v === true || v === 'on' }),
      setInJaws: (v) => setGauge({ inJaws: v === true || v === 'wire' }),
      readGauge: () => {
        const s = get(); const g = s.gauge; const v = gaugeView(s.p.w.which, g, s.eye);
        const kind = g.inJaws ? 'wire' : g.opening <= 1e-6 ? 'zero' : 'open';
        if (kind === 'open') return say({ key: 'gauge-open', tone: 'warn', title: 'Nothing is between the jaws', detail: 'To find the zero error, close the jaws on nothing until the ratchet clicks, then read. To measure the wire, put it between them.' });
        const note = kind === 'wire' && !v.rest.gripped ? 'jaws not touching the wire' : kind === 'wire' && !g.ratchet ? 'no ratchet' : '';
        const row = { id: `g${s.gaugeRows.length + 1}`, kind, wire: s.p.w.which, place: g.place + 1, angle: g.angle, ratchet: g.ratchet, gripped: v.rest.gripped, psr: v.disp.psr, csr: v.disp.csr, obs: Number(v.disp.observed.toFixed(3)), note };
        set((st) => ({ gaugeRows: [...st.gaugeRows, row], acts: st.acts + 1, message: null }));
        return renew();
      },
      clearGauge: () => { set((s) => ({ gaugeRows: [], acts: s.acts + 1, message: null })); renew(); },

      /* ── the board's scale ──────────────────────────────────────────────── */
      setClamp: (c) => set((s) => ({ clamp: c, acts: s.acts + 1, message: null })),
      readLength: () => {
        const s = get(); const c = s.clamp;
        const raw = CLAMP_MM[c] + (EYES[s.eye] ?? 0) * PARALLAX_DIV + 0.2 * gaussian(rnd);
        const row = { id: `l${s.lengthRows.length + 1}`, clamp: c, mm: Math.round(raw * 2) / 2 };
        set((st) => ({ lengthRows: [...st.lengthRows, row], acts: st.acts + 1, message: null }));
        renew();
      },
      clearLengths: () => { set((s) => ({ lengthRows: [], acts: s.acts + 1, message: null })); renew(); },

      /* ── the end ───────────────────────────────────────────────────────── */
      reveal: () => {
        const s = get();
        if (!s.rows.length) return say({ key: 'nothing-yet', tone: 'info', title: 'Nothing to compare yet', detail: 'Record some readings of I and V first.' });
        return set({ revealed: true, acts: s.acts + 1, message: null });
      },
      /** What the bench really is. Never shown until `reveal`; the verifier and the results panel read it. */
      truth: () => {
        const s = get(); const w = WIRES[s.p.w.which]; const A = (Math.PI * w.d * w.d) / 4;
        return {
          rho: w.rho, d: w.d * 1000, L: L_TRUE * 1000, R20: (w.rho * L_TRUE) / A, alpha: w.alpha, zeroGauge: GAUGE_ZERO_MM,
          zeroA: s.p.am.zero, zeroV: s.p.vm.zero, gainA: s.p.am.gain, gainV: s.p.vm.gain, T: s.p.w.T,
        };
      },
      clearNotebook: () => { set((s) => ({ rows: [], zeroRows: [], gaugeRows: [], lengthRows: [], revealed: false, acts: s.acts + 1, message: null })); renew(); },
    };
  },
});

export const useResistivity = BENCH.useStore;
export const machine = BENCH.machine;
void GAUGE;
