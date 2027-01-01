/**
 * inductor.js — a coil of enamelled copper on a bobbin, with or without iron in it, at one frequency. Pure.
 *
 * A coil is three things in one. Its copper has a resistance R that rises with temperature (and the coil warms: I²R in a few hundred joules of copper). Its turns link the
 * flux they make, so the current in it is opposed when it changes: an inductance L, which is the air coil's L₀ ∝ N² when empty and several times that with iron in it,
 * less as the iron comes out of it, less as the iron saturates, and less at a frequency where eddy currents shield the middle of the iron. And the iron itself is not
 * lossless: the eddy currents and the hysteresis take power out of the alternating current, which it sees as a resistance in series that is not there on direct current.
 * A laminated core, sliced to keep the eddy currents small, does better than a solid rod, which shields itself from a 50 Hz field with a skin a millimetre or two deep.
 *
 *   Z(ω) = R + R_loss + jωL          R_loss = tan δ · ω (L − L₀)        (the iron's share of the inductance is what is lossy)
 */
export const CU_ALPHA = 0.0039;                                        // per kelvin, at 20 °C
export const AMBIENT = 25;                                              // °C

/**
 * The cores. `mu`: the effective relative permeability of a core that fills the coil (an open rod in a short coil, not a closed ring); `fc`: the frequency at which eddy currents
 * halve what the iron adds; `tan50`, `p`: the loss tangent at 50 Hz and how it grows, as f^p; `Isat`: the peak current at which the iron has lost half of its contribution.
 */
export const CORES = {
  air: { label: 'no core', mu: 1, fc: Infinity, tan50: 0, p: 0, Isat: Infinity },
  rod: { label: 'solid iron rod', mu: 3.2, fc: 120, tan50: 0.9, p: 0.5, Isat: 1.4 },
  lam: { label: 'laminated iron core', mu: 9.4, fc: 700, tan50: 0.07, p: 1, Isat: 2.4 },
};
/** How much of a core's effect there is with it pushed in a fraction x of the way: none outside, all of it inside, and a smooth passage (the ends of a coil fringe) between. */
export const insertion = (x) => { const t = Math.min(1, Math.max(0, x)); return 0.5 * t + 0.5 * t * t * (3 - 2 * t); };

/**
 * A coil at temperature `T` with core `core` pushed in to `x`, carrying an alternating current of peak `Ipk` at frequency `f` (0: direct current, or at rest). `c` is the coil's
 * data (R20, L0), `k` its hidden multipliers ({ R, L }, what this particular coil is against its label). Returns { R, L, Rloss } in ohms and henries.
 */
export function coilAt(c, k, T, core, x, f, Ipk = 0) {
  const R = c.R20 * k.R * (1 + CU_ALPHA * (T - 20));
  const m = CORES[core] ?? CORES.air; const L0 = c.L0 * k.L; const g = insertion(x);
  const sat = 1 / (1 + (Ipk / m.Isat) ** 2);
  const muf = f > 0 ? 1 + (m.mu - 1) / (1 + (f / m.fc) ** 2) : m.mu;
  const L = L0 * (1 + (muf - 1) * g * sat);
  const tan = f > 0 ? m.tan50 * (f / 50) ** m.p : 0;
  return { R, L, Rloss: tan * 2 * Math.PI * f * (L - L0) };
}

/** The steady state of a coil of `Cth` J/K losing `hA` W/K to a room at AMBIENT, dissipating P watts, for dt seconds from T. */
export const warm = (T, P, dt, Cth, hA) => { const Tss = AMBIENT + P / hA; return Tss + (T - Tss) * Math.exp((-dt * hA) / Cth); };
