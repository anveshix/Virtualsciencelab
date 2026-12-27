/**
 * eyes.mjs — for the probes: read the convex-mirror bench the way a student does, from the pictures alone. The marks come from the lens windows
 * (shared with the mirror bench: ../optics/eyes.mjs seeMark takes the probe name); the pin against the image from the two views of the head.
 */
export { seeMark } from '../optics/eyes.mjs';

/** Where the tip of the pin stands against the tip of the image in each view, in pixels of the view (140 to the cm), sideways and upwards, or null if the image cannot be seen. */
export async function seeTips(kit) {
  return kit.page.evaluate(() => {
    const one = (name) => {
      const svg = document.querySelector(`[data-probe="${name}"]`);
      const pin = svg && svg.querySelector('polygon[data-pin="tip"]'); const im = svg && svg.querySelector('polygon[data-image="tip"]');
      if (!pin || !im) return null;
      const tip = (el) => el.getAttribute('points').split(' ').map((p) => p.split(',').map(Number))[2];
      const a = tip(pin); const b = tip(im);
      return { dx: a[0] - b[0], dy: b[1] - a[1] };            // dx: the pin to the right of the image; dy: the pin above the image (view y runs down)
    };
    return { left: one('pin-left'), right: one('pin-right') };
  });
}

/** How far the pin seems to move against the image when the head changes sides (pixels), or null if the image cannot be seen from one of them. */
export async function tipGap(kit) {
  const t = await seeTips(kit);
  return t.left === null || t.right === null ? null : t.right.dx - t.left.dx;
}
