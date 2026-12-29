/**
 * net.js — from a bench (the parts, the state of each, and the leads the student has fixed between their posts) to a solved circuit, and from a solved circuit
 * to the next state of each part. Pure.
 */
import { solve } from './mna.js';
import { KINDS, LEAD_R, OPEN, nodeName } from './parts.js';

/** The netlist: every terminal and every internal point gets a node; every lead is a short length of copper with a resistance; the negative of the first source is the reference. */
export function buildNet(defs, p, leads, leadR = LEAD_R) {
  const index = new Map(); let count = 1;
  const node = (name) => { if (!index.has(name)) { index.set(name, count); count += 1; } return index.get(name); };
  const els = [];
  for (const d of defs) {
    const kind = KINDS[d.kind];
    for (const t of Object.keys(kind.terms)) node(nodeName(d.id, t));
    for (const e of kind.elements(d, p[d.id], (t) => node(nodeName(d.id, t)))) els.push({ ...e, id: `${d.id}:${e.tag}`, part: d.id });
  }
  for (const L of leads) els.push({ id: `lead${L.id}`, type: 'Z', a: node(L.a), b: node(L.b), zr: L.broken ? OPEN : leadR, zi: 0 });   // a lead with a break in its copper looks whole and passes nothing
  const src = els.find((e) => e.type === 'V');
  const g = src ? src.b : 0;
  const swap = (x) => (x === g ? 0 : x === 0 ? g : x);                   // the reference is node 0 by convention
  const out = els.map((e) => ({ ...e, a: swap(e.a), b: swap(e.b) }));
  const names = {}; for (const [k, v] of index) names[k] = swap(v);
  return { n: count, els: out, names, source: src ? src.id : null };
}

/** Solve a bench. `node` maps every terminal's name to its potential relative to the source's negative terminal; `cur` every element's current, a → b; `src` is the current the first source is delivering. */
export function solveBench(defs, p, leads, leadR = LEAD_R) {
  const net = buildNet(defs, p, leads, leadR);
  const r = solve(net);
  if (!r.ok) return { ok: false, node: {}, cur: {}, vd: {}, src: 0, iters: 0 };
  const node = {}; for (const [name, k] of Object.entries(net.names)) node[name] = r.v[k];
  return { ok: true, node, cur: r.cur, vd: r.vd, src: net.source ? -r.cur[net.source] : 0, iters: r.iters };
}

/** What a part sees of the solved circuit. */
function contextFor(d, sol, dt, rng, events) {
  return {
    dt, rng,
    cur: (tag) => sol.cur[`${d.id}:${tag}`] ?? 0,
    volt: (term) => sol.node[nodeName(d.id, term)] ?? 0,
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
