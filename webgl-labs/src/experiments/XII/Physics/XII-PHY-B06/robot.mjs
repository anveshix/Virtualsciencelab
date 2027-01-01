/** A careful student at the travelling microscope, using only what the picture shows: the blur of the layer being focused on. */
/**
 * Coarse to fine down to the flat top of the focus, then find its two edges and settle at the middle, coming down on it. Self-contained, so a probe can send it to the page:
 * `s` is the store state (its actions read the live store), `a` the layer, or [layer].
 */
export function focus(s, a) {
  const layer = Array.isArray(a) ? a[0] : a; const blur = () => s.sees().v[layer].blur; const delta = () => s.sees().v[layer].delta; const c = () => s.sees().c;
  const go = (step, more) => { s.setStep(step); for (let k = 0; k < 400 && more(); k += 1) s.move(-Math.sign(delta())); };
  s.setTarget(layer);
  go(1, () => blur() > 2.5 && Math.abs(delta()) > 0.6); go(0.1, () => blur() > 2.5 && Math.abs(delta()) > 0.06); go(0.01, () => blur() > 0.8 && Math.abs(delta()) > 0.006);
  s.setStep(0.001);
  for (let k = 0; k < 400 && blur() > 1.0; k += 1) s.move(-Math.sign(delta()));
  let lo = c(); for (let k = 0; k < 60 && blur() <= 1.0; k += 1) { lo = c(); s.move(-1); }
  for (let k = 0; k < 160 && c() < lo + 0.0005; k += 1) s.move(1);
  let hi = c(); for (let k = 0; k < 60 && blur() <= 1.0; k += 1) { hi = c(); s.move(1); }
  const mid = (lo + hi) / 2;
  for (let k = 0; k < 200 && c() < mid - 0.003; k += 1) s.move(1);
  for (let k = 0; k < 200 && c() > mid + 0.0004; k += 1) s.move(-1);
  return c();
}

/** The three crosses, the three layers, and a record at each point. Readings at each layer are taken at all three points before the next layer is set up. */
export function careful(get, { slab, micro, powder = 'light', points = [1, 2, 3], passes = 1, eye = 'centre' } = {}) {
  get().reset(); get().clearNotebook(); get().setEye(eye);
  if (slab) get().setSlab(slab); if (micro) get().setMicro(micro); get().setPowder(powder);
  get().setStep(1); while (get().c < 6) get().move(1);
  for (let pass = 0; pass < passes; pass += 1) {
    get().setStep(1); get().move(1); get().lift();
    for (const p of points) { get().setPoint(p); focus(get(), 'a'); get().readIt(); }
    get().setStep(1); get().move(1); get().place();
    for (const p of points) { get().setPoint(p); focus(get(), 'b'); get().readIt(); }
    get().setStep(1); get().move(1); get().dust();
    for (const p of points) { get().setPoint(p); focus(get(), 'c'); get().readIt(); }
    for (const p of points) { get().setPoint(p); get().record(); }
  }
  return get().analysis;
}
