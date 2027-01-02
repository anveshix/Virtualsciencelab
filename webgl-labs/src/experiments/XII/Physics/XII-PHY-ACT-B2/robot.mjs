/** A careful student's method for one part: both ways round on the diode range, then the verdict and the material from the two readings. Pure: works on the numbers read. */
export const conducts = (r) => r && !r.overload && parseFloat(r.text) < 2.95;
export function verdict(f, b) {
  if (!conducts(f) && !conducts(b)) return 'open';
  if (conducts(f) && conducts(b) && Math.abs(parseFloat(f.text) - parseFloat(b.text)) < 0.05 && parseFloat(f.text) < 0.05) return 'short';
  return 'good';
}
export const junction = (f) => { const v = parseFloat(f.text); return v < 0.4 ? 'germanium' : v < 1.2 ? 'silicon' : 'led'; };
