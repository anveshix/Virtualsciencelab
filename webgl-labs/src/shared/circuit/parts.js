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
 *   elements(d,s,n)   the circuit elements the part is, now (n(name) is the node of a terminal, or of an internal point whose name starts with ~)
 *   advance(d,s,c)    the part's state a time c.dt later, given the solved circuit: c.cur(tag), c.volt(term), c.rng, c.event(key, text, { trip })
 *   dial(d,s)         for the meters: the scale in use { fs, div, lc, unit }
 *   quantity(d,c)     for the meters: what the coil is measuring, signed
 */
import { gaussian, clamp } from '../numerics.js';
import { needleStep, moving, STOP_HI } from './meters.js';

export const LEAD_R = 0.02;            // Ω: one lead, with the clamped ends at both of its posts
export const OPEN = 1e9;               // Ω: a part that has failed open
export const AMBIENT_C = 25;
const SIGMA = 5.670374e-8;             // W m⁻² K⁻⁴

const Z = (tag, a, b, zr) => ({ tag, type: 'Z', a, b, zr: Math.max(zr, 1e-4), zi: 0 });
const cap = (x, n) => Math.min(Math.max(x, 0), n);

/** The resistance of a specimen wire at temperature T: ρ₂₀ (1 + α (T − 20)) L / (π d² / 4), with d the diameter that goes into the resistance (what the gauge finds is that, give or take the wire's own unevenness). */
export const wireR = (w, T) => ((w.rho * w.L) / ((Math.PI * w.d * w.d) / 4)) * (1 + w.alpha * (T - 20));

/** The common part of an ammeter, voltmeter and galvanometer: needle dynamics, the stops, a slammed needle, a burnt coil. */
function meterAdvance(burnAt) {
  return (d, s, c) => {
    const dial = KINDS[d.kind].dial(d, s);
    const q = KINDS[d.kind].quantity(d, c);
    const target = s.burnt ? 0 : (s.gain * q * dial.div) / dial.fs + s.zero;
    let { over, hit, zero, burnt } = s;
    if (!burnt) {
      over = Math.abs(q) > burnAt * dial.fs ? over + c.dt : Math.max(0, over - 0.5 * c.dt);
      if (over > 0.4) { burnt = true; c.event(`burnt-${d.id}`, `The ${d.name.toLowerCase()} has burnt out: far too much for its range went through it. It reads nothing now.`, { trip: true }); }
      if (target > 1.6 * dial.div && !hit) { hit = true; zero += 0.15 + 0.35 * c.rng(); c.event(`bent-${d.id}`, `The needle of the ${d.name.toLowerCase()} was slammed against its stop and is bent: its zero has moved. Use a larger range first.`, {}); }
      if (target < 1.2 * dial.div) hit = false;
    }
    const n = needleStep(s, target, c.dt, dial.div);
    return { ...s, theta: n.theta, vel: n.vel, over, hit, zero, burnt, target, still: !moving({ theta: n.theta, vel: n.vel }, target) };
  };
}

const meterState = (d, rng) => ({
  range: 0, theta: 0, vel: 0, target: 0, over: 0, hit: false, burnt: false, still: true,
  zero: d.zero ?? 0.25 * gaussian(rng), gain: d.gain ?? 1 + 0.008 * gaussian(rng),
});

export const KINDS = {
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
    dial: (d, s) => ({ ...d.ranges[s.range], lc: d.ranges[s.range].fs / d.ranges[s.range].div, unit: 'A' }),
    quantity: (d, c) => c.cur('R'),
    advance: meterAdvance(5),
  },

  /** A moving-coil voltmeter with two ranges and a resistance per volt. */
  voltmeter: {
    terms: { '+': 'positive terminal (red)', '-': 'negative terminal (black)' },
    posts: { '+': [-0.13, 0.06, 0.15], '-': [0.13, 0.06, 0.15] },
    init: meterState,
    elements: (d, s, n) => [Z('R', n('+'), n('-'), s.burnt ? OPEN : d.rPerV * d.ranges[s.range].fs)],
    dial: (d, s) => ({ ...d.ranges[s.range], lc: d.ranges[s.range].fs / d.ranges[s.range].div, unit: 'V' }),
    quantity: (d, c) => c.volt('+') - c.volt('-'),
    advance: meterAdvance(8),
  },

  /** A wire stretched between two clamps on a board: ρ(T) L / A, warming with the current through it. */
  specimen: {
    terms: { A: 'the left clamp', B: 'the right clamp' },
    posts: (d) => ({ A: [-d.span / 2, 0.13, 0.1], B: [d.span / 2, 0.13, 0.1] }),               // the clamps stand as far apart as the board says
    init: (d) => ({ which: Object.keys(d.wires)[0], T: AMBIENT_C }),
    elements: (d, s, n) => [Z('W', n('A'), n('B'), wireR(d.wires[s.which], s.T))],
    advance(d, s, c) {
      const w = d.wires[s.which]; const I = c.cur('W'); const P = I * I * wireR(w, s.T);
      const surface = Math.PI * w.d * w.L; const q = P / surface;                // W per m² of the wire's skin
      /* The wire settles where what it loses equals what it is given: h (T − T₀), and, if it is oxidised enough to radiate (w.eps), ε σ (T⁴ − T₀⁴) as well. */
      let Tss = AMBIENT_C + q / w.h; const eps = w.eps ?? 0;
      if (eps) for (let k = 0; k < 8; k += 1) { const Tk = Tss + 273.15; Tss -= (w.h * (Tss - AMBIENT_C) + eps * SIGMA * (Tk ** 4 - (AMBIENT_C + 273.15) ** 4) - q) / (w.h + 4 * eps * SIGMA * Tk ** 3); }
      const hEff = Tss - AMBIENT_C > 1e-9 ? q / (Tss - AMBIENT_C) : w.h;
      const tau = (w.rhoM * w.cp * w.d) / (4 * hEff);                        // a long thin wire: c m / (h S), with m / S = ρ_m d / 4
      return { ...s, T: Tss + (s.T - Tss) * Math.exp(-c.dt / tau), P };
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
