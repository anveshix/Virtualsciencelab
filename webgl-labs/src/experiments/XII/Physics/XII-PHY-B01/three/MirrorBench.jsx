/** The XII-PHY-B01 scene: the optical bench — the shared optics scene. */
import { OpticsScene } from '../../../../../shared/optics/OpticsScene.jsx';
import { useConcaveMirror } from '../engine/concavemirror.js';

export function MirrorBench() {
  return <OpticsScene useStore={useConcaveMirror} />;
}

export default MirrorBench;
