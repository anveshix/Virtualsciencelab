/** verify.mjs — the framing arithmetic. `node src/shared/three/verify.mjs` */
import { ZOOM_FLOOR, fitView, freeRegion } from './fit.js';

let failed = 0; let n = 0;
const check = (ok, label) => { n += 1; if (!ok) { failed += 1; console.log(`FAIL  ${label}`); } };
const inside = (c, f, v) => c.l * v.zoom + v.dx >= f.l - 0.031 && c.r * v.zoom + v.dx <= f.r + 0.031 && c.b * v.zoom + v.dy >= f.b - 0.031 && c.t * v.zoom + v.dy <= f.t + 0.031;

const wide = freeRegion(1280, 800);
check(Math.abs(wide.r - (1 - 784 / 1280)) < 1e-9 && wide.l === -wide.r, 'at 1280 px the panels leave the middle 39 %');
const small = freeRegion(390, 400);
check(small.l === -1 && small.r === 1 && small.b === -1 && small.t === 1, 'stacked, the whole canvas is free');
const stand = { l: -0.3, r: 0.3, b: -1, t: 1.8 };
check(inside(stand, small, fitView(stand, small)), 'a tall bench is stepped back on a phone until its top shows');
const narrow = { l: -0.2, r: 0.2, b: -0.6, t: 0.5 };
check(JSON.stringify(fitView(narrow, wide)) === '{"zoom":1,"dx":0,"dy":0}', 'a bench that already fits is not touched');
for (const [label, box] of Object.entries({ wide: { l: -0.6, r: 0.6, b: -0.5, t: 0.4 }, 'to one side': { l: -0.1, r: 0.55, b: -0.4, t: 0.4 }, tall: { l: -0.2, r: 0.2, b: -1.1, t: 0.98 } })) {
  const v = fitView(box, wide);
  check(inside(box, wide, v), `${label}: brought clear of the panels (zoom ${v.zoom.toFixed(2)}, dx ${v.dx.toFixed(2)})`);
}
const low = { l: -0.2, r: 0.2, b: -1.15, t: 0.7 };
check(low.b * fitView(low, wide).zoom + fitView(low, wide).dy >= -1.031, 'nothing is left below the bottom edge at desktop size (a flask under a burette)');
const huge = { l: -2, r: 2, b: -0.5, t: 0.5 };
const h = fitView(huge, wide);
check(h.zoom === ZOOM_FLOOR && Math.abs(h.dx) < 1e-9, 'a bench too wide to fit stops at the floor, centred');
check(fitView({ l: 0, r: 0, b: 0, t: 0 }, wide).zoom === 1, 'an empty scene is left alone');

console.log(failed ? `${failed} of ${n} checks failed` : `${n} checks passed — framing arithmetic`);
process.exit(failed ? 1 : 0);
