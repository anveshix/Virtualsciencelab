/**
 * dial.js — the face of a moving-coil meter, drawn once as marks (pure data) and used twice: painted on a canvas for the meter on the bench, and drawn as
 * SVG for the lens in the panel. One scale per range, the outermost for range 0; every mark carries the division it stands for.
 */
import { SWEEP } from './meters.js';

export const FACE = { w: 512, h: 320, px: 256, py: 296 };            // the canvas, and where the needle's pivot stands in it
const RINGS = [226, 178];                                           // the radius of the scale of range 0 and of range 1, in canvas pixels

/** How many decimals a label of this scale needs. */
const places = (lc, every) => { const step = lc * every; return step >= 1 ? 0 : step >= 0.1 ? 1 : 2; };

/** The marks of one range's scale on the face, in canvas pixels. */
export function scaleMarks(range, ring, unit) {
  const marks = []; const every = range.div <= 30 ? 10 : 10; const lc = range.fs / range.div;
  const dp = places(lc, every);
  for (let d = 0; d <= range.div; d += 1) {
    const a = ((d / range.div - 0.5) * SWEEP * Math.PI) / 180;
    const long = d % every === 0; const mid = d % (every / 2) === 0;
    const len = long ? 26 : mid ? 18 : 11;
    const x = (r) => FACE.px + r * Math.sin(a); const y = (r) => FACE.py - r * Math.cos(a);
    marks.push({ d, long, x1: x(ring - len), y1: y(ring - len), x2: x(ring), y2: y(ring), lx: x(ring - 44), ly: y(ring - 44), label: long ? (d * lc).toFixed(dp) : null, a });
  }
  return { marks, unit, ring, range };
}

/** Both scales of a meter, from its definition. */
export const scalesOf = (def, unit) => def.ranges.map((r, k) => scaleMarks(r, RINGS[k] ?? RINGS[1], unit));

/** Paint the face on a 2D canvas context. */
export function paintFace(g, def, unit, title) {
  g.fillStyle = '#efe9d6'; g.fillRect(0, 0, FACE.w, FACE.h);
  g.strokeStyle = '#1a1a1a'; g.fillStyle = '#1a1a1a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  scalesOf(def, unit).forEach((sc, k) => {
    g.lineWidth = 2.2;
    g.beginPath(); g.arc(FACE.px, FACE.py, sc.ring, ((-SWEEP / 2 - 90) * Math.PI) / 180, ((SWEEP / 2 - 90) * Math.PI) / 180); g.stroke();
    for (const m of sc.marks) {
      g.lineWidth = m.long ? 3 : 1.6; g.beginPath(); g.moveTo(m.x1, m.y1); g.lineTo(m.x2, m.y2); g.stroke();
      if (m.label) { g.font = `bold ${k === 0 ? 22 : 19}px system-ui, sans-serif`; g.fillText(m.label, m.lx, m.ly); }
    }
    g.font = 'bold 15px system-ui, sans-serif'; g.fillText(`0–${sc.range.fs} ${unit}`, FACE.px + (k === 0 ? 150 : 110), FACE.py - (k === 0 ? 40 : 30));
  });
  g.font = 'bold 54px system-ui, sans-serif'; g.fillText(unit, FACE.px, FACE.py - 118);
  g.font = '15px system-ui, sans-serif'; g.fillText(title, FACE.px, FACE.h - 14);
}
