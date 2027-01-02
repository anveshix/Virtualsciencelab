/**
 * XII-PHY-ACT-A3 — what is on the bench, what the student has wired, and what a notebook of readings comes to. Pure.
 *
 * The bench is the circuit kit's (shared/circuit): a mains board (live, neutral, earth, behind a service cable, with a breaker and a 5 A flex that can fail), a cartridge fuse, a live and a
 * neutral bar, three switches, three filament lamps, a heater in a metal case, and a moving-iron ammeter and voltmeter. Nothing here decides whether a circuit is right: the kit solves whatever
 * is wired, as phasors, every frame. What this file does is READ the wiring the way an electrician does — which conductor is the live one, which lamps stand across the supply, what each switch
 * and the fuse would cut off — so that a row of the notebook, and the inspector's report, can say what was built.
 */
import { nets } from '../../../../../shared/circuit/diagram.js';
import { STANDARD_FUSES, FUSING } from '../../../../../shared/circuit/household.js';
import { lcOf, mean } from '../../../../../shared/circuit/meterKit.js';

export const CFG = {
  code: 'XII-PHY-ACT-A3',
  title: 'Assembling a household circuit',
  subtitle: 'Lamps in parallel across the mains, each with its own switch in the LIVE line, a fuse in the live line, an earth lead on the metal case — and what goes wrong when any of those is not so',
  camera: { position: [0.1, 6.6, 4.4], fov: 42, target: [0.05, 0, -0.1], min: 3.0, max: 13, polar: [0.25, 1.4] },
};

export const DEFS = [
  { id: 'mains', kind: 'mains', name: 'Mains board', at: [-1.05, -2.5], V: 220, f: 50, Rs: 0.45, Ls: 0.0008, Rn: 0.15, Re: 1.2, mcb: 16, magnetic: 160, flex: 5 },
  { id: 'am', kind: 'miammeter', name: 'Moving-iron ammeter', at: [0.2, -2.45], unit: 'A', k0: 1, slam: 0.4, ranges: [{ fs: 0.5, div: 50, r: 1.0, Lm: 0.004 }, { fs: 2, div: 50, r: 0.25, Lm: 0.001 }, { fs: 10, div: 50, r: 0.05, Lm: 0.0002 }] },
  { id: 'vm', kind: 'mivoltmeter', name: 'Moving-iron voltmeter', at: [1.15, -2.45], rPerV: 100, k0: 1, slam: 0.4, ranges: [{ fs: 150, div: 30 }, { fs: 300, div: 30 }, { fs: 600, div: 30 }] },
  { id: 'fu', kind: 'fuse', name: 'Fuse', at: [-1.05, -1.4], ratings: STANDARD_FUSES, k0: 2 },
  { id: 'bl', kind: 'busbar', name: 'Live bar', at: [0.55, -1.4], n: 6 },
  { id: 's1', kind: 'switch', name: 'Switch 1', at: [-1.1, -0.4] },
  { id: 's2', kind: 'switch', name: 'Switch 2', at: [-0.3, -0.4] },
  { id: 's3', kind: 'switch', name: 'Switch 3', at: [0.5, -0.4] },
  { id: 'l1', kind: 'lamp', name: 'Lamp 1', at: [-1.1, 0.7], watts: [40, 60, 100], Vr: 220, k0: 1 },
  { id: 'l2', kind: 'lamp', name: 'Lamp 2', at: [-0.3, 0.7], watts: [40, 60, 100], Vr: 220, k0: 1 },
  { id: 'l3', kind: 'lamp', name: 'Lamp 3', at: [0.5, 0.7], watts: [40, 60, 100], Vr: 220, k0: 1 },
  { id: 'ht', kind: 'heater', name: 'Heater', at: [1.3, -0.15], watts: [500, 1000, 2000], Vr: 220, k0: 0, worn: 3000, touch: 0.25 },
  { id: 'bn', kind: 'busbar', name: 'Neutral bar', at: [0.2, 1.95], n: 6 },
];
export const D = Object.fromEntries(DEFS.map((d) => [d.id, d]));
export const MAINS = D.mains; export const AM = D.am; export const VM = D.vm; export const FUSE = D.fu; export const HEATER = D.ht;
export const LAMPS = ['l1', 'l2', 'l3']; export const SWITCHES = ['s1', 's2', 's3']; export const FLEX = MAINS.flex;
export const LAMP = D.l1;
export const R_BODY = 1500;                                        // Ω: a hand to the feet, dry
export const NEON_V = 90;                                          // V: a neon tester glows from about here
const n1 = (id) => `${id}.1`; const n2 = (id) => `${id}.2`;
export const lampNo = (id) => Number(id.slice(1));
export const swNo = (id) => Number(id.slice(1));

/* ── Reading the wiring ───────────────────────────────────────────────────────────────────────── */

/** Conductors that carry the current through and are not loads: a fuse, a switch (whatever its position), the ammeter. */
const SERIES = [['fu', 'fu.1', 'fu.2'], ['s1', 's1.1', 's1.2'], ['s2', 's2.1', 's2.2'], ['s3', 's3.1', 's3.2'], ['am', 'am.+', 'am.-']];
const BAR = (id) => Array.from({ length: 6 }, (_, k) => `${id}.${k + 1}`);

const netsOf = (leads) => nets([...leads.map((l) => (Array.isArray(l) ? l : [l.a, l.b])), ...['bl', 'bn'].flatMap((id) => BAR(id).slice(1).map((p) => [`${id}.1`, p]))]);
const hasLead = (leads, post) => leads.some((l) => (Array.isArray(l) ? l : [l.a, l.b]).includes(post));

/** Every net that the live (or the neutral) of the mains reaches through fuses, switches and the ammeter, without going through a lamp or the heater; `skip` takes one of them out. */
function reach(n, root, skip = '') {
  const seen = new Set([n.find(root)]); let grew = true;
  while (grew) {
    grew = false;
    for (const [id, a, b] of SERIES) {
      if (id === skip) continue;
      const ra = n.find(a); const rb = n.find(b);
      if (seen.has(ra) && !seen.has(rb)) { seen.add(rb); grew = true; } else if (seen.has(rb) && !seen.has(ra)) { seen.add(ra); grew = true; }
    }
  }
  return seen;
}

/** What a load is to the supply: across it, in series with another load, shorted, or nothing. */
function across(n, leads, id, LS, NS) {
  if (!(hasLead(leads, n1(id)) && hasLead(leads, n2(id)))) return 'unwired';
  const a = n.find(n1(id)); const b = n.find(n2(id));
  if (a === b) return 'shorted';
  const inL = (x) => LS.has(x); const inN = (x) => NS.has(x);
  if ((inL(a) && inN(b)) || (inN(a) && inL(b))) return 'supply';
  if ((inL(a) && inL(b)) || (inN(a) && inN(b))) return 'shorted';
  if (inL(a) || inL(b) || inN(a) || inN(b)) return 'chain';
  return 'floating';
}

/**
 * The wiring as an electrician reads it: the lamps (across the supply, in a chain, …), the arrangement, each switch (which conductor it is in, which lamps it cuts off), the fuse (which
 * conductor, whether everything hangs behind it), the ammeter (in the main line or in one branch), the heater's case (earthed or not). Independent of which switch is on.
 */
export function topology(leads) {
  const n = netsOf(leads); const LS = reach(n, 'mains.L'); const NS = reach(n, 'mains.N');
  const loads = [...LAMPS, 'ht'];
  const state = (id, ls = LS, ns = NS) => across(n, leads, id, ls, ns);
  const lamps = LAMPS.map((id) => ({ id, state: state(id) }));
  const sup = loads.filter((id) => state(id) === 'supply');
  const cutBy = (part) => { const LS2 = reach(n, 'mains.L', part); const NS2 = reach(n, 'mains.N', part); return sup.filter((id) => across(n, leads, id, LS2, NS2) !== 'supply'); };
  const nSupply = lamps.filter((l) => l.state === 'supply').length; const nChain = lamps.filter((l) => l.state === 'chain').length;
  const arr = nChain >= 2 && nSupply === 0 ? 'series' : nSupply >= 2 && nChain === 0 ? 'parallel' : nSupply === 1 && nChain === 0 ? 'one lamp' : nSupply > 0 && nChain > 0 ? 'mixed' : 'incomplete';
  const side = (ids) => (ids.some((x) => LS.has(x)) && ids.some((x) => NS.has(x)) ? 'both' : ids.some((x) => LS.has(x)) ? 'live' : ids.some((x) => NS.has(x)) ? 'neutral' : 'elsewhere');
  const switches = SWITCHES.map((id) => {
    const used = hasLead(leads, n1(id)) && hasLead(leads, n2(id));
    return { id, used, side: used ? side([n.find(n1(id)), n.find(n2(id))]) : 'unused', cuts: used ? cutBy(id) : [] };
  });
  const usedSw = switches.filter((s) => s.used);
  const lampsLive = lamps.filter((l) => l.state === 'supply').map((l) => l.id);
  const controlled = lampsLive.filter((id) => usedSw.some((s) => s.cuts.includes(id)));
  const scheme = !usedSw.length ? 'none' : usedSw.some((s) => s.cuts.filter((x) => x !== 'ht').length >= 2) ? 'common' : controlled.length === lampsLive.length && usedSw.every((s) => s.cuts.filter((x) => x !== 'ht').length === 1) ? 'each' : 'some';
  const sides = [...new Set(usedSw.map((s) => s.side))];
  const swSide = !usedSw.length ? 'none' : sides.length === 1 ? sides[0] : 'mixed';
  const fuseUsed = hasLead(leads, 'fu.1') && hasLead(leads, 'fu.2');
  const fuseCuts = fuseUsed ? cutBy('fu') : [];
  const fuse = { used: fuseUsed, side: fuseUsed ? side([n.find('fu.1'), n.find('fu.2')]) : 'absent', covers: fuseUsed && sup.length > 0 && fuseCuts.length === sup.length, cuts: fuseCuts };
  const amUsed = hasLead(leads, 'am.+') && hasLead(leads, 'am.-'); const amCuts = amUsed ? cutBy('am') : [];
  const am = { used: amUsed, cuts: amCuts, at: !amUsed ? 'unused' : amCuts.length && amCuts.length === sup.length ? 'main line' : amCuts.length === 1 ? `lamp ${lampNo(amCuts[0])}`.replace('lamp ht', 'heater') : amCuts.length ? 'part of the circuit' : 'not in series' };
  const E = n.find('mains.E');
  const htWired = state('ht') !== 'unwired';
  const heater = { wired: htWired, state: state('ht'), earthed: hasLead(leads, 'ht.m') && n.find('ht.m') === E, earthTo: n.find('ht.m') === n.find('mains.L') ? 'live' : n.find('ht.m') === n.find('mains.N') ? 'neutral' : n.find('ht.m') === E ? 'earth' : 'nothing' };
  const earthLead = hasLead(leads, 'mains.E');
  const short = [...LS].some((x) => NS.has(x));
  const earthBad = n.find('mains.E') === n.find('mains.L') ? 'live' : '';
  return { lamps, nSupply, nChain, arr, switches, scheme, swSide, fuse, am, heater, earthLead, earthBad, short, loads: sup };
}

/** Where the voltmeter is, in words a student writes in a table. */
export function vmPlace(leads) {
  if (!hasLead(leads, 'vm.+') || !hasLead(leads, 'vm.-')) return 'not connected';
  const n = netsOf(leads); const a = n.find('vm.+'); const b = n.find('vm.-'); const LS = reach(n, 'mains.L'); const NS = reach(n, 'mains.N');
  if (a === b) return 'the same point';
  const pair = (x, y) => (n.find(x) === a && n.find(y) === b) || (n.find(x) === b && n.find(y) === a);
  for (const id of LAMPS) if (pair(n1(id), n2(id))) return `lamp ${lampNo(id)}`;
  if (pair('ht.1', 'ht.2')) return 'heater element';
  if (pair('ht.m', 'mains.E')) return 'casing to earth';
  if (pair('fu.1', 'fu.2')) return 'fuse';
  for (const id of SWITCHES) if (pair(n1(id), n2(id))) return `switch ${swNo(id)}`;
  if (pair('am.+', 'am.-')) return 'ammeter';
  if ((LS.has(a) && NS.has(b)) || (LS.has(b) && NS.has(a))) return 'the supply (live to neutral)';
  const E = n.find('mains.E');
  if ((LS.has(a) && b === E) || (LS.has(b) && a === E)) return 'live to earth';
  if ((NS.has(a) && b === E) || (NS.has(b) && a === E)) return 'neutral to earth';
  return 'somewhere else';
}

/* ── The bench as it is (true values) ─────────────────────────────────────────────────────────── */

const rmsAt = (ac, tag) => (ac ? Math.hypot(ac.cur[tag] ?? 0, ac.cim[tag] ?? 0) : 0);
const dV = (ac, a, b) => (ac ? Math.hypot((ac.node[a] ?? 0) - (ac.node[b] ?? 0), (ac.nodeIm[a] ?? 0) - (ac.nodeIm[b] ?? 0)) : 0);
/** The potential of a post above earth (the ground of the substation), rms. */
export const potential = (sol, post) => (sol.ac ? Math.hypot(sol.ac.node[post] ?? 0, sol.ac.nodeIm[post] ?? 0) : 0);
export const ratedW = (s, id) => D[id].watts[s.p[id].k];
export const isLit = (s, id) => s.p[id].P > 0.02 * ratedW(s, id);
/** Bench truth for the reveal: what the meters were really across and through. */
export function truthOf(s) {
  const ac = s.sol.ac;
  return {
    I: rmsAt(ac, 'am:R'), V: dV(ac, 'vm.+', 'vm.-'), Vsupply: dV(ac, 'mains.L', 'mains.N'), Isupply: s.sol.src,
    lamps: LAMPS.map((id) => ({ id, V: s.p[id].V, I: s.p[id].I, P: s.p[id].P, Rf: s.p[id].Rf, Pr: ratedW(s, id), light: s.p[id].light })),
    heater: { I: rmsAt(ac, 'ht:el'), on: s.p.ht.on, W: HEATER.watts[s.p.ht.k] },
  };
}

/** The frequency and voltage of the mains as they really are. */
export const mainsTrue = (s) => ({ V: MAINS.V * (1 + s.p.mains.dev), f: MAINS.f * (1 + s.p.mains.ferr) });

/* ── The inspector ────────────────────────────────────────────────────────────────────────────── */

/** The current the wired loads are rated to draw together, from the ratings printed on them. */
export function workingCurrent(s, t) {
  return t.loads.reduce((a, id) => a + (id === 'ht' ? HEATER.watts[s.p.ht.k] : D[id].watts[s.p[id].k]) / D[id].Vr, 0);
}
/** The standard fuses that suit a working current: at least 1.2 times it and not more than the smaller of the flex's rating and four times it (and not less than 3 A, which is what a lamp circuit is given). */
export function fuseBand(I) { const lo = 1.2 * I; const hi = Math.min(FLEX, Math.max(4 * I, 3)); return { lo, hi, fit: STANDARD_FUSES.filter((f) => f >= lo - 1e-9 && f <= hi + 1e-9) }; }

/**
 * What an electrician finds in a circuit: a list of findings, each `bad` (a hazard), `warn` (not how it is done) or `ok`, and a verdict — safe, unsafe, or not working. The casing's
 * potential is the bench's own (what a tester would show now), the rest is read from the wiring and the ratings.
 */
export function inspect(s) {
  const t = topology(s.leads); const F = []; const add = (level, key, text) => F.push({ level, key, text });
  const Iw = workingCurrent(s, t); const In = FUSE.ratings[s.p.fu.k];
  if (!s.leads.length) return { verdict: 'nothing', findings: [], t, Iw, In };
  if (t.short) add('bad', 'short', 'A run of fuses, switches and leads joins the live conductor to the neutral without a lamp in between: that is a short circuit.');
  if (!t.nSupply && !t.nChain) add('info', 'dead', 'No lamp stands across the supply: nothing here will light.');
  if (t.arr === 'series') add('warn', 'series', `The lamps are in series: each gets only its share of the supply, they are dim, and when one goes out they all do. A house is wired in parallel.`);
  if (t.arr === 'mixed') add('warn', 'mixed', 'Some lamps are across the supply and some are in a chain: the chain’s lamps will be dim.');
  for (const l of t.lamps) if (l.state === 'shorted') add('warn', `shorted-${l.id}`, `Lamp ${lampNo(l.id)} has both its terminals on the same conductor: it is shorted out.`);
  const sw = t.switches.filter((x) => x.used);
  for (const x of sw) {
    if (x.side === 'neutral') add('bad', `sw-neutral-${x.id}`, `Switch ${swNo(x.id)} is in the neutral line: with it off the lamp goes out but its holder is still joined to the live conductor, and a hand in the holder meets 220 V.`);
    else if (x.side === 'both' || x.side === 'elsewhere') add('warn', `sw-odd-${x.id}`, `Switch ${swNo(x.id)} is neither in the live nor in the neutral line of the supply: it is in a chain between loads.`);
  }
  if (t.nSupply && !sw.length) add('warn', 'no-switch', 'There is no switch: the lamps cannot be turned off without taking a lead off.');
  else if (t.scheme === 'common') add('warn', 'common', 'One switch cuts off more than one lamp: they cannot be switched separately. The sheet gives each lamp its own.');
  else if (t.scheme === 'some' && t.nSupply) add('warn', 'some', 'Not every lamp has a switch of its own.');
  if (!t.fuse.used) add('bad', 'no-fuse', 'There is no fuse in the circuit: a fault would be stopped only by the breaker at the board, after the wiring has carried it.');
  else if (t.fuse.side === 'neutral') add('bad', 'fuse-neutral', 'The fuse is in the neutral line: when it blows the live conductor is still joined to every lamp and the heater, and the equipment is still dangerous.');
  else if (t.fuse.side !== 'live') add('warn', 'fuse-odd', 'The fuse is not in the live line of the supply, or not in line with the mains at all.');
  else if (!t.fuse.covers && t.loads.length) add('warn', 'fuse-part', 'The fuse guards only part of the circuit: some of it hangs directly on the live conductor.');
  else if (t.fuse.covers) add('ok', 'fuse-live', 'The fuse is in the live line, ahead of everything it guards.');
  if (t.fuse.used && t.loads.length) {
    const band = fuseBand(Iw);
    if (Iw > FLEX) add('bad', 'flex', `The loads together are rated for ${Iw.toFixed(1)} A and the flex is rated for ${FLEX} A: no fuse can protect both. The circuit needs heavier flex, or the heater its own circuit.`);
    else if (In < Iw) add('bad', 'fuse-small', `The ${In} A fuse is rated for less than the ${Iw.toFixed(2)} A the loads draw together: it will run hot, or blow when everything is on.`);
    else if (In > FLEX) add('bad', 'fuse-large', `A ${In} A fuse is more than the ${FLEX} A flex can carry: the flex would cook before this fuse blew.`);
    else if (In > band.hi) add('warn', 'fuse-big', `A ${In} A fuse is a lot more than the ${Iw.toFixed(2)} A the loads draw: a fault of several amps would not blow it. About ${band.fit.at(0) ?? '—'}–${band.fit.at(-1) ?? '—'} A would do.`);
    else if (In >= band.lo) add('ok', 'fuse-size', `A ${In} A fuse suits a working current of ${Iw.toFixed(2)} A.`);
  }
  if (t.heater.wired) {
    const V = potential(s.sol, 'ht.m');
    if (t.earthBad) add('bad', 'earth-live', 'The earth terminal of the board is joined to the live conductor: every earthed case in the house would be live.');
    else if (t.heater.earthed) add('ok', 'earthed', 'The heater’s casing is earthed.');
    else if (t.heater.earthTo === 'live') add('bad', 'case-live', 'The casing is joined to the live conductor.');
    else add('bad', 'no-earth', 'The heater’s casing is not earthed: a fault inside it that touches the casing would leave the casing at the live wire’s voltage, waiting for a hand — and the fuse would not blow.');
    if (s.p.ht.fault && V > 50) add('bad', 'case-hot', `The casing stands at ${V.toFixed(0)} V above earth at this moment: touching it would be dangerous.`);
  }
  const works = t.nSupply > 0 || t.nChain > 0;
  const bad = F.filter((f) => f.level === 'bad').length; const warn = F.filter((f) => f.level === 'warn').length;
  return { verdict: !works ? 'not working' : bad ? 'unsafe' : warn ? 'works, with faults' : 'safe', findings: F, t, Iw, In };
}

/* ── The notebook ─────────────────────────────────────────────────────────────────────────────── */

export const EMPTY_ANALYSIS = { lamps: [], totals: null, series: null, supply: null, flags: [], plot: [], n: 0 };

/** A row's readings with each meter's zero taken off (the mean of the zeros noted on that range). */
function corrected(nb) {
  const zero = (m, range) => { const z = nb.zeroRows.filter((r) => r.meter === m && r.range === range); return z.length ? mean(z.map((r) => r.div)) : null; };
  return nb.rows.map((r) => {
    const za = zero('am', r.rangeA); const zv = zero('vm', r.rangeV);
    return { ...r, Ic: (r.ia - (za ?? 0)) * lcOf(AM, r.rangeA), Vc: (r.vd - (zv ?? 0)) * lcOf(VM, r.rangeV), zeroed: za !== null && zv !== null };
  });
}
const num = (x, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '—');

/**
 * What the student's own notebook comes to: for each lamp alone across the supply, V, I, P = VI and R = V/I; the current in the main line against the lamps lit; what the lamps in series
 * had across them; and whatever the table shows that the student should have noticed. Each flag says what is wrong with the reading, never what the right value is.
 */
export function analyse(nb) {
  if (!nb.rows.length) return { ...EMPTY_ANALYSIS };
  const rows = corrected(nb); const good = rows.filter((r) => r.ok); const flags = [];
  const lampKey = (r) => { const m = /^lamp (\d)$/.exec(r.vAt); return m ? Number(m[1]) : 0; };
  const litIds = (r) => (r.lit ? r.lit.split(',').map(Number) : []);
  /* a lamp alone: the voltmeter across it, the ammeter in the main line, and it the only one lit */
  const single = good.filter((r) => (r.arr === 'parallel' || r.arr === 'one lamp') && r.aAt === 'main line' && litIds(r).length === 1 && lampKey(r) === litIds(r)[0] && !r.heater.startsWith('on') && Number.isFinite(r.Vc) && r.Ic > 0.005);
  const by = new Map();
  for (const r of single) { const k = `${lampKey(r)}|${r.watts[lampKey(r) - 1]}`; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  const lamps = [...by.entries()].map(([k, rs]) => {
    const [no, w] = k.split('|').map(Number); const V = mean(rs.map((r) => r.Vc)); const I = mean(rs.map((r) => r.Ic));
    return { lamp: no, watts: w, n: rs.length, V, I, P: V * I, R: V / I, Pr: w };
  }).sort((a, b) => a.lamp - b.lamp);
  /* the main-line current against the lamps lit */
  const parallel = good.filter((r) => (r.arr === 'parallel' || r.arr === 'one lamp') && r.aAt === 'main line' && !r.heater.startsWith('on') && litIds(r).length >= 1 && Number.isFinite(r.Ic));
  const pts = parallel.map((r) => [Number(r.litW.toFixed(1)), Number(r.Ic.toFixed(4))]);
  const xmax = pts.length ? Math.max(...pts.map(([x]) => x)) : 0; const slope = pts.length ? pts.reduce((a, [x, y]) => a + x * y, 0) / pts.reduce((a, [x]) => a + x * x, 0) : NaN;
  const plot = pts.length ? [{ name: 'main-line current', points: pts, ...(pts.length >= 2 ? { line: [[0, 0], [xmax * 1.08, slope * xmax * 1.08]] } : {}) }] : [];
  const all = parallel.filter((r) => litIds(r).length >= 2);
  const sumSingles = (ids) => ids.reduce((a, no) => { const l = lamps.find((q) => q.lamp === no); return a + (l ? l.I : NaN); }, 0);
  const totals = all.length ? all.map((r) => { const ids = litIds(r); const exp = sumSingles(ids); return { n: r.n, lit: ids, I: r.Ic, expect: exp, diff: Number.isFinite(exp) ? (r.Ic - exp) / exp : NaN }; }) : null;
  /* what lamps across the supply had across them, and the supply itself */
  const vLamp = parallel.filter((r) => lampKey(r) > 0 && isFinite(r.Vc)).map((r) => r.Vc);
  const sup = good.filter((r) => r.vAt.startsWith('the supply') && Number.isFinite(r.Vc)).map((r) => r.Vc);
  const supply = sup.length ? { V: mean(sup), n: sup.length } : null;
  /* lamps in series */
  const ser = good.filter((r) => r.arr === 'series' && lampKey(r) > 0 && Number.isFinite(r.Vc));
  const series = ser.length ? { n: ser.length, rows: ser.map((r) => ({ n: r.n, lamp: lampKey(r), V: r.Vc, I: r.aAt === 'main line' ? r.Ic : NaN, W: r.watts[lampKey(r) - 1], P: r.aAt === 'main line' ? r.Vc * r.Ic : NaN })), supply: supply?.V ?? mean(vLamp) } : null;
  /* what to notice */
  if (rows.some((r) => !r.zeroed)) flags.push('The zero error of a meter was not found for a range you used: it is still in those readings.');
  const bad = rows.filter((r) => !r.ok).length; if (bad) flags.push(`${bad} reading${bad === 1 ? ' was' : 's were'} left out: a needle was against its stop or a meter was burnt.`);
  const askew = rows.filter((r) => r.eye && r.eye !== 'centre').length; if (askew) flags.push(`${askew} reading${askew === 1 ? ' was' : 's were'} read with the eye to one side of the needle: parallax moves it by about half a division.`);
  const wrongAm = rows.filter((r) => r.aAt !== 'main line' && r.aAt !== 'unused').map((r) => r.n); if (wrongAm.length) flags.push(`Reading${wrongAm.length > 1 ? 's' : ''} ${wrongAm.join(', ')} had the ammeter somewhere other than the main line: it counted only what went through that part.`);
  const wrongVm = rows.filter((r) => !/^(lamp \d|the supply)/.test(r.vAt)).map((r) => r.n); if (wrongVm.length) flags.push(`Reading${wrongVm.length > 1 ? 's' : ''} ${wrongVm.join(', ')} had the voltmeter across something other than a lamp or the supply.`);
  const sw = rows.filter((r) => r.swSide === 'neutral').map((r) => r.n); if (sw.length) flags.push(`Row${sw.length > 1 ? 's' : ''} ${sw.join(', ')}: the switches were in the neutral line. The lamps went out when they were switched off, but the holders were still live.`);
  const fn = rows.filter((r) => r.fuseAt === 'neutral' || r.fuseAt === 'absent').map((r) => r.n); if (fn.length) flags.push(`Row${fn.length > 1 ? 's' : ''} ${fn.join(', ')}: the fuse was in the neutral line or missing altogether.`);
  const ne = rows.filter((r) => r.heater.startsWith('on') && r.earth === 'not earthed').map((r) => r.n); if (ne.length) flags.push(`Row${ne.length > 1 ? 's' : ''} ${ne.join(', ')}: the heater was on with its casing not earthed.`);
  const mixedW = rows.some((r) => new Set(r.watts).size > 1); if (mixedW && totals) flags.push('The lamps were not all of one rating: the currents differ from lamp to lamp, and what one lamp draws says nothing about another’s.');
  const ns = parallel.length; if (ns && new Set(parallel.map((r) => litIds(r).length)).size < 3 && parallel.length < 3) flags.push('Switch the lamps on one at a time and read the main-line current each time: one, two and three lamps give a line, and two points do not make one.');
  return { lamps, totals, series, supply, flags, plot, n: rows.length, vSpread: vLamp.length > 1 ? Math.max(...vLamp) - Math.min(...vLamp) : null, sd: null };
}

export { num };
