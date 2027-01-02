/**
 * createCircuitBench — the store of a circuit bench. The state is physical: which leads join which posts, the state of every part (the slider, the plug, the range
 * switch, the temperature of a wire, the needle of a meter, whether a fuse has blown), and the circuit those make, SOLVED (net.js, mna.js) after every change and every
 * frame. The student does the rest: wire it, close the key, read the meters, and find out what a mistake does — to the readings and to the equipment.
 *
 * A lab gives it the parts (`defs`), its own extra state (`fresh`) and its own actions (`extend`); this supplies the wiring, the clock, the meters, the lifecycle of the
 * bench as a machine (dead → live → tripped, and back by replacing what failed), and the reading of a dial by an eye.
 *
 *   const { useStore, machine } = createCircuitBench({ code, seed, defs, fresh, extend, keep });
 */
import { create } from 'zustand';
import { mulberry32 } from '../numerics.js';
import { createMachine } from '../machine/machine.js';
import { KINDS, LEAD_R, allTerminals } from './parts.js';
import { solveBench, stepParts, POST_LEADS, leadsAt } from './net.js';
import { tap, readNeedle, STOP_LO, STOP_HI } from './meters.js';

/** The life of a bench: nothing flowing, current flowing, or something has failed. The events come from the physics (the solved circuit) except REPLACE, which is the student's. */
export const MACHINE = {
  id: 'circuit',
  initial: 'dead',
  states: {
    dead: { on: { ENERGISE: 'live', TRIP: 'tripped' } },
    live: { on: { DEENERGISE: 'dead', TRIP: 'tripped' } },
    tripped: { on: { REPLACE: 'dead' } },
  },
  on: { RESET: 'dead' },
};
const LIVE_A = 1e-6;                                     // below a microampere nothing is flowing

export function createCircuitBench({
  code, seed, defs, speed = 4, register = true, fresh = () => ({}), extend = () => ({}), keep = [], leadR = LEAD_R, maxStep = 0.1,
}) {
  const solve = (p, leads) => solveBench(defs, p, leads, leadR);
  let rng = mulberry32(seed);
  const rnd = () => rng();
  const machine = createMachine(MACHINE, { register, warn: () => {} });
  const terminals = allTerminals(defs);
  const label = (name) => terminals.find((t) => t.value === name)?.label ?? name;
  const part = (id) => defs.find((d) => d.id === id);
  const initialParts = () => Object.fromEntries(defs.map((d) => [d.id, KINDS[d.kind].init(d, rnd)]));
  const sync = (sol) => {
    const live = sol.src > LIVE_A;
    if (live && machine.matches('dead')) machine.send('ENERGISE');
    else if (!live && machine.matches('live')) machine.send('DEENERGISE');
  };

  const useStore = create((set, get) => {
    const commit = (patch, msg = null) => set((s) => {
      const n = { ...s, ...patch };
      const sol = solve(n.p, n.leads);
      sync(sol);
      return { ...patch, sol, power: machine.state, acts: s.acts + 1, message: msg ? { ...msg, at: s.acts + 1 } : null };
    });
    const say = (msg) => set((s) => ({ acts: s.acts + 1, message: { ...msg, at: s.acts + 1 } }));
    const baseState = () => {
      machine.reset();
      const p = initialParts();
      return { p, leads: [], leadSeq: 1, sel: { a: '', b: '' }, t: 0, incidents: [], eye: 'centre', message: null, acts: 0, power: machine.state, ...fresh(rnd), sol: solve(p, []) };
    };
    const api = { set, get, commit, say, rnd, defs, part, terminals, label, machine };

    return {
      ...baseState(), speed, bench: 0,

      /* ── time ───────────────────────────────────────────────────────────── */
      tick: (dt) => {
        const s = get(); if (!s.speed) return;
        const total = Math.min(dt, 0.1) * s.speed;
        const steps = Math.max(1, Math.ceil(total / maxStep)); const h = total / steps;
        let p = s.p; const events = [];
        for (let i = 0; i < steps; i += 1) {
          const r = stepParts(defs, p, solve(p, s.leads), h, rnd);
          p = r.p; events.push(...r.events);
        }
        const sol = solve(p, s.leads);
        sync(sol);
        /* A failure is an event whenever it happens (a part that is replaced can fail again); a warning is told once. */
        const news = events.filter((e) => e.trip || !s.incidents.some((i) => i.key === e.key));
        if (news.some((e) => e.trip)) machine.send('TRIP');
        const patch = { p, sol, t: s.t + total, power: machine.state };
        if (news.length) {
          const e = news.find((x) => x.trip) ?? news[0];          // a failure is the headline, whatever else happened in the same instant
          Object.assign(patch, {
            incidents: [...s.incidents.filter((i) => !news.some((x) => x.key === i.key)), ...news.map((x) => ({ key: x.key, text: x.text, t: s.t + total, trip: Boolean(x.trip) }))], acts: s.acts + 1,
            message: { at: s.acts + 1, key: e.key, tone: e.trip ? 'bad' : 'warn', title: e.trip ? 'Something has failed' : 'Take care', detail: e.text },
          });
        }
        set(patch);
      },
      advance: (seconds) => { for (let left = seconds; left > 1e-9;) { const k = Math.min(0.1, left); left -= k; const s = get(); const sp = s.speed; set({ speed: 1 }); get().tick(k); set({ speed: sp }); } },
      setSpeed: (v) => set({ speed: Number(v) }),
      setEye: (e) => set((s) => ({ eye: e, acts: s.acts + 1, message: null })),

      /* ── wiring ─────────────────────────────────────────────────────────── */
      connect: (a, b) => {
        const s = get();
        const known = new Set(terminals.map((t) => t.value));
        if (!known.has(a) || !known.has(b)) return say({ key: 'no-post', tone: 'warn', title: 'Choose two posts', detail: 'A lead joins two binding posts: choose both.' });
        if (a === b) return say({ key: 'same-post', tone: 'warn', title: 'That is one post', detail: 'A lead has to go from one post to another.' });
        if (s.leads.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))) return say({ key: 'twice', tone: 'info', title: 'Those two are already joined', detail: 'A second lead between the same posts would change nothing.' });
        if (leadsAt(s.leads, a).length >= POST_LEADS || leadsAt(s.leads, b).length >= POST_LEADS) return say({ key: 'full', tone: 'warn', title: 'That post is full', detail: `A binding post takes ${POST_LEADS} leads at most. Take one off, or use another post that is at the same potential.` });
        return commit({ leads: [...s.leads, { id: s.leadSeq, a, b }], leadSeq: s.leadSeq + 1, sel: { a: '', b: '' } }, { key: 'lead', tone: 'info', title: 'Lead fixed', detail: `${label(a)} to ${label(b)}.` });
      },
      selectPost: (name) => {
        const s = get();
        if (!s.sel.a) return commit({ sel: { a: name, b: '' } });
        if (s.sel.a === name) return commit({ sel: { a: '', b: '' } });
        return get().connect(s.sel.a, name);
      },
      setSel: (which, name) => commit({ sel: { ...get().sel, [which]: name } }),
      setSelA: (name) => get().setSel('a', name), setSelB: (name) => get().setSel('b', name),
      connectSelected: () => get().connect(get().sel.a, get().sel.b),
      disconnect: (id) => { const s = get(); if (!s.leads.some((l) => l.id === id)) return; commit({ leads: s.leads.filter((l) => l.id !== id) }, { key: 'unlead', tone: 'info', title: 'Lead taken off', detail: 'The two posts are no longer joined by it.' }); },
      clearLeads: () => { if (get().leads.length) commit({ leads: [] }, { key: 'unwired', tone: 'info', title: 'Every lead taken off', detail: 'The parts stand as they were, unconnected.' }); },

      /* ── parts ──────────────────────────────────────────────────────────── */
      setPart: (id, patch, msg = null) => { const s = get(); commit({ p: { ...s.p, [id]: { ...s.p[id], ...patch } } }, msg); },
      setRange: (id, k) => get().setPart(id, { range: Number(k) }),
      /** Take a plug out of a resistance box, or put it back: a plug in short-circuits its coil. */
      togglePlug: (id, k, to) => { const s = get(); const ps = s.p[id]; if (!ps?.plugs) return; const plugs = ps.plugs.map((v, i) => (i === Number(k) ? (to === undefined ? !v : Boolean(to)) : v)); get().setPart(id, { plugs }); },
      /** A tap on the case frees a needle held by its pivots. */
      tapMeter: (id) => { const s = get(); const ps = s.p[id]; const n = KINDS[part(id).kind].dial(part(id), ps).div; commit({ p: { ...s.p, [id]: { ...ps, ...tap(ps, ps.target ?? 0, rnd, n) } } }, { key: 'tapped', tone: 'info', title: 'You tapped the case', detail: 'The needle is free of its jewels and has settled where the current puts it.' }); },
      /** Put right what has failed: a new fuse, a new meter. Whatever caused it is still there. */
      replace: () => {
        const s = get();
        if (!machine.can('REPLACE')) return say({ key: 'nothing', tone: 'info', title: 'Nothing has failed', detail: 'There is nothing to replace.' });
        const p = {}; for (const d of defs) { const ps = s.p[d.id]; const made = { ...ps, ...(ps.blown ? { blown: false, heat: 0 } : {}), ...(ps.burnt ? { burnt: false, over: 0, theta: 0, vel: 0 } : {}) }; p[d.id] = KINDS[d.kind].renew && (ps.blown || ps.burnt) ? KINDS[d.kind].renew(d, made) : made; }
        machine.send('REPLACE');
        return commit({ p }, { key: 'replaced', tone: 'info', title: 'Replaced', detail: 'A new fuse is in and any burnt meter or diode has been exchanged. If the circuit is still wrong it will fail again.' });
      },

      /* ── reading ────────────────────────────────────────────────────────── */
      /** What a student reads off a dial now: the needle's place on the scale in divisions (to a fifth, a little unsure, off by parallax if the eye is to one side). `value` and `lc` are in SI units; `k` turns them into what the scale is marked in (a milliammeter: 1000). */
      readDial: (id) => {
        const s = get(); const d = part(id); const ps = s.p[id]; const k = KINDS[d.kind]; const dial = k.dial(d, ps);
        const r = readNeedle(ps.theta, s.eye, rnd);
        const stop = ps.theta <= STOP_LO * dial.div + 0.05 ? 'low' : ps.theta >= STOP_HI * dial.div - 0.05 ? 'high' : null;
        const mid = dial.centre ? dial.div / 2 : 0;
        return { id, div: r.div, dev: r.div - mid, value: (r.div - mid) * dial.lc, centre: Boolean(dial.centre), unit: dial.unit, range: ps.range, fs: dial.fs, n: dial.div, lc: dial.lc, k: dial.k ?? 1, apparent: r.apparent, stop, moving: !ps.still, burnt: ps.burnt, eye: s.eye };
      },
      /** Everything, for the verifier and for the reveal: never shown. */
      peek: () => { const s = get(); return { sol: s.sol, p: s.p, power: machine.state, t: s.t, leads: s.leads }; },

      reset: () => {
        rng = mulberry32(seed);
        set((s) => { const next = baseState(); for (const k of keep) next[k] = s[k]; return { ...next, speed: s.speed, bench: s.bench + 1 }; });
      },

      ...extend(api),
    };
  });
  return { useStore, machine, defs, terminals };
}
