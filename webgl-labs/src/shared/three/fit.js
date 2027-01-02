/**
 * fit.js — how far to step back or forward, and which way to slide the view, so the apparatus is as large as it can be
 * without being behind a control panel. Pure. Boxes are in normalised device coordinates (x right, y up, the canvas is
 * [-1, 1]) as seen at zoom 1.
 */

/** Below this the apparatus is too small to read; a bench wider than that keeps its ends under the panels. */
export const ZOOM_FLOOR = 0.45;
/** A small bench is magnified, but not past this: parts of a real apparatus should not look like furniture. */
export const ZOOM_CEIL = 1.6;
/** A magnified bench fills this much of its room and no more: a pendulum swings, a block slides, a weight sinks. */
const FILL = 0.86;
/** A composed view is not disturbed for a smaller gain than this. */
const WORTH = 1.12;
/** From this width up the panels float over the bench, one at each side (Tailwind's xl). */
export const SIDE_BY_SIDE = 1280;

/** The part of the canvas nothing covers: a panel (21rem, 23rem on very wide screens) + 1.5rem margin each side, the title above. */
export function freeRegion(width, height, { panel = width >= 1536 ? 392 : 360, top = 96, focus = false } = {}) {
  /* Stacked, nothing floats over the bench, but a tall one (a burette, a metre scale) still has to be stepped back to show whole. */
  if (width < SIDE_BY_SIDE) return { l: -1, r: 1, b: -1, t: 1 };
  /* Panels put away: only the button at the top is over the bench. */
  if (focus) return { l: -1, r: 1, b: -1, t: 1 - 56 / height };
  /* Nothing floats over the bottom edge, but what runs off it is as unseen as what is under a panel. (Table legs are scenery and are not counted.) */
  return { l: -(1 - (2 * panel) / width), r: 1 - (2 * panel) / width, b: -1, t: 1 - (2 * top) / height };
}

function slide(lo, hi, a, b) {
  if (hi - lo >= b - a) return (a + b) / 2 - (lo + hi) / 2;
  if (lo < a) return a - lo;
  if (hi > b) return b - hi;
  return 0;
}

/** `slack` is how far content may run over before the view is touched: a well-framed bench is left exactly as composed. */
export function fitView(content, free, { floor = ZOOM_FLOOR, ceil = ZOOM_CEIL, slack = 0.03 } = {}) {
  const w = content.r - content.l; const h = content.t - content.b;
  if (!(w > 0) || !(h > 0)) return { zoom: 1, dx: 0, dy: 0 };
  const grown = Math.min(ceil, FILL * Math.min((free.r - free.l) / w, (free.t - free.b) / h));
  if (grown >= WORTH) {
    return { zoom: grown, dx: (free.l + free.r - grown * (content.l + content.r)) / 2, dy: (free.b + free.t - grown * (content.b + content.t)) / 2 };
  }
  const inside = content.l >= free.l - slack && content.r <= free.r + slack && content.b >= free.b - slack && content.t <= free.t + slack;
  if (inside) return { zoom: 1, dx: 0, dy: 0 };
  const zoom = Math.max(floor, Math.min(1, (free.r - free.l) / w, (free.t - free.b) / h));
  return { zoom, dx: slide(content.l * zoom, content.r * zoom, free.l, free.r), dy: slide(content.b * zoom, content.t * zoom, free.b, free.t) };
}
