/**
 * The convex-lens bench, drawn from the same state the image is traced from: the rail with its scale, the lamp (its lit gauze towards the lens) or the distant
 * window, the lens in its ring with the card mask against it, the white card with the picture that really falls on it or the image pin with the real image
 * floating in the air, the knitting needle for the index correction, and — if asked for — the paths of the light. The lamp is on the left, the screen on the
 * right; each upright stands at its mark, the light at the mark plus that upright's index error. One scene unit is 18 cm.
 */
import { Studio } from '../three/Studio.jsx';
import { Rail, Steel, Rays, ScreenUnit, LampUnit, WindowFar, wx, wy, c } from '../optics/OpticsScene.jsx';
import { NEEDLE } from '../optics/optics.js';
import { LensGlass } from './LensBenchScene.jsx';
import { LENSES, APERTURES } from './lenselement.js';

function LensUnit({ useStore }) {
  const id = useStore((s) => s.lensId); const ap = useStore((s) => s.aperture);
  const mark = useStore((s) => s.lensX); const dl = useStore((s) => s.d.lens); const y = useStore((s) => s.lensY);
  const item = LENSES[id];
  return <LensGlass item={item} mark={mark} dl={dl} y={y} stop={APERTURES[ap].semi ?? item.ap} />;
}

/** The needle lies along the bench, from the lens to the lamp's gauze (u) or to the card (v), a little below the axis. */
function NeedleUnit({ useStore }) {
  const needle = useStore((s) => s.needle); const mark = useStore((s) => s.lensX); const dl = useStore((s) => s.d.lens);
  if (!needle) return null;
  const L = c(NEEDLE); const sgn = needle === 'u' ? -1 : 1;
  return <mesh position={[wx(mark + dl) + (sgn * L) / 2, wy(0) - c(2.6), c(1.2)]} rotation-z={Math.PI / 2}><cylinderGeometry args={[c(0.18), c(0.18), L, 10]} /><Steel color="#e2e8f0" /></mesh>;
}

export function ConvexLensScene({ useStore }) {
  return (
    <>
      <Studio benchRadius={7.5} shadowScale={13} benchColour="#161e33" />
      <Rail />
      <LampUnit useStore={useStore} facing={1} />
      <WindowFar useStore={useStore} at={2} facing={1} turn={-0.6} />
      <LensUnit useStore={useStore} />
      <ScreenUnit useStore={useStore} />
      <NeedleUnit useStore={useStore} />
      <Rays useStore={useStore} />
    </>
  );
}
export default ConvexLensScene;
