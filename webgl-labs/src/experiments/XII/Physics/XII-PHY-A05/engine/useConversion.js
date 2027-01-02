/**
 * The store of XII-PHY-A05: the circuit kit's bench with the galvanometer kit's actions (the box, the key, the galvanometer and the cell on the shelf), the shunt board (a spool, a
 * length), the rheostat, and the notebook of pairs of readings — the converted meter beside the standard one. Nothing is decided for the student: `analysis` is what their notebook comes to.
 */
import { createCircuitBench } from '../../../../../shared/circuit/createCircuitBench.js';
import { decMarked, decR, shuntR, LEAD_R } from '../../../../../shared/circuit/parts.js';
import { galvFresh, galvActions, GALVS, CELLS, RB, DIVS } from '../../../../../shared/galv/galvKit.js';
import { gaussian } from '../../../../../shared/numerics.js';
import { CFG, DEFS, SPOOLS, SPOOL_IDS, NOTEBOOK_START, plan, convertedAs, rangesOf, unitOf, analyseConversion, EMPTY_CONV } from './conversion.js';

const SW = DEFS.find((d) => d.id === 'sw');
const an = (m) => (m === 'ammeter' ? 'an ammeter' : 'a voltmeter');
const ctxOf = (s) => ({ mode: s.mode, target: s.target, gal: s.galv });
const startOf = (k) => ({ gIn: NOTEBOOK_START[k].G, kIn: NOTEBOOK_START[k].k });

export const BENCH = createCircuitBench({
  code: CFG.code, seed: 0x6a1f0005, defs: DEFS, speed: 4, leadR: CFG.leadR, keep: ['rows', 'zeroRows'],
  fresh: () => ({ ...galvFresh(), mode: 'ammeter', target: 1, ...startOf(0), analysis: EMPTY_CONV }),
  extend: (api) => {
    const { set, get, commit, say, rnd } = api;
    const renew = () => set((s) => ({ analysis: analyseConversion({ rows: s.rows, zeroRows: s.zeroRows }, ctxOf(s)) }));
    const kit = galvActions(api, { renew });
    return {
      ...kit,
      renew,
      setSaRange: (k) => get().setRange('sa', k),
      setSlider: (x) => get().setPart('rh', { x: Math.min(1, Math.max(0, Number(x))) }),
      /** The galvanometer's own numbers, as the student found them: they start where a careful half-deflection run leaves them for that galvanometer. */
      setGalvo: (k) => { const before = get().galv; kit.setGalvo(k); if (get().galv !== before) set(startOf(get().galv)); renew(); },
      setG: (v) => { set({ gIn: Math.min(300, Math.max(1, Number(v))) }); renew(); },
      setK: (v) => { set({ kIn: Math.min(100, Math.max(5, Number(v))) }); renew(); },
      setMode: (m) => {
        if (m !== 'ammeter' && m !== 'voltmeter') return;
        set((s) => ({ mode: m, target: rangesOf(m)[2], acts: s.acts + 1, message: null })); renew();
      },
      setTarget: (v) => { const x = Number(v); if (!rangesOf(get().mode).includes(x)) return; set((s) => ({ target: x, acts: s.acts + 1, message: null })); renew(); },
      /** The wire on the board: another spool, with the key out; its length is where the sliding clamp has been put (to a tenth of a millimetre, the clamp a little uncertain). */
      setSpool: (which) => {
        const s = get(); if (!SPOOLS[which] || s.p.sw.which === which) return undefined;
        if (s.p.k1.closed) return say({ key: 'key-first', tone: 'warn', title: 'Take the plug out first', detail: 'Change the wire on the board only with the key out.' });
        return commit({ p: { ...s.p, sw: { ...s.p.sw, which, T: 25 } } });
      },
      setShuntCm: (cm) => {
        const s = get(); const c = Math.min(50, Math.max(0, Math.round(Number(cm) * 10) / 10));
        return commit({ p: { ...s.p, sw: { ...s.p.sw, cm: c, L: Math.max(0.0005, c / 100 + 0.0003 * gaussian(rnd)) } } });
      },
      /** The rest of each needle with the key out: the galvanometer's, the standard ammeter's and the standard voltmeter's. */
      readZeros: () => {
        const s = get(); const t = s.t; const cur = s.sol.src > 1e-7; const rows = [];
        for (const id of ['g', 'sa', 'sv']) { const r = s.readDial(id); rows.push({ id: `z${s.zeroRows.length + rows.length + 1}`, meter: id, gal: s.galv, div: Number(r.div.toFixed(2)), value: Number(r.value.toFixed(4)), current: cur, t }); }
        set((st) => ({ zeroRows: [...st.zeroRows, ...rows], acts: st.acts + 1, message: null })); renew();
      },
      /** A pair of readings: the standard meter and the galvanometer, as they stand — the converted reading is the galvanometer's divisions over thirty, times the range asked for. */
      readPair: () => {
        const s = get(); const { mode, target } = s; const std = s.readDial(mode === 'ammeter' ? 'sa' : 'sv'); const gd = s.readDial('g'); const notes = [];
        const live = s.sol.src > 1e-7; const wired = convertedAs(s.leads);
        if (!s.p.k1.closed) notes.push('key K1 out'); else if (!live) notes.push('no current');
        if (live && wired !== mode) notes.push(wired ? `wired as ${an(wired)}, not ${an(mode)}` : `the galvanometer is not wired as ${an(mode)}`);
        if (live && Math.abs(std.value) < 0.02 * std.fs) notes.push(`the standard ${mode} reads next to nothing`);
        if (gd.moving || std.moving) notes.push('a needle still moving');
        if (gd.stop || std.stop) notes.push(`a needle against ${gd.stop === 'low' || std.stop === 'low' ? 'its zero' : 'the far'} stop`);
        if (s.p.g.burnt) notes.push('galvanometer burnt out');
        const sw = s.p.sw; const R = decMarked(RB, s.p.rb.digits);
        const setup = mode === 'ammeter' ? `${sw.which}|${sw.cm}` : `R|${R}`;
        const setupLabel = mode === 'ammeter' ? `${SPOOLS[sw.which].label}, ${sw.cm} cm` : `R = ${R} Ω in series`;
        const ok = live && wired === mode && !gd.moving && !std.moving && !gd.stop && !std.stop && !s.p.g.burnt && Math.abs(std.value) >= 0.02 * std.fs;
        const n = s.rows.length + 1;
        const conv = Number((gd.div * (target / DIVS)).toFixed(4)); const stdV = Number(std.value.toFixed(4));
        const row = { id: `${n}`, n, mode, target, gal: s.galv, g: Number(gd.div.toFixed(2)), std: stdV, unit: unitOf(mode), stdDiv: Number(std.div.toFixed(2)), conv, diff: Number((conv - stdV).toFixed(4)), setup, setupLabel, ok, note: notes.join('; '), t: s.t };
        set((st) => ({ rows: [...st.rows, row], acts: st.acts + 1, message: null })); renew();
      },
      /** What the bench really is. Never shown until `reveal`; the verifier and the results panel read it. */
      truth: () => {
        const s = get(); const g = s.p.g; const c = CELLS[s.cellK]; const sw = s.p.sw; const w = SPOOLS[sw.which];
        const kTrue = g.perDiv / g.gain; const IgTrue = kTrue * DIVS;
        return {
          which: GALVS[s.galv].label, G: g.Rg, k: kTrue, Ig: IgTrue, E: c.e,
          shuntNeed: (target) => (IgTrue * g.Rg) / (target - IgTrue), seriesNeed: (target) => target / IgTrue - g.Rg,
          shuntNow: shuntR(SW, sw), shuntWire: shuntR(SW, sw) - 2 * SW.contact - SW.link, branchExtra: 2 * SW.contact + SW.link + 2 * CFG.leadR,
          perMTrue: (w.rho / ((Math.PI * w.d * w.d) / 4)), perMLabel: w.perM, T: sw.T, boxNow: decR(RB, s.p.rb.digits), boxMarked: decMarked(RB, s.p.rb.digits),
          zeroG: g.zero, zeroA: s.p.sa.zero, zeroV: s.p.sv.zero, gainA: s.p.sa.gain, gainV: s.p.sv.gain, leadR: CFG.leadR, LEAD_R,
        };
      },
      clearNotebook: () => get().clearRows(),
    };
  },
});

export const useConversion = BENCH.useStore;
export const machine = BENCH.machine;
export { plan, SPOOL_IDS };

/* A fresh bench puts the first galvanometer and its numbers back, and the notebook is read for them again. */
useConversion.subscribe((s, prev) => { if (s.bench !== prev.bench) s.renew(); });
