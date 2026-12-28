/**
 * eyes.mjs — read a circuit bench's instruments from what is DRAWN, as a student would, so that the probe can hold the engine's numbers to the picture: a needle against its scale,
 * the screw gauge's two scales, the wire end against the board's ruler.
 */

/** The needle of a dial against the ticks of the scale in use, in divisions of that scale. */
export async function seeDial(kit, id) {
  const range = await kit.eval((s, i) => s.p[i].range, id);
  return kit.page.evaluate(({ id: i, range: k }) => {
    const svg = document.querySelector(`[data-probe="dial-${i}"]`); if (!svg) return NaN;
    const tip = svg.querySelector('[data-pointer="tip"]').getAttribute('points').trim().split(/\s+/)[0].split(',').map(Number);
    const CX = 200; const CY = 236; const ang = (x, y) => (Math.atan2(x - CX, CY - y) * 180) / Math.PI;
    const a = ang(tip[0], tip[1]);
    const ticks = [...svg.querySelectorAll(`line[data-range="${k}"]`)].map((l) => ({ d: Number(l.getAttribute('data-div')), a: ang(Number(l.getAttribute('x2')), Number(l.getAttribute('y2'))) })).sort((p, q) => p.d - q.d);
    for (let j = 0; j < ticks.length - 1; j += 1) if (a >= ticks[j].a && a <= ticks[j + 1].a) return ticks[j].d + ((a - ticks[j].a) / (ticks[j + 1].a - ticks[j].a)) * (ticks[j + 1].d - ticks[j].d);
    return a < ticks[0].a ? ticks[0].d - (ticks[0].a - a) / (ticks[1].a - ticks[0].a) : ticks.at(-1).d + (a - ticks.at(-1).a) / (ticks.at(-1).a - ticks.at(-2).a);
  }, { id, range });
}

/** The screw gauge: the last sleeve tick left of the thimble's edge, the circular division at the datum line, and what they add up to. */
export async function seeGauge(kit) {
  return kit.page.evaluate(() => {
    const svg = document.querySelector('[data-probe="reading-window"]'); if (!svg) return null;
    const edge = Number(svg.getAttribute('data-edge'));
    const sleeve = [...svg.querySelectorAll('line[data-mm]')].map((l) => ({ mm: Number(l.getAttribute('data-mm')), x: Number(l.getAttribute('x1')) })).filter((t) => t.x <= edge + 0.5).sort((a, b) => b.mm - a.mm);
    const circ = [...svg.querySelectorAll('line[data-div]')].map((l) => ({ k: Number(l.getAttribute('data-div')), y: Number(l.getAttribute('y1')) })).sort((a, b) => Math.abs(a.y - 96) - Math.abs(b.y - 96));
    const psr = sleeve.length ? sleeve[0].mm : 0; const csr = circ[0].k;
    return { psr, csr, obs: psr + csr * 0.01 };
  });
}

/** The wire's end against the ruler, in millimetres of the board scale. */
export async function seeRuler(kit) {
  return kit.page.evaluate(() => {
    const svg = document.querySelector('[data-probe="length-window"]'); if (!svg) return NaN;
    const x = Number(svg.getAttribute('data-end-x'));
    const ticks = [...svg.querySelectorAll('line[data-mm]')].map((l) => ({ mm: Number(l.getAttribute('data-mm')), x: Number(l.getAttribute('x1')) }));
    const near = ticks.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
    return near.mm + (x - near.x) / 26;
  });
}

/** The jockey's index against the bridge scale, in centimetres. */
export async function seeJockey(kit) {
  return kit.page.evaluate(() => {
    const svg = document.querySelector('[data-probe="jockey-window"]'); if (!svg) return NaN;
    const x = Number(svg.getAttribute('data-index-x'));
    const ticks = [...svg.querySelectorAll('line[data-mm]')].map((l) => ({ mm: Number(l.getAttribute('data-mm')), x: Number(l.getAttribute('x1')) }));
    const near = ticks.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
    return (near.mm + (x - near.x) / 26) / 10;
  });
}
