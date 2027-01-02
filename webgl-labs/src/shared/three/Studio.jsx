/**
 * Studio — the room the bench stands in. Lights, a reflective environment for
 * the glass to catch, a soft contact shadow, and the bench itself.
 *
 * Nothing is fetched: an HDR from a CDN is a dependency a school laptop on a
 * filtered network does not need, so the environment is built from light panels
 * in the scene. Under ?probe=1 the shadows are dropped — they cost a great deal
 * on a software rasteriser and no check depends on them.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { Environment, Lightformer, ContactShadows } from '@react-three/drei';
import { resin } from './textures.js';
import { isProbe } from '../probe.js';
import { quality } from '../quality.js';

const watchQuality = (cb) => quality.subscribe(cb);

export function Studio({ benchRadius = 3, shadowScale = 4, key = 3.0 }) {
  const probing = isProbe();
  const lite = useSyncExternalStore(watchQuality, () => quality.state) === 'lite';
  const top = useMemo(() => {
    const t = resin();
    const tile = (tex) => { const c = tex.clone(); c.repeat.set(benchRadius * 4.2, benchRadius * 3); c.needsUpdate = true; return c; };
    return { map: tile(t.map), roughness: tile(t.roughness), normal: tile(t.normal) };
  }, [benchRadius]);
  return (
    <>
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={key} position={[0, 4.5, 3]} scale={[8, 8, 1]} />
        <Lightformer form="rect" intensity={1.3} position={[-4, 2.4, 1]} scale={[4, 6, 1]} rotation-y={Math.PI / 2.3} />
        <Lightformer form="rect" intensity={0.9} position={[4, 2.0, -1]} scale={[4, 6, 1]} rotation-y={-Math.PI / 2.3} />
        {/* A window: the tall, thin highlight that tells the eye a surface is glass or polished metal. */}
        <Lightformer form="rect" intensity={2.4} position={[-2.6, 2.2, 3.2]} scale={[0.5, 3.4, 1]} rotation-y={Math.PI / 5} />
      </Environment>
      {/* Sky above, warm floor below: the undersides of things fall into shade, as they do in a room. */}
      <hemisphereLight args={['#dfe9ff', '#3a2d22', 0.7]} />
      <directionalLight position={[3, 5, 4]} intensity={1.35} color="#fff3e2" castShadow={!probing} shadow-mapSize={1024} />
      {probing || lite ? null : (                                   /* it renders the whole scene once more each frame */
        <ContactShadows userData={{ scenery: true }} position={[0, 0.002, 0]} opacity={0.55} scale={shadowScale} blur={2.2} far={1.6} resolution={512} />
      )}
      <mesh rotation-x={-Math.PI / 2} receiveShadow userData={{ scenery: true }}>
        {/* A bench, not a disc: its straight back edge reads as a table against a wall. */}
        <planeGeometry args={[benchRadius * 2.8, benchRadius * 2]} />
        <meshStandardMaterial
          color="#434a58" map={top.map} roughnessMap={top.roughness} normalMap={top.normal} normalScale={[0.25, 0.25]}
          roughness={0.68} metalness={0.06}
        />
      </mesh>
    </>
  );
}

export default Studio;
