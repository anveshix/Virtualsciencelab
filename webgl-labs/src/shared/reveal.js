/**
 * reveal.js — "show what the eye cannot": a teaching aid a bench may offer (the current in a circuit), off until asked
 * for, and gone with the bench. The light paths of the optics benches are a control of their own, as they always were.
 */
import { createMachine } from './machine/machine.js';

export const reveal = createMachine({
  id: 'reveal',
  initial: 'off',
  states: {
    off: { on: { TOGGLE: 'on' } },
    on: { on: { TOGGLE: 'off', OFF: 'off' } },
  },
});
reveal.reflect('data-reveal');

/** What this bench can show, by name, or null. */
let offered = null;
const heard = new Set();
const tell = () => { for (const f of heard) f(); };

export function offerReveal(what) {
  offered = what; tell();
  return () => {
    offered = null;
    if (reveal.can('OFF')) reveal.send('OFF');
    tell();
  };
}
export const revealOffer = () => offered;
export const revealState = () => reveal.state;
export function watchReveal(cb) {
  heard.add(cb);
  const stop = reveal.subscribe(cb);
  return () => { heard.delete(cb); stop(); };
}
