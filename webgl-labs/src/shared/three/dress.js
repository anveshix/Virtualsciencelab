/**
 * dress.js — what a part should be given, from what it already is. Pure: it reads numbers off a mesh and answers; Realism
 * does the painting. A scene therefore gets wood grain, a brushed highlight or a halo without asking for it.
 */
import { SRGBColorSpace } from 'three';

const hsl = { h: 0, s: 0, l: 0 };

/** 'wood' | 'top' | 'metal' | null */
export function surfaceOf(mesh) {
  const m = mesh.material; const { type, parameters: a = {} } = mesh.geometry;
  if (!m?.isMeshStandardMaterial || m.map || m.roughnessMap || m.transparent || m.transmission > 0) return null;
  if (type === 'BoxGeometry' && m.metalness <= 0.3) {
    m.color.getHSL(hsl, SRGBColorSpace);
    const brown = hsl.h > 0.035 && hsl.h < 0.125 && hsl.s > 0.25 && hsl.l > 0.1 && hsl.l < 0.55;
    if (brown && Math.max(a.width, a.height, a.depth) >= 0.25) return 'wood';
    if (a.width >= 1.5 && a.depth >= 0.9 && a.height <= 0.12) return 'top';
    return null;
  }
  return m.metalness >= 0.6 && m.roughness >= 0.18 && m.roughness <= 0.6 ? 'metal' : null;
}

/** How the grain lies on a wooden box: along its longest side of the face that is looked at. `turn` stands it upright. */
export function grainLay({ width, height, depth }) {
  const upright = height > depth && height > width;
  const along = upright ? height : width;
  const across = upright ? width : Math.max(height, depth);
  return { turn: upright, along: Math.max(1, Math.round(along / 0.9)), across: Math.max(1, Math.round(across / 0.45)) };
}

/** Only something small and self-lit gets a halo: a lamp, a flame, an indicator — never a mirror or a glowing wire. */
export function haloRadius(mesh, worldScale) {
  const m = mesh.material;
  if (!m?.emissive || m.emissive.r + m.emissive.g + m.emissive.b === 0) return 0;
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  const r = mesh.geometry.boundingSphere.radius * worldScale;
  if (mesh.userData.glow) return Math.min(0.5, r * 5);
  return r <= 0.12 ? Math.min(0.4, r * 6) : 0;
}

/** How strongly the halo shows for the light the part is giving out now. */
export function haloStrength(material) {
  const { r, g, b } = material.emissive;
  const out = Math.max(r, g, b) * (material.emissiveIntensity ?? 1) * (material.visible === false ? 0 : 1);
  return Math.min(0.85, Math.max(0, (out - 0.12) * 1.5));
}
