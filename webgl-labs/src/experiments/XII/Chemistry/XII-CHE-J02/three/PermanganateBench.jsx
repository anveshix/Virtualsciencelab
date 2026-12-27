/** The XII-CHE-J02 scene: the shared permanganate bench, on this lab's store. */
import { PermanganateScene } from '../../../../../shared/permanganate/PermanganateScene.jsx';
import { useKmno4Mohr } from '../engine/kmno4Mohr.js';

export function PermanganateBench() {
  return <PermanganateScene useStore={useKmno4Mohr} />;
}

export default PermanganateBench;
