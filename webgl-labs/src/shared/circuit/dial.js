/**
 * dial.js — the face of a moving-coil meter, drawn once as marks (pure data) and used twice: painted on a canvas for the meter on the bench, and drawn as
 * SVG for the lens in the panel. One scale per range, the outermost for range 0; every mark carries the division it stands for.
 */
import { SWEEP, lcOfRange, markLabel } from './meters.js';

export const FACE = { w: 512, h: 320, px: 256, py: 296 };            // the canvas, and where the needle's pivot stands in it
const RINGS = [226, 178, 130];                                      // the radius of the scale of range 0, 1 and 2, in canvas pixels

/** The marks of one range's scale on the face, in canvas pixels. A centre-zero scale is labelled from its middle outward. */
export function scaleMarks(range, ring, unit, sparse = false) {
  const marks = [];
  for (let d = 0; d <= range.div; d += 1) {
    const a = ((d / range.div - 0.5) * SWEEP * Math.PI) / 180;
    const label = markLabel(range, d, sparse); const dev = range.centre ? d - range.div / 2 : d;
    const long = label !== null; const mid = dev % 5 === 0;
    const len = long ? 26 : mid ? 18 : 11;
    const x = (r) => FACE.px + r * Math.sin(a); const y = (r) => FACE.py - r * Math.cos(a);
    marks.push({ d, long, x1: x(ring - len), y1: y(ring - len), x2: x(ring), y2: y(ring), lx: x(ring - 44), ly: y(ring - 44), label, a });
  }
  return { marks, unit, ring, range };
}

/** Both scales of a meter, from its definition. */
export const scalesOf = (def, unit) => def.ranges.map((r, k) => scaleMarks(r, RINGS[k] ?? RINGS.at(-1), unit, k >= 2));

/** Paint the face on a 2D canvas context. */
export function paintFace(g, def, unit, title) {
  g.fillStyle = '#efe9d6'; g.fillRect(0, 0, FACE.w, FACE.h);
  g.strokeStyle = '#1a1a1a'; g.fillStyle = '#1a1a1a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  scalesOf(def, unit).forEach((sc, k) => {
    g.lineWidth = 2.2;
    g.beginPath(); g.arc(FACE.px, FACE.py, sc.ring, ((-SWEEP / 2 - 90) * Math.PI) / 180, ((SWEEP / 2 - 90) * Math.PI) / 180); g.stroke();
    for (const m of sc.marks) {
      g.lineWidth = m.long ? 3 : 1.6; g.beginPath(); g.moveTo(m.x1, m.y1); g.lineTo(m.x2, m.y2); g.stroke();
      if (m.label) { g.font = `bold ${[22, 19, 16][k] ?? 16}px system-ui, sans-serif`; g.fillText(m.label, m.lx, m.ly); }
    }
    const many = def.ranges.length > 2;                                  // with three, the names of the ranges are stacked down the side
    g.font = 'bold 15px system-ui, sans-serif'; g.fillText(sc.range.centre ? `${sc.range.fs}–0–${sc.range.fs}` : `0–${+(sc.range.fs * (sc.range.k ?? 1)).toPrecision(6)} ${unit}`, FACE.px + (many || k === 0 ? 150 : 110), FACE.py - (many ? 44 - 18 * k : k === 0 ? 40 : 30));
  });
  g.font = `bold ${def.ranges.length > 2 ? 40 : 54}px system-ui, sans-serif`; g.fillText(unit, FACE.px, FACE.py - (def.ranges.length > 2 ? 62 : 118));
  g.font = '15px system-ui, sans-serif'; g.fillText(title, FACE.px, FACE.h - 14);
}
