/**
 * A burette on its clamp: graduated glass, the liquid column in it, a stopcock
 * and a tip. The group's origin is the TIP, so putting the origin just above a
 * flask's neck aims the burette into it.
 *
 *   <Burette liquidRef={ref} handleRef={h} position={[0, 1.1, 0]} />
 *   setLiquid(ref.current, { topY: buretteLevel(readingMl), absorb, time })
 *
 * The scale runs 0 at the top to 50 at the bottom, as a burette's does, so the
 * liquid's surface sits at the mark equal to the reading.
 */
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Vessel } from './Vessel.jsx';
import { buretteProfile } from './profiles.js';

export const BURETTE_R = 0.05;
export const BURETTE_H = 2.6;
export const BURETTE_BASE = 0.2;          // glass starts this far above the tip
const PROFILE = buretteProfile({ r: BURETTE_R, h: BURETTE_H });

/** Height of the liquid surface inside the profile, for a reading in mL (0 top … 50 bottom). */
export const buretteLevel = (readingMl) => BURETTE_H * (1 - Math.min(50, Math.max(0, readingMl)) / 50);

/* The scale as printed on the glass: a line every 0.1 mL and a number every mL, 0 at the top. */
const PAD = 0.04;                                    // room above 0 and below 50 for the end numbers
const SPAN = BURETTE_H + 2 * PAD;
const SCALE_R = BURETTE_R + 0.0135;                  // just outside the glass wall
const ARC = Math.PI * 1.2;
const PX = 1520;                                     // canvas pixels per scene unit: the strip stays under 4096 px tall

/** Dark ink with a pale edge, so the scale reads against a clear solution and against permanganate alike. */
function paintScale() {
  const c = document.createElement('canvas');
  c.width = Math.round(ARC * SCALE_R * PX); c.height = Math.round(SPAN * PX);
  const g = c.getContext('2d'); const w = c.width;
  const y = (mL) => (PAD + (BURETTE_H * mL) / 50) * PX;
  const ink = '#0b1220'; const edge = 'rgba(255,255,255,0.9)';
  g.lineCap = 'round';
  for (let k = 0; k <= 500; k += 1) {
    const end = w * (k % 10 === 0 ? 0.55 : k % 5 === 0 ? 0.47 : 0.39);
    for (const [colour, width] of [[edge, k % 10 === 0 ? 9 : 6], [ink, k % 10 === 0 ? 5 : 2.5]]) {
      g.strokeStyle = colour; g.lineWidth = width;
      g.beginPath(); g.moveTo(w * 0.24, y(k / 10)); g.lineTo(end, y(k / 10)); g.stroke();
    }
  }
  g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (let mL = 0; mL <= 50; mL += 1) {
    g.font = `bold ${mL % 5 === 0 ? 62 : 46}px sans-serif`;
    g.strokeStyle = edge; g.lineWidth = 10; g.strokeText(String(mL), w * 0.58, y(mL));
    g.fillStyle = ink; g.fillText(String(mL), w * 0.58, y(mL));
  }
  return c;
}

export function Burette({ liquidRef, handleRef, ...group }) {
  const scale = useMemo(() => {
    const t = new THREE.CanvasTexture(paintScale());
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }, []);
  useEffect(() => () => scale.dispose(), [scale]);

  return (
    <group {...group}>
      <group position={[0, BURETTE_BASE, 0]}><Vessel profile={PROFILE} liquidRef={liquidRef} rim={false} /></group>

      {/* Graduations, printed round the front of the tube. */}
      <mesh position={[0, BURETTE_BASE - PAD + SPAN / 2, 0]} renderOrder={3}>
        <cylinderGeometry args={[SCALE_R, SCALE_R, SPAN, 48, 1, true, -ARC / 2, ARC]} />
        <meshBasicMaterial map={scale} transparent depthWrite={false} toneMapped={false} />
      </mesh>

      {/* Stopcock: a barrel through the tube, and a handle that turns with it. */}
      <mesh position={[0, 0.1, 0]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.03, 0.03, 0.16, 16]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.35} metalness={0.2} />
      </mesh>
      <group ref={handleRef} position={[0.09, 0.1, 0]}>
        <mesh position={[0.05, 0, 0]}>
          <boxGeometry args={[0.12, 0.022, 0.05]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.5} />
        </mesh>
      </group>

      {/* The jet, tapering to the tip. */}
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.012, 0.03, 0.08, 14]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.2} transparent opacity={0.55} />
      </mesh>
    </group>
  );
}

export default Burette;
