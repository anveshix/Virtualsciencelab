/**
 * parts.js — what each thing on a circuit bench IS: its terminals, the elements it puts into the circuit (from its own physical state), and what happens to it
 * as time passes and current flows through it. Pure: no React, no three. The 3D shapes live in CircuitScene.jsx and are keyed by the same `kind`.
 *
 * A bench is an array of part DEFINITIONS (what the maker built: which kind, where it stands, its ratings, its hidden errors) and a record of part STATES (what
 * the student has done to it and what has been done to it: the slider, the plug, the temperature, the needle). A kind has
 *
 *   terms        the terminals, with the words a student would use for them
 *   posts        where each terminal stands on the part, in the part's own frame (scene units), so the scene and the wiring panel agree (an object, or a function of the definition)
 *   init(d,rng)  the state of a new part
 *   elements(d,s,n,ω)  the circuit elements the part is, now (n(name) is the node of a terminal, or of an internal point whose name starts with ~); ω is 0 in the direct-current solve
 *                      and the supply's angular frequency in the alternating one, where a coil or a meter gives its impedance; a source marked `ac` is live only in the second
 *   omega(d,s)        for an alternating supply: its angular frequency (the bench is solved at it as well)
 *   advance(d,s,c)    the part's state a time c.dt later, given the solved circuit: c.cur(tag), c.volt(term), c.acCur(tag), c.acDiff(t1,t2), c.omega, c.rng, c.event(key, text, { trip })
 *   dial(d,s)         for the meters: the scale in use { fs, div, lc, unit }
 *   quantity(d,c)     for the meters: what the coil is measuring, signed
 */
import { gaussian, clamp } from '../numerics.js';
import { needleStep, moving, STOP_HI, lcOfRange } from './meters.js';
import { coilAt, warm, AMBIENT } from './inductor.js';
import { HOUSEHOLD } from './household.js';

export const LEAD_R = 0.02;            // Ω: one lead, with the clamped ends at both of its posts
export const OPEN = 1e9;               // Ω: a part that has failed open
export const AMBIENT_C = 25;
const SIGMA = 5.670374e-8;             // W m⁻² K⁻⁴

const Z = (tag, a, b, zr) => ({ tag, type: 'Z', a, b, zr: Math.max(zr, 1e-4), zi: 0 });
const cap = (x, n) => Math.min(Math.max(x, 0), n);

/** The resistance of a specimen wire at temperature T: ρ₂₀ (1 + α (T − 20)) L / (π d² / 4), with d the diameter that goes into the resistance (what the gauge finds is that, give or take the wire's own unevenness). */
export const wireR = (w, T) => ((w.rho * w.L) / ((Math.PI * w.d * w.d) / 4)) * (1 + w.alpha * (T - 20));

/**
 * A shunt board: a wire of one of the spools on the shelf, as long as the right-hand clamp has been set (`L`, metres), between two brass clamps, each of which adds a few
 * milliohms where it grips, and the strips that join the clamps to the binding posts. Its resistance is that of the wire at its temperature plus all that.
 */
export const shuntR = (d, s) => { const w = d.spools[s.which]; return wireR({ rho: w.rho, alpha: w.alpha, d: w.d, L: s.L }, s.T) + 2 * d.contact + d.link; };

const KQ = 8.617333262e-5;                                              // k / q, volts per kelvin
/** The saturation current of a junction at T °C — SPICE's law, IS (T/Tn)^(XTI/n) exp(Eg (T/Tn − 1) / (n Vt)) with XTI = 3; `o.is` is its value at 25 °C. */
export const junctionIs = (o, T) => { const Tk = T + 273.15; const r = Tk / 298.15; return o.is * r ** (3 / o.n) * Math.exp((o.Eg * (r - 1)) / (o.n * KQ * Tk)); };

/** A long thin wire in still air for `dt` seconds with `P` watts in it: it heads for the temperature at which what it loses (convection h ΔT, and radiation if it is oxidised) equals P, with the time constant of its own heat capacity. */
export function heatWire(w, P, T, dt) {
  const q = P / (Math.PI * w.d * w.L);                                     // W per m² of the wire's skin
  let Tss = AMBIENT_C + q / w.h; const eps = w.eps ?? 0;
  if (eps) for (let k = 0; k < 8; k += 1) { const Tk = Tss + 273.15; Tss -= (w.h * (Tss - AMBIENT_C) + eps * SIGMA * (Tk ** 4 - (AMBIENT_C + 273.15) ** 4) - q) / (w.h + 4 * eps * SIGMA * Tk ** 3); }
  const hEff = Tss - AMBIENT_C > 1e-9 ? q / (Tss - AMBIENT_C) : w.h;
  const tau = (w.rhoM * w.cp * w.d) / (4 * hEff);                        // a long thin wire: c m / (h S), with m / S = ρ_m d / 4
  return Tss + (T - Tss) * Math.exp(-dt / tau);
}

/** The common part of an ammeter, voltmeter and galvanometer: needle dynamics, the stops, a slammed needle, a burnt coil. */
function meterAdvance(burnAt) {
  return (d, s, c) => {
    const dial = KINDS[d.kind].dial(d, s);
    const q = KINDS[d.kind].quantity(d, c, s);
    const per = dial.centre ? dial.div / 2 : dial.div; const mid = dial.centre ? dial.div / 2 : 0;     // divisions either side of the zero, and where the zero is
    const target = s.burnt ? mid : mid + (s.gain * q * per) / dial.fs + s.zero;
    let { over, hit, zero, burnt, slam = 0 } = s;
    if (!burnt) {
      over = Math.abs(q) > burnAt * dial.fs ? over + c.dt : Math.max(0, over - 0.5 * c.dt);
      if (over > 0.4) { burnt = true; c.event(`burnt-${d.id}`, `The ${d.name.toLowerCase()} has burnt out: far too much for it went through it. It reads nothing now.`, { trip: true }); }
      /* A needle is bent by the blow against its stop: the time past the stop, weighted by how far past (the torque). `d.slam` is what it survives: 0 means any overshoot at all. */
      const excess = Math.abs(target - mid) / (1.6 * per);
      slam = excess > 1 ? slam + c.dt * excess * excess : Math.max(0, slam - c.dt);
      if (excess > 1 && slam >= (d.slam ?? 0) && !hit) { hit = true; zero += 0.15 + 0.35 * c.rng(); c.event(`bent-${d.id}`, `The needle of the ${d.name.toLowerCase()} was slammed against its stop and is bent: its zero has moved.${dial.centre ? ' Put more resistance in series with it first.' : ' Use a larger range first.'}`, {}); }
      if (Math.abs(target - mid) < 1.2 * per) hit = false;
    }
    const n = needleStep(s, target, c.dt, dial.div);
    return { ...s, theta: n.theta, vel: n.vel, over, hit, slam, zero, burnt, target, still: !moving({ theta: n.theta, vel: n.vel }, target) };
  };
}

/** A meter on the range its definition starts it on (`k0`, else the first). */
const meterState = (d, rng) => ({
  range: d.k0 ?? 0, theta: d.ranges[d.k0 ?? 0].centre ? d.ranges[d.k0 ?? 0].div / 2 : 0, vel: 0, target: d.ranges[d.k0 ?? 0].centre ? d.ranges[d.k0 ?? 0].div / 2 : 0, over: 0, hit: false, burnt: false, still: true,
  zero: d.zero ?? 0.25 * gaussian(rng), gain: d.gain ?? 1 + 0.008 * gaussian(rng),
});


/** The resistance of a plug box: the coils whose plugs are out, each a little off its marking, and a few milliohms for every plug that is in. */
export function boxR(d, plugs) {
  const err = d.err ?? d.coils.map((_, k) => 0.007 * Math.sin(2.7 * k + 1.3 + d.coils.length));
  let R = 0.01; plugs.forEach((inn, k) => { R += inn ? 0.002 + (d.dirty?.[k] ?? 0) : d.coils[k] * (1 + err[k]); });
  return R;
}

/**
 * The resistance of a decade box: each dial selects `digit` coils of its decade, each coil a little off its marking, and every dial's contact adds a few milliohms
 * (a dirty one more). `decMarked` is what the dials say.
 */
export function decR(d, digits) {
  const err = d.err ?? d.decades.map((_, k) => 0.004 * Math.sin(2.1 * k + 0.7 + d.decades.length));
  let R = d.base ?? 0.01; digits.forEach((v, k) => { R += v * d.decades[k] * (1 + err[k]) + (d.contact ?? 0.004) + (d.dirty?.[k] ?? 0); });
  return R;
}
export const decMarked = (d, digits) => digits.reduce((a, v, k) => a + v * d.decades[k], 0);
/** How much of the wire's resistance lies to the left of a point x (0…1): x, but for a slight unevenness of the wire and a step where it has been scraped. */
export function bridgeF(d, x, scars = []) {
  const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  const raw = (u) => u + (d.uneven ?? 0.003) * Math.sin(2 * Math.PI * u) + 0.0015 * Math.sin(4 * Math.PI * u + 0.7) + scars.reduce((a, c) => a + c.k * smooth((u - c.x) / 0.01 + 0.5), 0);
  const lo = raw(0); const hi = raw(1);
  return (raw(Math.min(1, Math.max(0, x))) - lo) / (hi - lo);
}

export const KINDS = {
  ...HOUSEHOLD,

  /** A battery eliminator: a selectable EMF behind an internal resistance, and a fuse. */
  eliminator: {
    terms: { '+': 'positive terminal (red)', '-': 'negative terminal (black)' },
    posts: { '+': [-0.19, 0.25, 0.2], '-': [0.19, 0.25, 0.2] },
    init: () => ({ k: 0, heat: 0, blown: false }),
    elements: (d, s, n) => (s.blown
      ? [Z('open', n('+'), n('-'), OPEN)]
      : [{ tag: 'E', type: 'V', a: n('~e'), b: n('-'), e: d.volts[s.k] }, Z('r', n('~e'), n('+'), d.r)]),
    advance(d, s, c) {
      if (s.blown) return s;
      const I = Math.abs(c.cur('E'));
      const heat = I > d.fuse ? s.heat + ((I / d.fuse) ** 2 - 1) * c.dt : Math.max(0, s.heat - 0.5 * c.dt);
      if (heat >= 2) { c.event('fuse', 'The fuse of the battery eliminator has blown: more current than it is rated for was drawn through it. Something is wrong in the circuit.', { trip: true }); return { ...s, heat, blown: true }; }
      return { ...s, heat };
    },
  },

  /** A plug key: two brass blocks, joined when the plug is in. */
  plugkey: {
    terms: { 1: 'brass block 1', 2: 'brass block 2' },
    posts: { 1: [-0.2, 0.1, 0], 2: [0.2, 0.1, 0] },
    init: () => ({ closed: false }),
    elements: (d, s, n) => (s.closed ? [Z('plug', n(1), n(2), d.contact ?? 0.02)] : []),
  },

  /** A rheostat: a winding of R ohms with a slider, three terminals. x is the fraction of the winding between A and the slider. */
  rheostat: {
    terms: { A: 'end A of the winding', B: 'end B of the winding', C: 'the slider rod (sliding contact)' },
    posts: { A: [-0.645, 0.105, 0.03], B: [0.645, 0.105, 0.03], C: [0.585, 0.375, -0.015] },
    init: (d) => ({ x: d.x0 ?? 1, hot: 0 }),
    elements: (d, s, n) => [Z('AC', n('A'), n('~c'), d.R * s.x), Z('CB', n('~c'), n('B'), d.R * (1 - s.x)), Z('slide', n('~c'), n('C'), d.contact ?? 0.05)],
    advance(d, s, c) {
      const I = Math.max(Math.abs(c.cur('AC')), Math.abs(c.cur('CB')));
      const over = Math.max(0, (I / d.rating) ** 2 - 1);
      const hot = s.hot + (cap(over, 2) - s.hot) * (1 - Math.exp(-c.dt / 4));
      if (I > d.rating * 1.05) c.event(`overload-${d.id}`, `The rheostat carries ${I.toFixed(2)} A: more than its ${d.rating} A rating. The winding gets hot and the coating smells. Use a rheostat of lower resistance… or less current.`, {});
      return { ...s, hot };
    },
  },

  /** A moving-coil ammeter with two ranges. Current must enter at +. */
  ammeter: {
    terms: { '+': 'positive terminal (red): current enters here', '-': 'negative terminal (black)' },
    posts: { '+': [-0.13, 0.06, 0.15], '-': [0.13, 0.06, 0.15] },
    init: meterState,
    elements: (d, s, n) => [Z('R', n('+'), n('-'), s.burnt ? OPEN : d.ranges[s.range].r)],
    dial: (d, s) => ({ ...d.ranges[s.range], lc: lcOfRange(d.ranges[s.range]), unit: d.unit ?? 'A' }),
    quantity: (d, c) => c.cur('R'),
    advance: meterAdvance(5),
  },

  /** A moving-coil voltmeter with two ranges and a resistance per volt. */
  voltmeter: {
    terms: { '+': 'positive terminal (red)', '-': 'negative terminal (black)' },
    posts: { '+': [-0.13, 0.06, 0.15], '-': [0.13, 0.06, 0.15] },
    init: meterState,
    elements: (d, s, n) => [Z('R', n('+'), n('-'), s.burnt ? OPEN : d.rPerV * d.ranges[s.range].fs)],
    dial: (d, s) => ({ ...d.ranges[s.range], lc: lcOfRange(d.ranges[s.range]), unit: 'V' }),
    quantity: (d, c) => c.volt('+') - c.volt('-'),
    advance: meterAdvance(8),
  },

  /**
   * A moving-iron ammeter with three ranges: it answers to the square of the current, so it reads the rms of an alternating current (and of a direct one, whichever way it runs) on the
   * same scale. `r` ohms and `Lm` henries in series with the line.
   */
  miammeter: {
    terms: { '+': 'terminal (red)', '-': 'terminal (black)' },
    posts: { '+': [-0.13, 0.06, 0.15], '-': [0.13, 0.06, 0.15] },
    init: meterState,
    elements: (d, s, n, om) => [s.burnt ? Z('R', n('+'), n('-'), OPEN) : { tag: 'R', type: 'Z', a: n('+'), b: n('-'), zr: Math.max(d.ranges[s.range].r, 1e-4), zi: om * (d.ranges[s.range].Lm ?? 0) }],
    dial: (d, s) => ({ ...d.ranges[s.range], lc: lcOfRange(d.ranges[s.range]), unit: d.unit ?? 'A' }),
    quantity: (d, c) => Math.hypot(c.cur('R'), c.acCur('R')),
    advance: meterAdvance(5),
  },

  /** A moving-iron voltmeter with three ranges and a modest resistance per volt (it is a coil of fine wire, not a moving-coil movement): rms on alternating or direct current. */
  mivoltmeter: {
    terms: { '+': 'terminal (red)', '-': 'terminal (black)' },
    posts: { '+': [-0.13, 0.06, 0.15], '-': [0.13, 0.06, 0.15] },
    init: meterState,
    elements: (d, s, n) => [Z('R', n('+'), n('-'), s.burnt ? OPEN : d.rPerV * d.ranges[s.range].fs)],
    dial: (d, s) => ({ ...d.ranges[s.range], lc: lcOfRange(d.ranges[s.range]), unit: 'V' }),
    quantity: (d, c) => Math.hypot(c.volt('+') - c.volt('-'), c.acDiff('+', '-')),
    advance: meterAdvance(8),
  },

  /**
   * A low-voltage alternating supply: a transformer (or an amplifier behind an oscillator) with rms taps `volts`, an output resistance `r` and a leakage inductance `Ls` behind
   * them — so the voltage at the terminals falls when it is loaded — and a choice of frequencies `freqs` (the first is the mains). The frequency it really makes is a little off the
   * one it says (`ferr`, a hidden error per position). Load it harder than `fuse` amperes and the overload protection cuts out.
   */
  acsource: {
    terms: { 1: 'terminal 1 (alternating)', 2: 'terminal 2 (alternating)' },
    posts: { 1: [-0.19, 0.25, 0.2], 2: [0.19, 0.25, 0.2] },
    init: (d, rng) => ({ k: 0, fk: 0, heat: 0, blown: false, ferr: d.freqs.map((_, i) => (i === 0 ? 0.004 : 0.012) * gaussian(rng)) }),
    omega: (d, s) => (s.blown ? 0 : 2 * Math.PI * d.freqs[s.fk] * (1 + s.ferr[s.fk])),
    elements: (d, s, n, om) => (s.blown
      ? [Z('open', n(1), n(2), OPEN)]
      : [{ tag: 'E', type: 'V', ac: true, a: n('~e'), b: n(2), e: d.volts[s.k] }, { tag: 'r', type: 'Z', a: n('~e'), b: n(1), zr: d.r, zi: om * (d.Ls ?? 0) }]),
    advance(d, s, c) {
      if (s.blown) return s;
      const I = c.acCur('E');
      const heat = I > d.fuse ? s.heat + ((I / d.fuse) ** 2 - 1) * c.dt : Math.max(0, s.heat - 0.5 * c.dt);
      if (heat >= 2) { c.event('acfuse', 'The overload protection of the AC supply has cut out: it was asked for more current than it is built to give. Something is wrong in the circuit.', { trip: true }); return { ...s, heat, blown: true }; }
      return { ...s, heat };
    },
  },

  /**
   * A coil on a bobbin, one of several on the shelf (`coils`: turns, R20, L0, heat capacity Cth and loss to the room hA), with an iron core that can be pushed in to `x` (inductor.js).
   * On direct current it is its resistance at its temperature; on alternating current it is that plus the iron's loss, and jωL. It warms with the power in it.
   */
  inductor: {
    terms: { A: 'terminal A', B: 'terminal B' },
    posts: { A: [-0.3, 0.1, 0.16], B: [0.3, 0.1, 0.16] },
    init: (d, rng) => {
      const names = Object.keys(d.coils);
      return { which: d.first ?? names[0], core: 'air', x: 0, T: Object.fromEntries(names.map((k) => [k, AMBIENT])), k: Object.fromEntries(names.map((k) => [k, { R: 1 + 0.025 * gaussian(rng), L: 1 + 0.04 * gaussian(rng) }])), Ipk: 0, f: 0, P: 0, R: 0, L: 0, Rloss: 0 };
    },
    elements(d, s, n, om) {
      const f = om / (2 * Math.PI); const { R, L, Rloss } = coilAt(d.coils[s.which], s.k[s.which], s.T[s.which], s.core, s.x, f, s.Ipk);
      return [{ tag: 'Z', type: 'Z', a: n('A'), b: n('B'), zr: Math.max(R + Rloss, 1e-4), zi: om * L }];
    },
    advance(d, s, c) {
      const f = c.omega / (2 * Math.PI); const w = s.which; const coil = d.coils[w];
      const { R, L, Rloss } = coilAt(coil, s.k[w], s.T[w], s.core, s.x, f, s.Ipk);
      const Idc = c.cur('Z'); const Iac = c.acCur('Z'); const P = Idc * Idc * R + Iac * Iac * (R + Rloss);
      const T = {}; for (const [k, cl] of Object.entries(d.coils)) T[k] = warm(s.T[k], k === w ? P : 0, c.dt, cl.Cth, cl.hA);
      if (T[w] > 70 && s.T[w] <= 70) c.event('hot-coil', `The winding of the ${coil.name} is at ${T[w].toFixed(0)} °C: too hot to hold, and its resistance has risen ${((T[w] - 25) * 0.39).toFixed(0)} %. Switch off and let it cool.`, {});
      return { ...s, T, P, R, L, Rloss, f, Ipk: s.Ipk + (Math.SQRT2 * Iac - s.Ipk) * Math.min(1, c.dt / 0.2) };
    },
  },

  /** A dry cell: an EMF behind an internal resistance; heavy drain runs it down (the polarisation of a Leclanché cell). */
  cell: {
    terms: { '+': 'positive terminal (brass cap)', '-': 'negative terminal (zinc case)' },
    posts: { '+': [-0.12, 0.3, 0.0], '-': [0.12, 0.3, 0.0] },
    init: () => ({ used: 0, k: 0 }),
    elements: (d, s, n) => { const o = d.options ? d.options[s.k] : d; return [{ tag: 'E', type: 'V', a: n('~e'), b: n('-'), e: o.e * (1 - 0.3 * Math.min(1, s.used / d.Q) ** 1.5) }, Z('r', n('~e'), n('+'), o.r)]; },
    advance: (d, s, c) => ({ ...s, used: s.used + Math.abs(c.cur('E')) * c.dt }),
  },

  /** A plug-type resistance box: a plug that is IN short-circuits its coil, so the box is the sum of the coils whose plugs are OUT (each coil a little off its marking). */
  resbox: {
    terms: { A: 'terminal A', B: 'terminal B' },
    posts: { A: [-0.62, 0.1, 0.2], B: [0.62, 0.1, 0.2] },
    init: (d) => ({ plugs: d.coils.map(() => true), warned: false }),
    elements: (d, s, n) => [Z('R', n('A'), n('B'), boxR(d, s.plugs))],
    advance(d, s, c) {
      const I = Math.abs(c.cur('R'));
      if (I > d.rating && !s.warned) { c.event(`overload-${d.id}`, `The coils of the ${d.name.toLowerCase()} are carrying ${I.toFixed(2)} A: more than their rating. They would heat, and their resistance would drift. Use a larger resistance in the box, or a smaller supply.`, {}); return { ...s, warned: true }; }
      return s;
    },
  },

  /** A decade resistance box: dials of ten steps each (×1000, ×100, ×10, ×1…), the box being the sum of what the dials say, a little off, and a few milliohms of contact per dial. */
  decbox: {
    terms: { A: 'terminal A', B: 'terminal B' },
    posts: { A: [-0.62, 0.1, 0.2], B: [0.62, 0.1, 0.2] },
    init: (d) => ({ digits: d.start ? [...d.start] : d.decades.map(() => 0), warned: false }),
    elements: (d, s, n) => [Z('R', n('A'), n('B'), decR(d, s.digits))],
    advance(d, s, c) {
      const I = Math.abs(c.cur('R')); const lim = Math.min(...s.digits.map((v, k) => (v > 0 ? d.rating[k] : Infinity)));
      if (I > lim && !s.warned) { c.event(`overload-${d.id}`, `The coils of the ${d.name.toLowerCase()} are carrying ${I.toFixed(3)} A: more than the dial in use is rated for (${lim} A). They would heat, and their resistance would drift. Use a higher dial setting, or a smaller supply.`, {}); return { ...s, warned: true }; }
      return s;
    },
  },

  /** A resistance coil on a small board: a fixed resistance, the unknown of the experiment. */
  coil: {
    terms: { A: 'terminal A', B: 'terminal B' },
    posts: { A: [-0.2, 0.1, 0.14], B: [0.2, 0.1, 0.14] },
    init: (d) => ({ R: d.R }),
    elements: (d, s, n) => [Z('R', n('A'), n('B'), s.R ?? d.R)],
  },

  /**
   * A centre-zero moving-coil galvanometer: `Rg` ohms and `perDiv` amperes per division, the needle at the middle of the scale. A high protective resistance (`prot`) can be
   * left in series with the coil — it keeps a wrong setting from burning the coil, and makes the needle that much less sensitive.
   */
  galvo: {
    terms: { '+': 'terminal (red): the needle goes to the right for current entering here', '-': 'terminal (black)' },
    posts: { '+': [-0.13, 0.06, 0.15], '-': [0.13, 0.06, 0.15] },
    init: (d, rng) => ({ ...meterState(d, rng), prot: d.prot > 0, Rg: d.Rg, perDiv: d.perDiv }),
    elements: (d, s, n) => [Z('R', n('+'), n('-'), s.burnt ? OPEN : s.Rg + (s.prot ? d.prot : 0))],
    dial: (d) => ({ ...d.ranges[0], lc: lcOfRange(d.ranges[0]), unit: 'div', centre: Boolean(d.ranges[0].centre) }),
    quantity: (d, c, s) => c.cur('R') / s.perDiv,
    advance: meterAdvance(15),
  },

  /**
   * A metre bridge: a metre of wire between two copper strips, a middle strip with three posts, and a jockey that touches the wire where the student puts it. The wire is
   * not quite uniform (a little unevenness, and a step where it has been scraped), the strips and clamps add a little resistance at each end (the end corrections),
   * and the jockey, when it is pressed, has a contact resistance of its own. x is where the jockey stands as a fraction of the wire; `scars` are the places it has been dragged while pressed.
   */
  bridge: {
    terms: {
      L1: 'left strip, outer post (for the cell)', L2: 'left strip, gap post', M1: 'middle strip, left-gap post', M2: 'middle strip, centre post (for the galvanometer)',
      M3: 'middle strip, right-gap post', R1: 'right strip, gap post', R2: 'right strip, outer post (for the cell)', J: 'the jockey',
    },
    posts: (d) => { const h = d.span / 2; return { L1: [-h - 0.06, 0.1, -0.23], L2: [-h + 0.2, 0.1, -0.23], M1: [-0.2, 0.1, -0.23], M2: [0, 0.1, -0.23], M3: [0.2, 0.1, -0.23], R1: [h - 0.2, 0.1, -0.23], R2: [h + 0.06, 0.1, -0.23], J: [h + 0.06, 0.1, 0.27] }; },
    init: (d) => ({ x: 0.5, down: false, scars: [], T: AMBIENT_C, drag: 0 }),
    elements(d, s, n) {
      const F = bridgeF(d, s.x, s.scars); const Rw = d.Rw * (1 + d.alpha * (s.T - 20));
      return [
        Z('sL', n('L1'), n('L2'), 0.002), Z('sM1', n('M1'), n('M2'), 0.002), Z('sM2', n('M2'), n('M3'), 0.002), Z('sR', n('R1'), n('R2'), 0.002),
        Z('eL', n('L2'), n('~l'), d.endL), Z('wA', n('~l'), n('~j'), Rw * F), Z('wB', n('~j'), n('~r'), Rw * (1 - F)), Z('eR', n('~r'), n('R1'), d.endR),
        s.down ? Z('jockey', n('~j'), n('J'), d.contact ?? 0.15) : Z('lifted', n('~j'), n('J'), OPEN),
      ];
    },
    advance(d, s, c) {
      const I = Math.abs(c.cur('wA')); const Rw = d.Rw * (1 + d.alpha * (s.T - 20)); const P = I * I * Rw;
      if (I > d.rating) c.event(`overload-${d.id}`, `The bridge wire is carrying ${I.toFixed(2)} A and is getting hot: its resistance is rising. Use a smaller voltage, or a larger resistance from the box.`, {});
      return { ...s, T: heatWire({ d: d.d, L: d.L, h: d.h, eps: d.eps, rhoM: d.rhoM, cp: d.cp }, P, s.T, c.dt) };
    },
  },

  /**
   * A potentiometer wire: a metre of one of the wires on the shelf (`wires`; `which` is the one on the board) stretched along a board beside a metre scale, between two end terminals, with a
   * jockey that touches it where the student presses. The wire of the metre bridge, without its strips: a little uneven, scraped (a step in its resistance) wherever the jockey has been dragged
   * while pressed, a little resistance in each end clamp and at the jockey's tip, and a resistance ρ(T) L / A that rises with the heat the current puts into it. `scars` remember which wire they are on.
   */
  potwire: {
    terms: { A: 'left end terminal (the 0 cm end)', B: 'right end terminal (the 100 cm end)', J: 'the jockey' },
    posts: (d) => { const h = d.span / 2; return { A: [-h - 0.1, 0.12, -0.12], B: [h + 0.1, 0.12, -0.12], J: [h + 0.1, 0.12, 0.27] }; },
    init: (d) => ({ which: Object.keys(d.wires)[0], x: 0.5, down: false, scars: [], T: AMBIENT_C, drag: 0 }),
    elements(d, s, n) {
      const R = wireR({ ...d.wires[s.which], L: d.L }, s.T); const F = bridgeF(d, s.x, s.scars.filter((c) => c.w === s.which));
      return [
        Z('eA', n('A'), n('~l'), d.endA), Z('wA', n('~l'), n('~j'), R * F), Z('wB', n('~j'), n('~r'), R * (1 - F)), Z('eB', n('~r'), n('B'), d.endB),
        s.down ? Z('jockey', n('~j'), n('J'), d.contact) : Z('lifted', n('~j'), n('J'), OPEN),
      ];
    },
    advance(d, s, c) {
      const w = d.wires[s.which]; const I = Math.abs(c.cur('wA')); const P = I * I * wireR({ ...w, L: d.L }, s.T);
      if (I > w.rating) c.event(`overload-${d.id}`, `The wire is carrying ${I.toFixed(2)} A and is getting hot: its resistance is rising and the current with it. Use more of the rheostat.`, {});
      return { ...s, T: heatWire({ d: w.d, L: d.L, h: w.h, eps: w.eps, rhoM: w.rhoM, cp: w.cp }, P, s.T, c.dt) };
    },
  },

  /**
   * A junction diode in a holder with two clips (it can be turned round). The junction is Shockley's with a breakdown; beside it the resistance of the bulk of the crystal, and a leakage
   * across it. What it dissipates warms it, and warmth changes its saturation current (a forward drop that falls about 2 mV a kelvin); more than it is made for, for long enough, fails it.
   */
  diode: {
    terms: { 1: 'left clip', 2: 'right clip' },
    posts: { 1: [-0.3, 0.1, 0.07], 2: [0.3, 0.1, 0.07] },
    init: () => ({ k: 0, flip: false, T: AMBIENT_C, I: 0, P: 0, over: 0, burnt: false }),
    elements: (d, s, n) => {
      const o = d.options[s.k]; const a = s.flip ? n(2) : n(1); const b = s.flip ? n(1) : n(2);
      if (s.burnt) return [Z('open', a, b, OPEN)];
      return [{ tag: 'D', type: 'D', a, b: n('~j'), is: junctionIs(o, s.T), nvt: o.n * KQ * (s.T + 273.15), bv: o.bv, ibv: o.ibv, nbv: o.nbv }, Z('rs', n('~j'), b, o.rs), Z('leak', a, b, o.leak)];
    },
    advance(d, s, c) {
      if (s.burnt) return s;
      const o = d.options[s.k]; const I = c.cur('D') + c.cur('leak');                       // a → b: positive in the forward direction
      const V = c.volt(s.flip ? 2 : 1) - c.volt(s.flip ? 1 : 2); const P = Math.max(0, V * I);
      const Tss = AMBIENT_C + o.theta * P; const T = Tss + (s.T - Tss) * Math.exp(-c.dt / o.tau);
      const bad = I > o.burn || -I > o.burnR; const over = bad ? s.over + c.dt : Math.max(0, s.over - 0.5 * c.dt);
      if (I > o.rating || -I > o.ratingR) c.event('overload-d', `The ${o.label} carries ${(Math.abs(I) * 1e3).toFixed(0)} mA ${I > 0 ? 'forward' : 'in reverse'}: more than it is made for. It will not last.`);
      if (over > 0.5) { c.event('burnt-d', `The ${o.label} has failed: it carried ${(Math.abs(I) * 1e3).toFixed(0)} mA ${I > 0 ? 'forward' : 'in reverse'}, far more than it is made for. It passes nothing now.`, { trip: true }); return { ...s, T, I: 0, P: 0, over, burnt: true }; }
      return { ...s, T, I, P, over };
    },
  },

  /** A shunt board: a spool's wire between a fixed clamp and a sliding one — its length is what the student sets — with a few milliohms at each clamp and a strip to each binding post. */
  shuntwire: {
    terms: { A: 'left binding post', B: 'right binding post' },
    posts: { A: [-0.62, 0.12, 0.06], B: [0.62, 0.12, 0.06] },
    init: (d) => ({ which: Object.keys(d.spools)[0], cm: 0, L: 0.0005, T: AMBIENT_C }),
    elements: (d, s, n) => [Z('W', n('A'), n('B'), shuntR(d, s))],
    advance(d, s, c) {
      const w = d.spools[s.which]; const I = c.cur('W'); const P = I * I * wireR({ rho: w.rho, alpha: w.alpha, d: w.d, L: s.L }, s.T);   // the wire's own share: the clamps are brass blocks
      return { ...s, T: heatWire({ d: w.d, L: Math.max(s.L, 0.01), h: w.h, eps: w.eps, rhoM: w.rhoM, cp: w.cp }, P, s.T, c.dt), P };
    },
  },

  /** A wire stretched between two clamps on a board: ρ(T) L / A, warming with the current through it. */
  specimen: {
    terms: { A: 'the left clamp', B: 'the right clamp' },
    posts: (d) => ({ A: [-d.span / 2, 0.13, 0.1], B: [d.span / 2, 0.13, 0.1] }),               // the clamps stand as far apart as the board says
    init: (d) => ({ which: Object.keys(d.wires)[0], T: AMBIENT_C }),
    elements: (d, s, n) => [Z('W', n('A'), n('B'), wireR(d.wires[s.which], s.T))],
    advance(d, s, c) {
      const w = d.wires[s.which]; const I = c.cur('W'); const P = I * I * wireR(w, s.T);
      return { ...s, T: heatWire(w, P, s.T, c.dt), P };
    },
  },
};

/** A terminal in a few characters, for a list of leads. */
export const termShort = (d, term) => `${d.name} ${term === '-' ? '−' : term}`;
/** The words for one terminal of one part, as a student would say it. */
export const termLabel = (d, term) => `${d.name} — ${KINDS[d.kind].terms[term]}`;
/** The node name a terminal has in a netlist, and its place in the world. */
export const nodeName = (id, term) => `${id}.${term}`;
/** Where a part's terminals stand, in its own frame (a part may say so itself, as a board with clamps does). */
export const postsOf = (d) => { const p = KINDS[d.kind].posts; return typeof p === 'function' ? p(d) : p; };
export function postWorld(d, term) {
  const [x, y, z] = postsOf(d)[term]; const c = Math.cos(d.ry ?? 0); const s = Math.sin(d.ry ?? 0);
  return [d.at[0] + x * c + z * s, y, d.at[1] - x * s + z * c];
}
/** Every terminal of every part, as [value, label] pairs for a list. */
export const allTerminals = (defs) => defs.flatMap((d) => Object.keys(KINDS[d.kind].terms).map((t) => ({ value: nodeName(d.id, t), label: termLabel(d, t), part: d.id, term: String(t) })));

void clamp; void STOP_HI;
