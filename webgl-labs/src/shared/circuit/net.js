/**
 * net.js — from a bench (the parts, the state of each, and the leads the student has fixed between their posts) to a solved circuit, and from a solved circuit
 * to the next state of each part. Pure.
 */
import { solve } from './mna.js';
import { KINDS, LEAD_R, OPEN, nodeName } from './parts.js';

/**
 * The netlist: every terminal and every internal point gets a node; every lead is a short length of copper with a resistance; the negative of the first live source is the reference.
 *
 * A bench is solved in two goes when it has an alternating supply: once at ω = 0, where the alternating sources are 0 V (what a moving-coil meter answers, and what a direct
 * supply drives), and once at the supply's ω, where the direct sources are 0 V (what a moving-iron meter adds to it, as a root of the sum of squares). A part is told which (`omega`) and
 * gives its impedance at it; a source marked `ac` is live only in the second.
 */
export function buildNet(defs, p, leads, leadR = LEAD_R, omega = 0) {
  const index = new Map(); let count = 1;
  const node = (name) => { if (!index.has(name)) { index.set(name, count); count += 1; } return index.get(name); };
  const els = [];
  for (const d of defs) {
    const kind = KINDS[d.kind];
    for (const t of Object.keys(kind.terms)) node(nodeName(d.id, t));
    for (const e of kind.elements(d, p[d.id], (t) => node(nodeName(d.id, t)), omega)) {
      const dead = e.type === 'V' && Boolean(e.ac) !== (omega > 0);
      els.push({ ...(dead ? { ...e, e: 0 } : e), id: `${d.id}:${e.tag}`, part: d.id });
    }
  }
  for (const L of leads) els.push({ id: `lead${L.id}`, type: 'Z', a: node(L.a), b: node(L.b), zr: L.broken ? OPEN : (L.r ?? leadR), zi: 0 });   // a lead with a break in its copper looks whole and passes nothing; one with a resistance of its own (`r`) is a body, a tester, a loose joint
  const src = els.find((e) => e.type === 'V' && e.e !== 0) ?? els.find((e) => e.type === 'V');
  const g = src ? src.b : 0;
  const swap = (x) => (x === g ? 0 : x === 0 ? g : x);                   // the reference is node 0 by convention
  const out = els.map((e) => ({ ...e, a: swap(e.a), b: swap(e.b) }));
  const names = {}; for (const [k, v] of index) names[k] = swap(v);
  return { n: count, els: out, names, source: src ? src.id : null };
}

/** The angular frequency of the bench's alternating supply: the largest any part asks for (0 when nothing alternates). */
export const omegaOf = (defs, p) => defs.reduce((w, d) => Math.max(w, KINDS[d.kind].omega?.(d, p[d.id]) ?? 0), 0);

/**
 * Solve a bench. `node` maps every terminal's name to its potential relative to the source's negative terminal; `cur` every element's current, a → b; `src` is the current the first
 * source is delivering. These are the direct-current solution, as they always were. When a supply alternates, `ac` is the phasor solution at its ω (rms amplitudes): `node`/`nodeIm` and
 * `cur`/`cim` are real and imaginary parts, and `src` is what the alternating source delivers — also folded into `sol.src`, so that a bench with only an alternating supply is live.
 */
export function solveBench(defs, p, leads, leadR = LEAD_R) {
  const net = buildNet(defs, p, leads, leadR, 0);
  const r = solve(net);
  if (!r.ok) return { ok: false, node: {}, cur: {}, vd: {}, src: 0, iters: 0, ac: null };
  const node = {}; for (const [name, k] of Object.entries(net.names)) node[name] = r.v[k];
  let src = net.source ? -r.cur[net.source] : 0; let ac = null;
  const omega = omegaOf(defs, p);
  if (omega > 0) {
    const na = buildNet(defs, p, leads, leadR, omega); const ra = solve(na);
    if (ra.ok) {
      const an = {}; const ai = {}; for (const [name, k] of Object.entries(na.names)) { an[name] = ra.v[k]; ai[name] = ra.vi[k]; }
      const live = na.els.find((e) => e.type === 'V' && e.e !== 0);
      const delivered = live ? Math.hypot(ra.cur[live.id], ra.cim[live.id]) : 0;
      ac = { omega, node: an, nodeIm: ai, cur: ra.cur, cim: ra.cim, src: delivered };
      src = Math.max(Math.abs(src), delivered);
    }
  }
  return { ok: true, node, cur: r.cur, vd: r.vd, src, iters: r.iters, ac };
}

/** What a part sees of the solved circuit. */
function contextFor(d, sol, dt, rng, events) {
  const ac = sol.ac;
  return {
    dt, rng,
    cur: (tag) => sol.cur[`${d.id}:${tag}`] ?? 0,
    volt: (term) => sol.node[nodeName(d.id, term)] ?? 0,
    /** The alternating part: the rms current in an element, the rms p.d. between two of the part's terminals, and the ω they are at (0 when nothing alternates). */
    acCur: (tag) => (ac ? Math.hypot(ac.cur[`${d.id}:${tag}`] ?? 0, ac.cim[`${d.id}:${tag}`] ?? 0) : 0),
    acDiff: (t1, t2) => {
      if (!ac) return 0; const a = nodeName(d.id, t1); const b = nodeName(d.id, t2);
      return Math.hypot((ac.node[a] ?? 0) - (ac.node[b] ?? 0), (ac.nodeIm[a] ?? 0) - (ac.nodeIm[b] ?? 0));
    },
    omega: ac ? ac.omega : 0,
    event: (key, text, opts = {}) => events.push({ key, text, ...opts }),
  };
}

/** Let every part live for `dt` seconds in the circuit that has been solved. Returns the new states and whatever happened. */
export function stepParts(defs, p, sol, dt, rng) {
  const events = []; const next = {};
  for (const d of defs) {
    const kind = KINDS[d.kind];
    next[d.id] = kind.advance ? kind.advance(d, p[d.id], contextFor(d, sol, dt, rng, events)) : p[d.id];
  }
  return { p: next, events };
}

/** The leads at a post, and how many a binding post takes. */
export const POST_LEADS = 3;
export const leadsAt = (leads, name) => leads.filter((l) => l.a === name || l.b === name);
