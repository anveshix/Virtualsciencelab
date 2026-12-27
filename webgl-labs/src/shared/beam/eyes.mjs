/**
 * eyes.mjs — for the probes: read the balance's scale and spirit level the way a student does, from the picture alone.
 *
 * The pointer is drawn over the scale from the beam's angle, and the numbers the bench keeps come from the same angle; a probe that read
 * the numbers back would prove nothing about the picture. These take the geometry on the screen — the tip of the pointer, the lines of
 * the scale, the bubble and the lines of its tube — and do what the sheet says with them.
 */

/** Where the tip of the pointer stands against the scale, in divisions (+ to the right), from one look at the lens. */
export async function seePointer(kit) {
  const g = await kit.page.evaluate(() => {
    const svg = document.querySelector('[data-probe="scale-window"]');
    if (!svg) return null;
    const tip = svg.querySelector('polygon[data-pointer="tip"]');
    const pts = tip.getAttribute('points').split(' ').map((p) => p.split(',').map(Number));
    return {
      tipX: pts[2][0],
      ticks: [...svg.querySelectorAll('line[data-div]')].map((l) => ({ d: Number(l.getAttribute('data-div')), x: Number(l.getAttribute('x1')) })),
    };
  });
  if (!g) return null;
  const t = g.ticks.sort((a, b) => a.x - b.x);
  const per = (t.at(-1).x - t[0].x) / (t.at(-1).d - t[0].d);
  const zero = t.find((k) => k.d === 0).x;
  return (g.tipX - zero) / per;
}

/** The bubble of the spirit level, in millimetres from the middle of its tube (the tube's two middle lines are ±10 px; 14 px to the mm). */
export async function seeBubble(kit) {
  return kit.page.evaluate(() => {
    const svg = document.querySelector('[data-probe="level"]');
    if (!svg) return null;
    const b = svg.querySelector('ellipse');
    return (Number(b.getAttribute('cx')) - 150) / 14;
  });
}
