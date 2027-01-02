/**
 * robot.mjs — a student at the XII-PHY-A01 bench, working the store the interface drives. The verifier uses it to hold the whole bench to the numbers a careful student should
 * get, and then to make each mistake on purpose.
 */
import { useResistivity as S } from './engine/useResistivity.js';

export const get = () => S.getState();

/** The circuit of the sheet: eliminator → key → rheostat (A and the slider) → ammeter → wire → eliminator; the voltmeter across the wire. */
export const STANDARD = [
  ['bat.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.+'], ['am.-', 'w.A'], ['w.B', 'bat.-'],
  ['vm.+', 'w.A'], ['vm.-', 'w.B'],
];
export const wireUp = (leads = STANDARD) => { for (const [a, b] of leads) get().connect(a, b); };

/** A fresh bench, time paused unless asked, notebook empty. */
export function fresh() { get().reset(); get().clearNotebook(); get().setSpeed(1); }

/** Let the needles settle. */
export const settle = (sec = 4) => get().advance(sec);

/** The zero of both meters, with the key out, on the range each is set to. */
export function zeros() { if (get().p.key.closed) get().setKey(false); settle(3); get().readZeros(); }

/** The screw gauge, the way the sheet says: zero error with the jaws closed (twice), then the wire at four places and two turns, each closed on with the ratchet. */
export function gauge({ places = [0, 1, 2, 3], angles = [0, 90], zeroTimes = 2 } = {}) {
  get().setRatchet(true); get().setInJaws(false);
  for (let i = 0; i < zeroTimes; i += 1) { get().setOpening(0.8); get().closeJaws(); get().readGauge(); }
  get().setInJaws(true);
  for (const p of places) for (const a of angles) {
    get().setPlace(p); get().setAngle(a); get().setOpening(1.0); get().closeJaws(); get().readGauge();
  }
}

/** The length against the board's scale: each clamp, three times. */
export function lengths(times = 3) {
  for (const c of ['A', 'B']) { get().setClamp(c); for (let i = 0; i < times; i += 1) get().readLength(); }
}

/** Readings of I and V at a number of slider settings: key in, wait for the needles, read, key out, let the wire cool. */
export function readings({ sliders = [0.55, 0.42, 0.3, 0.2, 0.1, 0.04], hold = 2.5, cool = 45, supply = 3 } = {}) {
  get().setSupply(supply);
  for (const x of sliders) {
    get().setSlider(x); get().setKey(true); settle(hold); get().readMeters(); get().setKey(false); settle(cool);
  }
}

/** The whole sheet. */
export function careful(opts = {}) {
  fresh(); wireUp(); if (opts.wire) get().setWire(opts.wire);
  zeros(); gauge(opts.gauge); lengths();
  readings(opts.readings);
  return get().analysis;
}
