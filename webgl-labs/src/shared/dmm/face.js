/**
 * dmm/face.js — the multimeter's face as data: seven-segment glyphs for the liquid-crystal display, and where each dial position sits. Used twice, as SVG in the panel
 * and painted on a canvas for the meter on the bench. Pure.
 */
export const CELL = { w: 36, h: 64, t: 7, gap: 6 };
const { w, h, t } = CELL; const m = 4;
const hor = (yc, x1, x2) => [[x1, yc], [x1 + t / 2, yc - t / 2], [x2 - t / 2, yc - t / 2], [x2, yc], [x2 - t / 2, yc + t / 2], [x1 + t / 2, yc + t / 2]];
const ver = (xc, y1, y2) => [[xc, y1], [xc + t / 2, y1 + t / 2], [xc + t / 2, y2 - t / 2], [xc, y2], [xc - t / 2, y2 - t / 2], [xc - t / 2, y1 + t / 2]];
export const SEG = {
  a: hor(m + t / 2, m + 1, w - m - 1), g: hor(h / 2, m + 1, w - m - 1), d: hor(h - m - t / 2, m + 1, w - m - 1),
  f: ver(m + t / 2, m + 1, h / 2 - 1), b: ver(w - m - t / 2, m + 1, h / 2 - 1), e: ver(m + t / 2, h / 2 + 1, h - m - 1), c: ver(w - m - t / 2, h / 2 + 1, h - m - 1),
};
export const GLYPHS = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', O: 'abcdef', L: 'def', ' ': '' };
export const pointsOf = (poly) => poly.map((p) => p.join(',')).join(' ');

/** The characters of a display text laid out in `n` cells, right-aligned; a decimal point belongs to the digit before it. */
export function lcdCells(str, n = 5) {
  const cells = [];
  for (const ch of String(str ?? '')) {
    if (ch === '.') { if (cells.length) cells[cells.length - 1].dot = true; } else cells.push({ ch: GLYPHS[ch] !== undefined ? ch : ' ', dot: false });
  }
  while (cells.length < n) cells.unshift({ ch: ' ', dot: false });
  return cells.slice(-n);
}

/** Where a point at `angle` degrees (from straight up, clockwise) and radius `r` lies about (cx, cy). */
export const polar = (cx, cy, r, angle) => [cx + r * Math.sin((angle * Math.PI) / 180), cy - r * Math.cos((angle * Math.PI) / 180)];
