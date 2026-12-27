/** The XI-PHY-A05 scene: the balance in its case — the shared beam scene. */
import { BeamScene } from '../../../../../shared/beam/BeamScene.jsx';
import { useBeamBalance } from '../engine/beambalance.js';

export function BeamBench() {
  return <BeamScene useStore={useBeamBalance} />;
}

export default BeamBench;
