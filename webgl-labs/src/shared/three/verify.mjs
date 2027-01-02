/** verify.mjs — the framing arithmetic. `node src/shared/three/verify.mjs` */
import { ZOOM_CEIL, ZOOM_FLOOR, fitView, freeRegion } from './fit.js';
import { viewKey, view } from '../view.js';
import { BoxGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, Texture, CylinderGeometry } from 'three';
import { grainLay, haloRadius, haloStrength, surfaceOf } from './dress.js';
import { tally, quality } from '../quality.js';

let failed = 0; let n = 0;
const check = (ok, label) => { n += 1; if (!ok) { failed += 1; console.log(`FAIL  ${label}`); } };
const inside = (c, f, v) => c.l * v.zoom + v.dx >= f.l - 0.031 && c.r * v.zoom + v.dx <= f.r + 0.031 && c.b * v.zoom + v.dy >= f.b - 0.031 && c.t * v.zoom + v.dy <= f.t + 0.031;

const wide = freeRegion(1280, 800);
check(Math.abs(wide.r - (1 - 720 / 1280)) < 1e-9 && wide.l === -wide.r, 'at 1280 px the panels leave the middle 44 %');
check(Math.abs(freeRegion(1600, 900).r - (1 - 784 / 1600)) < 1e-9, 'on a very wide screen the panels are wider');
const small = freeRegion(390, 400);
check(small.l === -1 && small.r === 1 && small.b === -1 && small.t === 1, 'stacked, the whole canvas is free');
const stand = { l: -0.3, r: 0.3, b: -1, t: 1.8 };
check(inside(stand, small, fitView(stand, small)), 'a tall bench is stepped back on a phone until its top shows');
const full = { l: -0.35, r: 0.35, b: -0.9, t: 0.7 };
check(JSON.stringify(fitView(full, wide)) === '{"zoom":1,"dx":0,"dy":0}', 'a bench that already fills its room is not touched');
const tiny = { l: -0.1, r: 0.15, b: -0.4, t: 0.1 };
const grown = fitView(tiny, wide);
check(grown.zoom === ZOOM_CEIL && inside(tiny, wide, grown), 'a small bench is magnified, no further than the ceiling, and stays clear');
check(Math.abs(grown.zoom * (tiny.l + tiny.r) / 2 + grown.dx - (wide.l + wide.r) / 2) < 1e-9, 'and is centred in its room');
check(fitView(tiny, wide, { ceil: 1 }).zoom === 1, 'with the ceiling at 1 nothing is ever magnified');
const shown = freeRegion(1280, 800, { focus: true });
check(shown.l === -1 && shown.r === 1 && fitView({ l: -0.4, r: 0.4, b: -0.2, t: 0.2 }, shown).zoom > fitView({ l: -0.4, r: 0.4, b: -0.2, t: 0.2 }, wide).zoom, 'panels put away, the bench is drawn larger');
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

/* The two small machines that change what is drawn. */
check(view.state === 'panels' && view.send('TOGGLE') && view.state === 'focus' && view.send('EXIT') && view.state === 'panels' && !view.can('EXIT'), 'F puts the panels away and Esc brings them back');
const press = (key, tagName, type) => viewKey({ key, target: { tagName, type } });
check(press('f', 'BODY') === 'TOGGLE' && press('Escape', 'BUTTON') === 'EXIT' && press('f', 'INPUT', 'range') === 'TOGGLE', 'the keys work from the page, a button or a slider');
check(press('f', 'INPUT', 'text') === null && press('f', 'SELECT') === null && viewKey({ key: 'f', ctrlKey: true }) === null, 'typing, or a browser shortcut, is never taken');
const run = (dt, seconds, w = { t: 0, n: 0, bad: 0, slow: false }) => { let s = w; let slow = false; for (let t = 0; t < seconds; t += dt) { s = tally(s, dt); slow ||= s.slow; } return { s, slow }; };
check(!run(1 / 60, 12).slow && run(1 / 15, 8).slow && !run(1 / 15, 2.5).slow, 'only frames that stay slow call for the lighter picture');
check(!tally({ t: 0, n: 0, bad: 1, slow: false }, 4).slow, 'a hidden tab waking up is not counted');
check(run(1, 12).slow, 'a computer managing one frame a second is certainly helped');
check(quality.can('SLOW') === (quality.state === 'full'), 'the picture steps down once and never back');

/* What the realism pass gives a part, from what it is. */
const std = (o) => new MeshStandardMaterial(o);
const part = (geo, mat) => new Mesh(geo, mat);
const plank = new BoxGeometry(1.6, 0.06, 0.5);
check(surfaceOf(part(plank, std({ color: '#6b4a2b', roughness: 0.75 }))) === 'wood', 'a brown board gets grain');
check(surfaceOf(part(new BoxGeometry(6, 0.04, 3.6), std({ color: '#7c8596' }))) === 'top', 'a wide grey table top is speckled like a bench');
check(surfaceOf(part(new CylinderGeometry(0.01, 0.01, 1), std({ color: '#6b4a2b' }))) === null && surfaceOf(part(new BoxGeometry(0.05, 0.05, 0.05), std({ color: '#6b4a2b' }))) === null, 'a brown lead or a small brown block is not a plank');
check(surfaceOf(part(plank, std({ color: '#c9a24a', metalness: 0.9, roughness: 0.3 }))) === 'metal' && surfaceOf(part(plank, std({ metalness: 1, roughness: 0.05 }))) === null, 'turned metal is brushed; a mirror is left polished');
check(surfaceOf(part(plank, std({ color: '#6b4a2b', map: new Texture() }))) === null && surfaceOf(part(plank, std({ color: '#6b4a2b', transparent: true }))) === null && surfaceOf(part(plank, new MeshBasicMaterial({ color: '#6b4a2b' }))) === null, 'a printed, clear or unlit surface is never painted over');
check(!grainLay({ width: 1.6, height: 0.06, depth: 0.5 }).turn && grainLay({ width: 1, height: 1.6, depth: 0.06 }).turn && grainLay({ width: 1, height: 1.6, depth: 0.06 }).across === 2, 'grain runs along a table and up a standing board');
const led = part(new SphereGeometry(0.014), std({ color: '#86ffb4', emissive: '#86ffb4', emissiveIntensity: 1.4 }));
check(haloRadius(led, 1) > 0.05 && haloStrength(led.material) > 0.5, 'a lit indicator has a halo');
led.material.emissiveIntensity = 0;
check(haloStrength(led.material) === 0, 'and none once it is out');
check(haloRadius(part(new SphereGeometry(0.4), std({ emissive: '#2a4768' })), 1) === 0 && haloRadius(part(new SphereGeometry(0.014), std({ color: '#fff' })), 1) === 0, 'a large curved surface or an unlit part has none');

console.log(failed ? `${failed} of ${n} checks failed` : `${n} checks passed — framing arithmetic`);
process.exit(failed ? 1 : 0);
