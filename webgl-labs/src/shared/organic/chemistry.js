/**
 * The chemistry of a tube on the organic bench: what is in it, what it is doing, and what can be seen of it.
 *
 *   emptyContent / pour / pourSample   put things in (a dose of a reagent; a drop of the unknown)
 *   speciate(content, T)               the fast equilibria: pH, what is dissolved and what is a layer, the silver, copper, cerium and iron complexes
 *   react(content, T, dt)              the slow part: the rate laws of library.js, integrated exactly enough that ×30 on the clock gives what ×1 does
 *   observe(content, T)                what the eye and the thermometer have of it: colour (Beer–Lambert), precipitate, layers, mirror, gas, pH
 *   smellOf(content, T)                what a hand-waft over the tube brings
 *
 * A tube holds `volumeMl` of water (with whatever is dissolved), `n` the mmol of every component (dissolved, in a layer, or both), `solids` the precipitates,
 * and a few numbers about its history (`maxT`, `heatS`, `agT`) that the notebook needs. The component totals are all that is kept: the equilibria are
 * solved from them every time they are needed, so nothing can get out of step with what was added.
 */
import { solvePH, fractions } from './ph.js';
import { absorbancePerCm, colourThrough } from '../chem/spectra.js';
import { colourWord, PATH_CM, TUBE_MAX_ML } from '../qualitative/chemistry.js';
import { LIQUIDS, COMPOUNDS, REACTIONS, BAND, SOLID_INFO, PARTITION_BR2, arr, R_GAS, epsAt } from './library.js';

export { PATH_CM, TUBE_MAX_ML };
export const CO2_SAT = 10 ** (16.681 - 18.151);            // mol/L of CO₂ in water at 1 atm
const CO2_BUBBLES_AT = 0.25;

export const emptyContent = () => ({ volumeMl: 0, n: {}, solids: {}, mix: 0, fine: 0, event: null, gasTotal: {}, spilledMl: 0, maxT: 20, heatS: 0, acidS: 0, agT: 0, shaken: 0, dT: 0 });

const SMALL = 1e-9;
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);

/* ── Layers ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */

/** The organic liquids that have come out of solution, and the volume they take: { oil: {id: mmol}, Vorg }. */
export function layersOf(n, V, pH) {
  const oil = {}; let Vorg = 0; let Vfree = 0;
  for (const [id, o] of Object.entries(LIQUIDS)) {
    const have = n[id] ?? 0; if (have <= SMALL) continue;
    const hold = o.sol * V * (o.base ? 1 + 10 ** (4.6 - pH) : 1);
    const out = Math.max(0, have - hold);
    if (out > 1e-7) { const v = (out * o.M) / (o.rho * 1000); oil[id] = out; Vorg += v; if (!o.strat) Vfree += v; }
  }
  return { oil, Vorg, Vfree };
}

/* ── Speciation ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */

const AG_BETA2 = 1.1e7;                  // [Ag(NH₃)₂⁺] / ([Ag⁺][NH₃]²)
const AG_KSP = 2e-8;                     // [Ag⁺][OH⁻] at which Ag₂O comes out
const KPH_FE = 1500;                     // Fe³⁺ + phenol → violet complex, per mol/L of phenol (at pH 3 and over)
const BETA_FEAC = 2e5;                   // Fe³⁺ + 3 CH₃COO⁻
const K_CE = { ethanol: 1.2, ipa: 1.0 };

/**
 * Everything that is at equilibrium in the tube, from the totals. Cheap enough to call every sub-step.
 */
export function speciate(content, T = 25) {
  const V = content.volumeMl; const n = content.n;
  const sp = { V, h: 1e-7, pH: 7, oh: 1e-7, Vorg: 0, oil: {}, Vt: Math.max(V, 1e-3) };
  if (V <= 0.01) {
    const l = layersOf(n, 0, 7); sp.oil = l.oil; sp.Vorg = l.Vorg; sp.Vfree = l.Vfree; sp.Vt = Math.max(l.Vorg, 1e-3);
    sp.anFree = 0; sp.hno2 = 0; sp.naphtholate = 0; sp.diazoniumFrac = 1; sp.AgC = 0; sp.Ag2Os = 0; sp.CuT = 0; sp.CuNH3 = 0; sp.CuOH2s = 0; sp.Cu2free = 0; sp.CeOR = 0; sp.Ce4free = 0;
    sp.FePh = 0; sp.FeAc = 0; sp.Fe3free = 0; sp.Br2aq = 0; sp.Br2org = (n.Br2 ?? 0) / Math.max(l.Vorg, 1e-3); sp.fIO = 0; sp.baseMmol = 0;
    sp.IS = 0; sp.CuBi = 0; sp.nitroH = 0; sp.nitroA = 0; sp.aH = 0; sp.ringOn = 0; sp.khso4Dry = Math.min(1, (n.khso4 ?? 0) / 0.3); sp.dry = true; sp.h = 1e-7;
    return sp;
  }
  /* pH, with the part of the aniline that has come out as oil left out of the proton balance (two passes settle it) */
  let nn = n; let pH = solvePH(n, V); let lay = layersOf(n, V, pH);
  for (let i = 0; i < 2; i += 1) {
    nn = { ...n }; for (const [id, mm] of Object.entries(lay.oil)) if (id === 'aniline') nn.aniline = Math.max(0, (n.aniline ?? 0) - mm);
    pH = solvePH(nn, V); lay = layersOf(n, V, pH);
  }
  const h = 10 ** -pH;
  sp.pH = pH; sp.h = h; sp.oh = 1e-14 / h; sp.oil = lay.oil; sp.Vorg = lay.Vorg; sp.Vfree = lay.Vfree; sp.Vt = V + lay.Vorg;
  const aq = (id) => nn[id] ?? 0;

  /* The acids and bases that matter to a rate law */
  sp.anFree = (aq('aniline') * fractions([4.6], h)[1]) / V;
  sp.hno2 = ((n.nitrite ?? 0) * fractions([3.35], h)[0]) / V;
  sp.naphtholate = ((n.naphthol ?? 0) * fractions([9.51], h)[1]) / V;
  sp.diazoniumFrac = 1 / (1 + 10 ** (pH - 12.5));
  sp.baseMmol = Math.max(0, (n.Na ?? 0) - (n.Xs ?? 0));
  sp.fIO = 1 / (1 + 10 ** (9.6 - pH));
  sp.dry = false; sp.khso4Dry = 0;

  /* Concentrated sulfuric acid: a layer under the water (the Molisch interface), or, once it has been mixed in, a strong dehydrating acid in the water itself */
  const acidLayer = (lay.oil.h2so4c ?? 0) > 1e-6;
  sp.aH = acidLayer ? 0 : Math.min(1, ((n.H2SO4m ?? 0) / V) / 8);
  sp.ringOn = acidLayer ? 1 : sp.aH;

  /* Starch holds iodine in its helix (about one I₂ to eight glucose units) and lets it go as the solution warms: the blue is there cold and gone at 60 °C, back when it cools */
  const St = n.starch ?? 0; const I2 = n.I2 ?? 0;
  sp.IS = St > SMALL && I2 > SMALL ? Math.min(I2, St / 8) / (1 + Math.exp((T - 60) / 6)) : 0;

  /* The yellow nitro compound is a weak acid (pKa about 7.2): yellow in acid, orange as the phenolate */
  const fNO = 1 / (1 + 10 ** (7.2 - pH));
  sp.nitroH = (n.nitro ?? 0) * (1 - fNO); sp.nitroA = (n.nitro ?? 0) * fNO;

  /* Bromine shared between the water and the hydrocarbon layer: c_org = D c_aq */
  const Br = n.Br2 ?? 0;
  const cBr = Br / (V + PARTITION_BR2 * lay.Vorg);
  sp.Br2aq = cBr; sp.Br2org = lay.Vorg > 0 ? PARTITION_BR2 * cBr : 0;

  /* Silver: diammine complex against silver(I) oxide, in the ammonia that is free at this pH. Unknowns: x mmol as complex; the rest is free Ag⁺ or Ag₂O. */
  const Ag = n.Ag ?? 0;
  sp.AgC = 0; sp.Ag2Os = 0;
  if (Ag > SMALL) {
    const amm = n.ammonia ?? 0;
    const at = (x) => {
      const free = Math.max(0, amm - 2 * x);
      const hh = 10 ** -solvePH({ ...nn, ammonia: free }, V);
      const nh3 = (free * fractions([9.25], hh)[1]) / V;
      const oh = 1e-14 / hh;
      const f = Math.min((Ag - x) / V, AG_KSP / oh);
      return { F: x / V - AG_BETA2 * nh3 * nh3 * f, f, oh };
    };
    let lo = 0; let hi = Math.min(Ag, amm / 2);
    let x = 0;
    if (hi > 0) {
      if (at(hi).F <= 0) x = hi;
      else { for (let i = 0; i < 60; i += 1) { const mid = (lo + hi) / 2; if (at(mid).F > 0) hi = mid; else lo = mid; } x = (lo + hi) / 2; }
    }
    const r = at(x);
    sp.AgC = x; sp.Ag2Os = Math.max(0, (Ag - x - r.f * V) / 2);
  }

  /* Copper: tartrate complex (in alkali), ammine, hydroxide */
  const Cu = n.Cu2 ?? 0;
  sp.CuT = 0; sp.CuNH3 = 0; sp.CuBi = 0; sp.CuOH2s = 0; sp.Cu2free = 0;
  if (Cu > SMALL) {
    sp.CuT = Math.min(Cu, (n.Tart ?? 0) / 2) / (1 + 10 ** (9.5 - pH));
    let rest = Cu - sp.CuT;
    const nh3 = (n.ammonia ?? 0) * fractions([9.25], h)[1];
    sp.CuNH3 = Math.min(rest, nh3 / 4); rest -= sp.CuNH3;
    sp.CuBi = Math.min(rest, (n.peptide ?? 0) / 4) / (1 + 10 ** (11.8 - pH)); rest -= sp.CuBi;       // four peptide nitrogens to a copper, and only in strong alkali
    sp.CuOH2s = Math.min(rest, Math.max(0, (n.Na ?? 0) - (n.Xs ?? 0)) / 2);       // Cu²⁺ + 2 OH⁻: only as much as the strong base there is to make it
    sp.Cu2free = rest - sp.CuOH2s;
  }

  /* Cerium(IV): the red alcohol complex */
  const Ce = n.Ce4 ?? 0;
  const wCe = (K_CE.ethanol * aq('ethanol') + K_CE.ipa * aq('ipa')) / V;
  sp.CeOR = Ce * (wCe / (1 + wCe)); sp.Ce4free = Ce - sp.CeOR;

  /* Iron(III): violet with phenol, red-brown with acetate */
  const Fe = n.Fe3 ?? 0;
  const wPh = KPH_FE * (aq('phenol') / V) / (1 + 10 ** (2.5 - pH));
  const wAc = BETA_FEAC * (((n.acetic ?? 0) * fractions([4.76], h)[1]) / V) ** 3;
  const den = 1 + wPh + wAc;
  sp.FePh = Fe * (wPh / den); sp.FeAc = Fe * (wAc / den); sp.Fe3free = Fe / den;
  return sp;
}

/* ── Putting things in ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */

const withOverflow = (c) => {
  const total = c.volumeMl + layersOf(c.n, c.volumeMl, 7).Vorg;
  if (total <= TUBE_MAX_ML) return c;
  const keep = TUBE_MAX_ML / total; const out = {};
  for (const [k, v] of Object.entries(c.n)) out[k] = v * keep;
  const solids = {}; for (const [k, v] of Object.entries(c.solids)) solids[k] = v * keep;
  return { ...c, n: out, solids, volumeMl: c.volumeMl * keep, spilledMl: c.spilledMl + (total - TUBE_MAX_ML) };
};

/** Carbon dioxide that cannot stay in solution: bubbles where acid meets carbonate. Returns the content and what left as an event. */
export function degas(content, T = 25) {
  let c = content; let out = 0;
  for (let i = 0; i < 4; i += 1) {
    const V = c.volumeMl; const carb = c.n.carbonate ?? 0;
    if (V <= 0.01 || carb <= SMALL) break;
    const h = 10 ** -solvePH(c.n, V);
    const h2co3 = (carb * fractions([6.35, 10.33], h)[0]) / V;
    const excess = (h2co3 - CO2_BUBBLES_AT * CO2_SAT) * V;
    if (excess <= 1e-7) break;
    out += excess;
    c = { ...c, n: { ...c.n, carbonate: carb - excess } };
  }
  return out > 0 ? { ...c, event: { kind: 'CO2', mmol: out, total: (content.event?.kind === 'CO2' ? content.event.total : 0) + out }, gasTotal: { ...c.gasTotal, CO2: (c.gasTotal?.CO2 ?? 0) + out } } : c;
}

/** `mL` of a reagent poured in. */
export function pour(content, reagent, mL, T = 25, units = 0) {
  const n = { ...content.n }; const solids = { ...content.solids };
  const amount = reagent.unit === 'pinch' ? units : mL;                               // a crystal reagent is taken by the pinch, a liquid by the drop
  for (const [k, v] of Object.entries(reagent.conc)) n[k] = (n[k] ?? 0) + v * amount;
  for (const [k, v] of Object.entries(reagent.solids ?? {})) solids[k] = (solids[k] ?? 0) + v * mL;
  let c = { ...content, n, solids, volumeMl: content.volumeMl + (reagent.layer || reagent.unit === 'pinch' ? 0 : mL), event: null };
  if (layersOf(c.n, c.volumeMl, 7).Vfree > 0.01) c.mix = Math.max(c.mix, 0.15);
  c = withOverflow(c);
  c = degas(c, T);
  return react(c, T, 0.05);
}

/** `drops` drops of the unknown compound. */
export function pourSample(content, compound, drops, T = 25) {
  const mL = drops * 0.05;
  const n = { ...content.n };
  if (compound.contents) for (const [k, v] of Object.entries(compound.contents)) n[k] = (n[k] ?? 0) + v * mL;      // a food: several components at once
  else n[compound.id] = (n[compound.id] ?? 0) + (compound.kind === 'solution' ? compound.mmolPerMl * mL : (compound.rho * 1000 * mL) / compound.M);
  const addsWater = compound.kind !== 'immiscible';
  let c = { ...content, n, volumeMl: content.volumeMl + (addsWater ? mL : 0), event: null };
  if (layersOf(c.n, c.volumeMl, 7).Vfree > 0.01) c.mix = Math.max(c.mix, 0.15);
  c = withOverflow(c);
  return react(degas(c, T), T, 0.05);
}

/** Shake the tube: layers mix in, and mix again for a while. */
export function shake(content) {
  let c = content;
  const acid = c.n.h2so4c ?? 0;
  if (acid > SMALL && c.volumeMl > 0.01) c = mixAcid(c);
  const free = layersOf(c.n, c.volumeMl, 7).Vfree > 0.01;
  if (free || c !== content) return { ...c, mix: free ? 1 : c.mix, shaken: c.shaken + 1 };
  return content;
}

/**
 * Concentrated sulfuric acid shaken into water: it dissolves, and the heat of dilution (the integral enthalpy of solution, −74.6 n/(n + 1.5) kJ/mol for n waters to the acid) has
 * only the water, the acid and the glass to go into, so the tube leaps tens of degrees: `dT`, which decays as the tube loses it to the room.
 */
function mixAcid(c) {
  const acid = c.n.h2so4c; const Vacid = (acid * LIQUIDS.h2so4c.M) / (LIQUIDS.h2so4c.rho * 1000);
  const water = c.volumeMl * 55.5; const nr = water / acid;
  const heatJ = ((74.6 * nr) / (nr + 1.5)) * acid;
  const cp = c.volumeMl * 4.18 + Vacid * 1.84 * 1.4 + 5;
  const n = { ...c.n, h2so4c: 0, H2SO4m: (c.n.H2SO4m ?? 0) + acid, Xs: (c.n.Xs ?? 0) + 2 * acid };
  return { ...c, n, volumeMl: c.volumeMl + Vacid, dT: Math.min(100, (c.dT ?? 0) + heatJ / cp) };
}

/* ── What time does ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */

const TINY_RATE = 1e-9;

/**
 * Let `dt` seconds pass at `T` °C: every rate law runs, in small steps, each step a pseudo-first-order exponential in the limiting species. Returns the same
 * object when nothing was going on.
 */
export function react(content, T, dt) {
  let moved = false;
  const n = { ...content.n }; const solids = { ...content.solids };
  let mix = content.mix; let agT = content.agT; let nAg = solids.Ag ?? 0; let fine = content.fine;
  let acidSec = content.acidS ?? 0;                                                          // seconds spent hot in strong acid: what boiling a sugar with acid is
  let dT = content.dT ?? 0; const dT0 = dT; let vol = content.volumeMl;                       // dT: how far the tube is above where its bath would hold it (the heat of mixing an acid)
  const gasNow = {}; const V = content.volumeMl;               // mmol of each gas made in this call: several reactions can give off different gases at once
  const steps = Math.max(1, Math.min(80, Math.ceil(dt / 1)));
  const h = dt / steps;
  const live = REACTIONS.filter((r) => Object.keys(r.eat).every((k) => k === 'Xs' || (n[k] ?? 0) > SMALL));
  const tmp = { ...content, n, solids };
  let looped = 0;
  for (let s = 0; s < steps && (live.length || dT > 0.05 || (T >= 99.5 && vol > 0.005)); s += 1) {
    looped += 1;
    if (T >= 99.5 && vol > 0.005) { vol = Math.max(0, vol - 0.03 * h); moved = true; }           // a tube at the boil loses its water as steam
    const Te = T + dT;
    const sp = speciate({ ...tmp, n, solids, volumeMl: vol }, Te);
    const hetero = sp.Vfree > 0.01;
    if (Te > 80 && sp.pH < 2 && vol > 0.01) acidSec += h;
    const x = { T: Te, pH: sp.pH, Vt: sp.Vt, sp, c: (id) => (n[id] ?? 0) / sp.Vt, n: (id) => n[id] ?? 0, ca: (id) => (n[id] ?? 0) / Math.max(sp.V, 1e-3), mixf: hetero ? 0.04 + 0.96 * mix : 1 };
    for (const r of live) {
      if (Object.keys(r.eat).some((k) => k !== 'Xs' && (n[k] ?? 0) <= SMALL)) continue;
      let rate = r.rate(x);
      if (!(rate > TINY_RATE)) continue;
      if (r.het && hetero) rate *= x.mixf;
      let cap = Infinity;
      for (const [k, v] of Object.entries(r.eat)) cap = Math.min(cap, k === 'Xs' ? Infinity : (n[k] ?? 0) / v);
      if (r.cap) cap = Math.min(cap, r.cap(x));
      if (!(cap > SMALL)) continue;
      const ext = cap * (1 - Math.exp(-(rate / cap) * h));
      if (!(ext > 1e-12)) continue;
      moved = true;
      for (const [k, v] of Object.entries(r.eat)) n[k] = Math.max(0, (n[k] ?? 0) - v * ext);
      for (const [k, v] of Object.entries(r.make)) {
        if (k.startsWith('s:')) solids[k.slice(2)] = (solids[k.slice(2)] ?? 0) + v * ext;
        else if (k.startsWith('g:')) gasNow[k.slice(2)] = (gasNow[k.slice(2)] ?? 0) + v * ext;
        else { n[k] = (n[k] ?? 0) + v * ext; if (LIQUIDS[k]?.product) fine += v * ext * LIQUIDS[k].M / LIQUIDS[k].rho / 1000; }
      }
      if (r.make['s:Ag']) { const dAg = r.make['s:Ag'] * ext; agT = (agT * nAg + T * dAg) / (nAg + dAg); nAg += dAg; }
    }
    mix *= Math.exp(-h / 14); fine *= Math.exp(-h / 60); dT *= Math.exp(-h / 20);
  }
  if (!live.length) { mix = content.mix * Math.exp(-dt / 14); fine = content.fine * Math.exp(-dt / 60); }
  if (!looped && T + dT0 > 80 && vol > 0.01 && speciate({ ...tmp, n, solids, volumeMl: vol }, T + dT0).pH < 2) acidSec += dt;     // hot in strong acid with nothing to react, still counts
  /* A dissolved gas that has nowhere to go leaves the open tube. */
  const sp0 = V > 0.01 && (n.carbonate ?? 0) > SMALL ? speciate({ ...content, n }, T) : null;
  if (sp0) {
    const a0 = fractions([6.35, 10.33], sp0.h)[0];
    const lost = (n.carbonate * a0) * (1 - Math.exp(-0.004 * dt));
    if (lost > 1e-6) {
      n.carbonate -= lost; moved = true;
      if (lost / dt > 2e-4) gasNow.CO2 = (gasNow.CO2 ?? 0) + lost;                                  // slower than this there is nothing to see
    }
  }
  if (dT < 0.05) dT = 0;
  const heated = T + dT0 > 50 ? content.heatS + dt : content.heatS;
  const maxT = Math.max(content.maxT, T + dT0);
  if (mix < 0.02) mix = 0;
  if (fine < 1e-5) fine = 0;
  const mixLive = content.mix > 0 || content.fine > 0;                              // a layer that is still settling is a tube that is still changing
  if (!moved && heated === content.heatS && acidSec === (content.acidS ?? 0) && Math.abs(maxT - content.maxT) < 0.5 && !mixLive && dT === dT0) return content;
  const kinds = Object.keys(gasNow).sort((a, b) => gasNow[b] - gasNow[a]);
  const main = kinds[0];                                                                          // the gas that is seen is the one that is coming off fastest
  const event = main ? { kind: main, mmol: gasNow[main], rate: gasNow[main] / dt, total: (content.event?.kind === main ? content.event.total ?? 0 : 0) + gasNow[main] } : (moved ? null : content.event);
  const gasTotal = kinds.length ? { ...content.gasTotal, ...Object.fromEntries(kinds.map((k) => [k, (content.gasTotal?.[k] ?? 0) + gasNow[k]])) } : content.gasTotal;
  return { ...content, n, solids, mix, fine, agT, heatS: heated, acidS: acidSec, maxT, event, gasTotal, dT, volumeMl: vol };
}

/* ── What is seen ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */

const toRgb = (hex) => { const v = parseInt(hex.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
const WHITE = { linear: [1, 1, 1], srgb: [1, 1, 1], hex: '#ffffff' };
/** colourWord, with a very dark colour called what it is: a blue that lets almost nothing through is blue-black, a grey that lets none through is black. */
export const colourName = (srgb) => {
  const w = colourWord(srgb); const mx = Math.max(...srgb);
  if (mx >= 0.16) return w;
  if (w === 'grey' || w === 'pale grey') return mx < 0.05 ? 'black' : 'dark grey';
  return `${w.replace(/^(deep|pale|dark) /, '')}-black`;
};
const mgWord = (mgPerMl) => (mgPerMl < 0.3 ? 'a faint turbidity' : mgPerMl < 2.5 ? 'a little' : mgPerMl < 9 ? 'a' : 'a copious');

function colourOf(parts) {
  const live = parts.filter((p) => p.conc > 1e-9 && p.bands.length);
  return colourThrough(absorbancePerCm(live), PATH_CM);
}

/** Everything the eye and the thermometer can have of a tube at `T`. */
export function observe(content, T = 25, prev = null) {
  const V = content.volumeMl; const n = content.n;
  const sp = speciate(content, T);
  const dry = V <= 0.01 && sp.Vorg <= 0.01;
  const acidLayer = (sp.oil.h2so4c ?? 0) > 1e-6 && V > 0.01;
  const aqParts = V > 0.01 ? [
    { bands: BAND.Br2, conc: sp.Br2aq }, { bands: BAND.MnO4, conc: (n.MnO4 ?? 0) / V }, { bands: BAND.Ce4, conc: sp.Ce4free / V }, { bands: BAND.CeOR, conc: sp.CeOR / V },
    { bands: BAND.Fe3, conc: sp.Fe3free / V }, { bands: BAND.FePh, conc: sp.FePh / V }, { bands: BAND.FeAc, conc: sp.FeAc / V },
    { bands: BAND.CuT, conc: sp.CuT / V }, { bands: BAND.CuNH3, conc: sp.CuNH3 / V }, { bands: BAND.Cu2, conc: sp.Cu2free / V },
    { bands: BAND.DNPH, conc: (n.DNPH ?? 0) / V }, { bands: BAND.I2, conc: Math.max(0, (n.I2 ?? 0) - sp.IS) / V }, { bands: BAND.IS, conc: sp.IS / V },
    { bands: BAND.CuBi, conc: sp.CuBi / V }, { bands: BAND.NitroH, conc: sp.nitroH / V }, { bands: BAND.NitroA, conc: sp.nitroA / V },
    { bands: BAND.Furf, conc: acidLayer ? 0 : (n.ringV ?? 0) / V }, { bands: BAND.NaphBr, conc: acidLayer ? 0 : (n.nbr ?? 0) / V },
  ] : [];
  const colour = V > 0.01 ? colourOf(aqParts) : WHITE;
  const tints = Object.keys(sp.oil).filter((id) => LIQUIDS[id].tint).map((id) => ({ bands: LIQUIDS[id].tint.bands, conc: LIQUIDS[id].tint.conc }));
  const orgColour = sp.Vorg > 0.005 ? colourOf([{ bands: BAND.Br2, conc: sp.Br2org }, ...tints]) : WHITE;

  /* Solids: what the rate laws made, and what the equilibria hold out of solution */
  const all = { ...content.solids };
  if (sp.Ag2Os > 1e-7) all.Ag2O = (all.Ag2O ?? 0) + sp.Ag2Os;
  if (sp.CuOH2s > 1e-7) all.CuOH2 = (all.CuOH2 ?? 0) + sp.CuOH2s;
  const black = content.agT > 80;
  const solids = Object.entries(all).filter(([, mm]) => mm > 1e-7)
    .map(([id, mmol]) => {
      let info = SOLID_INFO[id];
      if (id === 'Ag' && black) info = { ...info, hex: '#23262c', look: 'black', texture: 'fine' };
      return { id, mmol, mg: mmol * info.M, info };
    }).filter((s) => s.mg > 0.002).sort((a, b) => b.mg - a.mg);
  const mirror = solids.find((s) => s.id === 'Ag' && !black && s.mg > 0.05) ?? null;
  const free = solids.filter((s) => s !== mirror);
  const mg = free.reduce((a, s) => a + s.mg, 0);
  const Vliq = Math.max(V, 0.05) + sp.Vorg * (V > 0.01 ? 0 : 1);
  const mgPerMl = mg / Vliq;
  let rgb = [255, 255, 255]; let tau = 30;
  if (mg > 0) {
    rgb = [0, 0, 0]; tau = 0;
    for (const s of free) { const cc = toRgb(s.info.hex); const w = s.mg / mg; rgb = rgb.map((v, i) => v + w * cc[i]); tau += w * s.info.tau; }
  }
  const alpha = 1 - Math.exp(-mgPerMl / 1.4);
  const pc = rgb.map((v) => v / 255);

  /* Droplets of a separate liquid: a cloudy emulsion while it is mixed, a layer once it has settled */
  const emulsion = sp.Vfree > 0.005 && V > 0.01 ? Math.min(1, ((sp.Vfree / (V + sp.Vorg)) * 14) * content.mix + (content.fine / (V + sp.Vorg)) * 60) : 0;
  const scatter = Math.max(Math.min(1, mgPerMl / 6), emulsion * 0.85);

  /* The ring at the junction of the water and the acid under it: what the interface has made, spread through a film whose thickness grows with the amount; shown no darker than a dense dye */
  let ring = null;
  const nV = n.ringV ?? 0; const nB = n.nbr ?? 0;
  if (acidLayer && nV + nB > 2e-5) {
    const film = 0.03 + 0.2 * (1 - Math.exp(-(nV + nB) / 0.003));
    const cV = nV / film; const cB = nB / film;
    const k = Math.min(1, 2.5 / Math.max(1e-9, (epsAt(BAND.Furf, 565) * cV + epsAt(BAND.NaphBr, 470) * cB) * PATH_CM));
    const col = colourOf([{ bands: BAND.Furf, conc: cV * k }, { bands: BAND.NaphBr, conc: cB * k }]);
    ring = { mmolViolet: nV, mmolBrown: nB, hex: col.hex, linear: col.linear, srgb: col.srgb, name: colourName(col.srgb), size: Math.min(1, film / 0.2) };
  }
  /* Haze that does not settle: the fat globules of milk, the opalescence of starch */
  const haze = V > 0.01 ? Math.min(0.85, 0.25 * (((n.milkfat ?? 0) * 885.4) / Math.max(V, 0.2)) / 3 + 0.05 * Math.min(1, (n.starch ?? 0) / Math.max(V, 0.2) / 0.03)) : 0;

  const ev = content.event;
  const gasRate = ev ? (ev.rate !== undefined ? (ev.rate < 3e-5 ? 0 : Math.min(1, 0.1 + 0.9 * Math.min(1, ev.rate / 0.02))) : Math.min(1, 0.15 + 0.85 * Math.min(1, ev.mmol / 0.6))) : 0;
  /* Layers: the immiscible liquids that are really there as a layer (hexane, an oil) float or sink by the density of the whole of them; concentrated acid is always the bottom one, and when both are there it is a second layer */
  const ids = Object.keys(sp.oil); const stratIds = ids.filter((id) => LIQUIDS[id].strat); const freeIds = ids.filter((id) => !LIQUIDS[id].strat);
  const volOf = (list) => list.reduce((a, id) => a + (sp.oil[id] * LIQUIDS[id].M) / (LIQUIDS[id].rho * 1000), 0);
  const both = stratIds.length > 0 && freeIds.length > 0;
  const mainIds = both ? freeIds : ids; const Vmain = both ? volOf(freeIds) : sp.Vorg;
  const top = Vmain > 0 ? (mainIds.reduce((a, id) => a + sp.oil[id] * LIQUIDS[id].M, 0) / Vmain < 1000 ? 'top' : 'bottom') : null;               // by the density of the whole layer (mg/mL → g/L)

  return {
    colour, name: colourName(colour.srgb), colourless: Math.min(...colour.linear) > 0.975,
    pH: sp.pH, sp, solids: free, allSolids: solids, mg, mgPerMl, mirror: mirror ? { mg: mirror.mg } : null,
    precip: [pc[0], pc[1], pc[2], alpha], bed: [pc[0], pc[1], pc[2], Math.min(1, alpha * 1.15)], scatter, scatterColour: sp.Vorg > 0.01 && mgPerMl < 0.3 ? [1, 1, 1] : pc,
    settleTau: tau || 30,
    gas: gasRate, gasKind: ev?.kind ?? null, gasTau: ev ? (ev.rate ? 1.5 : 3 + 6 * Math.min(1, ev.mmol / 0.6)) : 1,
    volumeMl: V, orgMl: sp.Vorg, totalMl: V + sp.Vorg, tempC: T + (content.dT ?? 0), dry, ring, haze,
    layer: sp.Vorg > 0.005 ? {
      mL: Vmain, pos: V > 0.01 ? top : 'all', hex: orgColour.hex, srgb: orgColour.srgb, linear: orgColour.linear, colourless: Math.min(...orgColour.linear) > 0.975, name: colourWord(orgColour.srgb),
      liquids: mainIds, mix: content.mix,
    } : null,
    layer2: both ? { mL: volOf(stratIds), hex: '#ffffff', srgb: [1, 1, 1], linear: [1, 1, 1], colourless: true, name: 'colourless', liquids: stratIds } : null,
    Br2: { aq: sp.Br2aq, org: sp.Br2org, total: n.Br2 ?? 0 },
  };
}

/* ── Words ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */

export const article = (w) => `${/^[aeiou]/i.test(w) ? 'an' : 'a'} ${w}`;

/** The tube as a whole, in a student's words. */
export function describeTube(obs) {
  if (obs.dry) {
    if (!obs.solids.length) return 'an empty, dry tube';
    const mg = obs.mg; const looks = [...new Set(obs.solids.slice(0, 2).map((s) => s.info.look))].join(' and ');
    return `a dry tube with ${mg < 0.3 ? 'a faint film of' : mg < 2.5 ? 'a little' : 'a'} ${looks} residue at the bottom`;
  }
  const l = obs.layer;
  if (l && l.pos === 'all') return `${obs.totalMl.toFixed(2)} mL of ${l.colourless ? 'a colourless' : article(l.name)} oily liquid, no water`;
  const parts = [];
  const word = obs.colourless ? 'colourless' : obs.name;
  const solid = obs.solids.length && obs.mgPerMl >= 0.05 ? ` with ${solidWords(obs)}` : '';
  const body = obs.haze > 0.3 ? 'a milky-white liquid' : `${article(word)} ${l ? 'water layer' : 'solution'}`;
  parts.push(`${body}${solid}`);
  if (l) {
    const cloudy = obs.scatter > 0.2;
    const acid = l.liquids.length === 1 && l.liquids[0] === 'h2so4c';
    const lay = `${l.pos === 'bottom' ? 'a heavy' : 'a light'} ${l.colourless ? 'colourless' : l.name} ${acid ? 'layer of the acid' : 'oily layer'} ${l.pos === 'bottom' ? 'below' : 'above'} it`;
    if (cloudy && l.mL < 0.06) parts.push('cloudy: droplets of a second liquid');
    else if (cloudy) parts.push(`cloudy with droplets of a second liquid, and ${lay} collecting`);
    else parts.push(lay);
  }
  if (obs.layer2) parts.push('a heavy colourless layer of the acid below the water');
  if (obs.mirror) parts.push('a silver mirror on the wall of the tube');
  if (obs.ring) parts.push(`${article(obs.ring.name)} ring at the junction of the two liquids`);
  return parts.join('; ');
}

export function solidWords(obs) {
  if (!obs.solids.length) return 'no precipitate';
  if (obs.mgPerMl < 0.3) return 'a faint turbidity';
  const looks = [...new Set(obs.solids.slice(0, 2).map((s) => s.info.look))];
  const tex = obs.solids[0].info.texture;
  const body = `${looks.join(' and ')} ${/gelatinous|curdy|crystalline|flocculent|fine/.test(tex) ? `${tex} ` : ''}precipitate`.replace(/\s+/g, ' ');
  return `${mgWord(obs.mgPerMl)} ${body}`.replace(/^a (?=[aeiou])/, 'an ');
}

export function solutionWord(obs) { return obs.dry ? 'no liquid' : obs.onlyLayer ? 'only the oily liquid' : (obs.colourless ? 'colourless' : obs.name); }

/* ── Smell ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */

/** What fraction of the air over the liquid a hand-wafted sniff gets: the headspace is warmer and fuller when the tube is hot, and a waft brings about a hundredth of it to the nose. */
const headspaceFraction = (T) => (0.12 + 0.5 * Math.max(0, Math.min(1, (T - 25) / 70))) * 0.01;
const SPECIAL_ODOURS = [
  { id: 'Br2', text: 'the sharp, choking smell of bromine', thr: 0.1, irr: 1, ppm: (c) => c.sp.Br2aq * 1.3 * 1e6 },
];

/** What a hand-wafted sniff brings: the loudest odorant against its own threshold. */
export function smellOf(content, T = 25) {
  const sp = speciate(content, T); const V = Math.max(content.volumeMl, 0.01);
  const frac = headspaceFraction(T);
  const found = [];
  for (const c of Object.values(COMPOUNDS)) {
    const have = content.n[c.id] ?? 0; if (have <= 1e-6) continue;
    const oil = sp.oil[c.id] ?? 0; const dissolved = have - oil;
    const pv = c.pvap * Math.exp((35000 / R_GAS) * (1 / 298.15 - 1 / (T + 273.15)));
    const activity = oil > 1e-6 ? Math.min(1, oil / have + (dissolved / (V * 55.5)) * c.gamma) : Math.min(1, (dissolved / (V * 55.5)) * c.gamma);
    found.push({ text: c.smell, thr: c.thr, irr: c.irr, ppm: ((pv * activity) / 101.3) * 1e6 * frac });
  }
  for (const o of SPECIAL_ODOURS) { const ppm = o.ppm({ sp }) * frac; if (ppm > 1e-4) found.push({ text: o.text, thr: o.thr, irr: o.irr, ppm }); }
  if ((content.solids.chi3 ?? 0) > 1e-4) found.push({ text: 'the antiseptic, hospital smell of iodoform', thr: 0.01, irr: 5, ppm: 0.5 });
  if ((content.solids.tip ?? 0) > 1e-4) found.push({ text: 'an antiseptic, iodine-like smell', thr: 0.05, irr: 5, ppm: 0.5 });
  if ((content.gasTotal?.acrolein ?? 0) > 1e-3) found.push({ text: 'the pungent, acrid, eye-watering smell of acrolein (burning fat)', thr: 0.2, irr: 1, ppm: 60 });
  if ((content.solids.char ?? 0) > 1e-3 && content.maxT > 120) found.push({ text: 'the sweet smell of burnt sugar', thr: 0.1, irr: 20, ppm: 2 });
  if (content.event?.kind === 'NOx' && (content.event.total ?? 0) > 1e-3) found.push({ text: 'the choking, brown fumes of nitrogen dioxide', thr: 0.1, irr: 1, ppm: 2 });
  const loud = found.map((f) => ({ ...f, r: f.ppm / f.thr })).filter((f) => f.r >= 1).sort((a, b) => b.r - a.r)[0];
  if (!loud) return { text: 'no smell', hazard: false, ppm: 0 };
  const hazard = loud.ppm >= loud.irr;
  const body = loud.text.replace(/^(a|an|the) /, '');
  const text = hazard ? `a choking smell, too strong to sniff safely: ${loud.text}` : loud.r > 40 ? `a strong ${body}` : loud.r > 6 ? `a distinct ${body}` : `a faint ${body}`;
  return { text, hazard, ppm: loud.ppm };
}
