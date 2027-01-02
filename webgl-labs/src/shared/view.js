/**
 * view.js — whether the panels are over the bench (the working view) or put away so the bench has the whole window
 * (to look closely, or to show a class on a projector). F switches, Esc comes back.
 */
import { createMachine } from './machine/machine.js';

export const view = createMachine({
  id: 'view',
  initial: 'panels',
  states: {
    panels: { on: { TOGGLE: 'focus' } },
    focus: { on: { TOGGLE: 'panels', EXIT: 'panels' } },
  },
});
view.reflect('data-view');

export const watchView = (cb) => view.subscribe(cb);
export const viewState = () => view.state;

/** Keys that are commands here, and the controls whose keys belong to whoever is typing. */
const COMMANDS = new Map([['f', 'TOGGLE'], ['F', 'TOGGLE'], ['i', 'REVEAL'], ['I', 'REVEAL'], ['Escape', 'EXIT']]);
const TYPING = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/** What a key press means, if anything: TOGGLE or EXIT for the view, REVEAL for what the eye cannot see. Pure. A slider is not typing. */
export function viewKey({ key, ctrlKey, metaKey, altKey, target }) {
  if (ctrlKey || metaKey || altKey || target?.isContentEditable) return null;
  if (TYPING.has(target?.tagName) && target.type !== 'range') return null;
  return COMMANDS.get(key) ?? null;
}
