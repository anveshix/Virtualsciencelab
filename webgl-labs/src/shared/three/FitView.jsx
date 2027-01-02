/**
 * FitView — keeps the apparatus out from under the panels, and large. It measures what the scene actually built, then steps
 * back (or, for a small bench, forward) and slides the view only as far as needed. The camera's position is untouched, so
 * orbiting and zooming work as composed. Once the student has taken hold of the camera it is left alone.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { fitView, freeRegion } from './fit.js';
import { isProbe } from '../probe.js';
import { viewState, watchView } from '../view.js';

const FLAT = new Set(['PlaneGeometry', 'BoxGeometry']);

/** What a bench stands on or in front of may run under the panels. Tag anything else of that kind `userData={{ scenery: true }}`. */
export function isScenery(o) {
  for (let p = o; p; p = p.parent) if (p.userData?.scenery) return true;
  const { type, parameters: a = {} } = o.geometry;
  if (type === 'CircleGeometry' && a.radius >= 2) return true;
  if (FLAT.has(type) && Math.max(a.width ?? 0, a.height ?? 0, a.depth ?? 0) >= 6) return true;
  const m = Array.isArray(o.material) ? o.material[0] : o.material;
  return Boolean(m?.transparent && m.opacity < 0.1);
}

/** The apparatus' extent on screen, in normalised device coordinates. */
export function contentBox(scene, camera, each) {
  const v = new Vector3();
  const box = { l: Infinity, r: -Infinity, b: Infinity, t: -Infinity };
  scene.traverseVisible((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry || isScenery(o)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const { min, max } = o.geometry.boundingBox;
    let l = Infinity; let r = -Infinity; let b = Infinity; let t = -Infinity;
    for (let i = 0; i < 8; i += 1) {
      v.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      if (v.z > -camera.near) continue;
      v.applyMatrix4(camera.projectionMatrix);
      l = Math.min(l, v.x); r = Math.max(r, v.x); b = Math.min(b, v.y); t = Math.max(t, v.y);
    }
    if (r < l) return;
    box.l = Math.min(box.l, l); box.r = Math.max(box.r, r); box.b = Math.min(box.b, b); box.t = Math.max(box.t, t);
    each?.(o, { l, r, b, t });
  });
  return box.r > box.l ? box : null;
}

const regionFor = (width, height) => freeRegion(width, height, { focus: viewState() === 'focus' });

export function applyFit(camera, scene, width, height, options) {
  camera.zoom = 1; camera.clearViewOffset(); camera.updateProjectionMatrix();
  camera.updateMatrixWorld(); scene.updateMatrixWorld(true);
  const content = contentBox(scene, camera);
  if (!content) return;
  const { zoom, dx, dy } = fitView(content, regionFor(width, height), options);
  if (zoom === 1 && dx === 0 && dy === 0) return;
  camera.zoom = zoom;
  camera.setViewOffset(width, height, (-dx * width) / 2, (dy * height) / 2, width, height);
  camera.updateProjectionMatrix();
}

export function FitView() {
  const get = useThree((s) => s.get);
  const camera = useThree((s) => s.camera);
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const controls = useThree((s) => s.controls);
  const shown = useSyncExternalStore(watchView, viewState);
  const frames = useRef(0);
  const taken = useRef(false);

  useEffect(() => { frames.current = 0; taken.current = false; }, [width, height, camera, shown]);
  useEffect(() => {
    if (!controls) return undefined;
    const take = () => { taken.current = true; };
    controls.addEventListener('start', take);
    return () => controls.removeEventListener('start', take);
  }, [controls]);
  useEffect(() => {
    if (!isProbe()) return undefined;
    /* For tools/probe-frame.mjs: where the apparatus is on screen now, and where it may be. */
    window.__view = () => {
      const s = get();
      return { frames: frames.current, zoom: s.camera.zoom, content: contentBox(s.scene, s.camera), free: regionFor(s.size.width, s.size.height) };
    };
    /* Which meshes reach furthest sideways or up — what a failing frame check has to name. */
    window.__widest = () => {
      const s = get();
      const all = [];
      contentBox(s.scene, s.camera, (o, e) => all.push({ reach: Math.max(-e.l, e.r, e.t), ...e, what: `${o.geometry.type} ${JSON.stringify(o.geometry.parameters ?? {}).slice(0, 90)}` }));
      return all.sort((a, b) => b.reach - a.reach).slice(0, 4);
    };
    /* Where a part tagged `userData={{ probe: 'name' }}` is drawn, for pixel checks that must follow it however the bench is framed. */
    window.__where = (name) => {
      const s = get();
      let box = null;
      contentBox(s.scene, s.camera, (o, e) => { if (o.userData.probe === name) box = box ? { l: Math.min(box.l, e.l), r: Math.max(box.r, e.r), b: Math.min(box.b, e.b), t: Math.max(box.t, e.t) } : e; });
      return box;
    };
    return () => { delete window.__view; delete window.__widest; delete window.__where; };
  }, [get]);

  /* Twice: once the scene is built, and again after anything that places itself over its first frames. After that a
     magnified view is only ever given up, never increased: something has moved towards the edge. */
  useFrame((s) => {
    frames.current += 1;
    const f = frames.current;
    const { width: w, height: h } = s.size;
    if (f === 3 || f === 20) applyFit(s.camera, s.scene, w, h);
    else if (f % 30 === 0 && s.camera.zoom > 1.01 && !taken.current) {
      const now = contentBox(s.scene, s.camera); const free = regionFor(w, h);
      if (now && (now.l < free.l - 0.04 || now.r > free.r + 0.04 || now.b < free.b - 0.04 || now.t > free.t + 0.04)) {
        applyFit(s.camera, s.scene, w, h, { ceil: Math.max(1, s.camera.zoom * 0.88) });
      }
    }
  });
  return null;
}
