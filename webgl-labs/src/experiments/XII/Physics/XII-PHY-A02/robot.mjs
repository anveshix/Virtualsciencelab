/**
 * robot.mjs — a student at the XII-PHY-A02 bench, working the store the interface drives. The verifier uses it to hold the whole bench to the numbers a careful student should
 * get, and then to make each mistake on purpose.
 */
import { useMetreBridge as S } from './engine/useMetreBridge.js';
import { BOX } from '../../../../shared/bridge/bridgeKit.js';

export const get = () => S.getState();

/** The circuit of the sheet: eliminator → key → the two outer posts of the bridge; the box in the left gap, the wire in the right; the galvanometer from the middle strip to the jockey. */
export const CELL = [['bat.+', 'key.1'], ['key.2', 'br.L1'], ['br.R2', 'bat.-']];
export const BOX_LEFT = [['box.A', 'br.L2'], ['box.B', 'br.M1']];
export const BOX_RIGHT = [['box.A', 'br.M3'], ['box.B', 'br.R1']];
export const WIRE_RIGHT = [['w.A', 'br.M3'], ['w.B', 'br.R1']];
export const WIRE_LEFT = [['w.A', 'br.L2'], ['w.B', 'br.M1']];
export const GALVO = [['g.+', 'br.M2'], ['g.-', 'br.J']];
export const STANDARD = [...CELL, ...BOX_LEFT, ...WIRE_RIGHT, ...GALVO];
export const SWAPPED = [...CELL, ...BOX_RIGHT, ...WIRE_LEFT, ...GALVO];
export const wireUp = (leads = STANDARD) => { for (const [a, b] of leads) get().connect(a, b); };

/** A fresh bench, time running, notebook empty. */
export function fresh() { get().reset(); get().clearNotebook(); get().setSpeed(1); }
export const settle = (sec = 3) => get().advance(sec);

/** Take the plugs of the box out so that it is marked `R` ohms (greedy, largest first). */
export function setBox(R) {
  let left = R; const order = BOX.coils.map((c, k) => [c, k]).sort((a, b) => b[0] - a[0]);
  const plugs = BOX.coils.map(() => true);
  for (const [c, k] of order) if (c <= left + 1e-9) { plugs[k] = false; left -= c; }
  for (let k = 0; k < plugs.length; k += 1) get().togglePlug('box', k, plugs[k]);
  return left;
}

/** The rest of the galvanometer's needle, key out. */
export function rest() { if (get().p.key.closed) get().setKey(false); get().pressJockey(false); settle(3); get().readZeros(); }

/**
 * Find the null as a student does: lift, move, press for an instant, look at the needle, and halve the step — the protective resistor in for the first look, out for the last.
 * Returns the jockey's place in cm.
 */
export function findNull({ start = 50, prot = true, steps = 14 } = {}) {
  let lo = 2; let hi = 98; let x = start;
  const z = get().zeroRows.filter((r) => !r.current); const restDiv = z.length ? z.reduce((a, r) => a + r.div, 0) / z.length : 30;
  /* tap the key and the jockey together for a look, then lift both for a few seconds while moving */
  const needle = () => { get().setJockey(x); get().setKey(true); get().pressJockey(true); settle(2.5); const d = get().readDial('g').div - restDiv; get().pressJockey(false); get().setKey(false); settle(3); return d; };
  if (prot) get().setProt(true);
  for (let i = 0; i < steps; i += 1) {
    if (i === 6) get().setProt(false);
    const d = needle();
    if (Math.abs(d) < 0.15 && !get().p.g.prot) break;
    if (d > 0) hi = x; else lo = x;                       // the needle right of its rest means the jockey is to the right of the null
    x = (lo + hi) / 2;
  }
  /* then the last millimetres: look, and move by what the needle says (about 2.4 divisions a centimetre) until it is back at its rest */
  get().setProt(false);
  for (let k = 0; k < 6; k += 1) { const d = needle(); if (Math.abs(d) < 0.4) break; x -= d / 2.4; }
  get().pressJockey(false); get().setJockey(x); get().setKey(true);
  return x;
}

/** One balance reading at the box setting `R`: find the null, press the jockey, wait for the needle, record, lift, plug out. */
export function balance(R, { start = 50, eye = 'centre' } = {}) {
  get().setEye(eye); setBox(R); const x = findNull({ start, prot: true });
  get().pressJockey(true); settle(3); get().readBalance(); get().pressJockey(false); get().setKey(false); settle(20);
  return x;
}

/** The screw gauge and the board scale, as in A01. */
export function gauge({ places = [0, 1, 2, 3], angles = [0, 90], zeroTimes = 2 } = {}) {
  get().setRatchet(true); get().setInJaws(false);
  for (let i = 0; i < zeroTimes; i += 1) { get().setOpening(0.8); get().closeJaws(); get().readGauge(); }
  get().setInJaws(true);
  for (const p of places) for (const a of angles) { get().setPlace(p); get().setAngle(a); get().setOpening(1.0); get().closeJaws(); get().readGauge(); }
}
export function lengths(times = 3) { for (const c of ['A', 'B']) { get().setClamp(c); for (let i = 0; i < times; i += 1) get().readLength(); } }

/** The whole sheet: five readings with the wire in the right gap and the box in the left, then the two interchanged and five more; then D and L. */
export function careful({ wire = 'constantan', Rs = [4, 5, 6, 7, 8], interchange = true, supply = 2 } = {}) {
  fresh(); wireUp(); if (wire !== get().p.w.which) get().setWire(wire);
  get().setSupply(supply); rest();
  for (const R of Rs) balance(R);
  if (interchange) {
    get().clearLeads(); wireUp(SWAPPED);
    for (const R of Rs) balance(R);
  }
  gauge(); lengths();
  return get().analysis;
}
