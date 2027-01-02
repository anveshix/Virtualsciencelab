/** A careful student at the screen: darken the room, put each cursor on the middle of the dark fringe beside the central band, read both. Self-contained for the probe. */
export function mark(s, a) {
  const how = (Array.isArray(a) ? a[0] : a) ?? 'minima';
  const { profile: B } = s.sees(); const n = B.length; let top = 0; for (let i = 0; i < n; i += 1) if (B[i] > B[top]) top = i;
  const find = (dir) => {
    for (let i = top + dir; i > 1 && i < n - 2; i += dir) {
      if (how === 'edge') { if (B[i] < 0.62) return i; continue; }
      if (B[i] < B[i - 1] && B[i] <= B[i + 1] && B[i] < B[top] * 0.5) {
        let j = i; while (j + dir > 0 && j + dir < n && Math.abs(B[j + dir] - B[i]) < 0.012) j += dir;     // the middle of a flat dark floor
        return Math.round((i + j) / 2);
      }
    }
    return top + dir * 5;
  };
  const l = find(-1); const r = find(1);
  s.setCurL(Math.round(((l + 0.5) / n) * 1000)); s.setCurR(Math.round(((r + 0.5) / n) * 1000));
  s.setWhich('L'); s.readIt(); s.setWhich('R'); s.readIt();
}

/** One reading on a given slit and distance. */
export function take(get, { slit, dist, source = 'red', room = 'dark', ruler = 0.2, how = 'minima', eye = 'centre' }) {
  const s = get(); s.setSource(source); s.setSlit(slit); s.setDist(dist); s.setRoom(room); s.setRuler(ruler); s.setEye(eye);
  mark(get(), how); return get().record();
}
export const GRID = [['a005', 1.5], ['a010', 1.5], ['a020', 1.5], ['a040', 3], ['a010', 3], ['a005', 3]];
export function careful(get, opts = {}) {
  get().reset(); get().clearNotebook();
  for (const [slit, dist] of opts.grid ?? GRID) take(get, { slit, dist, ...opts });
  return get().analysis;
}
