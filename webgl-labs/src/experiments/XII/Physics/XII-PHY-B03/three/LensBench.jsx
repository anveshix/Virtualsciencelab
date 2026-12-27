/** The XII-PHY-B03 scene: the optical bench with a lens — the shared lens-bench scene. */
import { ConvexLensScene } from '../../../../../shared/lensbench/ConvexLensScene.jsx';
import { useConvexLens } from '../engine/convexlens.js';

export function LensBench() {
  return <ConvexLensScene useStore={useConvexLens} />;
}

export default LensBench;
