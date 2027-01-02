/**
 * PermanganateScene — the bench for every KMnO₄ titration: a burette of dark purple on its clamp over a conical
 * flask standing on a hot plate and stirrer, a thermometer in the flask. It draws the store and nothing else: the
 * liquid in the burette is at the true level, the cloud under the tip is the permanganate that has fallen and not been
 * swirled in (its colour is that of the cloud, not of the flask), the flask is the colour its spectrum says, and the
 * thread of the thermometer is where the flask's temperature is.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Studio } from '../three/Studio.jsx';
import { Vessel } from '../three/Vessel.jsx';
import { Burette, BURETTE_H, buretteLevel } from '../three/Burette.jsx';
import { Thermometer } from '../three/Thermometer.jsx';
import { setLiquid } from '../three/LiquidMaterial.jsx';
import { conicalFlaskProfile, heightAtVolume } from '../three/profiles.js';
import { sceneAbsorption } from '../chem/spectra.js';
import { FLASK_PATH_CM, RIM_ML } from './permanganate.js';

const FLASK = conicalFlaskProfile();
const TIP_Y = 1.12;                      // the burette's tip, just above the flask's neck
const PERMANGANATE = [0.12, 0.015, 0.2]; // what 0.02 M looks like in a 1 cm tube: nearly black violet

export function PermanganateScene({ useStore }) {
  const burette = useRef(); const flask = useRef(); const handle = useRef();
  const stream = useRef(); const drop = useRef(); const plume = useRef(); const bar = useRef(); const led = useRef();
  const ring = useRef(); const air = useRef();
  const clear = useMemo(() => sceneAbsorption(PERMANGANATE, 1), []);
  const anim = useMemo(() => ({ last: 0, dropT: -1, streamT: 0, handle: 0, bar: 0 }), []);

  useFrame((state, dtRaw) => {
    const s = useStore.getState();
    const dt = Math.min(dtRaw, 1 / 20);
    const t = state.clock.elapsedTime;
    const reading = s.r0 + s.delivered;

    setLiquid(burette.current, { time: t, absorb: clear, topY: buretteLevel(reading), meniscus: (RIM_ML * BURETTE_H) / 50 });   // the rim stands this far above the level
    const topY = heightAtVolume(FLASK, Math.min(s.world.V, 240));
    setLiquid(flask.current, { time: t, absorb: sceneAbsorption(s.world.colour.linear, FLASK_PATH_CM), minPath: FLASK_PATH_CM / 10, topY });

    const gained = s.delivered - anim.last; anim.last = s.delivered;
    if (gained > 0 && s.stopcock !== 'open') { if (gained < 0.3) anim.dropT = 0; else anim.streamT = 0.7; }
    if (anim.dropT >= 0) { anim.dropT += dt; if (anim.dropT > 0.4) anim.dropT = -1; }
    anim.streamT = Math.max(0, anim.streamT - dt);
    const flowing = s.stopcock === 'open' || anim.streamT > 0;
    anim.handle += ((s.stopcock === 'open' ? Math.PI / 2 : 0) - anim.handle) * (1 - Math.exp(-dt * 12));
    if (handle.current) handle.current.rotation.z = anim.handle;
    if (stream.current) {
      stream.current.visible = flowing;
      const len = Math.max(0.05, TIP_Y - topY);
      stream.current.scale.set(1, len, 1);
      stream.current.position.y = topY + len / 2;
      stream.current.material.opacity = 0.35 + 0.4 * Math.min(1, s.flow / 1.5);
    }
    if (drop.current) {
      const f = anim.dropT >= 0 ? anim.dropT / 0.4 : -1;
      drop.current.visible = f >= 0;
      if (f >= 0) drop.current.position.y = TIP_Y - 0.03 - f * f * (TIP_Y - 0.03 - topY);
    }
    if (plume.current) {
      const u = s.unmixed;
      plume.current.visible = u > 1e-3 && s.world.plume !== null;
      if (plume.current.visible) {
        const r = 0.05 + 0.22 * Math.min(1, Math.cbrt(u / 0.6));
        plume.current.scale.setScalar(r);
        plume.current.position.y = Math.max(0.12, topY - r * 0.8);
        const c = s.world.plume.srgb;
        plume.current.material.color.setRGB(c[0] * 0.55, c[1] * 0.4, c[2] * 0.7);
        plume.current.material.opacity = 0.3 + 0.45 * Math.min(1, u / 0.3);
      }
    }
    if (air.current) {
      air.current.visible = s.bubble > 0.02;
      air.current.scale.setScalar(0.55 + 2.6 * Math.cbrt(s.bubble));
    }
    anim.bar += s.stirrer === 'on' ? dt * 14 : 0;
    if (bar.current) bar.current.rotation.y = anim.bar;
    if (led.current) led.current.material.emissiveIntensity = s.stirrer === 'on' ? 2.2 : 0.05;
    if (ring.current) ring.current.material.emissiveIntensity = s.heater === 'on' ? 1.6 : 0;
  });

  return (
    <group>
      <Studio benchRadius={5} shadowScale={8} />
      {/* The hot plate and stirrer. */}
      <mesh position={[0, -0.06, 0]}><boxGeometry args={[1.2, 0.12, 0.95]} /><meshStandardMaterial color="#d6dae1" roughness={0.45} metalness={0.05} /></mesh>   {/* a white ceramic top: the colour is judged against it */}
      <mesh ref={ring} position={[0, 0.002, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.2, 0.38, 48]} /><meshStandardMaterial color="#3b2a22" emissive="#f97316" emissiveIntensity={0} roughness={0.7} />
      </mesh>
      <mesh ref={bar} position={[0, 0.012, 0]}><boxGeometry args={[0.3, 0.012, 0.05]} /><meshStandardMaterial color="#e2e8f0" roughness={0.4} /></mesh>
      <mesh ref={led} position={[0.5, -0.04, 0.4]}><sphereGeometry args={[0.018, 12, 12]} /><meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.05} /></mesh>
      <Vessel profile={FLASK} liquidRef={flask} probe="flask" position={[0, 0.02, 0]} />
      <mesh ref={plume} position={[0, 0.5, 0]} visible={false}><sphereGeometry args={[1, 18, 14]} /><meshBasicMaterial transparent opacity={0.4} depthWrite={false} /></mesh>
      <Thermometer getC={() => useStore.getState().tempC} min={0} max={110} length={0.95} position={[-0.05, 0.14, 0.04]} rotation-z={-0.15} />
      {/* The stand and clamp. */}
      <mesh position={[-0.7, 1.95, -0.1]}><cylinderGeometry args={[0.014, 0.014, 3.9, 12]} /><meshStandardMaterial color="#94a3b8" roughness={0.3} metalness={0.7} /></mesh>
      <mesh position={[-0.35, 2.4, -0.05]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.011, 0.011, 0.7, 10]} /><meshStandardMaterial color="#94a3b8" roughness={0.3} metalness={0.7} /></mesh>
      <mesh position={[-0.5, 0.01, -0.1]}><boxGeometry args={[0.5, 0.02, 0.4]} /><meshStandardMaterial color="#202a3b" roughness={0.45} metalness={0.5} /></mesh>
      <Burette liquidRef={burette} handleRef={handle} position={[0, TIP_Y, 0]} />
      <mesh ref={air} position={[0, TIP_Y + 0.045, 0]} visible={false}><sphereGeometry args={[0.012, 12, 10]} /><meshStandardMaterial color="#e2e8f0" transparent opacity={0.85} roughness={0.1} /></mesh>
      <mesh ref={stream} position={[0, 0.6, 0]} visible={false}><cylinderGeometry args={[0.009, 0.009, 1, 8]} /><meshStandardMaterial color="#5b1a8a" transparent opacity={0.5} roughness={0.1} /></mesh>
      <mesh ref={drop} position={[0, TIP_Y - 0.05, 0]} visible={false}><sphereGeometry args={[0.024, 12, 10]} /><meshStandardMaterial color="#4c1d95" transparent opacity={0.9} roughness={0.1} /></mesh>
    </group>
  );
}

export default PermanganateScene;
