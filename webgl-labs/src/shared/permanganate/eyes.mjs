/**
 * eyes.mjs — what a student can see on a permanganate bench, read from the screen and nothing else: the burette through its lens
 * (the rim against the ticks), the colour of the flask (the swatch) and the clock. For the labs' probes.
 */

/** Read the burette from the picture in the lens: the upper rim of the dark liquid against the 0.1 mL ticks, to half a division. */
export async function seeBurette(kit) {
  const g = await kit.page.evaluate(() => {
    const svg = document.querySelector('[data-probe="burette-glass"]');
    if (!svg) return null;
    return {
      rim: Number(svg.getAttribute('data-rim')),
      ticks: [...svg.querySelectorAll('line[data-ml]')].map((l) => [Number(l.getAttribute('data-ml')), Number(l.getAttribute('y1'))]).sort((a, b) => a[0] - b[0]),
    };
  });
  if (!g || g.ticks.length < 2) return NaN;
  let lo = g.ticks[0]; let hi = g.ticks[g.ticks.length - 1];
  for (let i = 1; i < g.ticks.length; i += 1) if (g.ticks[i][1] >= g.rim) { lo = g.ticks[i - 1]; hi = g.ticks[i]; break; }
  const v = lo[0] + ((g.rim - lo[1]) / (hi[1] - lo[1])) * (hi[0] - lo[0]);
  return Math.round(v / 0.05) * 0.05;
}

/** The colour of the flask as the swatch shows it. */
export const flaskHex = (kit) => kit.page.evaluate(() => document.querySelector('[data-probe="flask-colour"]')?.getAttribute('data-hex') ?? null);
export const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** How far the flask has gone from `base` towards magenta/brown: the fall in the green channel. */
export const greenDrop = (hex, base) => rgb(base)[1] - rgb(hex)[1];

/** How pink the swatch is: how far red stands above green (a yellow Fe³⁺ flask has red ≈ green; magenta and brown have red well above it). */
export const pinkness = (hex) => { const [r, g] = rgb(hex); return r - g; };

/** Let `sec` seconds of bench time go by, through the store's own clock (×4: a tick is 0.2 s). */
export const wait = (kit, sec) => kit.eval((s, a) => { for (let i = 0; i < Math.round(a[0] / 0.2); i += 1) s.tick(0.05); }, sec);

/** A student keeping the flask warm for `sec` s: reads the thermometer every 5 s and switches the plate on below `lo` °C and off above `hi`. */
export async function waitWarm(kit, sec, lo = 62, hi = 68) {
  for (let t = 0; t < sec; t += 5) {
    const T = await kit.read('temp'); const on = await kit.eval((s) => s.heater === 'on');
    if (T < lo && !on) await kit.option('heater', 'on'); else if (T > hi && on) await kit.option('heater', 'off');
    await wait(kit, Math.min(5, sec - t));
  }
}
