/**
 * The page's lifecycle: which view is up, whether a lab is loading, running or has failed, and WHICH load is the
 * current one.
 *
 *            ┌──────────── OPEN (any state: a newer request always wins) ────────────┐
 *   home ──OPEN──▶ loading ──LOADED──▶ ready ──FAIL──▶ failed ──RESET──▶ ready
 *     ▲               │  └──FAIL──▶ failed ──OPEN (retry)──▶ loading
 *     └──── HOME (any state) / TEACHER ────────────────────────────────────────────┘
 *
 * This used to be implicit — `route()`, `openLab()`, `failLab()`, `show()`, `startLoop()`, `stopLoop()` and a handful
 * of `app.*` fields that had to agree. They did not always: a lab is three awaits deep (its JSON, its model, its renderers,
 * then its saved readings), and nothing noticed when the student had moved on in the meantime. Three defects followed, all
 * reproduced in a real browser before this machine replaced them:
 *
 *   • a lab the student had already left finished loading and put itself on screen over the home page it had navigated to;
 *   • two quick openings left two animation loops running (the second `startLoop()` never cancelled the first);
 *   • a failure from an abandoned load put an error panel over whatever the student was looking at.
 *
 * The fix is one idea: every OPEN / HOME / TEACHER bumps `token`, and anything that comes back from the past carries the
 * token it was started under. A result whose token is no longer current is refused by the machine — it cannot touch
 * the page, because it cannot cause a transition. The loop belongs to `ready`: entering starts it, leaving stops it, so it
 * cannot outlive the state it serves.
 *
 * `fx` supplies the side effects (kept out of here so the machine can be walked without a browser):
 *   showHome(ctx)  showTeacher(ctx)  load(ctx)  endLoad(ctx)  // load starts the async open for ctx.id under ctx.token; endLoad runs however loading ends
 *   build(ctx, payload)                                   // LOADED → ready: build the bench from payload (the assets that loaded)
 *   startLoop(ctx)  stopLoop(ctx)                         // the animation loop, owned by `ready`
 *   showFailure(ctx)  rebuild(ctx)                        // failed: show the error panel / RESET: rebuild the bench in place
 */
import { createMachine } from './machine.js';

const current = (ctx, p) => p?.token === undefined || p.token === ctx.token;
const bump = (ctx, patch = {}) => ({ ...ctx, ...patch, token: ctx.token + 1 });
const failure = (ctx, p = {}) => ({ ...ctx, where: p.where ?? ctx.where, error: p.error ?? ctx.error });

export function labDefinition(fx = {}) {
  return {
    id: 'lab',
    initial: 'home',
    context: () => ({ id: null, token: 0, where: null, error: null }),
    on: {
      OPEN: { target: 'loading', assign: (c, p) => bump(c, { id: p.id, where: null, error: null }) },
      HOME: { target: 'home', assign: (c) => bump(c, { id: null, where: null, error: null }) },
      TEACHER: { target: 'teacher', assign: (c) => bump(c, { id: null, where: null, error: null }) },
    },
    states: {
      home: { enter: fx.showHome },
      teacher: { enter: fx.showTeacher },
      loading: {
        enter: fx.load,
        exit: fx.endLoad,
        on: {
          LOADED: { target: 'ready', guard: current, effect: fx.build },
          FAIL: { target: 'failed', guard: current, assign: failure },
        },
      },
      ready: {
        enter: fx.startLoop,
        exit: fx.stopLoop,
        on: { FAIL: { target: 'failed', assign: failure } },
      },
      failed: {
        enter: fx.showFailure,
        on: {
          FAIL: { target: 'failed', assign: failure },
          RESET: { target: 'ready', effect: fx.rebuild },
        },
      },
    },
  };
}

export const createLabMachine = (fx, opts) => createMachine(labDefinition(fx), opts);
