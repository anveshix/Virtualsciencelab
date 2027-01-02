/**
 * Glass and liquids that sit INSIDE something else that sits inside a transmissive tube.
 *
 * Three builds the outer tube's refraction from its OPAQUE list alone, so a part in there that is `transparent`
 * or has `transmission` is missing from that picture and is then hidden behind the tube — and an ordinary opaque
 * liquid writes depth and hides everything in it. These parts therefore stay on the opaque list
 * (`transparent: false`) but alpha-blend, write no depth, and are drawn in a fixed order, so a liquid tints
 * what is in it instead of erasing it.
 */
import { CustomBlending, OneMinusSrcAlphaFactor, SrcAlphaFactor } from 'three';

export const SEE_THROUGH = Object.freeze({
  transparent: false, depthWrite: false, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor,
});

/** `renderOrder` for see-through parts: after everything solid (0), innermost first. */
export const ORDER = Object.freeze({ charge: 1, bubbles: 2, glass: 3, bath: 4 });

/** The wall of a thermometer, capillary or fusion tube standing in a bath: seen by its sheen. */
export const INNER_GLASS = Object.freeze({
  ...SEE_THROUGH, color: '#dcebf7', roughness: 0.06, metalness: 0, clearcoat: 1, envMapIntensity: 1.6, opacity: 0.24,
});
