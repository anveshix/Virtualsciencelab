#!/usr/bin/env node
/**
 * THE STATE-MACHINE AUDIT
 *
 * The other audits ask whether a lab throws, animates, plots, and agrees with the physics. This one asks whether the
 * app's STATE is trustworthy: that every state machine does exactly what its definition says, that the migrated ones
 * behave like what they replaced, that the service worker's promise to work offline is true of the code as it stands,
 * and that nobody has quietly added a new hand-rolled state variable without deciding what to do about it.
 *
 *   node tools/audit-state-machines.mjs                 everything (the browser part is skipped with a notice if no Chromium is found)
 *   node tools/audit-state-machines.mjs --no-browser    pure checks only (seconds)
 *   node tools/audit-state-machines.mjs --strict        a NEW implicit enum fails the audit instead of warning
 *   node tools/audit-state-machines.mjs --update-baseline   accept the current implicit enums (docs/state-machines.baseline.json)
 *   node tools/audit-state-machines.mjs --diagrams      print every machine as a Mermaid diagram (for docs/STATE-MACHINES.md)
 *
 * The catalogue, and how to add a machine, is docs/STATE-MACHINES.md.
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { findChrome } from './lib/chrome.mjs';
import { ROOT, findImplicitEnums, precacheGap } from './lib/inventory.mjs';

const args = new Set(process.argv.slice(2));
const failures = [];
const warnings = [];
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${!ok && detail ? ` — ${detail}` : ''}`);
  if (!ok) failures.push(name);
};
const warn = (msg) => { console.log(`WARN · ${msg}`); warnings.push(msg); };
const section = (t) => console.log(`\n── ${t} ${'─'.repeat(Math.max(2, 74 - t.length))}`);
const quiet = { warn: () => {}, register: false };

const { createMachine, reachable } = await import(join(ROOT, 'src/core/machine.js'));
const { STATES, ExperimentMachine } = await import(join(ROOT, 'src/core/state-machine.js'));
const { createLabMachine, labDefinition } = await import(join(ROOT, 'src/core/lab-machine.js'));
const { createClockMachine, clockDefinition } = await import(join(ROOT, 'src/core/clock-machine.js'));
const { createSwMachine, swDefinition } = await import(join(ROOT, 'src/core/sw-machine.js'));
const DB = await import(join(ROOT, 'src/offline/db.js'));

if (args.has('--diagrams')) {
  const { toMermaid } = await import(join(ROOT, 'src/core/machine.js'));
  const { EXPERIMENT_DEFINITION } = await import(join(ROOT, 'src/core/state-machine.js'));
  for (const def of [labDefinition({}), clockDefinition, swDefinition, EXPERIMENT_DEFINITION]) console.log(`\n### ${def.id}\n\n\`\`\`mermaid\n${toMermaid(def)}\n\`\`\``);
  console.log(`\n### persist\n\n\`\`\`mermaid\n${DB.persistence.toMermaid()}\n\`\`\``);
  process.exit(0);
}

/* ── 1 · The primitive ───────────────────────────────────────────────────────────────────────── */
section('the machine primitive (also verified in webgl-labs, which carries the identical file)');
{
  const a = readFileSync(join(ROOT, 'src/core/machine.js'), 'utf8');
  const bPath = join(ROOT, 'webgl-labs/src/shared/machine/machine.js');
  check('webgl-labs carries a byte-identical copy of core/machine.js', existsSync(bPath) && readFileSync(bPath, 'utf8') === a, 'copy src/core/machine.js to webgl-labs/src/shared/machine/machine.js (the two must not drift)');
  const r = spawnSync(process.execPath, [join(ROOT, 'webgl-labs/src/shared/machine/verify.mjs')], { encoding: 'utf8' });
  check('the primitive passes its verifier (order of hooks, guards, refusal, queueing, validation, introspection, mirror)', r.status === 0, (r.stdout + r.stderr).split('\n').slice(-6).join(' | '));
}

/* ── 2 · ExperimentMachine: the rebuilt one against a verbatim copy of the one it replaced ──────── */
section('ExperimentMachine behaves exactly as before');
{
  /* The previous implementation, verbatim, kept here as the oracle. */
  const FORWARD = { INITIALISED: ['READY'], READY: ['RUNNING', 'MEASURING'], RUNNING: ['MEASURING', 'READY'], MEASURING: ['OBSERVATION', 'RUNNING', 'READY'], OBSERVATION: ['CALCULATION', 'RUNNING', 'READY', 'MEASURING'], CALCULATION: ['RESULT', 'OBSERVATION'], RESULT: ['ASSESSMENT', 'OBSERVATION', 'CALCULATION'], ASSESSMENT: ['COMPLETED', 'RESULT'], COMPLETED: ['ASSESSMENT'] };
  class Legacy {
    constructor(onChange) { this.state = STATES.INITIALISED; this.history = [this.state]; this.onChange = onChange || (() => {}); }
    can(next) { if (next === STATES.READY || next === this.state) return true; return (FORWARD[this.state] || []).includes(next); }
    to(next, meta = {}) {
      if (!STATES[next]) throw new Error(`Unknown state: ${next}`);
      if (!this.can(next)) { console.warn(`[state] illegal transition ${this.state} → ${next}`); return false; }
      const prev = this.state; this.state = next; this.history.push(next); this.onChange(next, prev, meta); return true;
    }
    reset() { const prev = this.state; this.state = STATES.READY; this.history.push('RESET'); this.onChange(this.state, prev, { reset: true }); }
    get furthest() { const order = Object.keys(STATES); return this.history.reduce((max, s) => Math.max(max, order.indexOf(s)), 0); }
  }
  const names = Object.keys(STATES);
  /* The shortest legal route from INITIALISED to each state, found with the oracle. */
  const route = { INITIALISED: [] }; const queue = ['INITIALISED'];
  while (queue.length) { const s = queue.shift(); for (const t of FORWARD[s]) if (!(t in route)) { route[t] = [...route[s], t]; queue.push(t); } }
  const observe = (M, path, step) => {
    const calls = []; const warns = []; const realWarn = console.warn; console.warn = (...a) => warns.push(a.join(' '));
    const m = new M((n, p, meta) => calls.push([n, p, JSON.stringify(meta)]));
    let result; let threw = null;
    try { for (const t of path) m.to(t); calls.length = 0; result = step(m); } catch (e) { threw = e.message; } finally { console.warn = realWarn; }
    return JSON.stringify({ result, threw, state: m.state, history: m.history, calls, warns, furthest: m.furthest });
  };
  let compared = 0; let mismatch = null;
  for (const from of names) {
    const steps = [...names.map((t) => [`to(${t})`, (m) => m.to(t)]), ['to(BOGUS)', (m) => m.to('BOGUS')], ['to(X, meta)', (m) => m.to(STATES.READY, { a: 1 })], ['reset()', (m) => m.reset()], ...names.map((t) => [`can(${t})`, (m) => m.can(t)])];
    for (const [label, step] of steps) {
      compared += 1;
      const o = observe(Legacy, route[from], step); const n = observe(ExperimentMachine, route[from], step);
      if (o !== n && !mismatch) mismatch = `${from} · ${label}\n  old ${o}\n  new ${n}`;
    }
  }
  check(`every state × every transition, reset and query gives the same result, history, callbacks and warnings (${compared} comparisons)`, !mismatch, mismatch ?? '');
  const realWarn = console.warn; console.warn = () => {};
  const m = new ExperimentMachine(); m.to('RUNNING'); m.to('RESULT');
  console.warn = realWarn;
  check('and an illegal attempt is now counted where an agent can see it', m.machine.snapshot().refused === 2 && m.state === 'INITIALISED');
}

/* ── 3 · The lab lifecycle ───────────────────────────────────────────────────────────────────── */
section('the lab lifecycle machine');
{
  const log = [];
  const fx = {
    showHome: () => log.push('home'), showTeacher: () => log.push('teacher'), load: (c) => log.push(`load ${c.id}#${c.token}`), endLoad: () => log.push('endLoad'),
    build: (c, p) => log.push(`build ${p.id ?? ''}#${p.token}`), startLoop: () => log.push('loop+'), stopLoop: () => log.push('loop-'), showFailure: () => log.push('fail'), rebuild: () => log.push('rebuild'),
  };
  const fresh = () => { log.length = 0; return createLabMachine(fx, quiet); };
  let m = fresh();
  m.send('OPEN', { id: 'A' }); m.send('OPEN', { id: 'B' });
  check('a newer OPEN supersedes an older one: the old load\'s result is refused, the new one\'s accepted', !m.can('LOADED', { token: 1 }) && m.can('LOADED', { token: 2 }));
  m.send('LOADED', { token: 2 });
  check('a load that has been superseded cannot build a bench, and the bench that was built starts exactly one loop', log.filter((l) => l === 'loop+').length === 1 && !log.some((l) => l.startsWith('build') && l.endsWith('#1')));
  m.send('HOME');
  check('going home stops the loop and shows home', m.state === 'home' && log.at(-1) === 'home' && log.includes('loop-'));
  check('a result that arrives after the student has gone home cannot put the lab back on screen', !m.send('LOADED', { token: 2 }) && !m.send('FAIL', { token: 2, where: 'late' }) && m.state === 'home');
  m = fresh(); m.send('OPEN', { id: 'A' }); m.send('HOME');
  check('leaving while loading cancels the load: its LOADED and its FAIL are both refused', !m.can('LOADED', { token: 1 }) && !m.can('FAIL', { token: 1 }));
  m = fresh(); m.send('OPEN', { id: 'A' }); m.send('LOADED', { token: 1 }); m.send('FAIL', { where: 'drawing', error: new Error('x') });
  check('a failure while running leaves ready (stopping the loop) and shows the failure', m.state === 'failed' && log.at(-1) === 'fail' && log.includes('loop-'));
  m.send('RESET');
  check('RESET rebuilds in place and restarts the loop', m.state === 'ready' && log.slice(-2).join() === 'rebuild,loop+');
  m.send('FAIL', { where: 'again' });
  const before = m.context.token; m.send('OPEN', { id: 'A' });
  check('retry from a failure is just OPEN again, with a fresh token', m.state === 'loading' && m.context.token === before + 1);
  /* The invariant that makes the loop safe: it runs exactly when the machine is `ready`. */
  let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
  let loops = 0; let bad = null; let sent = 0;
  const m2 = createLabMachine({ ...fx, startLoop: () => { loops += 1; }, stopLoop: () => { loops -= 1; } }, quiet);
  for (let i = 0; i < 4000 && !bad; i += 1) {
    const ev = ['OPEN', 'HOME', 'TEACHER', 'LOADED', 'FAIL', 'RESET'][Math.floor(rnd() * 6)];
    const payload = ev === 'OPEN' ? { id: 'X' } : { token: Math.max(0, m2.context.token - Math.floor(rnd() * 3)) };
    if (m2.send(ev, payload)) sent += 1;
    if (loops !== (m2.state === 'ready' ? 1 : 0)) bad = `after ${ev} in ${m2.state}: ${loops} loops`;
  }
  check(`over 4000 random events (${sent} accepted) the animation loop runs if and only if the machine is ready, and never twice`, !bad, bad ?? '');
}

/* ── 4 · Clock, service worker, persistence ───────────────────────────────────────────────────── */
section('clock, service worker and persistence machines');
{
  const c = createClockMachine(quiet);
  c.send('SPEED', 5); c.send('PAUSE'); c.send('STEP');
  check('the clock keeps its speed and a pending step across pause', c.state === 'paused' && c.context.speed === 5 && c.context.step === true);
  c.send('STEPPED'); c.send('PLAY');
  check('STEPPED consumes the step; PLAY resumes at the same speed', c.state === 'running' && c.context.speed === 5 && c.context.step === false);
  c.send('PAUSE'); c.send('RESET');
  check('RESET from anywhere is running at ×1 with nothing pending', c.state === 'running' && c.context.speed === 1 && !c.context.step);
  const sw = createSwMachine(quiet); sw.send('REGISTER'); sw.send('ACTIVE'); sw.send('UPDATED');
  check('the service worker machine reaches `updated` only through registration, and `updated` is terminal', sw.state === 'updated' && sw.events().length === 0);
  const u = createSwMachine(quiet);
  check('a worker that is not supported cannot be "registered"', u.send('UNSUPPORTED') && !u.send('REGISTER'));

  /* Persistence in Node: there is no IndexedDB, so the database is "degraded" and everything must carry on from memory. */
  await DB.put('settings', 'audit-probe', 'kept');
  check('with no database the machine degrades (it does not throw) and a write is kept in memory', DB.status() === 'degraded' && (await DB.get('settings', 'audit-probe', 'LOST')) === 'kept');
  check('a record kept in memory is listed with its store and replaced by a newer write', (await DB.put('settings', 'audit-probe', 'newer'), (await DB.getAll('settings')).filter((v) => v === 'newer').length === 1 && !(await DB.getAll('settings')).includes('kept')));
  const persistenceReach = (() => { const d = DB.persistence.describe(); const seen = new Set([d.initial]); const q = [d.initial]; while (q.length) { const s = q.pop(); for (const ts of Object.values(d.states[s])) for (const t of ts) if (!seen.has(t)) { seen.add(t); q.push(t); } } return seen; })();
  check('every persistence state can be reached', Object.keys(DB.persistence.describe().states).every((s) => persistenceReach.has(s)));
}

/* ── 5 · Every machine is well formed ─────────────────────────────────────────────────────────── */
section('every machine definition');
{
  const defs = [labDefinition({}), clockDefinition, swDefinition, (await import(join(ROOT, 'src/core/state-machine.js'))).EXPERIMENT_DEFINITION];
  for (const def of defs) {
    const unreachable = Object.keys(def.states).filter((s) => !reachable(def).has(s));
    check(`${def.id}: every state can be entered (${Object.keys(def.states).length} states)`, unreachable.length === 0, `unreachable: ${unreachable.join(', ')}`);
  }
}

/* ── 6 · The service worker's promise ─────────────────────────────────────────────────────────── */
section('offline: everything the app imports is precached');
{
  const g = precacheGap();
  check(`every module reachable from src/main.js is in sw.js SHELL (${g.reachable} reachable, ${g.shell} precached)`, g.missing.length === 0, g.missing.map((m) => `${m.static ? 'static' : 'dynamic'} ${m.file}`).join(', ') + ' — a cache-first worker answers a missing module with index.html and the page dies offline');
  check('no SHELL entry points at a file that does not exist (an install would fail)', g.dead.length === 0, g.dead.join(', '));
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const git = spawnSync('git', ['show', 'HEAD:sw.js'], { cwd: ROOT, encoding: 'utf8' });
  if (git.status === 0) {
    const was = git.stdout.slice(git.stdout.indexOf('const SHELL = ['), git.stdout.indexOf('];', git.stdout.indexOf('const SHELL = [')));
    const now = sw.slice(sw.indexOf('const SHELL = ['), sw.indexOf('];', sw.indexOf('const SHELL = [')));
    const versionWas = /const VERSION = '([^']+)'/.exec(git.stdout)?.[1];
    if (was !== now) check('the SHELL changed since the last commit, so VERSION must too (cache-first clients keep the old files until it does)', g.version !== versionWas, `still ${g.version}`);
  }
}

/* ── 6b · An audit that starts its own server can still end ───────────────────────────────────── */
section('every audit that starts its own server lets go of it');
for (const f of readdirSync(join(ROOT, 'tools')).filter((n) => n.endsWith('.mjs'))) {
  const src = readFileSync(join(ROOT, 'tools', f), 'utf8');
  if (/spawn\([^\n]*tools\/serve\.mjs/.test(src)) check(`tools/${f} unrefs its server`, /^\s*server\.unref\(\);/m.test(src), 'a spawned child holds the event loop open: the audit passes and then never exits');
}

/* ── 7 · New implicit state machines ──────────────────────────────────────────────────────────── */
section('implicit state machines (a string compared against three or more literals)');
{
  const base = join(ROOT, 'docs/state-machines.baseline.json');
  const found = findImplicitEnums();
  if (args.has('--update-baseline')) {
    writeFileSync(base, `${JSON.stringify({ note: 'Implicit enums the audit has seen and accepted. Add a new one only after deciding it should not be a machine (docs/STATE-MACHINES.md).', enums: found.map((f) => f.key) }, null, 2)}\n`);
    console.log(`baseline written: ${found.length} implicit enums`);
  } else if (existsSync(base)) {
    const known = new Set(JSON.parse(readFileSync(base, 'utf8')).enums);
    const fresh = found.filter((f) => !known.has(f.key));
    const gone = [...known].filter((k) => !found.some((f) => f.key === k));
    if (!fresh.length) console.log(`PASS · no new implicit enums (${found.length} known; ${gone.length} in the baseline no longer found)`);
    for (const f of fresh) {
      const msg = `new implicit state variable: ${f.key} compared to ${f.literals.join(' | ')} — make it a machine (core/machine.js) or accept it with --update-baseline`;
      if (args.has('--strict')) check(msg, false); else warn(msg);
    }
  } else warn('docs/state-machines.baseline.json is missing: run with --update-baseline');
}

/* ── 8 · In a real browser: the defects this work removed, as regression tests ──────────────── */
section('in a browser');
const exe = findChrome();
if (args.has('--no-browser')) console.log('skipped (--no-browser)');
else {
  let chromium;
  try { ({ chromium } = await import('playwright')); } catch { /* playwright not installed */ }
  if (!chromium) warn('Playwright is not installed: the browser checks were skipped (npm install)');
  else {
    const PORT = Number(process.env.VLAB_PORT || 8098); const BASE = `http://localhost:${PORT}`;
    const server = spawn(process.execPath, [join(ROOT, 'tools/serve.mjs')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
    server.unref();
    const stop = () => { try { server.kill('SIGTERM'); } catch { /* gone */ } };
    process.on('exit', stop);
    for (let i = 0; i < 80; i += 1) { try { await fetch(`${BASE}/index.html`); break; } catch { await new Promise((r) => setTimeout(r, 120)); } }
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    let browser;
    try { browser = await chromium.launch({ executablePath: exe }); } catch (e) { warn(`no browser could be launched (${String(e.message).split('\n')[0]}): the browser checks were skipped`); }
    if (browser) {
      const open = async ({ delayMs = 0, raf = false, sw = 'block' } = {}) => {
        const ctx = await browser.newContext({ serviceWorkers: sw, viewport: { width: 1280, height: 800 } });
        const p = await ctx.newPage();
        /* Count callbacks AND distinct frames: loops-per-frame is independent of how fast this machine happens to render. */
        if (raf) await p.addInitScript(() => { window.__cb = 0; window.__frames = new Set(); const o = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => o((t) => { window.__cb += 1; window.__frames.add(t); cb(t); }); });
        if (delayMs) await p.route('**/data/experiments/class-x*/*.json', async (r) => { await sleep(delayMs); r.continue(); });
        await p.goto(BASE, { waitUntil: 'networkidle' });
        await p.waitForSelector('#cards button.card[data-id]', { timeout: 15000 });
        return { ctx, p };
      };
      const attr = (p, name) => p.evaluate((n) => document.documentElement.dataset[n], name);
      try {
        /* The machines are on the page. */
        { const { ctx, p } = await open();
          check('the page says what state it is in: data-lab, data-clock, data-persist, data-sw', (await attr(p, 'lab')) === 'home' && (await attr(p, 'clock')) === 'running' && (await attr(p, 'persist')) === 'ready');
          await p.evaluate(() => { location.hash = '#/exp/XI-PHY-A07'; });
          await p.waitForSelector('html[data-lab="ready"]', { timeout: 15000 });
          const snap = await p.evaluate(() => window.__vlab.snapshot());
          check('an opened lab is data-lab="ready" with its id, and window.__vlab.snapshot() lists every machine', (await attr(p, 'labId')) === 'XI-PHY-A07' && ['lab', 'clock', 'persist', 'sw', 'experiment'].every((k) => k in snap), Object.keys(snap).join(','));
          check('a ready lab offers the events a person could do next (agents ask instead of guessing)', snap.lab.events.includes('FAIL') && snap.lab.events.includes('OPEN') && snap.lab.events.includes('HOME') && !snap.lab.events.includes('LOADED'));
          const paused = await p.evaluate(() => { const b = document.querySelector('#kPause'); if (!b) return null; b.click(); return document.documentElement.dataset.clock; });
          if (paused === null) warn('XI-PHY-A07 has no clock controls here: the pause check was skipped');
          else {
            check('pausing the clock is visible on the page (data-clock="paused", and the bench says Paused)', paused === 'paused' && (await p.evaluate(() => document.querySelector('#speedFlag').textContent)) === 'Paused');
            await p.evaluate(() => document.querySelector('#kPause').click());
            check('and resuming restores it', (await attr(p, 'clock')) === 'running');
          }
          await ctx.close(); }

        /* The student leaves before a lab has loaded: the lab must not appear. */
        { const { ctx, p } = await open({ delayMs: 900 });
          await p.evaluate(() => { location.hash = '#/exp/XI-PHY-A07'; });
          await sleep(200);
          await p.evaluate(() => { location.hash = ''; });
          await sleep(2400);
          const v = await p.evaluate(() => ({ home: !document.querySelector('#viewHome').hidden, lab: !document.querySelector('#viewLab').hidden, state: document.documentElement.dataset.lab }));
          check('navigating home while a lab is still loading leaves the student on the home page (it used to open the lab over it)', v.home && !v.lab && v.state === 'home', JSON.stringify(v));
          await ctx.close(); }

        /* Two quick openings: one animation loop, and the second one is the lab on screen. */
        { const perFrame = async (p) => { await p.evaluate(() => { window.__cb = 0; window.__frames.clear(); }); await sleep(1200); return p.evaluate(() => window.__cb / Math.max(1, window.__frames.size)); };
          const single = await open({ raf: true }); await single.p.evaluate(() => { location.hash = '#/exp/XI-PHY-A07'; }); await single.p.waitForSelector('html[data-lab="ready"]'); await sleep(800);
          const base1 = await perFrame(single.p); await single.ctx.close();
          const quick = await open({ delayMs: 700, raf: true });
          await quick.p.evaluate(() => { location.hash = '#/exp/XI-PHY-A07'; }); await sleep(150); await quick.p.evaluate(() => { location.hash = '#/exp/XI-PHY-A01'; });
          await quick.p.waitForSelector('html[data-lab="ready"]', { timeout: 20000 }); await sleep(800);
          const two = await perFrame(quick.p);
          check(`two quick openings leave one animation loop (${two.toFixed(2)} callbacks per frame against ${base1.toFixed(2)} for a single opening; two loops would be about double)`, two <= base1 * 1.25, `${two} vs ${base1}`);
          /* What is actually on the bench — its title in the heading — not just what the machine believes it opened. */
          const v = await quick.p.evaluate(async () => {
            const index = await (await fetch('/data/experiments/index.json')).json();
            const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
            const want = norm((index.experiments || index).find((e) => e.id === 'XI-PHY-A01')?.title);
            return { lab: document.documentElement.dataset.lab, id: document.documentElement.dataset.labId, hash: location.hash, title: norm(document.querySelector('#labTitle')?.textContent), want };
          });
          check('and the lab on screen is the last one asked for (its own title is on the bench, not only in the machine)', v.lab === 'ready' && v.id === 'XI-PHY-A01' && v.hash === '#/exp/XI-PHY-A01' && v.want !== '' && v.title === v.want, JSON.stringify(v));
          await quick.ctx.close(); }

        /* One transient IndexedDB failure must not lose the student's readings. */
        { const ctx = await browser.newContext({ serviceWorkers: 'block' }); const p = await ctx.newPage();
          await p.addInitScript(() => {
            if (sessionStorage.getItem('failed-once')) return;
            sessionStorage.setItem('failed-once', '1');
            const real = indexedDB.open.bind(indexedDB); let n = 0;
            indexedDB.open = (...a) => { n += 1; if (n === 1) { const r = {}; setTimeout(() => r.onerror?.(), 0); Object.defineProperty(r, 'error', { value: new Error('transient') }); return r; } return real(...a); };
          });
          await p.goto(BASE, { waitUntil: 'networkidle' });
          const first = await attr(p, 'persist');
          await sleep(3600);
          await p.evaluate(async () => { const D = await import('/src/offline/db.js'); await D.put('settings', 'audit', 'kept'); });
          await p.reload({ waitUntil: 'networkidle' });
          const back = await p.evaluate(async () => { const D = await import('/src/offline/db.js'); return D.get('settings', 'audit', 'LOST'); });
          check('after one failed open the app says so (data-persist="degraded"), recovers, and what was written survives a reload (it used to be lost, silently)', first === 'degraded' && back === 'kept', `${first} / ${back}`);
          await ctx.close(); }

        /* A write the open database refuses once (storage full, an aborted transaction): visibly degraded, back after the pause, nothing lost. */
        { const ctx = await browser.newContext({ serviceWorkers: 'block' }); const p = await ctx.newPage();
          await p.goto(BASE, { waitUntil: 'networkidle' });
          await p.evaluate(async () => { const D = await import('/src/offline/db.js'); await D.put('settings', 'warm', 1); });
          const before = await attr(p, 'persist');
          await p.evaluate(async () => {
            const D = await import('/src/offline/db.js');
            const real = IDBObjectStore.prototype.put;
            IDBObjectStore.prototype.put = function refuseOnce() { IDBObjectStore.prototype.put = real; throw new DOMException('the quota has been exceeded', 'QuotaExceededError'); };
            await D.put('settings', 'refused-once', 'kept-in-memory');
          });
          const during = await attr(p, 'persist');
          await sleep(3600);
          await p.evaluate(async () => { const D = await import('/src/offline/db.js'); await D.put('settings', 'after', 'ok'); });
          await sleep(400);
          const after = await attr(p, 'persist');
          await p.reload({ waitUntil: 'networkidle' });
          const back = await p.evaluate(async () => { const D = await import('/src/offline/db.js'); return [await D.get('settings', 'refused-once', 'LOST'), await D.get('settings', 'after', 'LOST')]; });
          check('a write the open database refuses once degrades it visibly, it recovers after the pause, and neither write is lost across a reload', before === 'ready' && during === 'degraded' && after === 'ready' && back[0] === 'kept-in-memory' && back[1] === 'ok', `${before} / ${during} / ${after} / ${back}`);
          await ctx.close(); }

        /* Installed online, started offline. */
        { const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage();
          await p.goto(BASE, { waitUntil: 'networkidle' });
          await p.evaluate(async () => { await navigator.serviceWorker.ready; }); await sleep(3500);
          await ctx.setOffline(true);
          await p.reload({ waitUntil: 'load' }).catch(() => {}); await sleep(2500);
          const cards = await p.evaluate(() => document.querySelectorAll('#cards button.card[data-id]').length);
          await p.evaluate(() => { location.hash = '#/exp/XI-CHE-E03'; });
          const ready = await p.waitForSelector('html[data-lab="ready"]', { timeout: 12000 }).then(() => true).catch(() => false);
          check(`installed online, the app starts offline (${cards} experiments listed) and opens a lab from the cache`, cards > 0 && ready, `${cards} cards, lab ready: ${ready}`);
          await ctx.close(); }
      } catch (e) { check('the browser checks ran to the end', false, String(e.message).split('\n')[0]); }
      finally { await browser.close(); }
    }
    stop();
  }
}

console.log(failures.length ? `\n${failures.length} FAILED: ${failures.join(' | ')}` : `\nall state-machine checks pass${warnings.length ? ` (${warnings.length} warning${warnings.length === 1 ? '' : 's'})` : ''}`);
process.exit(failures.length ? 1 : 0);
