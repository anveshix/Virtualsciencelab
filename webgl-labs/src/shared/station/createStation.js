/**
 * createStation — what every bench on the station kit shares: time integrated in small steps, the notebook, the true values behind "reveal".
 *
 * A lab supplies the physics as plain functions of the state; this supplies what would otherwise be repeated in every lab: a clock that never integrates a long
 * frame in one step, a seeded generator (the same bench gives the same readings), a notebook whose rows are what the student READ, an analysis computed only from
 * those rows, lifecycles as state machines (`machines`, mirrored into the store under their names), and true values that stay hidden until asked for.
 */
import { create } from 'zustand';
import { createMachine } from '../machine/machine.js';
import { gaussian, mulberry32 } from '../numerics.js';

export function createStation({
  code, seed = 1,
  hidden = () => ({}),          // (rnd, g) → truths drawn once for the bench
  fresh = () => ({}),           // (hidden) → the visible state of an unused bench
  step,                         // (state, dt, api) → patch | null
  read,                         // (state, api) → { row, note? } | { refuse: [key, title, detail, tone?] }
  analyse = () => null,         // (rows, state) → analysis
  extend = () => ({}),          // (api) → actions
  machines = {},                // { name: definition }
  speed = 1, sub = 0.01, minRows = 1, keep = [],
}) {
  let rng = mulberry32(seed);
  const rnd = () => rng();
  const g = () => gaussian(rng);
  const prefix = code.toLowerCase();
  const fsm = Object.fromEntries(Object.entries(machines).map(([k, def]) => [k, createMachine({ ...def, id: `${prefix}:${k}` }, { warn: () => {} })]));
  const states = () => Object.fromEntries(Object.entries(fsm).map(([k, m]) => [k, m.state]));

  const useStore = create((set, get) => {
    const say = (key, tone, title, detail = '') => set({ message: { key, tone, title, detail, at: get().acts } });
    const act = (patch = {}) => set({ ...patch, acts: get().acts + 1 });
    const api = { set, get, rnd, g, fsm, say, act };

    /** Integrate `seconds` of bench time in steps no longer than `sub`, then publish the changes once. */
    const run = (seconds) => {
      if (!step || seconds <= 0) { set({ t: get().t + Math.max(0, seconds) }); return; }
      const n = Math.max(1, Math.ceil(seconds / sub - 1e-9)); const h = seconds / n;
      let s = get(); const acc = {};
      for (let i = 0; i < n; i += 1) {
        const p = step(s, h, api);
        if (p) Object.assign(acc, p);
        s = { ...get(), ...acc, ...states() };
      }
      set({ ...acc, ...states(), t: get().t + seconds });
    };

    const withRows = (rows, extra = {}) => set({ ...extra, rows, analysis: analyse(rows, get()) });

    let freshKeys = [];
    const startState = () => {
      rng = mulberry32(seed);
      const h = hidden(rnd, g);
      for (const m of Object.values(fsm)) m.reset();
      const bench = fresh(h); freshKeys = Object.keys(bench);
      return { hidden: h, ...bench, ...states(), t: 0 };
    };
    const first = startState();
    const actions = extend(api);
    /* Fields, actions and machine states share one store: a name used twice silently replaces one with another (after a reset, if not before). */
    const clash = [...Object.keys(fsm).filter((k) => freshKeys.includes(k) || k in actions), ...Object.keys(actions).filter((k) => freshKeys.includes(k))];
    if (clash.length) throw new Error(`[${code}] used twice in the store: ${[...new Set(clash)].join(', ')}`);

    return {
      speed, eye: 'centre', rows: [], revealed: false, acts: 0, message: null,
      ...first,
      analysis: analyse([], first),
      tick: (dt) => { const s = get().speed; if (s > 0) run(Math.min(Math.max(dt, 0), 0.05) * s); },
      advance: (seconds) => run(seconds),
      setSpeed: (v) => set({ speed: v }),
      setEye: (v) => act({ eye: v }),
      record: () => {
        const r = read(get(), api);
        if (!r) return null;
        if (r.refuse) { const [key, title, detail, tone = 'warn'] = r.refuse; act(); say(key, tone, title, detail); return null; }
        const s = get(); const row = { id: s.acts + 1, ...r.row };
        act(); withRows([...s.rows, row]);
        say('recorded', 'ok', 'Reading recorded', r.note ?? '');
        return row;
      },
      dropRow: () => { const r = get().rows; if (!r.length) return; act(); withRows(r.slice(0, -1)); say('struck', 'muted', 'Last row struck out'); },
      clearRows: () => { act(); withRows([]); },
      clearNotebook: () => { act(); withRows([], { revealed: false }); },
      reveal: () => {
        if (get().rows.length < minRows) { act(); say('nothing-yet', 'note', 'Nothing to compare yet', `Record at least ${minRows === 1 ? 'a reading' : `${minRows} readings`} of your own first.`); return; }
        act({ revealed: true }); say('revealed', 'note', 'The true values are shown with your results', '');
      },
      reset: () => {
        const prev = get(); const kept = Object.fromEntries(['rows', 'revealed', 'analysis', 'speed', 'eye', ...keep].map((k) => [k, prev[k]]));
        set({ ...startState(), ...kept, acts: prev.acts + 1, message: null });
      },
      ...actions,
    };
  });
  for (const [k, m] of Object.entries(fsm)) m.subscribe((state) => useStore.setState({ [k]: state }));
  return { useStore, fsm };
}

/** The message just said, until the next thing is done; else what the bench itself has to say. */
export const stationStatus = (s, fallback) => (s.message && s.message.at === s.acts ? s.message : fallback(s));

/** Parallax: what an eye off the line of sight adds to a reading, in the units of the scale. */
export const parallaxOf = (eye, amount) => ({ left: -amount, right: amount })[eye] ?? 0;

export const SPEEDS = [0, 1, 4, 16];
