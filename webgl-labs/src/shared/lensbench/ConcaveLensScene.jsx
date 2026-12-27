/**
 * The concave-lens bench, drawn from the same state the images are traced from: the rail with its scale, the lamp, the convex lens (with its mask), the
 * concave lens on its own upright (or put away on the table in front of the rail), the white card with the picture that really falls on it or the image pin
 * with the real image in the air, the knitting needle between the concave lens and the card, and — if asked for — the paths of the light. The lamp is on
 * the left, the card on the right. One scene unit is 18 cm.
 */
import { Studio } from '../three/Studio.jsx';
import { Rail, Steel, Rays, ScreenUnit, LampUnit, wx, wy, c, RAIL_H } from '../optics/OpticsScene.jsx';
import { NEEDLE } from '../optics/optics.js';
import { LensGlass } from './LensBenchScene.jsx';
import { CONVEXES, CONCAVES, APERTURES } from './concavelens.js';

function ConvexUnit({ useStore }) {
  const id = useStore((s) => s.convexId); const ap = useStore((s) => s.aperture);
  const mark = useStore((s) => s.lensX); const dl = useStore((s) => s.d.lens); const y = useStore((s) => s.lensY);
  const item = CONVEXES[id];
  return <LensGlass item={item} mark={mark} dl={dl} y={y} stop={APERTURES[ap].semi ?? item.ap} />;
}

function ConcaveUnit({ useStore }) {
  const id = useStore((s) => s.concaveId); const on = useStore((s) => s.lens2On === 'in');
  const mark = useStore((s) => s.lens2X); const dl = useStore((s) => s.d.lens2); const y = useStore((s) => s.lens2Y);
  const item = CONCAVES[id];
  return <group position={on ? [0, 0, 0] : [0, -c(RAIL_H), c(10)]}><LensGlass item={item} mark={mark} dl={dl} y={y} stop={item.ap} /></group>;     // put away: on the table in front of the rail
}

function NeedleUnit({ useStore }) {
  const needle = useStore((s) => s.needle); const mark = useStore((s) => s.lens2X); const dl = useStore((s) => s.d.lens2);
  if (!needle) return null;
  const L = c(NEEDLE);
  return <mesh position={[wx(mark + dl) + L / 2, wy(0) - c(2.6), c(1.2)]} rotation-z={Math.PI / 2}><cylinderGeometry args={[c(0.18), c(0.18), L, 10]} /><Steel color="#e2e8f0" /></mesh>;
}

export function ConcaveLensScene({ useStore }) {
  return (
    <>
      <Studio benchRadius={7.5} shadowScale={13} benchColour="#161e33" />
      <Rail />
      <LampUnit useStore={useStore} facing={1} />
      <ConvexUnit useStore={useStore} />
      <ConcaveUnit useStore={useStore} />
      <ScreenUnit useStore={useStore} />
      <NeedleUnit useStore={useStore} />
      <Rays useStore={useStore} />
    </>
  );
}
export default ConcaveLensScene;
