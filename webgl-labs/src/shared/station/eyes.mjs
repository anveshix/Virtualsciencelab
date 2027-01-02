/** Read a station bench's lens scales and dials from what is DRAWN, as a student would. */

/** The pointer of a ScaleLens against its ticks. */
export const seeScale = (kit, probe = 'scale-lens') => kit.page.evaluate((p) => {
  const svg = document.querySelector(`[data-probe="${p}"]`); if (!svg) return NaN;
  const at = Number(svg.getAttribute('data-at')); const ppu = Number(svg.getAttribute('data-ppu')); const vertical = svg.getAttribute('data-vertical') === 'true';
  const ticks = [...svg.querySelectorAll('line[data-v]')].map((l) => ({ v: Number(l.getAttribute('data-v')), x: Number(l.getAttribute(vertical ? 'y1' : 'x1')) }));
  const near = ticks.reduce((a, b) => (Math.abs(b.x - at) < Math.abs(a.x - at) ? b : a));
  return near.v + ((at - near.x) / ppu) * (vertical ? -1 : 1);
}, probe);

/** The needle of a DialLens against its ticks, in the dial's units. */
export const seeDialLens = (kit, probe = 'dial-lens') => kit.page.evaluate((p) => {
  const svg = document.querySelector(`[data-probe="${p}"]`); if (!svg) return NaN;
  const cx = Number(svg.getAttribute('data-cx')); const cy = Number(svg.getAttribute('data-cy'));
  const ang = (x, y) => (Math.atan2(x - cx, cy - y) * 180) / Math.PI;
  const tip = svg.querySelector('[data-pointer="tip"]'); const a = ang(Number(tip.getAttribute('cx')), Number(tip.getAttribute('cy')));
  const ticks = [...svg.querySelectorAll('line[data-v]')].map((l) => ({ v: Number(l.getAttribute('data-v')), a: ang(Number(l.getAttribute('x2')), Number(l.getAttribute('y2'))) })).sort((x, y) => x.v - y.v);
  for (let j = 0; j < ticks.length - 1; j += 1) if (a >= ticks[j].a - 1e-6 && a <= ticks[j + 1].a + 1e-6) return ticks[j].v + ((a - ticks[j].a) / (ticks[j + 1].a - ticks[j].a)) * (ticks[j + 1].v - ticks[j].v);
  return NaN;
}, probe);
