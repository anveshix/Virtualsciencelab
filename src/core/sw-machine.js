/**
 * The service worker, as the page sees it.
 *
 *   idle ──REGISTER──▶ registering ──ACTIVE──▶ active ──UPDATED──▶ updated
 *     │                     └──FAILED──▶ failed             (UPDATED is also accepted while registering)
 *     └──UNSUPPORTED──▶ unsupported
 *
 * `updated` means a newer worker took over while this page was open: the page's own scripts are the old ones and the
 * cache now holds the new ones, so the student is told to reload between experiments (never reloaded mid-experiment).
 */
import { createMachine } from './machine.js';

export const swDefinition = {
  id: 'sw',
  initial: 'idle',
  states: {
    idle: { on: { REGISTER: 'registering', UNSUPPORTED: 'unsupported' } },
    registering: { on: { ACTIVE: 'active', FAILED: 'failed', UPDATED: 'updated' } },
    active: { on: { UPDATED: 'updated' } },
    updated: {},
    failed: {},
    unsupported: {},
  },
};

export const createSwMachine = (opts) => createMachine(swDefinition, opts);
