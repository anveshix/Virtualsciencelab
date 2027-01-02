/**
 * diagram.js — a circuit diagram as a list of connections, and the comparison of a bench's leads with it. Pure.
 *
 * What a diagram says is which binding posts are joined: a list of pairs. What the bench has is a list of leads between posts. Whether the two are the same circuit is a
 * question about NETS — the groups of posts that a set of leads makes one point of — not about the leads, because one wire from A to B and C to B joins A to C just as well
 * as a third lead would. A lead the diagram has is MISSING when its two posts are not in one net on the bench; a lead the bench has is EXTRA when its two posts are not in
 * one net in the diagram.
 *
 * Some posts are interchangeable on purpose: a rheostat used as a variable resistance may be wired from either end of its winding and the slider, so `alike` lists pairs
 * of posts whose names may be swapped throughout the bench's leads; the better of the two readings counts.
 */

/** The nets of a list of leads: a map from post to the net's name (the first post met). */
export function nets(leads) {
  const parent = new Map();
  const find = (x) => { if (!parent.has(x)) parent.set(x, x); let r = x; while (parent.get(r) !== r) r = parent.get(r); parent.set(x, r); return r; };
  for (const [a, b] of leads) { const ra = find(a); const rb = find(b); if (ra !== rb) parent.set(ra, rb); }
  return { find, same: (a, b) => (a === b ? true : parent.has(a) && parent.has(b) && find(a) === find(b)) };
}

const asPairs = (leads) => leads.map((l) => (Array.isArray(l) ? l : [l.a, l.b]));
const swapped = (leads, alike) => leads.map(([a, b]) => [alike.reduce((x, [p, q]) => (x === p ? q : x === q ? p : x), a), alike.reduce((x, [p, q]) => (x === p ? q : x === q ? p : x), b)]);

/** Compare the bench's leads with the diagram's: `{ missing: [[a, b]…], extra: [[a, b]…], same: boolean }`. */
export function compareLeads(benchLeads, diagramLeads, { alike = [] } = {}) {
  const want = nets(diagramLeads); const bench = asPairs(benchLeads);
  const run = (pairs) => {
    const have = nets(pairs);
    return { missing: diagramLeads.filter(([a, b]) => !have.same(a, b)), extra: pairs.filter(([a, b]) => !want.same(a, b)) };
  };
  let best = run(bench);
  if (alike.length) { const alt = run(swapped(bench, alike)); if (alt.missing.length + alt.extra.length < best.missing.length + best.extra.length) best = alt; }
  return { ...best, same: best.missing.length === 0 && best.extra.length === 0 };
}
