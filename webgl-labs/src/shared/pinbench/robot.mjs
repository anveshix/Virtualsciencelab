/** A careful student's run on a pin bench, shared by the labs' tests and probes. */
export const sweep = (from, to, step) => { const a = []; for (let x = from; x <= to + 1e-9; x += step) a.push(+x.toFixed(2)); return a; };

/** Draw the outline, measure A a few times (prism), then one trial per angle. */
export function prismRun(get, { angles = sweep(35, 75, 5), gap = 8, aReads = 3, source, prism, eye = 'centre' } = {}) {
  get().newSheet(); if (prism) get().setPrism(prism); if (source) get().setSource(source); get().setGap(gap); get().setEye(eye); get().setLc(0.5);
  get().outlineIt();
  get().setMeasure('A'); for (let k = 0; k < aReads; k += 1) { get().readIt(); get().record(); }
  for (const i of angles) {
    get().setIncidence(i); get().pinIncident(); get().pinEmergent(); get().joinUp();
    get().setMeasure('i'); get().readIt(); get().setMeasure('e'); get().readIt(); get().setMeasure('delta'); get().readIt(); get().record();
  }
  return get().analysis;
}
export function slabRun(get, { angles = sweep(20, 70, 10), gap = 8, glass, thick, eye = 'centre', along = false, par = false } = {}) {
  get().newSheet(); if (glass) get().setGlass(glass); if (thick) get().setThick(thick); get().setGap(gap); get().setEye(eye); get().setLc(0.5); get().setLcRule(0.2);
  get().outlineIt();
  for (const i of angles) {
    get().setIncidence(i); get().pinIncident(); get().pinEmergent(); get().joinUp();
    get().setMeasure('i'); get().readIt(); get().setMeasure('r'); get().readIt(); if (par) { get().setMeasure('par'); get().readIt(); }
    get().setMeasure(along ? 'along' : 'shift'); get().readIt(); get().record();
  }
  return get().analysis;
}
