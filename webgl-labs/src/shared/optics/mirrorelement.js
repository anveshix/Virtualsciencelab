/**
 * The concave mirror as the optical element of the bench (see createOpticalBench.js for what an element is): its true geometry from the marks, what the
 * pictures show (optics.js), where each upright can go, and what is its focal length when the student is done.
 */
import { MIRRORS, APERTURES, view, parallax, raysOf, makeBench } from './optics.js';

const MIN_LAMP = 5; const MIN_SCREEN = 3;          // the lamp and the screen cannot be pushed into the mirror's upright

export const MIRROR_ELEMENT = {
  key: 'mirror', name: 'mirror', Name: 'Mirror', pole: 'the pole of the mirror', dKey: 'mir',
  items: MIRRORS, defaultItem: 'A', apertures: APERTURES,
  semi: (item, ap) => APERTURES[ap].semi,
  side: { obj: 1, scr: 1 },                                        // the lamp and the screen are both on the same side of the mirror (to its right)
  initial: { x: 10, objectX: 52, screenX: 28 },
  trueF: (item) => item.R / 2, reportsR: true,
  makeBench: (rng) => { const b = makeBench(rng); return { d: b.d, elY: b.mirrorY, screenY: b.screenY }; },
  geom: (p) => ({
    m: { xv: p.x + p.dEl, ym: p.y, R: p.item.R, ap: p.semi },
    obj: { x: p.objectX + p.dObj, y: 0, distant: p.distant },
    scr: { x: p.screenX + p.dScr, y: p.screenY },
  }),
  view, parallax, raysOf,
  /** How far each upright can go, from where the others stand. */
  range: (which, p) => ({ x: [3, 30], objectX: [p.x + MIN_LAMP, 98], screenX: [p.x + MIN_SCREEN, 99] })[which],
  /** What each upright stops against at the low end and at the high end of its travel. */
  abut: (which) => ({ x: ['the end of the rail', 'the end of the rail'], objectX: ['the mirror upright', 'the end of the rail'], screenX: ['the mirror upright', 'the end of the rail'] })[which],
  /** After a move: the lamp and the screen stay in front of the mirror. */
  clearance: (q) => {
    const out = {};
    if (q.objectX < q.x + MIN_LAMP) out.objectX = q.x + MIN_LAMP;
    if (q.screenX < q.x + MIN_SCREEN) out.screenX = q.x + MIN_SCREEN;
    return out;
  },
};
