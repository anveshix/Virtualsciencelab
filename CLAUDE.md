# CLAUDE.md

Two apps share this repository.

| | Root app (`/`) | `webgl-labs/` |
|---|---|---|
| What | 100 CBSE labs, vanilla JS + canvas 2D, offline-first PWA. **No build step, no runtime dependencies.** | Vite + React + three.js 3D benches, each solving its governing law every frame |
| Run | `npm start` → http://localhost:8080 | `cd webgl-labs && npm run dev` |
| Check | `npm run audit` (everything), `npm run audit:machines` (state; `-- --no-browser` for seconds) | `cd webgl-labs && npm test` (lint + every `src/shared/*/verify.mjs`), `npm run probe`, `npm run probe:frame` (can each bench be seen: clear of the panels, and above them on a phone) |

Web sessions install both apps' dependencies automatically (`.claude/hooks/session-start.sh`).

## Conventions that have each cost a debugging session

- **Anything that changes over time is a state machine**, not a boolean: `src/core/machine.js`. Catalogue, diagrams, what is still implicit and why, and how to add one: `docs/STATE-MACHINES.md`. Do not add `isX`/`phase`/`status` variables for a lifecycle.
- **Reading state (agents and tests):** `window.__vlab.snapshot()` returns every machine's state, context and the events it would accept *now*. `html[data-lab|data-lab-id|data-clock|data-persist|data-sw|data-experiment]` mirror them. Wait for `html[data-lab="ready"]`; never sleep.
- **A new module the root app imports must be added to `SHELL` in `sw.js`, and `VERSION` bumped.** The worker is cache-first: a missing module comes back as `index.html` and the first offline start dies with "Failed to load module script … text/html". `audit:machines` catches it.
- `src/core/machine.js` and `webgl-labs/src/shared/machine/machine.js` are **byte-identical**: edit the first, copy it over the second.
- webgl-labs scenes do not style themselves for realism: `shared/three/Realism.jsx` gives every scene grain on wooden boxes, brushed metal, soft shadows fitted to the apparatus and a halo on small emissive parts (`userData.glow` for a larger one). A large scenery mesh needs `userData={{ scenery: true }}` or it is framed and casts shadows like apparatus. Look at a bench without `?probe` to see shadows.
- Root app layering: `src/simulation/models/*` are pure (`validate / init / step / measure / derive`, seeded RNG, no DOM); `renderers` only draw; `src/main.js` is the only DOM writer.
- Browser tooling finds Chromium through `tools/lib/chrome.mjs` (`CHROME_PATH`, else Playwright's). Never hard-code a browser revision. `audit:liveness` and `audit:recovery` expect `npm start` on :8080; `audit:journey`, `audit:layout` and `audit:machines` start their own server.
- webgl-labs house rules (the checkable ones are enforced by `npm run lint`; the reasons are in `webgl-labs/tools/lint.mjs`): never leave `index.jsx` importing a spec or scene that does not exist; commit only finished labs; `engine/*.js` stay pure (only `use*.js` touch React); zustand selectors return primitives; a readout `label` is a static string; no Greek letters in HUD labels; SpecHUD getters run even for hidden controls, so guard them.

## Working agreements

- Develop on the branch you were given and push with `git push -u origin <branch>`. Do not open a pull request unless asked.
- **Commit and push finished work as you go.** A cloud session's container can be replaced; whatever is not pushed is gone.
- A fix to a defect ships with the test that would have caught it, in the audit that owns that layer.
