/**
 * household.js — the parts of a household circuit, for the circuit kit: the mains board with the protection that stands behind the student's fuse, a busbar, a cartridge fuse,
 * a switch, a filament lamp and a heater in a metal case. Pure: no React, no three. Spread into `KINDS` by parts.js.
 *
 * Everything that makes a household circuit a household circuit is in the physics of these parts, not in a rule:
 *
 *   mains    an alternating source behind the impedance of the service cable, a neutral that is earthed at the substation, an earth of its own with some resistance; and two things that
 *            fail — the breaker at the board (a thermal element that answers to overload and a magnetic one that answers to a short circuit) and the flex (the copper the student's leads
 *            stand for, rated 5 A, which cooks if more than that keeps flowing and the fuse does not stop it)
 *   fuse     a cartridge of rating In: carries In for ever, heats as (I / 1.6 In)², blows when it is hot — at once for a short circuit, in seconds at twice its fusing current, never at In
 *   lamp     a tungsten filament: cold it is a tenth of what it is hot, so it takes ten times the current for a moment at switch-on; hot its resistance follows the voltage across it (R ∝ V^0.4
 *            over the range that matters), so two lamps in series do not share the voltage as V/2 and a lamp at a third of its voltage gives a fortieth of its light
 *   heater   an element, and a casing of steel with a terminal of its own: the defect of the insulation (the live end of the element touching the casing, or leaking to it) is a resistance
 *            from that end to the casing, so the casing rises to whatever the live wire and its own earth lead make of it
 */
import { gaussian, clamp } from '../numerics.js';

const OPEN = 1e9;
const Z = (tag, a, b, zr, zi = 0) => ({ tag, type: 'Z', a, b, zr: Math.max(zr, 1e-4), zi });

/** The cartridge fuses in the tray, and what they do. */
export const STANDARD_FUSES = [1, 2, 3, 5, 10, 13, 15];
export const FUSING = 1.6;               // a cartridge fuse blows at about 1.6 times its rating (the fusing factor of a general-purpose fuse)
export const FUSE_TAU = 1.2;             // s: its thermal time constant
export const fuseR = (rating) => 0.2 / rating + 0.004;

/** A filament: resistance cold, and resistance hot at a voltage. */
export const COLD = 11;                  // R_hot / R_cold of a tungsten filament at its rated voltage
export const LAMP_TAU = 0.08;            // s: a filament's thermal time constant
export const lampRated = (d, k) => (d.Vr * d.Vr) / d.watts[k];
export const lampCold = (d, k) => lampRated(d, k) / COLD;
/** The steady resistance at a voltage: R_cold + (R_rated − R_cold) (V / V_rated)^0.46 — about V^0.4 where the lamp is lit, and the cold value at none. */
export const lampSteady = (d, k, V) => { const Rr = lampRated(d, k); const Rc = Rr / COLD; return Rc + (Rr - Rc) * Math.min(V / d.Vr, 1.7) ** 0.46; };
/** The light a filament gives, as a fraction of what it gives at its rating: (R / R_rated)^8, from the way a tungsten filament's light climbs with its temperature. */
export const lampLight = (d, k, Rf) => clamp((Rf / lampRated(d, k)) ** 8, 0, 1.6);

const posts = (n, dx, y, z) => Object.fromEntries(Array.from({ length: n }, (_, k) => [k + 1, [(k - (n - 1) / 2) * dx, y, z]]));

export const HOUSEHOLD = {
  /** The mains inlet: live, neutral, earth. `V` volts rms (a little off: `dev`), `f` hertz (a little off: `ferr`), the service cable `Rs` + j ω `Ls`, the neutral `Rn`, the earth `Re`. */
  mains: {
    terms: { L: 'live (phase)', N: 'neutral', E: 'earth' },
    posts: { L: [-0.34, 0.2, 0.17], N: [0, 0.2, 0.17], E: [0.34, 0.2, 0.17] },
    init: (d, rng) => ({ dev: clamp(0.012 * gaussian(rng), -0.025, 0.025), ferr: clamp(0.0025 * gaussian(rng), -0.006, 0.006), heat: 0, wheat: 0, Iprev: 0, blown: false, why: '' }),
    omega: (d, s) => (s.blown ? 0 : 2 * Math.PI * d.f * (1 + s.ferr)),
    elements: (d, s, n, om) => [
      ...(s.blown ? [] : [{ tag: 'E', type: 'V', ac: true, a: n('~e'), b: n('~g'), e: d.V * (1 + s.dev) }, { tag: 'rs', type: 'Z', a: n('~e'), b: n('L'), zr: d.Rs, zi: om * d.Ls }]),
      Z('rn', n('N'), n('~g'), d.Rn), Z('re', n('E'), n('~g'), d.Re),
    ],
    advance(d, s, c) {
      if (s.blown) return s;
      /* What the protection answers to is a current that lasts: one that a fuse cuts in the step it begins in (a fuse clears a short circuit in milliseconds, the breaker and the flex take longer
         than that to answer) is not counted, so the current of a step is the smaller of this one and the last. */
      const I = c.acCur('E'); const Ie = Math.min(I, s.Iprev);
      const heat = Ie > d.mcb ? s.heat + ((Ie / d.mcb) ** 2 - 1) * c.dt : Math.max(0, s.heat - 0.4 * c.dt);
      const wheat = Ie > d.flex ? s.wheat + ((Ie / d.flex) ** 2 - 1) * c.dt : Math.max(0, s.wheat - 0.15 * c.dt);
      const next = { ...s, heat, wheat, Iprev: I };
      if (Ie > d.magnetic) { c.event('mcb-short', `The breaker at the board has tripped: ${Ie.toFixed(0)} A flowed and nothing in your circuit stopped it first. That is a short circuit, and a fuse in the live line is what would have cleared it.`, { trip: true }); return { ...next, blown: true, why: 'short' }; }
      if (heat >= 25) { c.event('mcb', `The breaker at the board has tripped on overload: ${Ie.toFixed(1)} A was being drawn for too long.`, { trip: true }); return { ...next, blown: true, why: 'overload' }; }
      if (wheat >= 30) { c.event('flex', `The flex has overheated: ${Ie.toFixed(1)} A went through leads that are rated for ${d.flex} A, for long enough to scorch the insulation, and nothing stopped it — the fuse was too large for the wire it is there to protect.`, { trip: true }); return { ...next, blown: true, why: 'flex' }; }
      return next;
    },
    renew: (d, s) => ({ ...s, heat: 0, wheat: 0, Iprev: 0, blown: false, why: '' }),
  },

  /** A busbar: `n` posts that are one point. */
  busbar: {
    terms: { 1: 'post 1', 2: 'post 2', 3: 'post 3', 4: 'post 4', 5: 'post 5', 6: 'post 6' },
    posts: (d) => posts(d.n ?? 6, 0.31, 0.1, 0),
    init: () => ({}),
    elements: (d, s, n) => Array.from({ length: d.n ?? 6 }, (_, k) => Z(`t${k + 1}`, n(k + 1), n('~b'), 0.001)),
  },

  /** A cartridge fuse in its holder. `ratings` are in the tray; `k` is the one that is in. Heat T: 0 cold, 1 blown. */
  fuse: {
    terms: { 1: 'end cap 1', 2: 'end cap 2' },
    posts: { 1: [-0.3, 0.13, 0.15], 2: [0.3, 0.13, 0.15] },
    init: (d) => ({ k: d.k0 ?? 2, T: 0, blown: false }),
    elements: (d, s, n) => (s.blown ? [Z('open', n(1), n(2), OPEN)] : [Z('f', n(1), n(2), fuseR(d.ratings[s.k]))]),
    advance(d, s, c) {
      if (s.blown) return s;
      const In = d.ratings[s.k]; const I = Math.hypot(c.cur('f'), c.acCur('f'));
      const Tss = (I / (FUSING * In)) ** 2; const T = Tss + (s.T - Tss) * Math.exp(-c.dt / FUSE_TAU);
      if (T >= 1) {
        c.event(`fuse-${d.id}`, `The ${In} A fuse has blown: ${I.toFixed(I < 10 ? 1 : 0)} A went through it${I > 6 * In ? ' — a short circuit' : ''}. It blows at about ${(FUSING * In).toFixed(1)} A and carries ${In} A for ever.`, { trip: true });
        return { ...s, T, blown: true };
      }
      return { ...s, T };
    },
    renew: (d, s) => ({ ...s, T: 0, blown: false }),
  },

  /** A switch: two brass contacts, joined when it is on. */
  switch: {
    terms: { 1: 'contact 1', 2: 'contact 2' },
    posts: { 1: [-0.17, 0.09, 0.1], 2: [0.17, 0.09, 0.1] },
    init: () => ({ on: false }),
    elements: (d, s, n) => (s.on ? [Z('sw', n(1), n(2), d.contact ?? 0.004)] : []),
  },

  /** A filament lamp in a holder. `watts` are the bulbs in the box, `k` the one that is in; `Rf` the filament's resistance now; `V`, `I`, `P` what it has across it, through it, in it. */
  lamp: {
    terms: { 1: 'holder terminal 1', 2: 'holder terminal 2' },
    posts: { 1: [-0.17, 0.08, 0.2], 2: [0.17, 0.08, 0.2] },
    init: (d) => ({ k: d.k0 ?? 1, Rf: lampCold(d, d.k0 ?? 1), V: 0, I: 0, P: 0, light: 0 }),
    elements: (d, s, n) => [Z('fil', n(1), n(2), s.Rf)],
    advance(d, s, c) {
      const V = c.acDiff(1, 2); const Rt = lampSteady(d, s.k, V);
      const Rf = Rt + (s.Rf - Rt) * Math.exp(-c.dt / LAMP_TAU); const I = c.acCur('fil');
      return { ...s, Rf, V, I, P: I * I * s.Rf, light: lampLight(d, s.k, Rf) };
    },
  },

  /** A heater in a steel case: the element between 1 and 2, the case at `m`. `fault` 0 sound, 1 the insulation has worn (a leak), 2 the live end touches the case; `end` says which end. */
  heater: {
    terms: { 1: 'element terminal 1', 2: 'element terminal 2', m: 'metal casing (earth terminal)' },
    posts: { 1: [-0.3, 0.13, 0.3], 2: [0.3, 0.13, 0.3], m: [0, 0.13, 0.3] },
    init: (d) => ({ k: d.k0 ?? 0, on: false, fault: 0, end: 1, glow: 0 }),
    elements: (d, s, n) => [
      ...(s.on ? [Z('el', n(1), n(2), (d.Vr * d.Vr) / d.watts[s.k])] : []),
      ...(s.fault ? [Z('leak', n(s.end), n('m'), s.fault === 1 ? d.worn : d.touch)] : []),
    ],
    advance(d, s, c) {
      const frac = s.on ? c.acCur('el') / (d.watts[s.k] / d.Vr) : 0;
      return { ...s, glow: s.glow + (clamp(frac, 0, 1.5) - s.glow) * (1 - Math.exp(-c.dt / 2.5)) };
    },
  },
};
