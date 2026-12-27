/**
 * verify.mjs — the state-machine primitive (shared/machine).
 *
 * A machine is only worth having if what it says is what it does: the order the hooks run in, that an event a state does
 * not accept is refused rather than half applied, that guards pick the right candidate, that internal and global events
 * behave, that an event sent from inside a hook waits its turn, that a mistyped target is caught when the definition is
 * written, that it can describe itself, and that it mirrors itself into the page. This file is byte-identical to
 * src/core/machine.js in the 2D app (tools/audit-state-machines.mjs fails if the two drift).
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { createMachine, transition, reachable, validate, toMermaid } from './machine.js';

const ok = [];
const quiet = { warn: () => {}, register: false };

/* ── 1 · Order: exit → assign → (state commits) → mirror → effect → enter → subscribers ───────────── */
{
  const log = [];
  const m = createMachine({
    id: 'order', initial: 'a', context: () => ({ n: 0 }),
    states: {
      a: { exit: (c) => log.push(`exit a (n=${c.n})`), on: { GO: { target: 'b', assign: (c) => ({ ...c, n: c.n + 1 }), effect: (c) => log.push(`effect (n=${c.n}, state=${m.state})`) } } },
      b: { enter: (c) => log.push(`enter b (n=${c.n})`) },
    },
  }, { ...quiet, onChange: (to, from) => log.push(`changed ${from}→${to}`) });
  m.reflect('data-test', { el: { setAttribute: (k, v) => log.push(`mirror ${k}=${v}`), removeAttribute() {} } });
  log.length = 0;
  assert.equal(m.send('GO'), true);
  assert.deepEqual(log, ['exit a (n=0)', 'mirror data-test=b', 'effect (n=1, state=b)', 'enter b (n=1)', 'changed a→b']);
}
ok.push('order on a transition: exit sees the old context, assign commits, the DOM mirror is written before any effect or entry hook can read the page');

/* ── 2 · Refusal: an unaccepted event changes nothing, runs nothing, and is counted ─────────────── */
{
  const seen = []; const warned = [];
  const m = createMachine({ id: 'refuse', initial: 'a', states: { a: { exit: () => seen.push('exit'), on: { GO: 'b' } }, b: { enter: () => seen.push('enter') } } }, { register: false, warn: (w) => warned.push(w) });
  assert.equal(m.send('NOPE'), false);
  assert.equal(m.state, 'a');
  assert.deepEqual(seen, []);
  assert.equal(m.snapshot().refused, 1);
  assert.match(warned[0], /"NOPE" is not accepted in "a"/);
  assert.equal(m.send('GO'), true);
  assert.equal(m.send('GO'), false);                       // b accepts nothing
  assert.equal(m.snapshot().refused, 2);
}
ok.push('refusal: an event a state does not accept is not half applied — no hook runs, the state stays, the refusal is counted and reported once');

/* ── 3 · Guards: the first candidate that passes wins; none passing is a refusal ───────────────── */
{
  const m = createMachine({
    id: 'guards', initial: 'idle', context: () => ({ token: 2 }),
    states: {
      idle: { on: { RESULT: [{ target: 'ready', guard: (c, p) => p.token === c.token }, { target: 'stale', guard: (c, p) => p.token < c.token }] } },
      ready: {}, stale: {},
    },
  }, quiet);
  assert.equal(m.can('RESULT', { token: 2 }), true);
  assert.equal(m.can('RESULT', { token: 1 }), true);
  assert.equal(m.can('RESULT', { token: 3 }), false);
  m.send('RESULT', { token: 1 });
  assert.equal(m.state, 'stale');
  assert.equal(transition({ id: 'x', states: { a: { on: { E: { target: 'a', guard: () => false } } } } }, 'a', 'E'), null);
}
ok.push('guards: candidates are tried in order, the first that passes is taken, and a guard that rejects everything leaves the event refused');

/* ── 4 · Internal and global events ─────────────────────────────────────────────────────────────── */
{
  const log = [];
  const m = createMachine({
    id: 'internal', initial: 'run', context: () => ({ speed: 1 }),
    on: { RESET: { target: 'run', assign: () => ({ speed: 1 }) } },
    states: {
      run: { enter: () => log.push('enter run'), exit: () => log.push('exit run'), on: { SPEED: { assign: (c, v) => ({ ...c, speed: v }) }, PAUSE: 'paused' } },
      paused: { on: { SPEED: { assign: (c, v) => ({ ...c, speed: v }) } } },
    },
  }, quiet);
  log.length = 0;
  m.send('SPEED', 4);
  assert.equal(m.context.speed, 4);
  assert.deepEqual(log, [], 'an internal transition exits and enters nothing');
  m.send('PAUSE');
  m.send('SPEED', 8);
  assert.equal(m.context.speed, 8);
  m.send('RESET');                                          // a global event, accepted from a state that does not mention it
  assert.equal(m.state, 'run');
  assert.equal(m.context.speed, 1);
}
ok.push('internal transitions assign without exiting or entering; a global event is accepted from every state that does not override it');

/* ── 5 · Run to completion ──────────────────────────────────────────────────────────────────────── */
{
  const log = [];
  const m = createMachine({
    id: 'rtc', initial: 'a',
    states: {
      a: { on: { GO: 'b' } },
      b: { enter: () => { log.push('enter b'); m.send('NEXT'); log.push('after send in enter b'); }, on: { NEXT: 'c' } },
      c: { enter: () => log.push('enter c') },
    },
  }, quiet);
  assert.equal(m.send('GO'), true);
  assert.equal(m.state, 'c');
  assert.deepEqual(log, ['enter b', 'after send in enter b', 'enter c']);
}
ok.push('run to completion: an event sent from inside a hook is queued and runs after the current transition has finished');

/* ── 6 · Validation at definition time ──────────────────────────────────────────────────────────── */
{
  assert.throws(() => createMachine({ id: 'bad1', initial: 'a', states: { a: { on: { GO: 'nowhere' } } } }, quiet), /no such state/);
  assert.throws(() => createMachine({ id: 'bad2', initial: 'z', states: { a: {} } }, quiet), /initial state "z"/);
  assert.throws(() => createMachine({ initial: 'a', states: { a: {} } }, quiet), /needs an id/);
  assert.throws(() => validate({ id: 'bad3', initial: 'a', on: { X: { target: 'q' } }, states: { a: {} } }), /on\.X → "q"/);
  assert.doesNotThrow(() => createMachine({ id: 'good', initial: 'a', states: { a: { on: { GO: { target: 'a' } } } } }, quiet));
}
ok.push('validation: a mistyped target, a missing initial state or a missing id is an error the moment the machine is defined');

/* ── 7 · Introspection: it can say where it is, what it would accept, and what it looks like ───────── */
{
  const def = {
    id: 'doc', initial: 'home', on: { HOME: 'home' },
    states: { home: { on: { OPEN: 'loading' } }, loading: { on: { LOADED: { target: 'ready', guard: (c, p) => p?.ok } } }, ready: {}, orphan: {} },
  };
  const m = createMachine(def, quiet);
  assert.deepEqual(m.events().sort(), ['HOME', 'OPEN']);
  m.send('OPEN');
  assert.deepEqual(m.events(), ['HOME'], 'a guarded event is not offered while its guard says no');
  assert.equal(m.can('LOADED', { ok: true }), true);
  const snap = m.snapshot();
  assert.equal(snap.state, 'loading');
  assert.deepEqual(snap.recent, [{ event: 'OPEN', from: 'home', to: 'loading' }]);
  assert.deepEqual(m.describe().states.home, { HOME: ['home'], OPEN: ['loading'] });
  assert.deepEqual([...reachable(def)].sort(), ['home', 'loading', 'ready'], '`orphan` can never be entered');
  assert.match(toMermaid(def), /home --> loading: OPEN/);
  assert.match(toMermaid(def), /loading --> ready: LOADED \[guarded\]/);
  m.reset();
  assert.equal(m.state, 'home');
  assert.equal(m.snapshot().refused, 0);
}
ok.push('introspection: events() lists only what would be accepted now, snapshot() is a JSON-safe picture, describe()/toMermaid() draw the structure, reachable() finds states nothing can enter');

/* ── 8 · Registry and DOM mirror ────────────────────────────────────────────────────────────────── */
{
  const attrs = new Map();
  const node = { setAttribute: (k, v) => attrs.set(k, v), removeAttribute: (k) => attrs.delete(k) };
  const m = createMachine({ id: 'verify-registry', initial: 'home', context: () => ({ id: null }), states: { home: { on: { OPEN: { target: 'ready', assign: (c, p) => ({ ...c, id: p.id }) } } }, ready: { on: { HOME: { target: 'home', assign: () => ({ id: null }) } } } } }, { warn: () => {} });
  assert.equal(globalThis.__vlab.machines['verify-registry'], m, 'a machine registers itself in window.__vlab.machines');
  assert.equal(globalThis.__vlab.snapshot()['verify-registry'].state, 'home', '__vlab.snapshot() reports every registered machine');
  const stop = m.reflect('data-lab', { el: node, context: { 'data-lab-id': (c) => c.id } });
  assert.equal(attrs.get('data-lab'), 'home');
  assert.equal(attrs.has('data-lab-id'), false, 'an empty context value removes its attribute');
  m.send('OPEN', { id: 'XI-PHY-A07' });
  assert.equal(attrs.get('data-lab'), 'ready');
  assert.equal(attrs.get('data-lab-id'), 'XI-PHY-A07');
  m.send('HOME');
  assert.equal(attrs.has('data-lab-id'), false);
  stop();
  m.send('OPEN', { id: 'again' });
  assert.equal(attrs.get('data-lab'), 'home', 'after the stop function is called the mirror is no longer written');
  delete globalThis.__vlab.machines['verify-registry'];
}
ok.push('registry and mirror: machines register in window.__vlab.machines and reflect their state and chosen context into data- attributes, until told to stop');

console.log('\nshared/machine VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
