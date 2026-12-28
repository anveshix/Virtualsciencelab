/**
 * balanceKit.js — an electronic balance for the bench: what is on the pan, the balance's own offset, what the TARE key has taken off, and the weighings the student writes down.
 * Pure state and arithmetic, plus the actions to merge into a pendulum bench's `extend`. The display is a function of that state and the bench clock (the cell rings for a moment
 * after the pan changes), so what the panel shows is worked out, never stored.
 */
import { gaussian } from '../numerics.js';
import { DIGITAL, digitalDisplay } from '../measure/instruments.js';
import { ALL_BOBS, massOf } from './physics.js';

const clip = (x) => Math.max(-2.5, Math.min(2.5, x));

/** The state a new bench starts the balance in; `rnd` is the bench's seeded stream. */
export const balanceFresh = (rnd) => ({ pan: null, panAt: -10, panNoise: 0, balZero: DIGITAL.zeroSd * clip(gaussian(rnd)), tare: 0, tared: false, tareLoaded: false });

/** What is on the pan, in grams. */
export const loadOf = (s) => (s.pan ? massOf(ALL_BOBS[s.pan]) * 1000 : 0);
/** What the display shows now. */
export const balanceOf = (s) => digitalDisplay(loadOf(s), { zero: s.balZero, tare: s.tare, noise: s.panNoise, age: s.t - s.panAt });

/** The actions: `shelf` is the ids of the bobs that may be put on the pan. */
export function balanceActions({ set, get, say, rnd }, shelf) {
  const sample = () => DIGITAL.noiseSd * clip(gaussian(rnd));
  return {
    /** Put a bob on the pan (or take it off: 'none'). The bob on the thread cannot be on the pan. */
    setPan: (id) => {
      const s = get(); const want = id === 'none' || id === null ? null : id;
      if (want !== null && !shelf.includes(want)) return undefined;
      if (want === s.pan) return undefined;
      if (want !== null && want === s.bobId) return say({ key: 'on-thread', tone: 'info', title: 'That bob is on the thread', detail: 'Hang another bob first; then this one is free to weigh.' });
      set({ pan: want, panAt: s.t, panNoise: want ? sample() : 0, acts: s.acts + 1, message: null });
      return undefined;
    },
    /** The TARE key: whatever the pan now carries, with the balance's own offset, becomes zero. */
    tareBalance: () => { const s = get(); set({ tare: loadOf(s) + s.balZero + s.panNoise, tared: true, tareLoaded: s.pan !== null, acts: s.acts + 1, message: null }); },
    /** Write down what the display shows, and whether the cell had settled and the balance had been tared on an empty pan. */
    recordMass: () => {
      const s = get(); if (!s.pan) return say({ key: 'pan-empty', tone: 'info', title: 'Nothing on the pan', detail: 'Put a bob on the balance first, wait for the stability mark, and then write the figure down.' });
      const d = balanceOf(s); if (d.over) return say({ key: 'over', tone: 'warn', title: 'Over the range', detail: 'The balance weighs up to 200 g.' });
      set({ weighs: [...s.weighs, { n: s.weighs.length + 1, bob: s.pan, obs: d.value, stable: d.stable, tared: s.tared && !s.tareLoaded }], acts: s.acts + 1, message: null });
      return undefined;
    },
    clearMasses: () => set((s) => ({ weighs: [], acts: s.acts + 1, message: null })),
  };
}
