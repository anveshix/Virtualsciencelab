/**
 * isolation.js — getting the crystals out of the mother liquor: suction filtration, washing, drying. Pure.
 *
 * What is on the paper is never only crystal. A cake held by suction keeps a film of liquor between and on the crystals — more of it the
 * smaller they are, because it goes with surface — and some of that is trapped IN them (B03's occlusion, which no wash can reach). The rest
 * is what a wash can displace, never quite all: a little solvent channels through the cake. The solvent is the choice that matters: the
 * crystals are soluble in water, a few per cent of the wash goes into the product, and almost insoluble in ethanol, which also dries off in
 * minutes; so the same wash can leave the yield alone or take a tenth of it.
 */
import { occlusionFraction } from './crystalliser.js';

/** Liquor held by a suction-filtered cake, as a fraction of the crystal mass. */
export const cakeMoisture = (sizeMm) => 0.04 + 0.10 * Math.sqrt(0.2 / Math.max(sizeMm, 0.2));

/** The part of that liquor which is inside the crystals (or too tightly held) and survives any wash. */
export const trappedFraction = (sizeMm) => {
  const m = cakeMoisture(sizeMm);
  return Math.min(0.5, occlusionFraction(sizeMm) / m);
};

/** The fraction of the washable liquor a wash of `mL` displaces from a cake holding `liquorMl` mL of it. */
export const washDisplacement = (mL, liquorMl) => (mL <= 0 ? 0 : 0.92 * (1 - Math.exp(-0.7 * (mL / Math.max(liquorMl, 0.05)))));
