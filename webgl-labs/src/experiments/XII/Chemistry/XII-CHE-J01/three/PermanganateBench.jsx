/** The XII-CHE-J01 scene: the shared permanganate bench, on this lab's store. */
import { PermanganateScene } from '../../../../../shared/permanganate/PermanganateScene.jsx';
import { useKmno4Oxalic } from '../engine/kmno4Oxalic.js';

export function PermanganateBench() {
  return <PermanganateScene useStore={useKmno4Oxalic} />;
}

export default PermanganateBench;
