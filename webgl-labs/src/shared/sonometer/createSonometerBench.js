/**
 * createSonometerBench — the store of a sonometer. The state is physical: which wire is on the box, how many weights hang from its pulley, how dry the pulley is, where the movable bridge
 * stands, where the rider sits, what is driving the wire (a fork that was struck a moment ago, or the mains through a magnet) and what the wire is doing about it (physics.js, solved every
 * frame: the response of its modes, the rider thrown or dancing, the wire creeping if it is held past its elastic limit). What the student does with it is theirs: strike a fork, slide the
 * bridge, read the two bridge edges against the scale from where their eye is, write down what they believe the mass was. `analysis` is what their notebook comes to (the lab supplies the
 * analyser); what the wire really was is shown only after `reveal`.
 *
 * Three machines: DRIVE (idle ⇄ driving: a fork is ringing, or the supply is on), RIDER (on the wire → thrown off, until a new one is put on), WIRE (sound → stretched past its limit, or burnt by
 * the mains: only a new wire undoes it).
 *
 *   const { useStore, drive, rider, wire, reseed } = createSonometerBench({ code, seed, drive: 'fork' | 'mains', analyse, empty, … });
 */
import { create } from 'zustand';
import { mulberry32, gaussian } from '../numerics.js';
import { createMachine } from '../machine/machine.js';
import * as S from './physics.js';

export const DRIVE = { id: 'sonometer-drive', initial: 'idle', states: { idle: { on: { START: 'driving' } }, driving: { on: { START: {}, STOP: 'idle' } } }, on: { RESET: 'idle' } };
export const RIDER = { id: 'sonometer-rider', initial: 'on', states: { on: { on: { THROW: 'thrown', PLACE: {} } }, thrown: { on: { PLACE: 'on' } } }, on: { RESET: 'on' } };
export const WIRE = { id: 'sonometer-wire', initial: 'sound', states: { sound: { on: { YIELD: 'stretched', BURN: 'burnt' } }, stretched: { on: { YIELD: {}, BURN: 'burnt' } }, burnt: { on: {} } }, on: { REPLACE: 'sound' } };

const lim = (x, a, b) => Math.min(b, Math.max(a, x));
/** A number from whatever a control sent, or null: a cleared field or a bad event must never put NaN in the bench. */
const fin = (x) => { const n = Number(x); return x !== null && x !== '' && Number.isFinite(n) ? n : null; };
const readScale = (x, z) => Math.round((x + 0.0002 * z) / S.LC) * S.LC;            // an edge against the scale: half a millimetre, and an eye's judgement of 0.2 mm
const SIDE = { up: 1, down: -1, free: 0 };
const SURFACES = ['pad', 'bench']; const COUNTS = ['weights', 'both']; const SOURCES = ['transformer', 'mains']; const DRIVERS = ['permanentMagnet', 'electromagnet'];
const oneOf = (list, x) => list.includes(x);

export function createSonometerBench({
  code, seed, drive = 'fork', hangerKg = 0.5, weightKg = 0.5, maxWeights = 8, wires = S.WIRE_IDS, defaultWire = 'steel', defaultFork = 'f256', defaultWeights = 1, defaultSpan = 0.2,
  analyse, empty, fresh = () => ({}), extend = () => ({}), register = true,
}) {
  let rng = mulberry32(seed); const rnd = () => rng();
  const driveM = createMachine(DRIVE, { register, warn: () => {} }); const riderM = createMachine(RIDER, { register, warn: () => {} }); const wireM = createMachine(WIRE, { register, warn: () => {} });
  let memoKey = ''; let memo = null;

  const useStore = create((set, get) => {
    const say = (msg) => set((s) => ({ acts: s.acts + 1, message: { ...msg, at: s.acts + 1 } }));
    const baseState = (wireId) => {
      driveM.reset(); riderM.reset(); wireM.reset(); memoKey = '';
      const hidden = S.freshHidden(rnd, gaussian, { maxWeights });
      return {
        t: 0, wireId, hidden, nW: defaultWeights, pulley: 'up', oiled: false, span: defaultSpan, approach: 0, riderX: 0.5, riderState: riderM.state, driveState: driveM.state, wireState: wireM.state, creep: 0,
        forkId: defaultFork, surface: 'pad', strike: null, benchStrikes: 0, mains: { dev: 0 }, supply: 'off', source: 'transformer', driver: 'permanentMagnet', amps: 0.5, magnetX: 0.5, count: 'weights',
        view: { A: 0, peak: 0, modes: [], dwell: 0, fd: 0, throws: [] }, rows: [], revealed: false, analysis: empty, ...fresh(rnd),
      };
    };
    const paramsOf = (s) => { const key = `${s.wireId}|${s.bench}`; if (key !== memoKey) { memo = S.derive(s.wireId, s.hidden); memoKey = key; } return memo; };
    /** The physical state of the wire now: the span between the bridges and the wire's real length across them, the tension, the mass per unit length. */
    const physical = (s) => {
      const P = paramsOf(s); const m = S.hungKg(s.hidden, s.nW, hangerKg, weightKg);
      const T = S.tensionOf(m, s.hidden.phi, SIDE[s.pulley], s.oiled); const x0 = S.X_LEFT; const x1 = S.X_LEFT + s.span; const L = s.span + s.hidden.edgeL + s.hidden.edgeR;
      return { P, m, T, x0, x1, L, mu: S.muOn(P, s.hidden, x0, x1, s.creep) };
    };
    const mainsHz = (s) => s.hidden.mainsMean + s.mains.dev;
    /** What drives the wire at time t: the components, or none. */
    const compsOf = (s, ph, t) => {
      if (drive === 'fork') return driveM.matches('driving') && s.strike ? S.forkComps(S.FORKS[s.forkId], s.hidden, s.forkId, s.strike.surface, s.strike.t, t) : [];
      return driveM.matches('driving') ? S.mainsComps(ph.P, s.driver, mainsHz(s), s.amps) : [];
    };
    const couplingOf = (s, L) => (drive === 'fork' ? S.endCoupling : (n) => S.magnetCoupling(n, L, s.magnetX));
    const respond = (s, ph, comps) => S.response(ph.P, { L: ph.L, T: ph.T, mu: ph.mu, comps, xr: s.riderX, coupling: couplingOf(s, ph.L) });

    /** Bench time forward by `total` seconds. */
    const integrate = (total) => {
      const s = get(); const v = s.view; let t = s.t; let left = total; let creep = s.creep; let dev = s.mains.dev;
      while (left > 1e-12) {
        const dt = Math.min(S.DT, left); left -= dt; t += dt;
        const cur = { ...s, t, creep, mains: { dev } }; const ph = physical(cur);
        if (drive === 'mains') dev = S.mainsStep({ dev }, dt, gaussian(rnd)).dev;
        const rate = S.creepRate(ph.P, ph.T); if (rate > 0) { creep += rate * dt; if (creep > 5e-4) wireM.send('YIELD'); }
        if (drive === 'fork' && driveM.matches('driving') && s.strike && t - s.strike.t > 6 * S.FORK_TAU) driveM.send('STOP');
        const comps = compsOf({ ...cur, mains: { dev } }, ph, t); const r = respond(cur, ph, comps); const fd = comps.length ? comps[0].f : 0;
        const tauW = fd ? S.modeQ(ph.P, 1) / (Math.PI * fd) : 0.2; const k = 1 - Math.exp(-dt / tauW);
        v.A += (r.atRider - v.A) * k; v.peak += (r.peak - v.peak) * k; v.modes = r.modes; v.fd = fd;
        if (riderM.matches('on')) { v.dwell = v.A > S.A_THROW ? v.dwell + dt : Math.max(0, v.dwell - dt); if (v.dwell > S.THROW_DWELL) { riderM.send('THROW'); v.dwell = 0; v.throws.push({ approach: s.approach, span: s.span, over: comps.length > 1 && respond(cur, ph, [comps[1]]).atRider > respond(cur, ph, [comps[0]]).atRider }); } }
      }
      set({ t, creep, mains: { dev }, riderState: riderM.state, driveState: driveM.state, wireState: wireM.state });
    };
    const reflow = () => { const s = get(); const ph = physical(s); const r = respond(s, ph, compsOf(s, ph, s.t)); s.view.modes = r.modes; };

    const api = { set, get, say, rnd, integrate, physical, compsOf, respond, mainsHz, driveM, riderM, wireM };
    const s0 = baseState(defaultWire);

    return {
      ...s0, speed: 1, eye: 'each', message: null, acts: 0, bench: 0,

      /* ── time ───────────────────────────────────────────────────────────── */
      tick: (dt) => { const s = get(); if (s.speed) integrate(Math.min(dt, 0.1) * s.speed); },
      /** For scripts and tests: bench time forward, whatever the speed. */
      advance: (seconds) => integrate(seconds),
      setSpeed: (v) => { const n = Number(v); if (S.SPEEDS.includes(n)) set({ speed: n }); },
      setEye: (e) => { if (S.EYE_IDS.includes(e)) set((s) => ({ eye: e, acts: s.acts + 1, message: null })); },

      /* ── the bench ──────────────────────────────────────────────────────── */
      /** Another wire on the box: the notebook was of the wire that was there, so it starts again. */
      setWire: (id) => {
        if (!wires.includes(id) || !S.WIRES[id]) return;
        /* The apparatus around the wire stays as the student set it; the wire, and what it had been through, are new. After a burn the lead goes back to the transformer. */
        set((s) => ({ ...baseState(id), ...(drive === 'mains' ? { driver: s.driver, amps: s.amps, magnetX: s.magnetX, source: s.wireState === 'burnt' ? 'transformer' : s.source } : {}), count: s.count, speed: s.speed, eye: s.eye, bench: s.bench + 1, acts: s.acts + 1, message: { key: 'new-wire', tone: 'info', title: `${S.WIRES[id].label} on the box`, detail: 'The notebook starts again: its readings were of another wire.', at: s.acts + 1 } }));
      },
      newWire: () => get().setWire(get().wireId),
      setLoad: (n) => {
        const s = get(); const v = fin(n); if (v === null) return; const nn = lim(Math.round(v), 0, maxWeights); if (nn === s.nW) return;
        set({ nW: nn, pulley: nn > s.nW ? 'up' : 'down', acts: s.acts + 1, message: null }); s.view.throws.length = 0; reflow();
      },
      addWeight: () => (get().nW >= maxWeights ? say({ key: 'all-on', tone: 'info', title: `All ${maxWeights} weights are on`, detail: 'There are no more on the tray.' }) : get().setLoad(get().nW + 1)),
      removeWeight: () => (get().nW <= 0 ? say({ key: 'none-on', tone: 'info', title: 'No weights on the hanger', detail: 'Only the hanger hangs from the wire.' }) : get().setLoad(get().nW - 1)),
      /** Oil for the pulley: its friction drops to a fifth. */
      oil: () => { if (get().oiled) return say({ key: 'oiled', tone: 'info', title: 'The pulley is already oiled', detail: 'It turns about as freely as it will.' }); set((s) => ({ oiled: true, acts: s.acts + 1, message: { key: 'oil', tone: 'ok', title: 'Pulley oiled', detail: 'It now holds the wire back much less.', at: s.acts + 1 } })); return undefined; },
      /** A tap on the pulley and the wire: whatever was holding the wire back lets go, and the tension is the weight. */
      tap: () => { set((s) => ({ pulley: 'free', acts: s.acts + 1, message: { key: 'tap', tone: 'ok', title: 'Tapped the pulley', detail: 'The wire has slipped over it to where the weights pull it.', at: s.acts + 1 } })); reflow(); },
      /** Which mass goes in the notebook as the tension's: the weights only, or the weights and the hanger. */
      setCount: (v) => { if (oneOf(COUNTS, v)) set((s) => ({ count: v, acts: s.acts + 1, message: null })); },
      /** The movable bridge: the span between the bridges' inner edges, in cm on the scale. */
      nudgeSpan: (mm) => { const d = fin(mm); if (d !== null) get().setSpan(get().span * 100 + d / 10); },
      setSpan: (cm) => {
        const v = fin(cm); if (v === null) return;
        const s = get(); const m = lim(Math.round(v / 100 / S.SPAN.step) * S.SPAN.step, S.SPAN.min, S.SPAN.max); if (Math.abs(m - s.span) < 1e-9) return;
        set({ span: m, approach: m > s.span ? 1 : -1, acts: s.acts + 1, message: null });
      },
      /** The rider's place along the span (a fraction of it). */
      setRider: (x) => { if (riderM.matches('thrown')) return say({ key: 'rider-gone', tone: 'warn', title: 'The rider has been thrown off', detail: 'Put a new one on the wire.' }); const v = fin(x); if (v !== null) set({ riderX: lim(Math.round(v * 100) / 100, 0.05, 0.95) }); return undefined; },
      /** A new rider, at the middle of the span or where it was. */
      newRider: () => { riderM.send('PLACE'); set((s) => ({ riderState: riderM.state, acts: s.acts + 1, message: null })); get().view.dwell = 0; },
      centreRider: () => { riderM.send('PLACE'); set((s) => ({ riderState: riderM.state, riderX: 0.5, acts: s.acts + 1, message: null })); get().view.dwell = 0; },

      /* ── the fork ───────────────────────────────────────────────────────── */
      setFork: (id) => { if (!(id in S.FORKS)) return; set((s) => ({ forkId: id, strike: null, acts: s.acts + 1, message: null })); get().view.throws.length = 0; driveM.send('STOP'); set({ driveState: driveM.state }); },
      setSurface: (v) => { if (oneOf(SURFACES, v)) set({ surface: v }); },
      /** Strike the fork (on the pad or on the bench) and press its stem on the box. */
      strikeFork: () => {
        const s = get(); if (drive !== 'fork') return;
        const bench = s.surface === 'bench'; set({ strike: { t: s.t, surface: s.surface }, benchStrikes: s.benchStrikes + (bench ? 1 : 0) }); driveM.send('START'); set({ driveState: driveM.state });
        say(bench ? { key: 'bench-strike', tone: 'warn', title: 'Struck on the bench', detail: 'It rings louder, with a clang of overtones in it, and the fork is knocked about: use the rubber pad.' } : { key: 'struck', tone: 'ok', title: `Fork of ${S.FORKS[s.forkId]} Hz struck on the rubber pad`, detail: 'Its stem is pressed on the box: it rings down in about half a minute.' });
      },

      /* ── the supply (mains labs) ────────────────────────────────────────── */
      setDriver: (id) => { if (oneOf(DRIVERS, id)) set((s) => ({ driver: id, acts: s.acts + 1, message: null })); },
      setAmps: (a) => { const v = fin(a); if (v !== null) set({ amps: lim(Math.round(v * 10) / 10, 0.1, 2) }); },
      setMagnet: (x) => { const v = fin(x); if (v !== null) set({ magnetX: lim(Math.round(v * 100) / 100, 0.05, 0.95) }); },
      setSource: (v) => { if (oneOf(SOURCES, v)) set((s) => ({ source: v, acts: s.acts + 1, message: null })); },
      switchOn: () => {
        const s = get();
        if (wireM.matches('burnt')) return say({ key: 'burnt', tone: 'warn', title: 'The wire is burnt through', detail: 'Fit a new wire.' });
        if (s.source === 'mains') {
          wireM.send('BURN'); driveM.send('STOP'); set({ wireState: wireM.state, driveState: driveM.state, supply: 'off' });
          return say({ key: 'mains-direct', tone: 'warn', title: 'The wire was connected to the mains', detail: 'It melts through in a flash and the fuse goes: 230 V on a thin wire is lethal. Fit a new wire, and always use the step-down transformer.' });
        }
        if (s.supply === 'on') return undefined;
        driveM.send('START'); set((x) => ({ supply: 'on', driveState: driveM.state, acts: x.acts + 1, message: null }));
        if (!S.mainsComps(physical(s).P, s.driver, mainsHz(s), s.amps).length) return say({ key: 'no-pull', tone: 'warn', title: 'The electromagnet does nothing to a brass wire', detail: 'It attracts only iron: a brass wire is not pulled at all. Fit the steel (soft-iron) wire, or use the horseshoe magnet.' });
        return undefined;
      },
      switchOff: () => { driveM.send('STOP'); set((s) => ({ supply: 'off', driveState: driveM.state, acts: s.acts + 1, message: null })); },

      /* ── the notebook ───────────────────────────────────────────────────── */
      renew: () => set((s) => ({ analysis: analyse({ rows: s.rows, revealed: s.revealed, wireId: s.wireId, hangerKg, weightKg, state: s }) })),
      /** Both bridges' inner edges read against the scale from where the eye is, now. */
      record: () => {
        const s = get(); const ph = physical(s); const comps = compsOf(s, ph, s.t); const par0 = S.parallax(s.eye, ph.x0); const par1 = S.parallax(s.eye, ph.x1);
        const xl = readScale(ph.x0 + par0, gaussian(rnd)); const xr = readScale(ph.x1 + par1, gaussian(rnd));
        const fd = drive === 'fork' ? S.FORKS[s.forkId] * (1 + s.hidden.forkErr[s.forkId]) : (s.driver === 'electromagnet' ? 2 : 1) * mainsHz(s);
        const nStar = Math.max(1, Math.round((2 * ph.L * fd) / Math.sqrt(ph.T / ph.mu)));
        const Lres = S.resonantL(ph.P, nStar, fd, ph.T, ph.mu); const Lres1 = S.resonantL(ph.P, 1, fd, ph.T, ph.mu); const edges = s.hidden.edgeL + s.hidden.edgeR;
        const here = respond(s, ph, comps); const at = respond({ ...s }, { ...ph, L: Lres, mu: ph.mu }, comps.length ? comps : [{ f: fd, a: 1 }]);
        const n = s.rows.length + 1; const dir = s.approach; const sides = [...new Set(s.view.throws.map((x) => x.approach))]; const over = s.view.throws.some((x) => x.over); s.view.throws.length = 0;
        const row = {
          id: `${n}`, n, bench: s.bench, wireId: s.wireId, forkId: drive === 'fork' ? s.forkId : null, driver: drive === 'mains' ? s.driver : null, nW: s.nW, counted: s.count === 'both', amps: s.amps, magnetX: s.magnetX,
          xl, xr, lcm: (xr - xl) * 100, eye: s.eye, approach: dir, sides, rider: riderM.state, riderX: s.riderX, ringing: comps.length > 0, surface: drive === 'fork' ? (s.strike?.surface ?? null) : null, oiled: s.oiled, source: s.source,
          hidden: {
            span: s.span, L: ph.L, T: ph.T, mu: ph.mu, mKg: ph.m, mode: nStar, fd, lRes: (Lres - edges) * 100, lRes1: (Lres1 - edges) * 100, dev: (s.span - (Lres - edges)) * 1000, A: s.view.A, peak: s.view.peak,
            ratio: at.atRider > 0 ? here.atRider / at.atRider : 0, over, shift: (par1 - par0) * 1000, phi: s.hidden.phi, pulley: s.pulley, creep: s.creep, wire: s.wireState, t: s.t, strikeAge: s.strike ? s.t - s.strike.t : null,
            P: ph.P, hanger: hangerKg + s.hidden.hangDev,
          },
        };
        set((x) => ({ rows: [...x.rows, row], acts: x.acts + 1, message: { key: 'recorded', tone: 'ok', title: `Row ${n}: ${row.lcm.toFixed(2)} cm`, detail: `${S.WIRES[s.wireId].label}, ${s.nW} weight${s.nW === 1 ? '' : 's'} on the hanger.`, at: x.acts + 1 } }));
      },
      dropRow: () => set((s) => (s.rows.length ? { rows: s.rows.slice(0, -1), acts: s.acts + 1, message: null } : {})),
      clearRows: () => set((s) => ({ rows: [], revealed: false, acts: s.acts + 1, message: null })),
      clearNotebook: () => get().clearRows(),
      reveal: () => {
        const s = get(); if (!s.rows.length) return say({ key: 'nothing-yet', tone: 'info', title: 'Nothing to compare yet', detail: 'Record some resonant lengths first.' });
        set({ revealed: true, acts: s.acts + 1, message: null }); return undefined;
      },
      /** What the bench really is: for the verifier (and the results panel, only after `reveal`). */
      truth: () => { const s = get(); return { ...physical(s), hidden: s.hidden, view: s.view }; },
      machines: () => ({ drive: driveM.state, rider: riderM.state, wire: wireM.state }),
      ...extend(api),
    };
  });

  /* The notebook is read again whenever what it is made of changes. */
  useStore.subscribe((s, prev) => { if (s.rows !== prev.rows || s.revealed !== prev.revealed || s.bench !== prev.bench) s.renew(); });
  const reseed = (n = seed) => { rng = mulberry32(n); };
  return { useStore, drive: driveM, rider: riderM, wire: wireM, reseed };
}
