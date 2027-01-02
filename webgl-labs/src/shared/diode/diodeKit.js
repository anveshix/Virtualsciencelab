/**
 * diodeKit.js — what a diode bench of the kit has on it: the diodes on the shelf (a silicon rectifier, a germanium signal diode, a red LED) with the numbers that make each what it is,
 * the milliammeter, microammeter and voltmeters a student chooses between, and which way a voltmeter has been connected — read from the leads, as the student could read it from their circuit.
 * Pure.
 */

/**
 * The diodes. `is`, `n`, `rs`: the junction's saturation current at 25 °C, its ideality factor and the resistance of the bulk beside it; `leak`: what lies across it; `Eg`: the band gap
 * that sets how its current changes with temperature; `rating`/`ratingR` the forward and reverse current it is made for, `burn`/`burnR` the current that fails it if it goes on for half a
 * second; `theta` K/W and `tau` s: how it warms. (A 1N4007 is 0.60 V at 1 mA and 0.72 V at 10 mA; an OA79 0.22 V and 0.35 V; a red LED 1.74 V and 1.92 V.)
 */
export const DIODES = [
  { id: 'si', label: 'silicon diode 1N4007', short: 'Silicon 1N4007', is: 9e-9, n: 2.0, rs: 0.05, leak: 1.2e7, Eg: 1.11, rating: 0.5, ratingR: 1, burn: 3, burnR: 3, theta: 120, tau: 15, body: '#141414', band: '#e5e7eb' },
  { id: 'ge', label: 'germanium diode OA79', short: 'Germanium OA79', is: 3.6e-6, n: 1.5, rs: 4, leak: 3e6, Eg: 0.67, rating: 0.05, ratingR: 0.05, burn: 0.25, burnR: 0.1, theta: 400, tau: 12, body: '#a8cfe0', band: '#111111', glass: true, bv: 100, ibv: 1e-3 },
  { id: 'led', label: 'red LED', short: 'Red LED', is: 4e-19, n: 1.9, rs: 8, leak: 1e10, Eg: 1.9, rating: 0.03, ratingR: 0.001, burn: 0.12, burnR: 0.01, theta: 350, tau: 10, body: '#ef4444', glow: '#ff2a2a', band: '#e5e7eb', led: true, bv: 5.6, ibv: 1e-5, nbv: 0.25 },
];

/** The meters of the bench. A milliammeter and a microammeter are marked in their own units (`k` turns amperes into them); the first voltmeter has a 1 V and a 3 V range, the second 15 V. */
export const METERS = [
  { id: 'ma', kind: 'ammeter', name: 'Milliammeter', unit: 'mA', ranges: [{ fs: 0.03, div: 30, r: 3.3, k: 1e3 }, { fs: 0.003, div: 30, r: 33, k: 1e3 }] },
  { id: 'ua', kind: 'ammeter', name: 'Microammeter', unit: 'µA', ranges: [{ fs: 50e-6, div: 50, r: 2000, k: 1e6 }] },
  { id: 'vf', kind: 'voltmeter', name: 'Voltmeter 0–1 V / 0–3 V', rPerV: 10000, ranges: [{ fs: 1, div: 50 }, { fs: 3, div: 30 }] },
  { id: 'vr', kind: 'voltmeter', name: 'Voltmeter 0–15 V', rPerV: 10000, ranges: [{ fs: 15, div: 30 }] },
];
export const UNIT_K = { ma: 1e3, ua: 1e6 };                                  // amperes → what the meter is marked in
export const UNIT_NAME = { ma: 'mA', ua: 'µA' };
export const VT = 0.025693;                                                  // kT/q at 25 °C, volts

/**
 * Where a voltmeter has been put, from the leads alone: across 'diode' (its two clips), across the 'diode+meter' (the diode and the ammeter that is in series with it), across 'other'
 * (the diode and the protective resistor, or anything else), or 'none' (a terminal of it has no lead).
 */
export function voltmeterPosition(leads, vm, seriesMeters = ['ma', 'ua']) {
  const up = new Map(); const find = (a) => { if (!up.has(a)) up.set(a, a); let r = a; while (up.get(r) !== r) r = up.get(r); up.set(a, r); return r; };
  for (const l of leads) { const x = find(l.a); const y = find(l.b); if (x !== y) up.set(x, y); }
  const has = (name) => leads.some((l) => l.a === name || l.b === name);
  if (!has(`${vm}.+`) || !has(`${vm}.-`)) return 'none';
  const P = find(`${vm}.+`); const M = find(`${vm}.-`); const A = find('d.1'); const B = find('d.2');
  if ((P === A && M === B) || (P === B && M === A)) return 'diode';
  for (const m of seriesMeters) {
    const mp = find(`${m}.+`); const mm = find(`${m}.-`);
    for (const [near, far] of [[mp, mm], [mm, mp]]) {
      if (near === A && ((M === B && P === far) || (P === B && M === far))) return 'diode+meter';
      if (near === B && ((M === A && P === far) || (P === A && M === far))) return 'diode+meter';
    }
  }
  return 'other';
}

/** Is a meter in the circuit at all: a lead at each of its terminals. */
export const connected = (leads, id) => leads.some((l) => l.a === `${id}.+` || l.b === `${id}.+`) && leads.some((l) => l.a === `${id}.-` || l.b === `${id}.-`);
