/**
 * eyes.mjs — for the probes of the needle stand: read the stand's scale the way a student does, from the picture alone (see optics/eyes.mjs for the pin).
 */
export { seePin, pinGap } from '../optics/eyes.mjs';

const LH = 220;                  // the gauge window's height in its own units (StandPanels.jsx): the red index line is at the middle; the marks rise up the window

/** The mark the clamp's index line stands at on the stand's scale, in cm, from one look at the gauge. */
export async function seeHeight(kit) {
  const g = await kit.page.evaluate(() => {
    const svg = document.querySelector('[data-probe="scale-clamp"]');
    if (!svg || !svg.querySelector('line[data-cm]')) return null;
    return [...svg.querySelectorAll('line[data-cm]')].map((l) => ({ cm: Number(l.getAttribute('data-cm')), y: Number(l.getAttribute('y1')) }));
  });
  if (!g) return null;
  const t = g.sort((a, b) => b.y - a.y);                      // from the bottom of the window (small marks) up
  const i = t.findIndex((k) => k.y <= LH / 2);
  const a = t[Math.max(0, i - 1)]; const b = t[Math.max(1, i)];
  return a.cm + ((a.y - LH / 2) / (a.y - b.y)) * (b.cm - a.cm);
}

/** How far the tip stands from the cross of its image across the view, in pixels of the picture (140 to the cm), from the head-left view; null if there is no image to see. */
export async function seeOffset(kit) {
  return kit.page.evaluate(() => {
    const svg = document.querySelector('[data-probe="pin-left"]');
    const cross = svg && svg.querySelector('line[data-cross="h"]'); const tip = svg && svg.querySelector('polygon[data-pin="tip"]');
    if (!cross || !tip) return null;
    const pts = tip.getAttribute('points').split(' ').map((p) => p.split(',').map(Number));
    return pts[2][1] - Number(cross.getAttribute('y1'));
  });
}
