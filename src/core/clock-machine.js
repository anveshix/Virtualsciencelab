/**
 * The simulated clock: running or paused, at some speed, with at most one single-step pending.
 *
 *   running ──PAUSE──▶ paused ──PLAY──▶ running           SPEED n   internal: assigns the multiplier (kept across a pause)
 *                                                         STEP      internal: one small step is requested
 *                                                         STEPPED   internal: the loop has taken that step
 *   RESET (any state): back to running at ×1 with nothing pending — a freshly built bench starts in real time.
 *
 * This used to be three fields on `app` (`speed`, `paused`, `stepOnce`) read and written from the toolbar, the loop and
 * the lab builder. Mirrored as `data-clock` / `data-clock-speed` on <html>.
 */
import { createMachine } from './machine.js';

const fresh = () => ({ speed: 1, step: false });
const speed = (c, v) => ({ ...c, speed: Number(v) || 1 });
const step = (c) => ({ ...c, step: true });
const stepped = (c) => ({ ...c, step: false });

const accepts = (toggle) => ({
  [toggle.event]: toggle.target,
  SPEED: { assign: speed },
  STEP: { assign: step },
  STEPPED: { assign: stepped },
});

export const clockDefinition = {
  id: 'clock',
  initial: 'running',
  context: fresh,
  on: { RESET: { target: 'running', assign: fresh } },
  states: {
    running: { on: accepts({ event: 'PAUSE', target: 'paused' }) },
    paused: { on: accepts({ event: 'PLAY', target: 'running' }) },
  },
};

export const createClockMachine = (opts) => createMachine(clockDefinition, opts);
