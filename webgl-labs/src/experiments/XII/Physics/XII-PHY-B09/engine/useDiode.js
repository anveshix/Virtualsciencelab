/**
 * The store of XII-PHY-B09: the circuit kit's bench with a diode in a holder, the supply and the divider, a box of protective resistance, four meters — and the notebook of the student's readings.
 * Nothing is decided for the student: `analysis` is what their notebook comes to, and what the diode really was comes out only when they ask for it.
 */
import { createCircuitBench } from '../../../../../shared/circuit/createCircuitBench.js';
import { decR, AMBIENT_C } from '../../../../../shared/circuit/parts.js';
import { connected, voltmeterPosition } from '../../../../../shared/diode/diodeKit.js';
import { CFG, DEFS, DIODES, SUPPLY, EMPTY, analyseDiode, loading, meterR, meterDef, modelKnee, modelEta } from './diode.js';

const METER_IDS = ['ma', 'ua', 'vf', 'vr'];
const AMMETERS = ['ma', 'ua']; const VOLTMETERS = ['vf', 'vr'];
const ctxOf = (s) => ({ dk: s.dk, model: s.revealed ? DIODES[s.dk] : null });
const clamp01 = (x) => Math.min(1, Math.max(0, Number(x)));

/** The voltage across the diode, forward positive, whichever way round it sits in its clips. */
export const junctionV = (s) => { const a = s.sol.node['d.1'] ?? 0; const b = s.sol.node['d.2'] ?? 0; return s.p.d.flip ? b - a : a - b; };
/** How far the junction is from the temperature at which it would settle, K (positive: still warming up). */
export const warming = (s) => { const o = DIODES[s.dk]; return AMBIENT_C + o.theta * (s.p.d.P ?? 0) - s.p.d.T; };

export const BENCH = createCircuitBench({
  code: CFG.code, seed: 0x6a1f0009, defs: DEFS, speed: 4, leadR: CFG.leadR, keep: ['rows', 'zeroRows'],
  fresh: () => ({ rows: [], zeroRows: [], revealed: false, dk: 0, bias: 'forward', am: 'ma', vm: 'vf', analysis: EMPTY }),
  extend: (api) => {
    const { set, get, commit, say } = api;
    const renew = () => set((s) => ({ analysis: analyseDiode({ rows: s.rows, zeroRows: s.zeroRows }, ctxOf(s)) }));
    const keyFirst = (what) => say({ key: 'key-first', tone: 'warn', title: 'Take the plug out first', detail: `Change ${what} only with the key out.` });
    return {
      renew,
      setK1: (closed) => get().setPart('k1', { closed: closed === true || closed === 'closed' }),
      setVolts: (k) => { const n = Number(k); if (SUPPLY[n] === undefined || get().p.bat.k === n) return; get().setPart('bat', { k: n }); },
      setSlider: (x) => get().setPart('rh', { x: clamp01(x) }),
      /** One dial of the protective box, a step at a time (a dial past 9 comes round to 0). */
      stepDial: (id, k, dv) => { const ps = get().p[id]; if (ps?.digits) get().setDial(id, k, (((ps.digits[k] + Number(dv)) % 10) + 10) % 10); },
      setDial: (id, k, v) => {
        const s = get(); const ps = s.p[id]; const nv = Math.max(0, Math.min(9, Math.round(Number(v)))); if (!ps?.digits || ps.digits[k] === nv) return undefined;
        return commit({ p: { ...s.p, [id]: { ...ps, digits: ps.digits.map((x, i) => (i === k ? nv : x)) } } });
      },
      setMaRange: (k) => get().setRange('ma', k),
      setVfRange: (k) => get().setRange('vf', k),
      setBias: (b) => { if (b === 'forward' || b === 'reverse') set((s) => ({ bias: b, acts: s.acts + 1, message: null })); },
      setAm: (id) => { if (AMMETERS.includes(id)) set((s) => ({ am: id, acts: s.acts + 1, message: null })); },
      setVm: (id) => { if (VOLTMETERS.includes(id)) set((s) => ({ vm: id, acts: s.acts + 1, message: null })); },
      /** Another diode from the box (key out): cold, whole, the right way round for the first lead. */
      setDiode: (k) => {
        const s = get(); const n = Number(k); if (!DIODES[n] || (s.dk === n && !s.p.d.burnt)) return undefined;
        if (s.p.k1.closed) return keyFirst('the diode');
        commit({ p: { ...s.p, d: { k: n, flip: false, T: AMBIENT_C, I: 0, P: 0, over: 0, burnt: false } }, dk: n });
        return renew();
      },
      /** Turn the diode round in its clips (key out): the band moves to the other clip. */
      flipDiode: () => {
        const s = get(); if (s.p.k1.closed) return keyFirst('the diode');
        return commit({ p: { ...s.p, d: { ...s.p.d, flip: !s.p.d.flip } } }, { key: 'flipped', tone: 'info', title: 'Diode turned round', detail: `The band, which marks the cathode, is now at the ${!s.p.d.flip ? 'left' : 'right'} clip.` });
      },
      /** Where each needle rests with the key out — a student writes these down. */
      readZeros: () => {
        const s = get(); const cur = s.sol.src > 1e-6; const rows = [];
        for (const id of METER_IDS) { const r = s.readDial(id); rows.push({ id: `z${s.zeroRows.length + rows.length + 1}`, meter: id, range: r.range, div: Number(r.div.toFixed(2)), value: Number((r.div * r.lc).toPrecision(5)), current: cur, t: s.t }); }
        set((st) => ({ zeroRows: [...st.zeroRows, ...rows], acts: st.acts + 1, message: null })); renew();
      },
      /** A pair of readings, as the two selected dials stand: the voltage and the current. What the notebook records is what was read, with what was wrong written beside it. */
      readPoint: () => {
        const s = get(); const o = DIODES[s.dk]; const A = s.readDial(s.am); const V = s.readDial(s.vm); const notes = [];
        const Vd = junctionV(s); const live = s.p.k1.closed && Math.abs(Vd) > 1e-3; const dir = Vd >= 0 ? 'forward' : 'reverse';
        const wa = connected(s.leads, s.am); const wv = connected(s.leads, s.vm); const vpos = voltmeterPosition(s.leads, s.vm, [s.am]);
        const nameA = meterDef(s.am).name.toLowerCase(); const nameV = 'voltmeter';
        if (!s.p.k1.closed) notes.push('key out'); else if (!live) notes.push('no voltage across the diode');
        if (!wa) notes.push(`the ${nameA} is not wired`); if (!wv) notes.push(`the ${nameV} is not wired`);
        if (wv && vpos !== 'diode' && vpos !== 'diode+meter') notes.push(vpos === 'none' ? 'the voltmeter has a terminal free' : 'the voltmeter is across more than the diode');
        if (A.moving || V.moving) notes.push('a needle still moving');
        if (A.stop === 'high' || V.stop === 'high') notes.push(`${A.stop === 'high' ? nameA : nameV} off scale`);
        if ((A.stop === 'low' || V.stop === 'low') && live) notes.push(`${A.stop === 'low' ? nameA : nameV} against its zero stop: wrong way round, or no current in it`);
        if (A.burnt || V.burnt) notes.push(`${A.burnt ? nameA : nameV} burnt out`); if (s.p.d.burnt) notes.push('the diode has failed');
        const warm = warming(s); if (live && Math.abs(warm) > 1.5) notes.push(`diode still ${warm > 0 ? 'warming up' : 'cooling'}`);
        const ok = live && wa && wv && (vpos === 'diode' || vpos === 'diode+meter') && !A.moving && !V.moving && !A.stop && !V.stop && !A.burnt && !V.burnt && !s.p.d.burnt;
        const n = s.rows.length + 1; const k = A.k; const dpI = k >= 1e6 ? 2 : A.lc * k >= 0.5 ? 2 : 3;
        const Ia = Number((A.div * A.lc).toPrecision(5)); const Vv = Number((V.div * V.lc).toPrecision(5));
        const row = {
          id: `${n}`, n, diode: s.dk, label: o.short, dir: live ? dir : '—', V: Number(Vv.toFixed(3)), I: Number((Ia * k).toFixed(dpI)), unit: A.unit, Itxt: `${(Ia * k).toFixed(dpI)} ${A.unit}`,
          am: s.am, vm: s.vm, aRange: A.range, vRange: V.range, Ia, Vv, vpos, vposLabel: { diode: 'the diode', 'diode+meter': 'the diode and the ammeter', other: 'more than that', none: 'nothing (free)' }[vpos], ok, warm: Number(warm.toFixed(2)), t: s.t, rdc: Ia > 0 && Vv > 0 ? Math.round(Vv / Ia) : '',
        };
        const l = loading(row);
        if (l && l.frac > 0.03 && ok) notes.push(l.kind === 'current' ? `voltmeter’s own ${(l.amt * 1e6).toFixed(0)} µA is in this reading` : `voltmeter includes ${(l.amt * 1e3).toFixed(0)} mV across the ammeter`);
        row.note = notes.join('; ');
        set((st) => ({ rows: [...st.rows, row], acts: st.acts + 1, message: null })); renew();
      },
      clearRows: () => { set((s) => ({ rows: [], zeroRows: [], revealed: false, acts: s.acts + 1, message: null })); renew(); },
      dropRow: () => { set((s) => (s.rows.length ? { rows: s.rows.slice(0, -1), acts: s.acts + 1, message: null } : {})); renew(); },
      reveal: () => {
        const s = get(); if (!s.rows.length) return say({ key: 'nothing-yet', tone: 'info', title: 'Nothing to compare yet', detail: 'Record some readings first.' });
        set({ revealed: true, acts: s.acts + 1, message: null }); return renew();
      },
      /** What the bench really is. Never shown until `reveal`; the verifier and the results panel read it. */
      truth: () => {
        const s = get(); const o = DIODES[s.dk]; const a = s.analysis; const Is = a.fwd.map((p) => p.I).filter((I) => I > 0);
        const meters = Object.fromEntries(METER_IDS.map((id) => [id, { zero: s.p[id].zero, gain: s.p[id].gain, R: meterR(id, s.p[id].range) }]));
        return {
          diode: o, T: s.p.d.T, burnt: s.p.d.burnt, meters, kneeModel: Is.length >= 3 ? modelKnee(o, Is) : null, etaModel: Is.length >= 3 ? modelEta(o, Is) : null,
          protect: decR(DEFS.find((d) => d.id === 'pr'), s.p.pr.digits),
        };
      },
      clearNotebook: () => get().clearRows(),
    };
  },
});

export const useDiode = BENCH.useStore;
export const machine = BENCH.machine;

/* A fresh bench puts the first diode back, and the notebook is read for it again. */
useDiode.subscribe((s, prev) => { if (s.bench !== prev.bench) s.renew(); });
