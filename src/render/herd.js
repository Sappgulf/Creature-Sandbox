// Turns living creatures into meshes: one skin each, fur when you are close,
// and a light stand-in for the shadow.
import * as THREE from 'three';
import { paint } from '../art/paint.js';
import { Mesher } from '../art/mesher.js';
import { Rig } from './rig.js';
import { skinMat, furMats, depthMat, own, MAXC, poseTex } from './skin.js';

export function geometry(m, row) {
  const g = new THREE.BufferGeometry(), A = (n, a, s, nm) => g.setAttribute(n, new THREE.BufferAttribute(a, s, nm));
  A('position', m.pos, 3); A('normal', m.nor, 3); A('aBone', m.si, 4); A('aWeight', m.sw, 4, true); A('aInfo', m.info, 4, true); A('aMat', m.mats, 4, true); A('aEye', m.eye, 2); A('aRow', new Float32Array(m.n).fill(row), 1); g.setIndex(new THREE.BufferAttribute(m.index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); return g;
}
export function shells(geo, n) { const g = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.instanceCount = n; g.boundingSphere = geo.boundingSphere; return g; }
export const CELLS = [0.046, 0.066, 0.1];

export class Herd {
  constructor(scene, casters, make) { this.scene = scene; this.casters = casters; this.free = Array.from({ length: MAXC }, (_, i) => MAXC - 1 - i); this.all = new Map(); this.coming = new Set(); this.furOn = 2; this.scale = 1; this.mesher = new Mesher(make); }
  add(id, p, seed) {
    if (this.all.has(id) || this.coming.has(id)) return; this.coming.add(id);
    this.mesher.ask(p, CELLS, (ms) => {
      if (!this.coming.delete(id) || !this.free.length) return; const row = this.free.pop(), rig = new Rig(p, ms[0], row, seed); rig.dress(paint(p)); const geo = ms.map((m) => geometry(m, row)), fg = [shells(geo[1], 14), shells(geo[2], 8), shells(geo[2], 5)], skin = new THREE.Mesh(geo[1], skinMat), fur = new THREE.Mesh(fg[1], furMats[1]), cast = new THREE.Mesh(geo[2], depthMat);
      own(skin, row); own(fur, row); fur.visible = skin.visible = false; for (const o of [skin, fur, cast]) { o.frustumCulled = false; o.matrixAutoUpdate = false; } this.scene.add(skin, fur); this.casters.add(cast); this.all.set(id, { id, row, rig, skin, fur, cast, fg, geo, lod: 1 });
    }); return this.all.get(id);
  }
  remove(id) { this.coming.delete(id); const b = this.all.get(id); if (!b) return; this.scene.remove(b.skin, b.fur); this.casters.remove(b.cast); for (const g of [...b.geo, ...b.fg]) g.dispose(); this.free.push(b.row); this.all.delete(id); }
  /** Choose detail by size on screen (px = height in pixels), with the best of it for the few that are nearest. */
  detail() {
    const L = this.list ??= []; L.length = 0; for (const b of this.all.values()) { b.skin.visible = b.seen; if (b.seen) L.push(b); else b.fur.visible = false; } L.sort((a, b) => b.px - a.px); const q = this.furOn, cut = q > 1 ? [210, 100, 44] : [330, 170, 80], room = q > 1 ? [9, 26, 70] : [4, 12, 30];
    for (let n = 0; n < L.length; n++) { const b = L[n]; let i = 0; while (i < 3 && (b.px < cut[i] || n >= room[i])) i++; const f = q && i < 3 && b.rig.p.coat > 0.06; b.fur.visible = !!f; if (f && b.fi !== i) { b.fi = i; b.fur.geometry = b.fg[i]; b.fur.material = furMats[i]; } const lod = Math.min(2, b.px > cut[0] && n < 14 ? 0 : b.px > cut[1] ? 1 : 2); if (lod !== b.lod) { b.lod = lod; b.skin.geometry = b.geo[lod]; } }
  }
  upload() { poseTex.needsUpdate = true; }
  clear() { this.coming.clear(); for (const id of [...this.all.keys()]) this.remove(id); }
}
