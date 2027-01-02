/**
 * machine.js — explicit state machines, small enough to read in one sitting.
 *
 * WHY THIS EXISTS. Most of what this app does over time — a lab loading, running, failing and recovering;
 * a clock that is playing, paused or single-stepped; a database that is opening, ready or degraded — used
 * to live in loose booleans and strings (`app.running`, `app.paused`, `app.stepOnce`, `dbPromise`, `phase`)
 * that had to agree with one another and sometimes did not. Four real defects came from exactly that. A
 * machine makes the states, the events each state accepts, and what happens on the way in and out ONE
 * piece of data: a person can read it, a test can walk it, and an agent can ask it "where are you, and what
 * would be legal now?" instead of guessing from the DOM.
 *
 * THE MODEL (deliberately small — no hierarchy, no parallel regions; two machines side by side do that).
 *
 *   createMachine({
 *     id: 'lab',                                   // unique; also its key in window.__vlab.machines
 *     initial: 'home',
 *     context: () => ({ id: null, token: 0 }),     // data that travels with the machine (a factory, so resets are clean)
 *     on:     { HOME: 'home' },                    // events every state accepts unless it says otherwise
 *     states: {
 *       home:    { enter(ctx, payload, t) {}, exit(ctx, payload, t) {}, on: {
 *         OPEN: { target: 'loading', guard: (ctx, payload) => true, assign: (ctx, payload) => ({ ...ctx, id: payload.id }), effect: (ctx, payload) => {} },
 *       } },
 *       loading: { on: { LOADED: 'ready', FAILED: [ { target: 'failed', guard: stale }, 'home' ] } },   // first candidate whose guard passes wins
 *     },
 *   });
 *
 * ORDER ON A TRANSITION:  exit(from) → assign → [state is now `to`] → effect → enter(to).
 * A transition with no `target` is internal: it may assign and run its effect, but nothing is exited or entered.
 * An event a state does not accept is REFUSED (returns false, counted, warned once per call) — never half-applied.
 * Events sent from inside a hook are queued and run after the current transition completes (run-to-completion).
 *
 * WHAT YOU GET: send / can / events (the legal ones, right now) / matches / subscribe / snapshot / describe /
 * toMermaid / reflect (state → a data- attribute) — and registration in window.__vlab.machines, so
 * `__vlab.snapshot()` in a console, a test or an agent prints every machine's state and what it would accept.
 *
 * This file has no dependencies and no side effects at import. webgl-labs carries a byte-identical copy
 * (tools/audit-state-machines.mjs fails if the two drift).
 */

const asList = (x) => (Array.isArray(x) ? x : [x]);
const norm = (c) => (typeof c === 'string' ? { target: c } : { ...c });
const hasDom = () => typeof document !== 'undefined' && document.documentElement;

/** Throws at DEFINITION time: a mistyped target is a bug the moment it is written, not the day that branch first runs. */
export function validate(def) {
  if (!def || typeof def !== 'object') throw new TypeError('a machine definition must be an object');
  const { id, initial, states } = def;
  if (!id) throw new Error('a machine needs an id');
  const names = Object.keys(states ?? {});
  if (!names.includes(initial)) throw new Error(`[${id}] initial state "${initial}" is not one of: ${names.join(', ') || '(no states)'}`);
  const check = (where, spec) => {
    for (const raw of asList(spec)) {
      const c = norm(raw);
      if (c.target !== undefined && !names.includes(c.target)) throw new Error(`[${id}] ${where} → "${c.target}": no such state (have: ${names.join(', ')})`);
    }
  };
  for (const [name, st] of Object.entries(states)) for (const [ev, spec] of Object.entries(st.on ?? {})) check(`${name}.on.${ev}`, spec);
  for (const [ev, spec] of Object.entries(def.on ?? {})) check(`on.${ev}`, spec);
  return def;
}

/**
 * The pure part: what would `event` do in `state`? Never mutates, never runs an effect.
 * Returns { from, to, internal, assign, effect } or null when the state does not accept the event
 * (or every candidate's guard says no).
 */
export function transition(def, state, event, context = {}, payload = undefined) {
  const st = def.states[state];
  if (!st) throw new Error(`[${def.id}] unknown state "${state}"`);
  const spec = st.on?.[event] ?? def.on?.[event];
  if (spec === undefined) return null;
  for (const raw of asList(spec)) {
    const c = norm(raw);
    if (c.guard && !c.guard(context, payload, state)) continue;
    return { from: state, to: c.target ?? state, internal: c.target === undefined, assign: c.assign ?? null, effect: c.effect ?? null };
  }
  return null;
}

/** States reachable from `initial` by any chain of events (guards ignored): a state not in here can never be entered. */
export function reachable(def) {
  const seen = new Set([def.initial]);
  const queue = [def.initial];
  while (queue.length) {
    const s = queue.pop();
    const specs = [...Object.values(def.states[s].on ?? {}), ...Object.values(def.on ?? {})];
    for (const spec of specs) for (const raw of asList(spec)) { const t = norm(raw).target ?? s; if (!seen.has(t)) { seen.add(t); queue.push(t); } }
  }
  return seen;
}

/** The definition as a Mermaid stateDiagram-v2, for documents. Events every state accepts are drawn from each state that does not override them. */
export function toMermaid(def) {
  const lines = ['stateDiagram-v2', `    [*] --> ${def.initial}`];
  const edge = (from, ev, spec) => { for (const raw of asList(spec)) { const c = norm(raw); lines.push(`    ${from} --> ${c.target ?? from}: ${ev}${c.guard ? ' [guarded]' : ''}`); } };
  for (const [name, st] of Object.entries(def.states)) {
    for (const [ev, spec] of Object.entries(st.on ?? {})) edge(name, ev, spec);
    for (const [ev, spec] of Object.entries(def.on ?? {})) if (!(st.on && ev in st.on)) edge(name, ev, spec);
  }
  return lines.join('\n');
}

/** window.__vlab.machines — where every machine registers itself so that anything (a test, an agent, a console) can read it. */
function registry() {
  const g = globalThis;
  g.__vlab ??= {};
  g.__vlab.machines ??= {};
  g.__vlab.snapshot ??= () => Object.fromEntries(Object.entries(g.__vlab.machines).map(([k, m]) => [k, m.snapshot()]));
  return g.__vlab.machines;
}

/**
 * Make a running machine from a definition.
 * @param {object} def           see the header
 * @param {object} [opts]
 * @param {Function} [opts.onChange]  (to, from, payload, event) after every external transition
 * @param {Function} [opts.warn]      called with a message when an event is refused (default console.warn; pass () => {} to silence)
 * @param {boolean}  [opts.register]  put it in window.__vlab.machines (default true)
 */
export function createMachine(def, { onChange, warn = (...a) => console.warn(...a), register = true } = {}) {
  validate(def);
  const fresh = () => (typeof def.context === 'function' ? def.context() : { ...(def.context ?? {}) });
  let state = def.initial;
  let context = fresh();
  let refused = 0;
  let busy = false;
  const queue = [];
  const recent = [];
  const listeners = new Set(onChange ? [onChange] : []);
  const mirrors = new Set();                       // DOM mirrors run the moment the state is committed, before any hook can look at the page

  const run = (event, payload) => {
    const t = transition(def, state, event, context, payload);
    if (!t) { refused += 1; warn(`[${def.id}] "${event}" is not accepted in "${state}"`); return false; }
    const prev = state;
    if (!t.internal) def.states[prev].exit?.(context, payload, t);
    if (t.assign) context = t.assign(context, payload) ?? context;
    state = t.to;
    recent.push({ event, from: prev, to: state });
    if (recent.length > 12) recent.shift();
    for (const m of mirrors) m();
    t.effect?.(context, payload, t);
    if (!t.internal) def.states[state].enter?.(context, payload, t);
    for (const fn of [...listeners]) fn(state, prev, payload, event);
    return true;
  };

  const api = {
    id: def.id,
    get state() { return state; },
    get context() { return context; },
    matches: (...names) => names.includes(state),
    can: (event, payload) => transition(def, state, event, context, payload) !== null,
    /** The events that would be accepted right now (guards evaluated against the current context). */
    events() {
      const names = new Set([...Object.keys(def.states[state].on ?? {}), ...Object.keys(def.on ?? {})]);
      return [...names].filter((e) => api.can(e));
    },
    /** Returns true if the event was accepted (or queued behind a transition in progress), false if refused. */
    send(event, payload) {
      if (busy) { queue.push([event, payload]); return true; }
      busy = true;
      try {
        let ok = run(event, payload);
        while (queue.length) { const [e, p] = queue.shift(); run(e, p); }
        return ok;
      } finally { busy = false; queue.length = 0; }
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** Back to the initial state with a fresh context, without running hooks (for tests and teardown). */
    reset() { state = def.initial; context = fresh(); recent.length = 0; refused = 0; },
    /** A JSON-safe picture of the machine right now. */
    snapshot: () => ({ id: def.id, state, context, events: api.events(), refused, recent: recent.slice(-5) }),
    /** The structure: every state and the events it accepts, for documents and audits. */
    describe: () => ({ id: def.id, initial: def.initial, states: Object.fromEntries(Object.entries(def.states).map(([n, s]) => [n, Object.fromEntries(Object.entries({ ...(def.on ?? {}), ...(s.on ?? {}) }).map(([e, spec]) => [e, asList(spec).map((raw) => norm(raw).target ?? n)]))])) }),
    toMermaid: () => toMermaid(def),
    /**
     * Mirror the state into a data- attribute (default: on <html>) so CSS, tests and agents can read it from the DOM.
     * `context` maps extra attribute names to functions of the context: { 'data-lab-id': (c) => c.id }.
     * Returns a function that stops mirroring.
     */
    reflect(attr, { el, context: extra = {} } = {}) {
      const apply = () => {
        const node = el ?? (hasDom() ? document.documentElement : null);
        if (!node) return;
        node.setAttribute(attr, state);
        for (const [name, fn] of Object.entries(extra)) { const v = fn(context); if (v === null || v === undefined || v === '') node.removeAttribute(name); else node.setAttribute(name, String(v)); }
      };
      apply();
      mirrors.add(apply);
      return () => mirrors.delete(apply);
    },
  };
  if (register) registry()[def.id] = api;
  return api;
}

export const defineMachine = createMachine;
