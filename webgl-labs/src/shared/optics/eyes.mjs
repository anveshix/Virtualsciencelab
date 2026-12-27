/**
 * eyes.mjs — for the probes: read the optical bench the way a student does, from the pictures alone.
 *
 * The lens windows, the card and the two views of the pin are drawn from the traced state, and the numbers the bench keeps come from the same
 * trace; a probe that read the numbers back would prove nothing about the pictures. These take the geometry on the screen — the lines of
 * the scale, the thickness and darkness of the wires on the card, the tip of the pin against the cross of the image — and do what the sheet says.
 */

const LW = 220;                  // the lens window's width in its own units (OpticsPanels.jsx): the red index line is at the middle
const CPX = 40;                  // pixels per cm on the card

/** The mark an upright's index line stands at on the bench scale, in cm, from one look at its lens (which = 'obj' | 'mir' | 'scr'). */
export async function seeMark(kit, which) {
  const g = await kit.page.evaluate((w) => {
    const svg = document.querySelector(`[data-probe="scale-${w}"]`);
    if (!svg || !svg.querySelector('line[data-cm]')) return null;
    return [...svg.querySelectorAll('line[data-cm]')].map((l) => ({ cm: Number(l.getAttribute('data-cm')), x: Number(l.getAttribute('x1')) }));
  }, which);
  if (!g) return null;
  const t = g.sort((a, b) => a.x - b.x);
  const i = t.findIndex((k) => k.x >= LW / 2);
  const a = t[Math.max(0, i - 1)]; const b = t[Math.max(1, i)];
  return a.cm + ((LW / 2 - a.x) / (b.x - a.x)) * (b.cm - a.cm);
}

/** What the card shows: the wires' mean thickness (cm) and darkness, the picture's size and which way up it is, or that there is none. */
export async function seeCard(kit) {
  const g = await kit.page.evaluate(() => {
    const svg = document.querySelector('[data-probe="screen"]');
    if (!svg) return null;
    const num = (el, n) => Number(el.getAttribute(n));
    const wires = [...svg.querySelectorAll('line[data-img="wire"]')].map((l) => ({ x1: num(l, 'x1'), y1: num(l, 'y1'), x2: num(l, 'x2'), y2: num(l, 'y2'), w: num(l, 'stroke-width'), o: num(l, 'stroke-opacity') }));
    const lit = svg.querySelector('rect[data-img="lit"]');
    return {
      state: svg.getAttribute('data-state'), wires, glow: Boolean(svg.querySelector('[data-img="glow"]')),
      lit: lit ? { x: num(lit, 'x'), y: num(lit, 'y'), w: num(lit, 'width'), h: num(lit, 'height') } : null,
      W: Number(svg.viewBox.baseVal.width), H: Number(svg.viewBox.baseVal.height),
    };
  });
  if (!g) return null;
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
  const out = { state: g.state, glow: g.glow, noImage: g.wires.length === 0, thick: mean(g.wires.map((w) => w.w)) / CPX, dark: mean(g.wires.map((w) => w.o)) };
  if (g.lit) { out.centre = { x: (g.lit.x + g.lit.w / 2 - g.W / 2) / CPX, y: -(g.lit.y + g.lit.h / 2 - g.H / 2) / CPX }; }   // cm right of, and above, the middle of the card
  if (g.wires.length >= 4) {
    const [h, , b1, b2] = g.wires;
    out.size = Math.hypot(h.x2 - h.x1, h.y2 - h.y1) / CPX;                            // the cross-wire's length: twice the picture's linear scale
    const share = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < 0.5;
    const ends = (l) => [{ x: l.x1, y: l.y1 }, { x: l.x2, y: l.y2 }];
    const corner = ends(b1).find((p) => ends(b2).some((q) => share(p, q)));
    if (corner) out.corner = { x: (corner.x - g.W / 2) / CPX, y: -(corner.y - g.H / 2) / CPX };
  }
  return out;
}

/** The pin against the image, from the two head positions: where the tip stands from the cross of the image, in pixels of the view (140 to the cm). */
export async function seePin(kit) {
  return kit.page.evaluate(() => {
    const one = (name) => {
      const svg = document.querySelector(`[data-probe="${name}"]`);
      const cross = svg && svg.querySelector('line[data-cross="v"]'); const tip = svg && svg.querySelector('polygon[data-pin="tip"]');
      if (!cross || !tip) return null;
      const pts = tip.getAttribute('points').split(' ').map((p) => p.split(',').map(Number));
      return pts[2][0] - Number(cross.getAttribute('x1'));
    };
    return { left: one('pin-left'), right: one('pin-right') };
  });
}

/** How far the pin seems to move against the image when the head changes sides (pixels), or null if the image cannot be seen from one of them. */
export async function pinGap(kit) {
  const p = await seePin(kit);
  return p.left === null || p.right === null ? null : p.right - p.left;
}
