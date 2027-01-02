/** The wall behind the bench. `lift` is how brightly it is lit: 0 leaves a dark room, for work with faint light. */
import { backdrop } from './textures.js';

export function Backdrop({ base, lift = 0.8 }) {
  return <primitive object={backdrop(base, lift)} attach="background" />;
}
