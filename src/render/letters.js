// The name of the game, grown from the same skin, fur and eyes as the animals.
import * as THREE from 'three';
import { Sculpt } from '../art/sdf.js';
import { addEyes, B } from '../art/body.js';
import { paint } from '../art/paint.js';
import { express, founder, D } from '../sim/genes.js';
import { Rng } from '../core/rng.js';
import { geometry } from './herd.js';
import { skinMat, furMats, depthMat, own, poseData, ROW, GENE, NB, markPoseRow } from './skin.js';
import { damp, TAU } from '../core/math.js';

const R = 0.17; // stroke thickness; letters are 1.4 tall and centred on their width
const arc = (cx, cy, rx, ry, a, b, n = 7) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; });
const GLYPH = {
  C: [0.92, [arc(0, 0.7, 0.42, 0.53, 0.75, TAU - 0.75, 10)]],
  R: [0.92, [[[-0.32, 0.12], [-0.32, 1.25]], [[-0.32, 1.25], ...arc(0.02, 0.95, 0.32, 0.29, 1.45, -1.45, 6), [-0.3, 0.64]], [[0.0, 0.64], [0.36, 0.12]]]],
  E: [0.82, [[[-0.28, 0.14], [-0.28, 1.26]], [[-0.28, 1.26], [0.3, 1.26]], [[-0.28, 0.7], [0.22, 0.7]], [[-0.28, 0.14], [0.32, 0.14]]]],
  A: [0.98, [[[-0.4, 0.12], [0, 1.3]], [[0, 1.3], [0.4, 0.12]], [[-0.24, 0.48], [0.24, 0.48]]]],
  T: [0.9, [[[-0.38, 1.24], [0.38, 1.24]], [[0, 1.24], [0, 0.12]]]],
  U: [0.94, [[[-0.36, 1.28], [-0.36, 0.5], ...arc(0, 0.5, 0.36, 0.37, Math.PI, TAU, 7), [0.36, 1.28]]]],
  S: [0.84, [[...arc(0, 0.98, 0.31, 0.29, 0.35, Math.PI * 1.35, 7), ...arc(0, 0.42, 0.34, 0.31, Math.PI * 0.42, -Math.PI * 0.86, 8)]]],
  N: [0.98, [[[-0.34, 0.12], [-0.34, 1.26]], [[-0.34, 1.26], [0.34, 0.14]], [[0.34, 0.14], [0.34, 1.26]]]],
  D: [0.96, [[[-0.34, 0.14], [-0.34, 1.26]], [[-0.34, 1.26], ...arc(-0.1, 0.7, 0.46, 0.55, 1.3, -1.3, 7), [-0.34, 0.14]]]],
  B: [0.9, [[[-0.32, 0.14], [-0.32, 1.26]], [[-0.32, 1.26], ...arc(-0.02, 0.98, 0.3, 0.27, 1.4, -1.4, 5), [-0.3, 0.71]], [[-0.3, 0.71], ...arc(0, 0.42, 0.34, 0.29, 1.4, -1.4, 5), [-0.32, 0.14]]]],
  O: [1.04, [arc(0, 0.7, 0.41, 0.54, 0.3, TAU + 0.3, 13)]],
  X: [0.92, [[[-0.36, 0.13], [0.36, 1.27]], [[-0.36, 1.27], [0.36, 0.13]]]],
};
const EYES = { C: [-0.36, 0.84], R: [0.05, 1.3], E: [-0.02, 1.3], A: [0, 1.18], T: [0, 1.28], U: [-0.0, 0.2], S: [0.0, 1.29], N: [0.0, 0.74], D: [-0.06, 1.24], B: [0.0, 1.24], O: [0, 1.25], X: [0, 0.75] };
const COATS = [['gold', 'patch'], ['cream', 'spot'], ['rust', 'stripe'], ['teal', 'plain'], ['rose', 'patch'], ['dusk blue', 'speckle'], ['plum', 'spot'], ['wheat', 'stripe'], ['moss', 'patch']], HUE = { cream: 0, wheat: 0.125, gold: 0.25, rust: 0.375, rose: 0.5, plum: 0.625, 'dusk blue': 0.75, teal: 0.875, moss: 1 };

export class Letters {
  constructor(herd) { this.herd = herd; this.list = []; this.k = 0; this.t = 0; this.group = new THREE.Group(); }
  make(line, row, cell = 0.05) {
    const rng = new Rng(77 + row), total = [...line].reduce((s, c) => s + GLYPH[c][0], 0); let x = -total / 2;
    [...line].forEach((ch, i) => {
      if (!this.herd.free.length) return; const [w, strokes] = GLYPH[ch], S = new Sculpt(), [hue, mark] = COATS[(i * 2 + row * 5) % COATS.length], z = (p) => [p[0], p[1], 0];
      for (const s of strokes) for (let k = 0; k < s.length - 1; k++) S.cap(k % 2 ? B.chest : B.hips, z(s[k]), z(s[k + 1]), R, R, { k: 0.05, fur: 1 });
      if (i % 3 === 1) for (const s of [1, -1]) { const e = EYES[ch]; S.cap(B.head, [e[0] + s * 0.17, e[1] + 0.1, 0], [e[0] + s * 0.26, e[1] + 0.36, -0.02], 0.075, 0.02, { k: 0.04, fur: 0.4 }); }
      if (i % 4 === 2) for (const s of [1, -1]) S.chain(B.head, [[EYES[ch][0] + s * 0.12, EYES[ch][1] + 0.12, 0], [EYES[ch][0] + s * 0.24, EYES[ch][1] + 0.27, 0], [EYES[ch][0] + s * 0.2, EYES[ch][1] + 0.42, 0]], [0.05, 0.04, 0.012], { k: 0.02, mat: 2, fur: 0 });
      const m = S.mesh(cell), e = EYES[ch]; addEyes(m, [1, -1].map((s) => ({ s, d: [s * 0.12, 0.05, 0.99], R: 0.115, bone: B.head, c: [e[0] + s * 0.125, e[1], R - 0.055] })));
      const base = { hue: HUE[hue], shade: 0.16, marks: 0.85, grain: 0.35, coat: 0.62, eyes: 0.7, ear: 'round', coatMark: mark, tailShape: 'nub', horn: 'nubs', magic: 'none' }, p = express(founder(rng, base, {}, 0)), c = paint(p), rowN = this.herd.free.pop(), g = geometry(m, rowN);
      markPoseRow(rowN); const o = rowN * ROW * 4 + GENE * 4, put = (k, a, b, d, q) => poseData.set([a, b, d, q], o + k * 4);
      put(0, ...c.a, 1); put(1, ...c.b, D.coatMark.indexOf(mark)); put(2, ...c.belly, c.marks); put(3, ...c.nose, 5.5); put(4, ...c.horn, 0); put(5, ...c.iris, 0.8); put(6, 0, 0, 0, 0); put(7, 0.5, 0.95, 0.4, -9); put(8, -50, -50, 0.2, 0); put(9, -50, -50, 0, 0); put(10, 0, 0, 0, 0); put(11, 0.075, 0, rng.next(), 1); put(12, 0, 0, 0, 0);
      const skin = new THREE.Mesh(g, skinMat), fg = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) fg.setAttribute(k, g.attributes[k]); fg.setIndex(g.index); fg.instanceCount = 14; const fur = new THREE.Mesh(fg, furMats[0]), cast = new THREE.Mesh(g, depthMat);
      own(skin, rowN); own(fur, rowN); for (const q of [skin, fur, cast]) q.frustumCulled = false; this.herd.scene.add(skin, fur); this.herd.casters.add(cast); this.list.push({ rowN, g, fg, skin, fur, cast, x: x + w / 2, line: row, i, blink: 1 + rng.next() * 5, seed: rng.next() * 10, hop: 0, lx: 0, ly: 0 }); x += w;
    }); return total;
  }
  build(low = false) { if (this.list.length) return; this.w0 = this.make('CREATURE', 0, low ? 0.062 : 0.048); this.w1 = this.make('SANDBOX', 1, low ? 0.062 : 0.048); }
  clear() { for (const l of this.list) { this.herd.scene.remove(l.skin, l.fur); this.herd.casters.remove(l.cast); l.g.dispose(); l.fg.dispose(); this.herd.free.push(l.rowN); } this.list = []; }
  /** cam: where to stand; look: pointer in -1..1; place: {x,y,size} of the sign on the screen. */
  update(dt, cam, look, place) {
    this.t += dt; const m = cam.matrixWorld.elements, X = [m[0], m[1], m[2]], Y = [m[4], m[5], m[6]], Z = [m[8], m[9], m[10]], C = [m[12], m[13], m[14]], d = place.dist, half = Math.tan((cam.fov * Math.PI) / 360) * d, S = place.size * half;
    for (const l of this.list) {
      markPoseRow(l.rowN);
      l.blink -= dt; if (l.blink < -0.13) l.blink = 2 + ((Math.sin(this.t * 91 + l.seed * 7) + 1) * 2.4); l.hop = damp(l.hop, 0, 3, dt); l.lx = damp(l.lx, look[0] - l.x / 5, 6, dt); l.ly = damp(l.ly, look[1], 6, dt);
      const q = Math.sin(this.t * 1.5 + l.seed), a = q * 0.045 + l.hop * 0.25 * Math.sin(this.t * 22), sy = 1 + 0.025 * Math.sin(this.t * 2.1 + l.seed * 3) + l.hop * 0.12, x = l.x * S, y = (l.line ? -1.62 : 0) * S + Math.abs(l.hop) * 0.3 * S, ox = place.x * half * cam.aspect + x, oy = place.y * half + y, yaw = 0.22 * l.lx, ca = Math.cos(a), sa = Math.sin(a), cy = Math.cos(yaw), si = Math.sin(yaw);
      const ax = [ca * cy, sa, -si * ca], ay = [-sa, ca * sy, 0], az = [si, 0, cy], P = (v) => [X[0] * v[0] + Y[0] * v[1] + Z[0] * v[2], X[1] * v[0] + Y[1] * v[1] + Z[1] * v[2], X[2] * v[0] + Y[2] * v[1] + Z[2] * v[2]], U = P(ax), V = P(ay), W = P(az), T = [0, 1, 2].map((k) => C[k] + X[k] * ox + Y[k] * oy - Z[k] * d), o = l.rowN * ROW * 4;
      for (let b = 0; b < NB; b++) for (let k = 0; k < 3; k++) { const e = o + b * 12 + k * 4; poseData[e] = U[k] * S; poseData[e + 1] = V[k] * S; poseData[e + 2] = W[k] * S; poseData[e + 3] = T[k]; }
      const e = o + (GENE + 6) * 4; poseData[e] = l.blink < 0 ? 1 : 0; poseData[e + 1] = 0.35; poseData[e + 2] = Math.max(-1, Math.min(1, l.lx)); poseData[e + 3] = Math.max(-1, Math.min(1, l.ly)); poseData[o + (GENE + 11) * 4 + 3] = place.fade ?? 1;
      l.skin.visible = l.fur.visible = (place.fade ?? 1) > 0.02; l.cast.visible = false; l.at = [ox / (half * cam.aspect), (oy + 0.7 * S) / half, (0.5 * S) / half];
    }
  }
  hit(nx, ny, aspect) { for (const l of this.list) if (l.at && Math.abs(nx - l.at[0]) * aspect < l.at[2] && Math.abs(ny - l.at[1]) < l.at[2] * 1.4) { l.hop = 1; l.blink = 0; return l; } return null; }
}
