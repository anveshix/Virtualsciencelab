/**
 * robot.mjs — a student at the XII-PHY-ACT-A4 bench, working the store the interface drives. The verifier uses it to hold the whole bench to the numbers a careful student
 * should get, and then to make each mistake on purpose.
 */
import { useAssembly as S } from './engine/useAssembly.js';

export const get = () => S.getState();

/** The circuit of the sheet: battery → key → rheostat (A and the slider) → ammeter → resistor → battery; the voltmeter across the resistor. */
export const STANDARD = [['cell.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.+'], ['am.-', 'load.A'], ['load.B', 'cell.-'], ['vm.+', 'load.A'], ['vm.-', 'load.B']];
export const wireUp = (leads = STANDARD) => { for (const [a, b] of leads) get().connect(a, b); };

/** A fresh bench, time at ×1, notebook empty. */
export function fresh() { get().reset(); get().clearNotebook(); get().setSpeed(1); }

/** Let the needles settle. */
export const settle = (sec = 4) => get().advance(sec);

/** The zero of both meters, with the plug out, on the range each is set to. */
export function zeros() { if (get().p.key.closed) get().setKey(false); settle(3); get().readZeros(); }

/** Readings of I and V at a number of slider settings: plug in, wait for the needles, read, plug out. */
export function readings({ sliders = [1, 0.7, 0.4, 0.1], hold = 4 } = {}) {
  for (const x of sliders) { get().setSlider(x); get().setKey(true); settle(hold); get().readMeters(); get().setKey(false); settle(1); }
}

/** The whole sheet: the circuit made with the plug out, checked, zeros noted, four settings read. */
export function careful(opts = {}) {
  fresh(); wireUp(opts.leads); get().checkDiagram(); zeros(); readings(opts.readings);
  return get().analysis;
}
