/**
 * robot.mjs — a student at the XII-PHY-ACT-A5 bench, working the store the interface drives. The verifier uses it to hold the bench to what a careful student should get, and then to
 * make each mistake the sheet warns about on purpose. (Not shipped to the browser: only the verifier and the probe import it.)
 */
import { usePotential as S } from './engine/usePotential.js';
import { LOOP, METER } from './engine/potential.js';

export const get = () => S.getState();
export const settle = (sec = 4) => get().advance(sec);
export const leadId = (a, b) => get().leads.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))?.id;

/** A fresh table: a new bench, nothing written down, time at ×1. */
export function fresh() { get().clearNotebook(); get().reset(); get().setSpeed(1); }

/** The circuit of the sheet, with the plug out: the loop (with or without the ammeter) and the voltmeter from the end terminal `end` to the jockey. */
export function wireUp({ ammeter = true, end = 'A', rev = false } = {}) {
  get().reset(); get().setSpeed(1); get().setKey(false);
  const loop = LOOP.filter((l) => ammeter || !l.some((p) => p.startsWith('am.'))).map((l) => [...l]);
  if (!ammeter) loop.splice(2, 0, ['rh.C', 'pw.A']);
  for (const [a, b] of loop) get().connect(a, b);
  const post = end === 'A' ? 'pw.A' : 'pw.B';
  get().connect(rev ? 'vm.-' : 'vm.+', post); get().connect(rev ? 'vm.+' : 'vm.-', 'pw.J');
  return get().leads.length;
}

/** The sheet's setting-up: the 1 V range, the rheostat at a chosen slider, the ammeter on its 1 A range, then the voltmeter's zero (jockey lifted) noted. */
export function setUp({ slider = 0.15, vm = 0, am = 1, zero = true } = {}) {
  get().setVmRange(vm); get().setAmRange(am); get().setSlider(slider);
  get().pressJockey(false); get().setKey(true); settle(4);
  if (zero) { get().readZero(); }
}

/** One reading as the sheet says: lift, move, press for an instant, wait for the needle, record, lift, and the plug out between readings. */
export function readAt(cm, { eye = 'centre', hold = 3, keyOut = true } = {}) {
  get().setEye(eye); get().pressJockey(false); get().setJockey(cm); get().setKey(true); get().pressJockey(true); settle(hold); get().readPotential();
  get().pressJockey(false); if (keyOut) { get().setKey(false); settle(2); }
  return get().rows.at(-1);
}

/** The seven positions of the sheet. */
export const SHEET = [10, 25, 40, 55, 70, 85, 99.5];
export function run(positions = SHEET, o = {}) { for (const cm of positions) readAt(cm, o); return get().analysis; }
