/** The XII-PHY-B08 scene: the concave mirror in its dish under the needle stand — the shared needle-stand scene. */
import { StandScene } from '../../../../../shared/needlestand/StandScene.jsx';
import { useMirrorStand } from '../engine/mirrorstand.js';

export function StandBench() {
  return <StandScene useStore={useMirrorStand} />;
}

export default StandBench;
