/** The XII-PHY-B02 scene: the optical bench with the pin, the lens, the convex mirror and the second pin — the shared lens-bench scene. */
import { LensBenchScene } from '../../../../../shared/lensbench/LensBenchScene.jsx';
import { useConvexMirror } from '../engine/convexmirror.js';

export function ConvexBench() {
  return <LensBenchScene useStore={useConvexMirror} />;
}

export default ConvexBench;
