/**
 * robot.mjs — a student at the XII-PHY-A03 bench, working the store the interface drives. The verifier uses it to hold the whole bench to the numbers a careful student should
 * get, and then to make each mistake on purpose.
 */
import { useCombination as S } from './engine/useCombination.js';
import { bridgeRobot } from '../../../../shared/bridge/robot.mjs';

export const get = () => S.getState();
export const { settle, setBox, rest, findNull, balance, quickS } = bridgeRobot(get);

/** The circuit of the sheet: eliminator → key → the two outer posts of the bridge; the galvanometer from the middle strip to the jockey. */
export const CELL = [['bat.+', 'key.1'], ['key.2', 'br.L1'], ['br.R2', 'bat.-']];
export const GALVO = [['g.+', 'br.M2'], ['g.-', 'br.J']];
/** The box in the left gap (the unknown in the right) or the other way about. */
export const GAP = { right: ['br.M3', 'br.R1'], left: ['br.L2', 'br.M1'] };
export const boxLeads = (side) => [['box.A', GAP[side][0]], ['box.B', GAP[side][1]]];
/** What stands in a gap: one coil, two in series, two in parallel. */
export const unknownLeads = (arr, side) => {
  const [F, T] = GAP[side];
  return { A: [['ca.A', F], ['ca.B', T]], B: [['cb.A', F], ['cb.B', T]], series: [['ca.A', F], ['ca.B', 'cb.A'], ['cb.B', T]], parallel: [['ca.A', F], ['cb.A', F], ['ca.B', T], ['cb.B', T]] }[arr];
};
/** The whole bench for `arr`, with the box on `boxSide` ('left': coils in the right gap). */
export const bench = (arr, boxSide = 'left') => [...CELL, ...boxLeads(boxSide), ...unknownLeads(arr, boxSide === 'left' ? 'right' : 'left'), ...GALVO];
export const wireUp = (leads) => { for (const [a, b] of leads) get().connect(a, b); };
export const rewire = (leads) => { get().clearLeads(); wireUp(leads); };

/** A fresh bench, time running, notebook empty. */
export function fresh() { get().reset(); get().clearNotebook(); get().setSpeed(1); }

/** Three box settings about a rough S (found with one quick null), as the sheet says: R near what is to be measured, so that the null falls near the middle. */
export function around(S0, n = 3) {
  const base = Math.max(1, Math.round(S0)); const out = [];
  for (let k = -Math.floor(n / 2); out.length < n; k += 1) if (base + k >= 1) out.push(base + k);
  return out;
}

/** One arrangement, as a careful student takes it: a rough S, `n` readings with the box on the left, `m` with the two interchanged. */
export function measure(arr, { n = 3, m = 2, label = arr } = {}) {
  get().setLabel(label);
  rewire(bench(arr, 'left')); const S0 = quickS(5, 'left');
  const Rs = around(S0, n);
  for (const R of Rs) balance(R);
  if (m) { rewire(bench(arr, 'right')); for (const R of around(S0, m)) balance(R); }
  return S0;
}

/** The whole sheet: coil A, coil B, series, parallel, each with the box on both sides. */
export function careful({ pair = 0, supply = 2, interchange = true, order = ['A', 'B', 'series', 'parallel'] } = {}) {
  fresh(); if (pair) get().setPair(pair); get().setSupply(supply); rewire(bench('A', 'left')); rest();
  for (const arr of order) measure(arr, { m: interchange ? 2 : 0 });
  return get().analysis;
}
