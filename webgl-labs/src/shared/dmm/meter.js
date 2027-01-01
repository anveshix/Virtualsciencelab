/**
 * dmm/meter.js — a hand-held digital multimeter (3½ digits) and what it does to whatever its probes touch. Pure: no DOM, no React, no clock, no Math.random.
 *
 * A reading is never looked up: each display is a solve of the little circuit the meter forms with the test point. The voltage ranges are 10 MΩ across the probes (a
 * source with a resistance of its own reads a little low); the current ranges are a shunt in the path (a burden that takes some of the supply, and a fuse that blows if
 * the meter is put across a supply instead of in line); the resistance ranges drive 0.45 V through a resistor of their own and read the voltage across the probes (so a
 * junction that needs more than 0.45 V never conducts, a live circuit corrupts the reading, and fingers on both legs put a body in parallel); the diode range is 1 mA
 * with room for 3.2 V; continuity is the lowest resistance range with a buzzer. The red lead belongs in the VΩ socket for everything but current, and in the A socket for
 * current: in the wrong one the meter reads nothing, breaks a circuit it was put in, or shorts a supply through its shunt.
 */
export const VT = 0.025693;                       // kT/q at 25 °C, volts
export const R_IN = 1e7;                          // Ω: every voltage range
export const E_OHM = 0.45;                        // V: what the resistance ranges open-circuit at
export const E_DIODE = 3.2;                       // V: the compliance of the diode range
export const I_DIODE = 1e-3;                      // A: its test current
export const BEEP_BELOW = 50;                     // Ω
export const OPEN = 1e12;
export const FUSE_A = 0.315;                      // A: the fuse in the current socket's mA path; the 10 A path is fused at 10 A
export const SAMPLE = 0.4;                        // s between one display and the next

const rg = (fs, lc, scale, dp, unit, extra = {}) => ({ fs, lc, scale, dp, unit, max: extra.max ?? Math.round(fs / lc) - 1, ...extra });
export const RANGES = {
  vdc: [rg(2, 0.001, 1, 3, 'V'), rg(20, 0.01, 1, 2, 'V'), rg(250, 1, 1, 0, 'V', { max: 250 })],
  vac: [rg(2, 0.001, 1, 3, 'V'), rg(20, 0.01, 1, 2, 'V'), rg(250, 1, 1, 0, 'V', { max: 250 })],
  aac: [rg(0.2, 0.0001, 0.001, 1, 'mA', { shunt: 1, fuse: FUSE_A }), rg(10, 0.01, 1, 2, 'A', { shunt: 0.01, fuse: 10, max: 1000 })],
  ohm: [rg(200, 0.1, 1, 1, 'Ω'), rg(2e3, 1, 1e3, 3, 'kΩ'), rg(2e4, 10, 1e3, 2, 'kΩ'), rg(2e5, 100, 1e3, 1, 'kΩ'), rg(2e6, 1e3, 1e6, 3, 'MΩ')],
  cont: [rg(200, 0.1, 1, 1, 'Ω')],
  diode: [rg(3, 0.001, 1, 3, 'V', { max: 2999 })],
};
export const RANGE_NAMES = {
  vdc: ['2 V', '20 V', '250 V'], vac: ['2 V', '20 V', '250 V'], aac: ['200 mA', '10 A'], ohm: ['200 Ω', '2 kΩ', '20 kΩ', '200 kΩ', '2 MΩ'], cont: ['buzzer'], diode: ['diode test'],
};
export const FUNC_NAMES = { off: 'Off', vdc: 'V⎓', vac: 'V∼', aac: 'A∼', ohm: 'Ω', cont: 'Continuity', diode: 'Diode' };
export const rangeOf = (func, k) => (RANGES[func] ? RANGES[func][Math.min(Math.max(k ?? 0, 0), RANGES[func].length - 1)] : null);
export const topRange = (func) => Math.max(0, (RANGES[func]?.length ?? 1) - 1);

/** The dial: sixteen positions at 22.5°, clockwise from the top. */
export const POSITIONS = [
  ['off', 0, 'OFF'], ['vdc', 2, '250'], ['vdc', 1, '20'], ['vdc', 0, '2'], ['vac', 2, '250'], ['vac', 1, '20'], ['vac', 0, '2'], ['aac', 1, '10'],
  ['aac', 0, '200m'], ['ohm', 4, '2M'], ['ohm', 3, '200k'], ['ohm', 2, '20k'], ['ohm', 1, '2k'], ['ohm', 0, '200'], ['cont', 0, '•))'], ['diode', 0, '▶|'],
].map(([func, range, label], k) => ({ func, range, k, angle: k * 22.5, label }));
export const positionOf = (func, range) => Math.max(0, POSITIONS.findIndex((p) => p.func === func && (func === 'off' || func === 'cont' || func === 'diode' || p.range === Math.min(range ?? 0, RANGES[func].length - 1))));
export const fullName = (func, range) => (func === 'off' ? 'Off' : func === 'cont' || func === 'diode' ? FUNC_NAMES[func] : `${FUNC_NAMES[func]} ${RANGE_NAMES[func][Math.min(range, RANGE_NAMES[func].length - 1)]}`);

/** What the display shows for `counts` on `r`. */
export function text(counts, r, overload) {
  if (overload) return 'OL';
  return ((counts * r.lc) / r.scale).toFixed(r.dp);
}

/** A junction: the voltage it drops at 1 mA (vf1), its ideality n and the bulk resistance rs beside it. The current at V across the whole (bulk resistance included), and the voltage for a current. */
export function junctionI(d, V) {
  if (V <= 0) return 0;
  const ex = (vj) => 1e-3 * Math.exp(Math.min((vj - d.vf1) / (d.n * VT), 60));
  if (!(d.rs > 0)) return ex(V);
  let lo = 0; let hi = V;
  for (let k = 0; k < 80; k += 1) { const vj = (lo + hi) / 2; if (ex(vj) > (V - vj) / d.rs) hi = vj; else lo = vj; }
  return (V - (lo + hi) / 2) / d.rs;
}
export const junctionV = (d, I) => d.vf1 + d.n * VT * Math.log(I / 1e-3) + I * (d.rs ?? 0);

/** The current a two-terminal device draws at V from the meter's own source, with its red lead on the anode when `polarity` is 'forward'. */
export function deviceI(dev, V, polarity) {
  const G = (dev.leakG ?? 0) + (dev.rp ? 1 / dev.rp : 0);
  if (dev.open) return 1e-13 * V + G * V;
  if (dev.short) return V / (dev.rShort ?? 1);
  return (polarity === 'reverse' ? 0 : junctionI(dev, V)) + G * V + 1e-13 * V;
}

/** The voltage a range reads of a source the probes are across: { E, R, ac } (or null if nothing there drives it). */
export function thevenin(test, connection) {
  if (test.kind === 'source') return { E: test.E, R: test.R, ac: Boolean(test.ac) };
  if (test.kind === 'loop') {
    if (connection === 'series') return { E: test.E, R: test.Rs + test.R, ac: Boolean(test.ac) };                // the probes are across the break: the whole supply is across them
    return { E: (test.E * test.R) / (test.R + test.Rs), R: (test.R * test.Rs) / (test.R + test.Rs), ac: Boolean(test.ac) };   // across the load
  }
  return null;
}
/** What flows through the meter's current path when it is put to the test point by its shunt (`shunt` Ω in all). */
function pathCurrent(test, connection, shunt) {
  if (test.kind === 'source') return connection === 'series' ? 0 : test.E / (test.R + shunt);              // across a supply: a short circuit; in line with nothing else: no loop
  if (test.kind === 'loop') return connection === 'series' ? test.E / (test.Rs + test.R + shunt) : test.E / (test.Rs + shunt);   // across the load the shunt shorts it
  return 0;
}

/** The voltage across a capacitor t seconds after the meter began to drive it, in the meter's polarity: the resistance ranges drive 0.45 V through the range's own resistor, the diode range 1 mA. */
export function capVoltage(func, range, test) {
  const r = rangeOf(func, range); const vc0 = test.vc0 ?? 0;
  if (!r || !['ohm', 'cont', 'diode'].includes(func)) return vc0;
  const G = 1 / test.rleak + (test.rp ? 1 / test.rp : 0); const Rp = 1 / G;
  if (func === 'diode') { const tau = Rp * test.C; return Math.min(E_DIODE, I_DIODE * Rp * (1 - Math.exp(-test.t / tau)) + vc0 * Math.exp(-test.t / tau)); }
  const lowR = func === 'cont' ? 100 : r.fs / 2; const Vf = (E_OHM * Rp) / (lowR + Rp); const tau = test.C * ((lowR * Rp) / (lowR + Rp));
  return Vf + (vc0 - Vf) * Math.exp(-test.t / tau);
}

const blank = (func) => ({ func, text: '', counts: 0, overload: false, beep: false, amps: 0, blow: false, unit: '', value: 0, off: false, live: false, breaks: false, open: false });

/**
 * Put the meter to a test point.
 *   m     { func, range, jack ('VΩ'|'A'), cal: { gain:{func}, zero:{func} (counts), lead (Ω) }, noise (a standard normal draw), blown (the fuse) }
 *   test  { kind: 'open' }                                          the probes in the air
 *         { kind: 'source', E, R, ac }                              a cell, a supply
 *         { kind: 'loop', E, Rs, R, ac }                            a supply driving a load in a loop (Rs: the supply's own resistance)
 *         { kind: 'res' | 'wire', R, rp? }                          a passive thing; rp: a resistance in parallel (fingers on both legs)
 *         { kind: 'device', dev: { vf1, n, rs, leakG?, open?, short?, rShort?, rp? }, polarity }
 *         { kind: 'cap', C, rleak, t, vc0, rp? }                    a capacitor t seconds after the probes touched it (vc0: what it holds, in the meter's polarity)
 *   connection 'parallel' (across) or 'series' (in line).
 * Returns { text, counts, overload, beep, amps, blow, unit, value, off, live, breaks (the meter has opened the circuit it is in line with), open }.
 */
export function measure(m, test, connection = 'parallel') {
  const { func } = m; const out = blank(func);
  if (func === 'off') return { ...out, off: true };
  const r = rangeOf(func, m.range); out.unit = r.unit;
  const jack = m.jack ?? 'VΩ'; const cal = m.cal ?? {}; const lead = cal.lead ?? 0;
  const gain = 1 + (cal.gain?.[func] ?? 0); const zero = (cal.zero?.[func] ?? 0) * r.lc; const jit = (m.noise ?? 0) * 0.6 * r.lc;
  const put = (v) => { const counts = Math.round((v * gain + zero + jit) / r.lc); out.value = v; out.counts = counts; out.overload = Math.abs(counts) > r.max; out.text = text(counts, r, out.overload); return out; };
  const over = () => { out.overload = true; out.text = 'OL'; return out; };
  const kind = test.kind ?? 'open';

  /* The current socket. With the dial on A∼ the red lead has to be in it; with the dial anywhere else it is the shunt of the mA path, across whatever the probes touch. */
  if (func === 'aac' || jack === 'A') {
    const shunt = (func === 'aac' ? r.shunt : RANGES.aac[0].shunt) + lead; const fuse = func === 'aac' ? r.fuse : FUSE_A;
    const inLine = connection === 'series' && kind === 'loop';
    if (m.blown) { out.breaks = inLine; out.open = true; return func === 'aac' ? put(0) : func === 'vdc' || func === 'vac' ? put(0) : over(); }
    if (func === 'aac' && jack !== 'A') { out.breaks = inLine; return put(0); }                       // the meter's input is 10 MΩ: in line it is a break, across a load it does nothing
    const I = pathCurrent(test, connection, shunt); out.amps = I;
    if (I > fuse) { out.blow = true; out.breaks = inLine; return func === 'aac' ? put(0) : over(); }
    if (func === 'aac') return put(test.ac ? I : 0);                                                  // the A∼ ranges are AC-coupled: a direct current goes through the shunt and reads zero
    return func === 'vdc' || func === 'vac' ? put(0) : over();                                        // dial on V/Ω/continuity/diode with the lead in A: the reading circuit is not connected
  }

  if (func === 'vdc' || func === 'vac') {
    const T = thevenin(test, connection);
    if (!T) return put(0);
    const v = T.ac === (func === 'vac') ? (T.E * R_IN) / (R_IN + T.R) : 0;                           // the wrong kind of range sees nothing of it (the mean of a sine is zero)
    return put(v);
  }

  const lowR = func === 'cont' ? 100 : r.fs / 2;                                                       // the meter's own resistor for the range (its mid-scale resistance)
  if (func === 'diode') {
    if (kind === 'device') {
      const d = test.dev;
      if (d.short) return put((d.rShort ?? 1) * I_DIODE + lead * I_DIODE);                              // conducting both ways at almost no voltage
      if (d.open || test.polarity === 'reverse') { const Vl = d.leakG || d.rp ? Math.min(E_DIODE, I_DIODE / ((d.leakG ?? 0) + (d.rp ? 1 / d.rp : 0))) : E_DIODE; return put(Vl); }
      return put(Math.min(E_DIODE, junctionV(d, I_DIODE)));                                           // 1 mA through the junction: what it drops
    }
    if (kind === 'res' || kind === 'wire') { const R = test.R + lead; const Rx = test.rp ? 1 / (1 / R + 1 / test.rp) : R; return put(Math.min(E_DIODE, I_DIODE * Rx)); }
    if (kind === 'cap') return put(capVoltage('diode', 0, test));
    if (kind === 'source' || kind === 'loop') { out.live = true; return over(); }
    return over();
  }

  /* Resistance and continuity: 0.45 V through lowR; what shows is the voltage across the probes turned back into ohms. */
  let Rd;
  if (kind === 'res' || kind === 'wire') { const R = test.R + lead; Rd = test.rp ? 1 / (1 / R + 1 / test.rp) : R; }
  else if (kind === 'device') {
    let lo = 0; let hi = E_OHM;
    for (let k = 0; k < 70; k += 1) { const V = (lo + hi) / 2; if (deviceI(test.dev, V, test.polarity) > (E_OHM - V) / lowR) hi = V; else lo = V; }
    const Vx = (lo + hi) / 2; Rd = E_OHM - Vx > 1e-12 ? (lowR * Vx) / (E_OHM - Vx) : Infinity;
  } else if (kind === 'cap') {
    const Vx = capVoltage(func, m.range, test);
    Rd = E_OHM - Vx > 1e-12 ? Math.max(0, (lowR * Vx) / (E_OHM - Vx)) : Infinity;
  } else if (kind === 'source' || kind === 'loop') { out.live = true; return over(); }                 // a live circuit across the probes: the reading is meaningless
  else return over();
  if (func === 'cont') { if (!Number.isFinite(Rd) || Rd * gain + zero > r.fs - 1) { return over(); } out.beep = Rd < BEEP_BELOW; return put(Rd); }
  if (!Number.isFinite(Rd)) return over();
  return put(Rd);
}

/** A unit's own faults, drawn once: the gain and zero of each function, the resistance of its leads, and how far the weak cell in the meter pulls the ohms. */
export function drawCal(rnd, g) {
  const s = (a) => (rnd() < 0.5 ? -1 : 1) * a * (0.4 + 0.6 * rnd());
  return { gain: { vdc: s(0.006), vac: s(0.01), aac: s(0.012), ohm: s(0.008), cont: s(0.008), diode: s(0.004) }, zero: { vdc: Math.round(s(1.6)), vac: Math.round(s(2.4)), aac: Math.round(s(1.6)), ohm: Math.round(s(1.6)), cont: 0, diode: Math.round(s(1.2)) }, lead: 0.15 + 0.3 * rnd() };
}
