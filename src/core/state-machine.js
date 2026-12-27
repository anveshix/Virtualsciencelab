/**
 * Experiment state machine (§22).
 * INITIALISED → READY → RUNNING → MEASURING → OBSERVATION → CALCULATION
 *            → RESULT → ASSESSMENT → COMPLETED
 * RESET / RETRY are legal from anywhere.
 *
 * The legality table below is the same data it always was; it is now the definition of a real machine
 * (src/core/machine.js), so the state is mirrored as `data-experiment` on <html>, shows up in
 * `__vlab.snapshot()` with the events that would be accepted next, and every refused step is counted. The class keeps
 * the interface the rest of the app was written against: `state`, `can()`, `to()`, `reset()`, `history`, `furthest`.
 */
import { createMachine } from './machine.js';

export const STATES = Object.freeze({
  INITIALISED: 'INITIALISED',
  READY: 'READY',
  RUNNING: 'RUNNING',
  MEASURING: 'MEASURING',
  OBSERVATION: 'OBSERVATION',
  CALCULATION: 'CALCULATION',
  RESULT: 'RESULT',
  ASSESSMENT: 'ASSESSMENT',
  COMPLETED: 'COMPLETED',
});

const FORWARD = {
  INITIALISED: ['READY'],
  READY: ['RUNNING', 'MEASURING'],
  RUNNING: ['MEASURING', 'READY'],
  MEASURING: ['OBSERVATION', 'RUNNING', 'READY'],
  OBSERVATION: ['CALCULATION', 'RUNNING', 'READY', 'MEASURING'],
  CALCULATION: ['RESULT', 'OBSERVATION'],
  RESULT: ['ASSESSMENT', 'OBSERVATION', 'CALCULATION'],
  ASSESSMENT: ['COMPLETED', 'RESULT'],
  COMPLETED: ['ASSESSMENT'],
};

/** One event per state, named after the state it leads to. Every state accepts READY (reset / retry) and itself. */
export const EXPERIMENT_DEFINITION = {
  id: 'experiment',
  initial: STATES.INITIALISED,
  on: { READY: STATES.READY },
  states: Object.fromEntries(Object.keys(STATES).map((s) => [s, { on: Object.fromEntries([...(FORWARD[s] || []), s].map((t) => [t, t])) }])),
};

export class ExperimentMachine {
  constructor(onChange) {
    this.machine = createMachine(EXPERIMENT_DEFINITION, { warn: () => {} });   // refusals are reported by to(), once, in the old words
    this.history = [this.state];
    this.onChange = onChange || (() => {});
  }

  get state() { return this.machine.state; }

  can(next) {
    return this.machine.can(next);                // READY (RESET / RETRY) and "stay where you are" are in every state's table
  }

  to(next, meta = {}) {
    if (!STATES[next]) throw new Error(`Unknown state: ${next}`);
    const prev = this.state;
    if (!this.can(next)) {
      console.warn(`[state] illegal transition ${prev} → ${next}`);
      this.machine.send(next);                    // refused — and counted, so it shows up in __vlab.snapshot().experiment.refused
      return false;
    }
    this.history.push(next);
    this.machine.send(next, meta);
    this.onChange(next, prev, meta);
    return true;
  }

  reset() {
    const prev = this.state;
    this.history.push('RESET');
    this.machine.send(STATES.READY, { reset: true });
    this.onChange(this.state, prev, { reset: true });
  }

  /** Furthest point reached, for the progress ring. */
  get furthest() {
    const order = Object.keys(STATES);
    return this.history.reduce((max, s) => Math.max(max, order.indexOf(s)), 0);
  }
}

export const STATE_LABELS = {
  INITIALISED: 'Loading',
  READY: 'Ready',
  RUNNING: 'Running',
  MEASURING: 'Measuring',
  OBSERVATION: 'Observations',
  CALCULATION: 'Calculating',
  RESULT: 'Result',
  ASSESSMENT: 'Assessment',
  COMPLETED: 'Completed',
};
