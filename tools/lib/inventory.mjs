/**
 * Static inventory helpers for the state-machine audit — what is implicit, and what the service worker has not been told about.
 * Read-only: nothing here changes a file.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SKIP = /node_modules|\/dist\/|\.git\/|\/data\/|\/assets\/|\/docs\//;

/** Every JS source of both applications (the vanilla app, the service worker, webgl-labs), as repo-relative paths. */
export function sourceFiles() {
  const out = [];
  const walk = (d) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (SKIP.test(`${p}/`)) continue;
      const s = statSync(p);
      if (s.isDirectory()) walk(p);
      else if (/\.(js|jsx|mjs)$/.test(f) && !/(^|\/)(verify|probe)\.mjs$/.test(p) && !p.includes('/tools/')) out.push(relative(ROOT, p));
    }
  };
  for (const top of ['src', 'webgl-labs/src']) if (existsSync(join(ROOT, top))) walk(join(ROOT, top));
  out.push('sw.js');
  return out.sort();
}

/* ── Implicit enums: one expression compared against three or more different string literals ───────────────────
   `app.tab === 'viva'`, `s.phase === 'bubbling'`, `switch (mode) { case 'a': … }` — a hand-rolled state variable.
   Properties that are structural rather than stateful (a DOM node's tagName, a spec's `type`) are not counted. */
const STRUCTURAL = /\.(type|kind|tagName|key|code|nodeName|role|id|name|unit|label|class|cls|subject|file|href|target|method|value|text|widget|shape|family|tone)$/;
const EQ = /([A-Za-z_$][\w$]*(?:(?:\?\.|\.)[A-Za-z_$][\w$]*)*)\s*(?:===|!==|==|!=)\s*(['"`])([A-Za-z0-9_\- :.]{1,32})\2/g;
const EQ_REV = /(['"`])([A-Za-z0-9_\- :.]{1,32})\1\s*(?:===|!==|==|!=)\s*([A-Za-z_$][\w$]*(?:(?:\?\.|\.)[A-Za-z_$][\w$]*)*)/g;
const SWITCH = /switch\s*\(\s*([^)]+?)\s*\)\s*\{([\s\S]*?)\n\s*\}/g;

export function findImplicitEnums(files = sourceFiles()) {
  const found = new Map();
  for (const rel of files) {
    const src = readFileSync(join(ROOT, rel), 'utf8');
    const add = (expr, lit) => {
      const e = expr.replace(/\?\./g, '.');
      if (STRUCTURAL.test(e)) return;
      const k = `${rel}::${e}`;
      if (!found.has(k)) found.set(k, new Set());
      found.get(k).add(lit);
    };
    for (const ln of src.split('\n')) {
      let m;
      EQ.lastIndex = 0; while ((m = EQ.exec(ln))) add(m[1], m[3]);
      EQ_REV.lastIndex = 0; while ((m = EQ_REV.exec(ln))) add(m[3], m[2]);
    }
    let m;
    SWITCH.lastIndex = 0;
    while ((m = SWITCH.exec(src))) for (const c of m[2].matchAll(/case\s+(['"`])([^'"`]{1,32})\1/g)) add(m[1].trim(), c[2]);
  }
  return [...found.entries()].filter(([, v]) => v.size >= 3).map(([key, v]) => ({ key, literals: [...v].sort() })).sort((a, b) => a.key.localeCompare(b.key));
}

/* ── The service worker's promise ─────────────────────────────────────────────────────────────────────────────
   The worker precaches an explicit list (SHELL) and answers cache-first. A module the app imports at boot that is
   not on that list is fetched from the network the first time and — if the first offline start comes before the
   next online visit — is simply not there: the worker answers the request with index.html and the page dies with
   "Failed to load module script … text/html". */
export function readShell() {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const start = sw.indexOf('const SHELL = [');
  const list = sw.slice(start, sw.indexOf('];', start));
  return { version: /const VERSION = '([^']+)'/.exec(sw)?.[1], shell: new Set([...list.matchAll(/"([^"]+)"/g)].map((m) => m[1])) };
}

/** Every module reachable from the entry point: static imports (needed to boot) and literal dynamic imports (needed when a lab opens). */
export function importClosure(entry = 'src/main.js') {
  const seen = new Map();
  const visit = (from, spec, isStatic) => { const p = resolve(dirname(from), spec); if (existsSync(p)) walk(p, isStatic); };
  const walk = (file, isStatic) => {
    const rel = relative(ROOT, file);
    if (seen.has(rel)) { if (isStatic) seen.get(rel).static = true; return; }
    seen.set(rel, { static: isStatic });
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'"]*?from\s*['"](\.[^'"]+)['"]/g)) visit(file, m[1], isStatic);
    for (const m of src.matchAll(/(?:^|\n)\s*import\s*['"](\.[^'"]+)['"]/g)) visit(file, m[1], isStatic);
    for (const m of src.matchAll(/import\(\s*['"](\.[^'"]+)['"]\s*\)/g)) visit(file, m[1], false);
  };
  walk(join(ROOT, entry), true);
  return seen;
}

export function precacheGap() {
  const { shell, version } = readShell();
  const closure = importClosure();
  const missing = [...closure.entries()].filter(([f]) => !shell.has(f)).map(([f, v]) => ({ file: f, static: v.static }));
  const dead = [...shell].filter((u) => u !== './' && !existsSync(join(ROOT, u)));
  return { version, shell: shell.size, reachable: closure.size, missing, dead };
}
