/**
 * IndexedDB persistence (§19). Promise wrapper, no dependencies.
 * Stores: studentProfile, experimentProgress, observations, assessmentResults,
 *         vivaAttempts, settings, syncQueue.
 * Every write is local-first; sync is optional and never blocks lab work.
 *
 * Whether the database is usable is a state, not a promise that happens to have settled, so it is a machine
 * (window.__vlab.machines.persist, and `data-persist` on <html>):
 *
 *     idle ──OPEN──▶ opening ──OPENED──▶ ready ──LOST──▶ degraded ──OPEN (after a pause)──▶ opening
 *                        └──FAILED──▶ degraded
 *
 * `degraded` is not an error page: reads and writes carry on from memory, the app is told (so the student can be), and the
 * database is tried again. Before this, one failed `open()` was cached for the life of the page — every later call took the
 * memory path even after storage recovered, so readings "saved" in that session were gone after a reload, silently.
 */
import { createMachine } from '../core/machine.js';

const DB_NAME = 'cbse-vlab';
const DB_VERSION = 1;
const STORES = [
  'studentProfile', 'experimentProgress', 'experimentAttempts', 'observations',
  'assessmentResults', 'vivaAttempts', 'settings', 'cachedCurriculum', 'syncQueue',
];

/** How long to carry on from memory after a failure before trying the database again. */
export const RETRY_AFTER_MS = 3000;

export const persistence = createMachine({
  id: 'persist',
  initial: 'idle',
  context: () => ({ reason: null, since: 0, failures: 0 }),
  states: {
    idle: { on: { OPEN: 'opening' } },
    opening: { on: { OPENED: 'ready', FAILED: { target: 'degraded', assign: (c, p = {}) => ({ reason: p.reason ?? 'unavailable', since: p.at ?? 0, failures: c.failures + 1 }) } } },
    ready: { on: { LOST: { target: 'degraded', assign: (c, p = {}) => ({ reason: p.reason ?? 'lost', since: p.at ?? 0, failures: c.failures + 1 }) } } },
    degraded: { on: { OPEN: 'opening' } },
  },
}, { warn: () => {} });

export const status = () => persistence.state;

let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  /* Degraded and tried a moment ago: do not hammer a database that just said no — go straight to the memory path. */
  if (persistence.matches('degraded') && Date.now() - persistence.context.since < RETRY_AFTER_MS) return Promise.reject(new Error(`IndexedDB degraded: ${persistence.context.reason}`));
  persistence.send('OPEN');
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) {
          const opts = name === 'syncQueue' ? { keyPath: 'id', autoIncrement: true } : { keyPath: 'key' };
          db.createObjectStore(name, opts);
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).then((db) => {
    /* Another tab upgrading the database, or the browser reclaiming it: let go, and say so, rather than fail on a dead handle. */
    db.onversionchange = () => lose('versionchange', db);
    persistence.send('OPENED');
    drain();
    return db;
  }).catch((e) => {
    dbPromise = null;                                         // never cache a failure: the next call, after the pause, tries again
    persistence.send('FAILED', { reason: e?.message ?? String(e), at: Date.now() });
    throw e;
  });
  return dbPromise;
}

/**
 * The handle is no good any more — another tab is upgrading the database, or it refused a write: let it go, say so, and let
 * the next call after the pause open a new one. (Keeping a cached handle that has failed would leave the machine
 * `degraded` for good, and the app saying so, while every later write succeeded.)
 */
function lose(reason, db) {
  if (db) db.close(); else dbPromise?.then((d) => d.close()).catch(() => {});
  dbPromise = null;
  if (persistence.matches('ready')) persistence.send('LOST', { reason, at: Date.now() });
}

/**
 * Run one transaction and resolve with the IDBRequest's result.
 *
 * Subtlety that caused a real bug: `store.get()` returns an IDBRequest whose
 * `.result` is NOT populated synchronously. Reading it when the transaction
 * completes is a race — we must wait for the request's own `onsuccess`. Reads
 * therefore resolve from the request, and writes resolve on transaction
 * completion (so the data is genuinely durable before we continue).
 */
function tx(store, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let req;
    try { req = fn(s); } catch (e) { reject(e); return; }

    let value;
    let settled = false;
    if (req && typeof req === 'object' && 'onsuccess' in req) {
      req.onsuccess = () => { value = req.result; };
      req.onerror = () => { if (!settled) { settled = true; reject(req.error); } };
    }
    t.oncomplete = () => { if (!settled) { settled = true; resolve(value); } };
    t.onerror = () => { if (!settled) { settled = true; reject(t.error); } };
    t.onabort = () => { if (!settled) { settled = true; reject(t.error); } };
  }));
}

/**
 * Memory fallback so the lab still works in private mode / blocked storage — and holds the NEWEST copy of anything
 * the database has not accepted yet. A key in memory always wins on read; it leaves memory only when the database has it.
 */
const memory = new Map();
const memKey = (store, key) => `${store}:${key}`;

/** Move what was kept in memory into the database, once the database is back. A record the database already has a newer copy of is dropped. */
async function drain() {
  for (const [mk, record] of [...memory]) {
    const store = mk.slice(0, mk.indexOf(':'));
    try {
      const have = await tx(store, 'readonly', (s) => s.get(record.key));
      if (!have || (have.updated ?? 0) <= record.updated) await tx(store, 'readwrite', (s) => s.put(record));
      if (memory.get(mk) === record) memory.delete(mk);
    } catch { lose('drain failed'); return; }
  }
}

export async function put(store, key, value) {
  const record = { key, value, updated: Date.now() };
  const mk = memKey(store, key);
  try { await tx(store, 'readwrite', (s) => s.put(record)); memory.delete(mk); }
  catch { memory.set(mk, record); lose('write failed'); }
  return value;
}

export async function get(store, key, fallback = null) {
  const kept = memory.get(memKey(store, key));
  if (kept) return kept.value;                               // not in the database yet, so newer than anything in it
  try {
    const record = await tx(store, 'readonly', (s) => s.get(key));
    // A miss yields undefined; a hit is our {key, value, updated} wrapper.
    if (record && record.value !== undefined) return record.value;
    return fallback;
  } catch {
    return fallback;
  }
}

export async function getAll(store) {
  const kept = new Map([...memory.entries()].filter(([k]) => k.startsWith(`${store}:`)).map(([k, v]) => [v.key, v]));
  let rows = [];
  try { rows = (await tx(store, 'readonly', (s) => s.getAll())) || []; } catch { /* memory only */ }
  const fromDb = rows.filter((r) => !(r && kept.has(r.key))).map((r) => (r && r.value !== undefined ? r.value : r));
  return [...fromDb, ...[...kept.values()].map((r) => r.value)];
}

export async function del(store, key) {
  memory.delete(memKey(store, key));
  try { await tx(store, 'readwrite', (s) => s.delete(key)); }
  catch { /* nothing to remove from a database that is not there */ }
}

/** Queue a change for optional sync when a network appears. Never blocks. */
export async function enqueueSync(type, payload) {
  try {
    await tx('syncQueue', 'readwrite', (s) => s.add({ type, payload, at: Date.now() }));
  } catch { /* offline-only install: queue is best effort */ }
}

/* ── domain helpers ───────────────────────────────────────────── */

export const saveObservations = (expId, rows) => put('observations', expId, rows);
export const loadObservations = (expId) => get('observations', expId, []);

export async function saveProgress(expId, patch) {
  const prev = (await get('experimentProgress', expId, {})) || {};
  const next = { ...prev, ...patch, expId, updated: Date.now() };
  await put('experimentProgress', expId, next);
  await enqueueSync('progress', next);
  return next;
}
export const loadProgress = (expId) => get('experimentProgress', expId, null);
export const allProgress = () => getAll('experimentProgress');

export const saveAssessment = (expId, result) => put('assessmentResults', expId, result);
export const loadAssessment = (expId) => get('assessmentResults', expId, null);

export const saveNotebook = (expId, note) => put('experimentAttempts', `${expId}:notebook`, note);
export const loadNotebook = (expId) => get('experimentAttempts', `${expId}:notebook`, null);

/** Settings use localStorage: they must be readable synchronously at boot. */
export function getSetting(key, fallback) {
  try {
    const raw = localStorage.getItem(`vlab:${key}`);
    return raw === null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
}
export function setSetting(key, value) {
  try { localStorage.setItem(`vlab:${key}`, JSON.stringify(value)); } catch { /* ignore */ }
  put('settings', key, value).catch(() => {});
}
