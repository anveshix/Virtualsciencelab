/**
 * XII-PHY-ACT-A1 — what is on the bench, and what a notebook of V and I comes to. Pure.
 *
 * The bench is the circuit kit's (shared/circuit): a battery eliminator and a low-voltage alternating supply, a plug key, a rheostat, a coil on its board that takes a core, and a
 * moving-iron ammeter and voltmeter (which answer to direct and alternating current alike). The circuit of the sheet is  supply → key → [rheostat] → ammeter → coil → supply, with the
 * voltmeter across the coil. Nothing here says what the coil's resistance or inductance is: the kit solves whatever is wired (as phasors when the supply alternates), and the notebook
 * is read back as a student's own.
 */
import { nets, compareLeads } from '../../../../../shared/circuit/diagram.js';
import { correctedPoints, ohmFit, mean } from '../../../../../shared/circuit/meterKit.js';
import { coilAt, CORES } from '../../../../../shared/circuit/inductor.js';

export const CFG = {
  code: 'XII-PHY-ACT-A1',
  title: 'Resistance and impedance of an inductor',
  subtitle: 'Direct current sees only the copper: R = V/I. Alternating current sees the coil as well: Z = V/I, Z² = R² + (2πfL)² — and iron in the coil changes the second and not the first',
  camera: { position: [0.1, 5.3, 3.9], fov: 42, target: [0.1, 0, 0.0], min: 2.6, max: 12, polar: [0.25, 1.4] },
};

/** The coils on the shelf: same bobbin, same wire, more turns (R ∝ N, L ∝ N²). `Cth` J/K and `hA` W/K are the winding's heat capacity and its loss to the room. */
export const COILS = {
  small: { id: 'small', name: '400 turns', N: 400, R20: 4.3, L0: 0.0211, Cth: 155, hA: 0.34, colour: '#c98a56' },
  medium: { id: 'medium', name: '800 turns', N: 800, R20: 8.6, L0: 0.0844, Cth: 310, hA: 0.6, colour: '#b86a3a' },
  large: { id: 'large', name: '1600 turns', N: 1600, R20: 17.2, L0: 0.3376, Cth: 620, hA: 1.0, colour: '#9a5530' },
};

export const DEFS = [
  { id: 'dc', kind: 'eliminator', name: 'Battery eliminator (direct)', at: [-1.0, -1.85], volts: [1.5, 3, 4.5, 6, 9, 12], r: 1.0, fuse: 2.5 },
  { id: 'ac', kind: 'acsource', name: 'Low-voltage AC supply', at: [0.45, -1.85], volts: [2, 4, 6, 9, 12], freqs: [50, 100, 150, 200, 300, 400], r: 0.9, Ls: 0.0025, fuse: 2.0 },
  { id: 'key', kind: 'plugkey', name: 'Plug key', at: [1.5, -0.75], contact: 0.02 },
  { id: 'rh', kind: 'rheostat', name: 'Rheostat', at: [-0.15, -0.75], R: 30, rating: 1.5, x0: 1, contact: 0.05 },
  { id: 'coil', kind: 'inductor', name: 'Inductor', at: [0.3, 0.55], first: 'medium', coils: COILS },
  { id: 'am', kind: 'miammeter', name: 'Moving-iron ammeter', at: [-0.6, 1.85], ranges: [{ fs: 0.1, div: 50, r: 2.5, Lm: 0.006 }, { fs: 1, div: 50, r: 0.32, Lm: 0.0004 }, { fs: 5, div: 50, r: 0.06, Lm: 0 }] },
  { id: 'vm', kind: 'mivoltmeter', name: 'Moving-iron voltmeter', at: [0.6, 1.85], rPerV: 100, ranges: [{ fs: 3, div: 30 }, { fs: 15, div: 30 }, { fs: 30, div: 30 }] },
];
export const DC = DEFS[0]; export const AC = DEFS[1]; export const AM = DEFS[5]; export const VM = DEFS[6];
export const CORE_NAMES = Object.fromEntries(Object.entries(CORES).map(([k, c]) => [k, c.label]));

/**
 * The circuits of the sheet: either supply, with or without the rheostat (which the sheet lists but the wiring step does not mention), and the voltmeter in either of the two places
 * it can go — across the coil alone (the sheet's) or across the ammeter and the coil together, where the ammeter then reads the coil's current and nothing else. Which of the two is
 * better depends on the coil: it is one of the things the notebook teaches.
 */
const RETURN = (sup) => (sup === 'dc' ? 'dc.-' : 'ac.2');
export const diagramOf = (sup, rheostat, across = 'coil') => [
  [sup === 'dc' ? 'dc.+' : 'ac.1', 'key.1'],
  ...(rheostat ? [['key.2', 'rh.A'], ['rh.C', 'am.+']] : [['key.2', 'am.+']]),
  ['am.-', 'coil.A'], ['coil.B', RETURN(sup)],
  ...(across === 'coil' ? [['vm.+', 'coil.A'], ['vm.-', 'coil.B']] : [['vm.+', 'am.+'], ['vm.-', 'coil.B']]),
];
export const DIAGRAMS = Object.fromEntries(['dc', 'ac'].flatMap((sup) => [false, true].flatMap((rh) => ['coil', 'am+coil'].map((across) => [`${sup}${rh ? '+' : ''}${across === 'coil' ? '' : '~'}`, diagramOf(sup, rh, across)]))));
/** Posts whose two names may be swapped: neither a moving-iron meter, nor a key, nor the winding of a rheostat, nor an alternating supply cares which way round it is wired (and a coil takes direct current either way). */
const EITHER_WAY = [['vm.+', 'vm.-'], ['am.+', 'am.-'], ['key.1', 'key.2'], ['dc.+', 'dc.-'], ['ac.1', 'ac.2'], ['rh.A', 'rh.B']];
const swapPosts = (leads, [p, q]) => leads.map(([a, b]) => [a === p ? q : a === q ? p : a, b === p ? q : b === q ? p : b]);

/** Which diagram the leads are closest to (polarity ignored), and what is missing from or extra in them. */
export function closest(leads) {
  const pairs = leads.map((l) => (Array.isArray(l) ? l : [l.a, l.b])); let best = null;
  for (const [name, d] of Object.entries(DIAGRAMS)) {
    let cur = pairs; let c = compareLeads(cur, d);
    for (const sw of EITHER_WAY) { const t = swapPosts(cur, sw); const ct = compareLeads(t, d); if (ct.missing.length + ct.extra.length < c.missing.length + c.extra.length) { cur = t; c = ct; } }
    const score = c.missing.length + c.extra.length;
    if (!best || score < best.score) best = { name, supply: name.startsWith('dc') ? 'dc' : 'ac', rheostat: name.includes('+'), across: name.endsWith('~') ? 'am+coil' : 'coil', score, ...c };
  }
  return best;
}

/** Where the voltmeter is, as a row of the notebook records it. */
export function vmAt(leads) {
  const n = nets(leads.map((l) => (Array.isArray(l) ? l : [l.a, l.b])));
  const across = (p, q) => (n.same('vm.+', p) && n.same('vm.-', q)) || (n.same('vm.+', q) && n.same('vm.-', p));
  if (n.same('coil.A', 'coil.B')) return 'other';
  if (across('coil.A', 'coil.B')) return 'coil';
  const adj = ['am.+', 'am.-'].find((p) => n.same(p, 'coil.A') || n.same(p, 'coil.B'));
  if (adj) { const outer = adj === 'am.+' ? 'am.-' : 'am.+'; if (across(outer, n.same(adj, 'coil.A') ? 'coil.B' : 'coil.A')) return 'am+coil'; }
  return 'other';
}

/** Which supply is delivering current to the bench now. */
export function supplyOf(s) {
  const dc = Math.abs(s.sol.cur['dc:E'] ?? 0) > 1e-6;
  const ac = s.sol.ac ? Math.hypot(s.sol.ac.cur['ac:E'] ?? 0, s.sol.ac.cim['ac:E'] ?? 0) > 1e-6 : false;
  return dc && ac ? 'both' : dc ? 'dc' : ac ? 'ac' : 'none';
}
/** The frequency the alternating supply really makes, and the one its panel says. */
export const fTrue = (s) => (AC.freqs[s.p.ac.fk] * (1 + s.p.ac.ferr[s.p.ac.fk]));
export const fNominal = (s) => AC.freqs[s.p.ac.fk];

/** What the coil really has across it and through it now (rms, direct and alternating folded together), and what it is. Never shown until `reveal`. */
export function truthOf(s) {
  const c = s.p.coil; const w = c.which; const a = s.sol.ac;
  const dcV = s.sol.node['coil.A'] - s.sol.node['coil.B']; const dcI = s.sol.cur['coil:Z'];
  const acV = a ? Math.hypot(a.node['coil.A'] - a.node['coil.B'], a.nodeIm['coil.A'] - a.nodeIm['coil.B']) : 0; const acI = a ? Math.hypot(a.cur['coil:Z'], a.cim['coil:Z']) : 0;
  const V = Math.hypot(dcV, acV); const I = Math.hypot(dcI, acI); const f = a && acI > 1e-9 ? a.omega / (2 * Math.PI) : 0;
  const cc = coilAt(COILS[w], c.k[w], c.T[w], c.core, c.x, f, c.Ipk);
  const Iam = Math.hypot(s.sol.cur['am:R'] ?? 0, a ? Math.hypot(a.cur['am:R'] ?? 0, a.cim['am:R'] ?? 0) : 0);
  const am = AM.ranges[s.p.am.range]; const om = a ? a.omega : 0;
  const Vvm = Math.hypot(s.sol.node['vm.+'] - s.sol.node['vm.-'], a ? Math.hypot(a.node['vm.+'] - a.node['vm.-'], a.nodeIm['vm.+'] - a.nodeIm['vm.-']) : 0);
  return { V, I, Z: I > 1e-9 ? V / I : NaN, Iam, Vvm, R: cc.R, L: cc.L, Rloss: cc.Rloss, f, T: c.T[w], Rv: VM.rPerV * VM.ranges[s.p.vm.range].fs, Ram: am.r, Xam: om * am.Lm };
}

/* ── What the notebook comes to ─────────────────────────────────────────────────────────────────── */
export const EMPTY_ANALYSIS = { n: 0, used: 0, left: 0, groups: [], coils: {}, flags: [], series: [] };

/** A core is `air` when there is none or it is out; all the way in it is itself; anything between is `rod~0.5` and the like. */
export const coreKey = (r) => (r.core === 'air' || r.x < 0.05 ? 'air' : r.x >= 0.95 ? r.core : `${r.core}~${Math.round(r.x * 10) / 10}`);
const place = (r) => (r.vmAt && r.vmAt !== 'coil' ? `|${r.vmAt}` : '');                        // a line of V against I is a line of readings taken with the voltmeter in one place
export const groupKey = (r) => (r.supply === 'dc' ? `dc|${r.coil}|${coreKey(r)}` : `ac|${r.coil}|${coreKey(r)}|${r.f}`) + place(r);
export const groupLabel = (g) => `${g.supply === 'dc' ? 'DC' : `AC ${g.f} Hz`} · ${COILS[g.coil].name} · ${coreName(g.core)}${g.at === 'am+coil' ? ' · voltmeter across ammeter + coil' : g.at === 'other' ? ' · voltmeter elsewhere' : ''}`;
export const coreName = (k) => { const [c, x] = k.split('~'); return x ? `${CORE_NAMES[c]} ${Math.round(x * 100)} % in` : CORE_NAMES[c]; };

/**
 * What the student's own notebook comes to: each group of readings (direct or alternating, a coil, a core, a frequency) gets its V against I fitted — the slope is R on direct current
 * and Z on alternating — and from the resistance found on direct current the reactance X = √(Z² − R²) and the inductance L = X / 2πf, with what a careful reader would say about it.
 */
export function analyse(nb) {
  const { pts, flags, left } = correctedPoints(nb, { AM, VM });
  const out = [...flags]; const usable = pts.filter((p) => p.row.supply === 'dc' || p.row.supply === 'ac');
  const skipped = pts.length - usable.length; if (skipped) out.push(`${skipped} reading${skipped === 1 ? ' was' : 's were'} taken with both supplies in the circuit, or neither: not used.`);
  const by = new Map();
  for (const p of usable) { const k = groupKey(p.row); if (!by.has(k)) by.set(k, []); by.get(k).push(p); }
  const groups = [...by].map(([key, g]) => {
    const r0 = g[0].row; const fit = ohmFit(g); const I = g.map((p) => p.I);
    const warm = g.filter((p) => /coil (warm|hot|too hot)/.test(p.row.note)).length;        // rows written down with a note that the coil was warm to the touch or worse
    const at = r0.vmAt ?? 'coil';
    const eps = mean(g.map((p) => p.V / p.I / (VM.rPerV * p.row.fsV)));                   // the coil's impedance as a fraction of the voltmeter's own: how much of the ammeter's current is the voltmeter's
    const rAm = mean(g.map((p) => AM.ranges[p.row.rangeA].r));                              // the ammeter's resistance as printed on its face, on the ranges used
    return { key, supply: r0.supply, coil: r0.coil, core: coreKey(r0), f: r0.supply === 'ac' ? r0.f : 0, n: g.length, Z: fit.R, dZ: fit.dR, spread: fit.spread, byFit: fit.byFit, intercept: fit.intercept, Imin: Math.min(...I), Imax: Math.max(...I), warm, at, eps, rAm, pts: g };
  });
  /* the resistance of each coil: from every direct-current reading of it with the voltmeter in one place, core in or not (the copper does not know); the coil's own figure is the one with the voltmeter across it alone */
  const coils = {}; const coilsAt = {};
  for (const name of Object.keys(COILS)) for (const at of ['coil', 'am+coil', 'other']) {
    const dcp = usable.filter((p) => p.row.supply === 'dc' && p.row.coil === name && (p.row.vmAt ?? 'coil') === at);
    if (dcp.length) { const f = ohmFit(dcp); coilsAt[`${name}|${at}`] = { R: f.R, dR: f.dR, n: dcp.length }; coils[name] ??= coilsAt[`${name}|${at}`]; }
  }
  for (const g of groups) {
    g.vsAir = null; g.X = null; g.L = null; g.dL = null;
    if (g.supply !== 'ac') continue;
    const Rc = coilsAt[`${g.coil}|${g.at}`] ?? coils[g.coil]; const R = Rc?.R;
    if (!(R > 0)) { out.push(`No direct-current readings for the ${COILS[g.coil].name} coil: its resistance, and so X_L and L, cannot be found.`); continue; }
    if (g.core.includes('~')) { out.push(`The ${CORE_NAMES[g.core.split('~')[0]]} was part-way in for ${groupLabel(g)}: the inductance it gives depends on how far it is pushed, so L is not worked out. Push it home.`); continue; }
    const x2 = g.Z * g.Z - R * R;
    if (!(x2 > 0)) { out.push(`${groupLabel(g)}: Z is no larger than R: the reactance cannot be separated.`); continue; }
    g.X = Math.sqrt(x2); g.L = g.X / (2 * Math.PI * g.f);
    const dX = Number.isFinite(g.dZ) ? Math.hypot(g.Z * g.dZ, R * (Rc.dR || 0)) / g.X : NaN; g.dL = dX / (2 * Math.PI * g.f);
    if (g.Z < 1.1 * R) out.push(`${groupLabel(g)}: Z is within 10 % of R, so X_L is a small difference of two large numbers: a higher frequency or the iron core would show it better.`);
  }
  for (const g of groups) { const air = groups.find((a) => a.supply === g.supply && a.coil === g.coil && a.f === g.f && a.at === g.at && a.core === 'air'); if (air && g !== air) g.vsAir = g.Z / air.Z; }
  for (const g of groups) {
    if (g.n < 3) out.push(`${groupLabel(g)}: ${g.n === 1 ? 'one reading' : 'two readings'} give a ratio but not a line: take several, at different voltages.`);
    else if (g.spread < 1.3) out.push(`${groupLabel(g)}: the currents are bunched (largest ${g.spread.toFixed(2)}× the smallest): V against I cannot show a slope from them.`);
    if (g.at === 'other') out.push(`${groupLabel(g)}: the voltmeter was not across the coil, nor across the ammeter and the coil together: V/I here is not the coil's.`);
    else if (g.at === 'coil') {
      const c = g.supply === 'ac' ? Math.min(1, (coilsAt[`${g.coil}|coil`]?.R ?? 0) / g.Z) : 1; const err = 1 - 1 / Math.sqrt(1 + 2 * g.eps * c + g.eps * g.eps);        // the ammeter counts the voltmeter's current too: in phase with V, so it adds to an inductive coil's at an angle
      if (err > 0.02) out.push(`${groupLabel(g)}: with the voltmeter across the coil alone, the ammeter counted the voltmeter's current as well (its ${(VM.rPerV * mean(g.pts.map((p) => p.row.fsV))).toFixed(0)} Ω is not large beside the coil's ${g.Z.toFixed(0)} Ω): V/I is low by at least ${(err * 100).toFixed(0)} %, and more if the iron's own loss is large. Put the voltmeter across the ammeter and the coil together.`);
    } else if (g.supply === 'dc' && g.rAm / g.Z > 0.03) out.push(`${groupLabel(g)}: with the voltmeter across the ammeter and the coil together, V/I includes the ammeter's own ${g.rAm.toFixed(2)} Ω (printed on its face): ${((g.rAm / (g.Z - g.rAm)) * 100).toFixed(0)} % of the coil's resistance. Take it off, or put the voltmeter across the coil alone.`);
    if (g.warm) out.push(`${groupLabel(g)}: the coil was warm to the touch or hotter for ${g.warm} of ${g.n} readings. Copper's resistance rises 0.39 % per kelvin, so R (and Z) in those readings is above its cold value: a shorter reading, a lower voltage, or let it cool.`);
  }
  if ((nb.kicks ?? []).length) out.push(`The key was opened ${nb.kicks.length === 1 ? 'once' : `${nb.kicks.length} times`} with a large current in an iron-cored coil (up to ${Math.max(...nb.kicks.map((k) => k.E)).toFixed(2)} J of field energy): the collapsing field sparks at the contacts and throws a spike of hundreds of volts across the coil. Turn the voltage down to nothing first.`);
  const series = groups.map((g) => {
    const top = g.Imax * 1.08; const b = g.byFit && Number.isFinite(g.intercept) ? g.intercept : 0;
    return { name: groupLabel(g), points: g.pts.map((p) => [Number(p.I.toFixed(5)), Number(p.V.toFixed(4))]), line: [[0, b], [top, b + g.Z * top]] };
  });
  return { n: nb.rows.length, used: usable.length, left, groups, coils, flags: out, series };
}
