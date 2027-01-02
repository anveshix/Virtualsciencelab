# State machines

Anything this app does **over time** — a lab loading, running, failing and recovering; a clock that is playing or paused; a database that is opening, ready or degraded — is a state machine whether or not anyone wrote it down. Written down, it is one piece of data a person can read, a test can walk, and an agent can ask. Left in loose booleans, it is a set of variables that must agree and sometimes do not.

**TL;DR**

- Five machines now drive the over-time behaviour of the 2D app, all built on one dependency-free primitive (`src/core/machine.js`). Each is readable from the page itself: `html[data-lab|data-clock|data-persist|data-sw|data-experiment]` and `window.__vlab.snapshot()`.
- They replaced loose flags that had caused four real defects (below). Each defect is now a regression test.
- Everything still implicit is listed here with a decision for it, and `npm run audit:machines` fails or warns when a new one appears unnoticed.

---

## Reading the app's state (for people, tests and agents)

| Attribute on `<html>` | Machine | Values |
|---|---|---|
| `data-lab`, `data-lab-id` | `lab` | `home` · `teacher` · `loading` · `ready` · `failed` |
| `data-clock`, `data-clock-speed` | `clock` | `running` · `paused` |
| `data-persist` | `persist` | `idle` · `opening` · `ready` · `degraded` |
| `data-sw` | `sw` | `idle` · `registering` · `active` · `updated` · `failed` · `unsupported` |
| `data-experiment` | `experiment` | `INITIALISED` … `COMPLETED` (the learning journey) |

```js
__vlab.snapshot()
// { lab: { state: 'ready', context: { id: 'XI-PHY-A07', token: 3, … }, events: ['FAIL','OPEN','HOME','TEACHER'], refused: 0, recent: […] }, clock: …, persist: …, sw: …, experiment: … }
```

- **Wait for a state, never for a time.** `await page.waitForSelector('html[data-lab="ready"]')`. Sleeping is what made the old audits slow and flaky.
- `events` is *what would be accepted right now*. An agent asks instead of guessing from the DOM.
- `refused` counts events the machine turned down (a stale result, an illegal step). It is the first place to look when "nothing happened".
- Students see the same states: a busy cursor while a lab loads, a toast when saving to the device stops working (and another when it recovers), a toast when a newer version of the app has been installed.

## The primitive — `src/core/machine.js`

About 200 lines, no dependencies, no side effects at import. No hierarchy and no parallel regions: two machines side by side do that.

```js
createMachine({
  id: 'lab', initial: 'home',
  context: () => ({ id: null, token: 0 }),
  on: { HOME: 'home' },                                   // accepted in every state unless it overrides
  states: {
    home:    { enter(ctx) {}, exit(ctx) {}, on: { OPEN: { target: 'loading', guard, assign, effect } } },
    loading: { on: { LOADED: 'ready', FAIL: [{ target: 'failed', guard: current }, 'home'] } },   // first passing guard wins
  },
}, { onChange, warn });
```

| Rule | |
|---|---|
| Order on a transition | `exit(from)` → `assign` → *state is now `to`* → mirrors (`reflect`) → `effect` → `enter(to)` → subscribers |
| Internal transition | no `target`: may `assign` and run its `effect`; nothing is exited or entered |
| Refusal | an event a state does not accept returns `false`, is counted and warned once — never half applied |
| Run to completion | an event sent from inside a hook is queued and runs after the current transition |
| Validation | a mistyped target throws **when the definition is created**, not the day that branch first runs |
| Pure core | `transition(def, state, event, ctx, payload)` and `reachable(def)` mutate nothing, so a test can walk a machine without a DOM |
| Introspection | `send` `can` `events` `matches` `subscribe` `snapshot` `describe` `toMermaid` `reflect(attr, { context })` |

webgl-labs carries a **byte-identical copy** at `webgl-labs/src/shared/machine/machine.js` (it has its own verifier). The audit fails if the two drift.

---

## The machines

### `lab` — `src/core/lab-machine.js`

Replaces `app.running`, a fire-and-forget `loadLab`, and a router that wrote the DOM directly.

```mermaid
stateDiagram-v2
    [*] --> home
    home --> loading: OPEN
    teacher --> loading: OPEN
    loading --> ready: LOADED [token is current]
    loading --> failed: FAIL [token is current]
    ready --> failed: FAIL
    failed --> ready: RESET
    failed --> loading: OPEN (retry)
    loading --> home: HOME
    ready --> home: HOME
    failed --> home: HOME
    home --> teacher: TEACHER
```

(`OPEN`, `HOME` and `TEACHER` are accepted in every state.)

- **Navigation token.** Every `OPEN`, `HOME` and `TEACHER` bumps `context.token`. An asynchronous result carries the token it was started with and the machine refuses it if it is no longer current. Leaving a lab while it is still loading therefore cancels it.
- **The animation loop belongs to `ready`**: `enter` starts it, `exit` stops it, and starting is idempotent. A lab's loop runs if and only if the machine is `ready`, and never twice (the audit proves this over 4 000 random events).
- A failure anywhere — loading, drawing, stepping — is one event, `FAIL`, and leaves a single recovery: `RESET` rebuilds in place, `OPEN` retries.

### `clock` — `src/core/clock-machine.js`

Replaces `app.speed`, `app.paused`, `app.stepOnce`. `running ⇄ paused` (`PLAY`/`PAUSE`); `SPEED` (assigns the multiplier), `STEP` and `STEPPED` are internal events that keep their value across a pause; `RESET` (any state) returns to running at ×1 when a lab is built. Mirrored as `data-clock` and `data-clock-speed`.

### `sw` — `src/core/sw-machine.js`

`idle → registering → active | failed`, `idle → unsupported`, `registering | active → updated` (terminal). The "a newer version has been installed" toast is shown only when the page already had a controller, so a first visit never says it.

### `persist` — `src/offline/db.js` (`persistence`)

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> opening: OPEN
    opening --> ready: OPENED
    opening --> degraded: FAILED
    ready --> degraded: LOST (a refused write, another tab upgrading the database, a failed drain)
    degraded --> opening: OPEN (after RETRY_AFTER_MS)
```

A failed `indexedDB.open()` is **never cached**, and neither is a handle that has refused a write. While `degraded`, writes go to the in-memory map that already existed (memory wins on read; the newest write wins), a retry is allowed after `RETRY_AFTER_MS` (3 s), and on recovery the map is drained into IndexedDB. The student is told both ways — saving has stopped (once per episode), and saving has resumed. The public `put/get/getAll/del` API did not change.

### `experiment` — `src/core/state-machine.js` (`ExperimentMachine`)

The learning journey. The legality table `FORWARD` is the same data as before; it is now the definition of a machine, so refusals are counted and the state is mirrored as `data-experiment`. Behaviour was verified against a verbatim copy of the previous implementation over every state × every call (`npm run audit:machines`). `to()` still returns `false` for an illegal step, throws on an unknown state name, and `RESET`/`READY` from anywhere still work.

```mermaid
stateDiagram-v2
    [*] --> INITIALISED
    INITIALISED --> READY
    READY --> RUNNING
    READY --> MEASURING
    RUNNING --> MEASURING
    MEASURING --> OBSERVATION
    OBSERVATION --> CALCULATION
    CALCULATION --> RESULT
    RESULT --> ASSESSMENT
    ASSESSMENT --> COMPLETED
```

(Also legal: any state → `READY` (reset), any state → itself, and the backward steps listed in `FORWARD`. `node tools/audit-state-machines.mjs --diagrams` prints the complete, generated diagrams.)

### The 3D bench's picture — `quality`, `view`, `reveal` (`webgl-labs/src/shared/`)

| Attribute | Machine | States | Events |
|---|---|---|---|
| `data-quality` | `quality` (`quality.js`) | `full` · `lite` | `SLOW`, sent when frames stay under 24 a second; never back. `?quality=lite` or `full` picks the start |
| `data-view` | `view` (`view.js`) | `panels` · `focus` | `TOGGLE` (F), `EXIT` (Esc, and leaving the bench) |
| `data-reveal` | `reveal` (`reveal.js`) | `off` · `on` | `TOGGLE` (I), `OFF` (leaving the bench) |

```mermaid
stateDiagram-v2
    state quality { [*] --> full
        full --> lite: SLOW }
    state view { [*] --> panels
        panels --> focus: TOGGLE
        focus --> panels: TOGGLE / EXIT }
    state reveal { [*] --> off
        off --> on: TOGGLE
        on --> off: TOGGLE / OFF }
```

---

## What went wrong before — and is now a test

| | Defect | Cause | Fix | Regression test |
|---|---|---|---|---|
| A | Go *home* while a lab is still loading and **the lab opens anyway**, a moment later, over the page the student chose (and a failure from such an abandoned load painted an error panel over whatever they were looking at) | `loadLab` was fire-and-forget; nothing could say "that result is stale" | navigation token + `lab` machine | `audit:machines` (browser) |
| B | Two quick openings left **two animation loops** running (twice the work per frame) | `startLoop` was not idempotent and nothing owned the loop | loop lives in `ready.enter/exit` | `audit:machines` (browser + 4 000-event walk) |
| C | One failed IndexedDB open **latched for the life of the page**: every later reading stayed in memory only and was **gone on reload, with no notice** | the rejected `open()` promise was cached | `persist` machine: never cache a failure, retry, drain memory into IndexedDB on recovery, tell the student | `audit:machines` (browser) |
| D | The **first offline start crashed** with "Failed to load module script … text/html" | three statically imported modules (`lab-error-boundary`, `one-specimen`, `null-point`) were missing from the service worker's precache list, and a cache-first worker answers a missing file with `index.html` | added to `SHELL`, `VERSION` bumped | `audit:machines` (precache closure + offline browser start) |

---

## What is still implicit — and the decision for each

Detected by `tools/lib/inventory.mjs` (one expression compared against three or more string literals, minus structural properties such as a node's `type`) and by reading the code. The audit keeps the list honest: `docs/state-machines.baseline.json` is the set of implicit enums that have been seen and accepted.

### 2D app (`src/`)

| Where | What | Hazard | Decision |
|---|---|---|---|
| `processFlag()` / `PROCESS_FLAGS` in `main.js` | Which of seven run-flag names (`flying`, `released`, `rolling`, `heating`, `running`, `flowing`, `started`) a model's state happens to carry decides what the *Start* button does; first match wins | A model carrying two flags silently uses the first; an eighth name would get no Start button | **Leave.** Exercised for all 100 labs by `audit:liveness` and `audit:journey`. Cleaner: models export `process: { flag, label }` — a 76-file change, not a safe one in a single step |
| per-model `phase` / `finishedAt` flags (in most models) | Each model is a private machine; legality lives inside `step()` | Invisible to the page and to agents | **Leave.** The model contract (`validate/init/step/measure/derive`) is pure and golden-tested. Future: declare phases as data so Start, observation gating and `experiment` derive from it |
| assessment / viva submission → `DB.saveProgress` | Progress is saved as completed (score ≥ 45) even when `experiment` refuses `ASSESSMENT`/`COMPLETED` from where the student is | The saved record and the on-screen stepper can disagree | **Leave — a product decision.** A student may submit without walking every step; the score is the record. The disagreement is now visible: it appears in `snapshot().experiment.refused` |
| `app.tab` (procedure / theory / viva …) | One selection variable | none (single variable, no transitions) | Leave |
| toasts, install button | transient presentation | low | Leave |

### WebGL benches (`webgl-labs/src/`)

No runtime change was made here; the primitive and its verifier are in place so each of these can be converted the next time its lab is touched.

| Where | What | Next step |
|---|---|---|
| `experiments/XI/Chemistry/XI-CHE-B03/engine/useCrystallisationEngine.js` | the stages (heat, saturate, cool, crystals) are encoded as guards inside each action | one `createMachine`, actions become events |
| `shared/standard/createStandardStore.js`, `shared/titration/createTitration.js`, `shared/tubes/createTubeStore.js` | per-store step flags | one machine per store; every lab built on it inherits it |
| `makeStandardSpec`, `makeTitrationSpec`, `makeMeasureSpec` | whether a control is usable (`disabled`, `when`, `locked`, `used`) is written **twice**: in the spec and again in the store's own guard | `disabled: !machine.can('EVENT')` — one source of truth |
| `shared/measure/createMeasure.js`, `createSpherometer.js`, `lamina.js` | reading-protocol flags | same |
| `XI-CHE-C01` `ph.js`, `XI-CHE-C02` `acids.js` | electrode `dipped` / `sensing` flags | same |
| `shared/beam/createBeamBalance.js` — the beam-raising lever (`arrested` / `half` / `free`) | a three-position switch the student sets; every transition is legal and the effects (zero the beam on arrest, give it the release jolt on release) live in `setArrest`; the load changes it gates are checked against it and a bad one is *taught* (a jolt on the knife edges), not refused | **Leave:** an input, not a lifecycle. A machine would have no illegal transition to guard |
| `XI-CHE-F02` `lassaigne.js` | `sodiumState(fz)` computes a five-valued stage from `plunged`, `na`, `T` | **Leave:** it is *derived* from continuous physics, which is the right way to hold it |

The first bench built on the primitive from the start is `XII-CHE-F01` (`engine/useMohr.js`): `createMohr()` owns a `mohr` machine — `weighing →PLACE→ onBath ⇄ standing →FILTER→ cake`, `PLACE` guarded on both salts being in the boat, `FILTER` on crystals being in the dish, `RESET` from anywhere — and the store's `stage` is only ever *copied from* `machine.state` (the lab verifier asserts they are equal after every step). That is why `stage` is compared to literals in three files; the audit's baseline accepts them as reads of the machine. The other three accepted enumerations are not lifecycles: `kind` and `mode` are the wash and drying choices passed to a pure function, and `look` / `rodAtLift` classify a continuous supersaturation (derived, like `sodiumState`).

`XII-CHE-F02` (`engine/useFerri.js`) is the same pattern with one stage more: `createFerri()` owns a `ferri` machine — `weighing →DISSOLVE→ beaker →TRANSFER→ onBath ⇄ standing →FILTER→ cake`, `DISSOLVE` guarded on all three solids having been weighed, `TRANSFER` on at least 5 mL being left in the beaker (a beaker boiled dry has nothing to pour), `FILTER` on crystals, `RESET` from anywhere — and the store’s `stage` is copied from `machine.state` (the verifier asserts they are equal after every step and that the machine refuses, and counts, what the store does not let through). The enumerations the audit sees in F02 are the same kinds as F01’s: `stage` as a read of the machine, `kind` / `mode` as the wash and drying choices passed to pure functions, `look` / `rodAtLift` / `cooling` / `light` as classifications or settings of a continuous model, and the status keys of the bench’s own commentary. The beaker’s contents — which solid is present, whether it is clear, boiling, frothing or dry — are never booleans: they are derived every frame from the solved equilibrium and the kinetics.

`shared/circuit/` (the circuit benches: XII-PHY-A01 and the labs after it) owns one machine for the whole bench, `circuit` — `dead ⇄ live → tripped`, `RESET` from anywhere. `live`/`dead` are not set by the store: after every solve it sends `ENERGISE`/`DEENERGISE` from the *current the first source is delivering* (1 µA), so the machine is a mirror of the physics, not a second opinion; `TRIP` comes from the parts (a fuse that has blown, a coil that has burnt) and only the student’s `REPLACE` leaves `tripped`. Everything that changes continuously (needle angles, wire temperatures, heat in the fuse, the slider) is state of a part, not a stage. The kit verifier holds the lifecycle to this: `dead ⇄ live` follows the current in the loop, `tripped` is entered only by a failure and left only by `REPLACE`, and `RESET` works from anywhere.

The benches of the second half of the catalogue follow the same pattern: every lifecycle — `motion` (XI-PHY-A09 and ACT-A4, `DRAG_MACHINE` in `shared/station/drag.js`), `block` (B07), `tube` (XII-CHE-A03), `strip` (`shared/chromatography`), `board` (`shared/pinbench`), `prep` and `mpt` (`shared/synthesis`) — is a definition handed to the store's `machines:` option, and the string the UI compares is mirrored from `machine.state`. The rest of what the audit accepts for them are selectors with no illegal transition: which object, supply, meter function, arrangement, measured quantity, water bath or hanging mass is chosen.

---

## Decision record

**Decision.** Make the over-time behaviour explicit with one tiny in-house primitive, apply it where a defect had been proven or the state is read by more than one part of the app, and *document* the rest rather than rewrite it.

**Why a primitive of our own and not XState/Redux/a reducer.**
- The 2D app is **no-build vanilla JS with zero runtime dependencies**, and a cache-first service worker must precache every file it imports. A library would add a dependency to vendor, version and precache, for a feature set (hierarchy, parallel regions, actors) none of these machines uses.
- webgl-labs is a Vite/React app with zustand stores; the same 200-line file works there unchanged, so there is one vocabulary, one verifier and one diagram format for both.
- What was needed was small and specific: guarded events, `assign`, entry/exit hooks, refusal counting, introspection, and a DOM mirror. Everything else is deliberately absent.

**Why not convert everything.** The remaining implicit state is either derived (F02), a single variable (tabs), or spread over 55+ models whose behaviour is pinned by golden results. Changing those is a large risk for a small gain; documenting them and watching for *new* ones is cheap and honest.

**Proof it broke nothing.** Before any change, the existing audits were run and their output kept; after, they were run again and compared line for line (see the commit message). New behaviour is covered by `audit:machines`, and the audit itself is mutation-tested: each defect above was re-introduced into a copy of the tree and the audit was confirmed to fail on the check that owns it.

---

## Adding a machine

1. Create `src/core/<name>-machine.js` exporting `<name>Definition(effects)` (pure: effects are injected) and `create<Name>Machine(effects, opts)`. Keep it free of DOM and of `window`.
2. **Add the file to `SHELL` in `sw.js` and bump `VERSION`** — otherwise the first offline start dies (`audit:machines` fails and says so).
3. In `main.js`, build it with the real effects and `reflect('data-<name>')` it.
4. Add a pure walk to `tools/audit-state-machines.mjs`: refusals, guards, and `reachable()`.
5. Run `npm run audit:machines`. If it reports a *new implicit state variable* you did not intend, make it a machine; if it is genuinely a single variable, accept it with `--update-baseline` and say why in this file.

For webgl-labs, import from `../shared/machine/machine.js`; do not edit the copy — edit `src/core/machine.js` and copy it over.

## The audit

```bash
npm run audit:machines                      # everything (the browser part is skipped with a notice if no Chromium is found)
node tools/audit-state-machines.mjs --no-browser          # pure checks only, seconds
node tools/audit-state-machines.mjs --strict              # a new implicit enum fails instead of warning
node tools/audit-state-machines.mjs --update-baseline     # accept the current implicit enums
node tools/audit-state-machines.mjs --diagrams            # print every machine as Mermaid
```

It checks: the primitive and its webgl-labs copy; `experiment` against the implementation it replaced; the `lab`, `clock`, `sw` and `persist` machines (walks, stale-result refusals, the loop invariant); that every machine's states are all reachable; that everything the app imports is in the service worker's precache list and `VERSION` moved when `SHELL` did; that no new implicit state variable appeared; and, in a real browser, defects A–D plus the data attributes.
