/**
 * textures.js — every surface texture the benches use, painted on a canvas at run time. Nothing is fetched (a school
 * network need not allow a texture CDN) and nothing is random between runs: the noise is seeded, so two screenshots of
 * the same bench are the same picture.
 */
import { CanvasTexture, ClampToEdgeWrapping, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three';

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Value noise that wraps: `sample(u, v)` for u, v in [0, 1), with `nx` × `ny` cells across the tile. */
function noise(nx, ny, seed) {
  const rnd = seeded(seed);
  const g = Float32Array.from({ length: nx * ny }, rnd);
  const ease = (t) => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = u * nx; const y = v * ny;
    const x0 = Math.floor(x); const y0 = Math.floor(y);
    const fx = ease(x - x0); const fy = ease(y - y0);
    const at = (i, j) => g[(((j % ny) + ny) % ny) * nx + (((i % nx) + nx) % nx)];
    const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
    const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
    return top + (bottom - top) * fy;
  };
}

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Paint `f(u, v) → [r, g, b]` (0..1) into a repeating texture. `colour` marks it as a colour map rather than data. */
function paint(size, f, { colour = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const g = canvas.getContext('2d');
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const [r, gr, b] = f(x / size, y / size, x, y);
      const i = (y * size + x) * 4;
      img.data[i] = 255 * clamp01(r); img.data[i + 1] = 255 * clamp01(gr); img.data[i + 2] = 255 * clamp01(b); img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new CanvasTexture(canvas);
  tex.wrapS = RepeatWrapping; tex.wrapT = RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
  return tex;
}

const once = (make) => { let v; return () => { v ??= make(); return v; }; };
const grey = (v) => [v, v, v];

/** The bench top: a speckled resin, its colour, how rough it is point by point, and its fine relief. */
export const resin = once(() => {
  const SIZE = 512;
  const broad = noise(8, 8, 11); const fine = noise(64, 64, 12);
  const rnd = seeded(13);
  const fleck = Float32Array.from({ length: SIZE * SIZE }, () => { const r = rnd(); return r > 0.988 ? 0.1 : r < 0.016 ? -0.13 : 0; });
  const height = (u, v) => 0.6 * broad(u, v) + 0.4 * fine(u, v);
  const map = paint(SIZE, (u, v, x, y) => grey(0.88 + 0.08 * (broad(u, v) - 0.5) + 0.06 * (fine(u, v) - 0.5) + fleck[y * SIZE + x]), { colour: true });
  const roughness = paint(256, (u, v) => grey(0.72 + 0.28 * fine(u, v)));
  const normal = paint(256, (u, v) => {
    const d = 1 / 256;
    const dx = (height(u + d, v) - height(u - d, v)) * 2.2; const dy = (height(u, v + d) - height(u, v - d)) * 2.2;
    const len = Math.hypot(dx, dy, 1);
    return [0.5 - (0.5 * dx) / len, 0.5 + (0.5 * dy) / len, 0.5 + 0.5 / len];
  });
  return { map, roughness, normal };
});

/** Wood: grain running along u, as a grey map that the part's own colour shows through. */
export const grain = once(() => {
  const SIZE = 512;
  const warp = noise(3, 8, 21); const pore = noise(128, 512, 22); const tone = noise(3, 5, 23);
  return paint(SIZE, (u, v) => {
    const ring = Math.abs(Math.sin(Math.PI * (v * 22 + warp(u, v) * 2.2)));
    return grey(0.74 + 0.22 * ring ** 0.45 + 0.08 * (tone(u, v) - 0.5) - (pore(u, v) > 0.72 ? 0.08 : 0));
  }, { colour: true });
});

/** Brushed metal: fine streaks along u in the roughness, so a highlight draws out the way it does on a turned rod. */
export const brushed = once(() => {
  const streak = noise(6, 256, 31);
  return paint(256, (u, v) => grey(0.7 + 0.3 * streak(u, v)));
});

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const walls = new Map();

/** The room behind the bench: a soft pool of light on a wall, fading to `base` at the edges where the panels sit. */
export function backdrop(base, lift) {
  const key = `${base}/${lift}`;
  if (!walls.has(key)) {
    const edge = hex(base); const centre = mix(edge, hex('#46587a'), lift);
    const dither = seeded(41);
    const tex = paint(256, (u, v) => {
      const d = Math.hypot((u - 0.5) * 1.5, v - 0.46) / 0.62;
      const t = clamp01(1 - d); const k = t * t * (3 - 2 * t);
      return mix(edge, centre, k).map((c) => c + (dither() - 0.5) / 160);   // without it an 8-bit gradient shows rings
    }, { colour: true });
    tex.wrapS = ClampToEdgeWrapping; tex.wrapT = ClampToEdgeWrapping;          // it is a picture, not a tile
    walls.set(key, tex);
  }
  return walls.get(key);
}

/** A soft round halo, for a lamp, a flame or a lit indicator. */
export const halo = once(() => {
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 128;
  const g = canvas.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(255,255,255,0.55)');
  r.addColorStop(0.45, 'rgba(255,255,255,0.14)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
});
