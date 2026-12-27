/** The XII-PHY-B04 scene: the optical bench with a convex and a concave lens — the shared concave-lens scene. */
import { ConcaveLensScene } from '../../../../../shared/lensbench/ConcaveLensScene.jsx';
import { useConcaveLens } from '../engine/concavelens.js';

export function ConcaveBench() {
  return <ConcaveLensScene useStore={useConcaveLens} />;
}

export default ConcaveBench;
