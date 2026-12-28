/**
 * robot.mjs — a student at the XII-PHY-A02 bench, working the store the interface drives. The verifier uses it to hold the whole bench to the numbers a careful student should
 * get, and then to make each mistake on purpose.
 */
import { useMetreBridge as S } from './engine/useMetreBridge.js';
import { bridgeRobot } from '../../../../shared/bridge/robot.mjs';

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
export const settle = (sec = 3) => get().advance(sec);
export function fresh() { get().reset(); get().clearNotebook(); get().setSpeed(1); }

export const { setBox, rest, findNull, balance } = bridgeRobot(get);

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
