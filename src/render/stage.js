// Puts the world on screen: copies what the simulation says into pictures.
import * as THREE from 'three';
import { U, Shadow, noiseTexture } from './light.js';
import { Island } from './island.js';
import { Scenery } from './scenery.js';
import { Air } from './air.js';
import { Herd } from './herd.js';
import { Post } from './post.js';
import { GROWN } from '../sim/world.js';
import { clamp, lerp, damp, hyp, wrap } from '../core/math.js';

export class Stage {
  constructor(canvas, o = {}) {
    const gl = this.gl = new THREE.WebGLRenderer({ canvas, context: o.context, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }); gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.autoClear = false; gl.info.autoReset = false;
    gl.debug.onShaderError = (g, p, v, f) => { const m = [g.getShaderInfoLog(v), g.getShaderInfoLog(f), g.getProgramInfoLog(p)].join('\n'); (o.onError ?? console.error)(m); };
    this.scene = new THREE.Scene(); this.shadow = new Shadow(o.shadow ?? 2048); this.cam = new THREE.PerspectiveCamera(32, 1.6, 0.25, 900); U.uNoise.value = noiseTexture(); this.island = new Island(this.scene); this.flora = new Scenery(this.scene, this.shadow.scene); this.air = new Air(this.scene); this.herd = new Herd(this.scene, this.shadow.scene, o.worker); this.post = new Post(gl);
    this.t = 10; this.focus = new THREE.Vector3(0, 1, 0); this.dist = 26; this.yaw = 0.5; this.tilt = 0.62; this.want = { x: 0, z: 0, dist: 26, yaw: 0.5, tilt: 0.62 }; this.hoist = 0; this.shake = 0; this.syncAt = 0; this.queue = []; this.sel = 0; this.v3 = new THREE.Vector3(); this.over = []; this.fresh = true; this.q = { px: 1, fur: 2 }; this.shift = [0, 0]; this.off = [0, 0]; this.odd = 0;
  }
  size(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr; this.gl.setPixelRatio(1); this.gl.setSize(Math.round(w * dpr), Math.round(h * dpr), false); this.post.size(Math.round(w * dpr), Math.round(h * dpr)); this.pxh = Math.round(h * dpr); this.cam.aspect = w / h; this.cam.fov = w < h ? 44 : 32; if (this.off[0] || this.off[1]) this.cam.setViewOffset(w, h, this.off[0], this.off[1], w, h); else this.cam.updateProjectionMatrix(); }
  reset(world) { this.wildlife = null; this.world = world; this.air.reset(world); this.herd.clear(); this.queue = []; this.flora.blooms = []; this.flora.scatter(world, this.q.bits ?? 1); this.fresh = true; this.island.version = -1; }
  /** a: 0..1 between the last two steps; dt: real seconds; rate: how fast time runs. */
  frame(dt, a, rate = 1) {
    const w = this.world; this.t += dt; U.uTime.value = this.t; const still = clamp((rate - 3) / 5), adt = dt * Math.min(rate, 3);
    if (this.fresh) { this.snapCam = true; this.camera(dt); }
    this.syncAt -= dt;
    const sync = this.syncAt <= 0 || this.fresh;
    if (sync) { this.syncAt = 0.2; this.island.sync(w.land, w.sT, this.fresh, w.props, w.clouds,w.frontier?.springs); }
    this.air.dist = this.dist; { const L = w.land, q = this.fresh ? this.want : this.focus, z = L.zoneAt(q.x, q.z, zs), k = clamp((46 - this.dist) / 24); this.air.zone ??= [0, 0, 0, 0, 0]; for (let i = 0; i < 5; i++) this.air.zone[i] = damp(this.air.zone[i], z[i] * k, this.fresh ? 1e3 : 1.5, dt); } this.air.set(w, this.fresh ? 10 : dt, still); this.camera(dt);
    // bodies: a few new ones each frame so nothing hitches
    this.herd.mesher.take(this.fresh ? 4 : 1); for (const c of w.creatures) { if (!this.herd.all.has(c.id)) this.herd.add(c.id, c.p, (c.id * 0.6180339) % 1); } for (const id of this.herd.all.keys()) if (!w.byId.has(id)) this.herd.remove(id);
    const cp = this.cam.position, k = this.pxh / (2 * Math.tan((this.cam.fov * Math.PI) / 360)); this.planes();
    if (sync || this.flora.needsView(cp, this.fr)) {
      this.flora.sync(w, w.t, this.focus, this.dist, cp, this.t, this.fresh, this.fr);
    }
    for (const c of w.creatures) { const b = this.herd.all.get(c.id); if (b) this.pose(b, c, a, adt, cp, k); }
    this.herd.detail(); this.herd.upload(); this.fresh = false;
    const gl = this.gl; gl.info.reset(); U.uFocus.value.copy(this.focus); this.island.view(cp, this.fr, w.land); if (this.q.half !== 1 || this.odd++ % 2 === 0) this.shadow.render(gl, this.focus, clamp(this.dist * 0.95 + 5, 11, 74)); gl.setRenderTarget(this.post.main); gl.clear(); gl.render(this.scene, this.cam); for (const f of this.over) f(gl); this.post.finish(this.cam, this.focusD ?? this.dist, lerp(2.2, 30, clamp((this.dist - 5) / 40)), this.t);
  }
  /** Get every shader ready early, also for things not on screen yet, so nothing stalls when they first show. */
  warm() { const gl = this.gl; gl.setRenderTarget(this.post.main); const go = gl.compileAsync ? gl.compileAsync(this.scene, this.cam) : null; gl.compile(this.shadow.scene, this.shadow.cam); gl.setRenderTarget(null); go?.catch?.(() => {}); }
  /** Move the middle of the picture, so a card never sits on top of what it is about. */
  aside(dt) { const o = this.off, s = this.shift; if (Math.abs(o[0] - s[0]) + Math.abs(o[1] - s[1]) < 0.3) { if (o[0] === s[0] && o[1] === s[1]) return; o[0] = s[0]; o[1] = s[1]; } else for (let i = 0; i < 2; i++) o[i] = damp(o[i], s[i], this.snapCam ? 1e3 : 6, dt); if (o[0] || o[1]) this.cam.setViewOffset(this.w, this.h, o[0], o[1], this.w, this.h); else this.cam.clearViewOffset(); }
  planes() { this.cam.updateMatrixWorld(); this.pm ??= new THREE.Matrix4(); this.fr ??= new THREE.Frustum(); this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse)); }
  // Attention is visual only. A discovery never changes the world's seed or goals.
  notice(animal) {
    this.wildlife = { animal, until: this.t + 2.8, target: [0, 0, 0] };
  }
  pose(b, c, a, dt, cp, k) {
    const w = this.world, L = w.land, x = lerp(c.px, c.x, a), z = lerp(c.pz, c.z, a), h = c.ph + wrap(c.h - c.ph) * a; let y = L.height(x, z); const g = clamp(c.age / GROWN), grow = g * g * (3 - 2 * g), p = c.p, sc = p.scale * lerp(0.34, 1, grow); let lift = 0;
    b.swim = damp(b.swim ?? 0, c.swim ? 1 : 0, 5, dt); if (b.swim > 0.01) { const fl = -(b.rig.f.yb * 0.86) * sc + Math.sin(this.t * 2 + c.id) * 0.03; y = Math.max(y, lerp(y, fl, b.swim)); }
    b.held = damp(b.held ?? 0, c.held ? 1 : 0, 7, dt); lift = b.held * (1.5 + 0.12 * Math.sin(this.t * 2.4));
    b.pop = damp(b.pop ?? 0.2, 1, 5, dt); if (c.dying != null && c.dying < 1.2) b.rig.fade = damp(b.rig.fade, 0, 3.5, dt); if (c.gone && !b.bloomed) { b.bloomed = true; } if (c.dying != null && !b.bloomed && c.dying < 1) { b.bloomed = true; this.flora.blooms.push({ x: c.x, z: c.z, a: c.id, t: w.t }); }
    const d = Math.max(0.5, Math.hypot(cp.x - x, cp.y - y, cp.z - z)), s = this.v3.set(x, y + lift + 0.8 * sc, z), seen = this.fr.intersectsSphere(sph.set(s, 1.9 * sc + 0.4)); b.px = (k * 1.3 * sc) / d; b.cast.visible = (x - this.focus.x) ** 2 + (z - this.focus.z) ** 2 < (this.flora.cast + 5) ** 2; b.seen = seen;
    b.x = x; b.y = y + lift; b.z = z; b.sc = sc;
    // Keep world positions and life events current, but skip unseen skeletons.
    if (!seen && !b.cast.visible && c.id !== this.sel && c.id !== this.follow) {
      b.rig.head[0] = x; b.rig.head[1] = b.y + b.rig.f.head[1] * sc; b.rig.head[2] = z;
      b.skipped = true;
      return;
    }
    if (b.skipped) {
      // Settle the current pose once on return, without replaying missed steps.
      b.skipped = false; b.rig.lastH = h; b.sp = b.sr = b.v = undefined;
      dt = Math.max(dt, 0.2);
    }
    const e = 0.5 * sc, sx = Math.sin(h), cx = Math.cos(h), sp = b.swim > 0.4 || b.held > 0.1 ? 0 : clamp(Math.atan2(L.height(x - sx * e, z - cx * e) - L.height(x + sx * e, z + cx * e), 2 * e), -0.6, 0.6), sr = b.swim > 0.4 || b.held > 0.1 ? 0 : clamp(Math.atan2(L.height(x + cx * e, z - sx * e) - L.height(x - cx * e, z + sx * e), 2 * e), -0.35, 0.35); b.sp = damp(b.sp ?? sp, sp, 9, dt); b.sr = damp(b.sr ?? sr, sr, 9, dt);
    const G = c.goal, other = G && this.herd.all.get(G.id || G.foe || G.prey);
    let look = other?.rig.head, curious = false;
    // A selected pet should keep watching its toy instead of looking at the camera.
    if (G?.ball && c.act === 'play') {
      look = b.toyLook ??= [0, 0, 0];
      look[0] = G.ball.x; look[1] = L.height(G.ball.x, G.ball.z) + 0.43; look[2] = G.ball.z;
    }
    const interest = this.wildlife;
    if (!look && interest && interest.until > this.t && interest.animal.visible &&
        (c.act === 'idle' || c.act === 'sit' || c.act === 'rest' || (c.act === 'walk' && G?.roam))) {
      const q = interest.animal, dx = q.x - x, dz = q.z - z;
      if (dx * dx + dz * dz < (2.5 + 6 * p.nerve) ** 2 && dx * sx + dz * cx > 0) {
        look = interest.target;
        look[0] = q.x; look[1] = q.y + 0.2; look[2] = q.z; curious = true;
      }
    }
    if (!look && (c.id === this.sel || this.lookAll) && c.act !== 'graze') look = [cp.x, cp.y, cp.z];
    const v = hyp(c.x - c.px, c.z - c.pz) / 0.1; b.v = damp(b.v ?? v, v, 12, dt); const act = c.act;
    b.rig.update(dt, { x, y, z, h, speed: c.held ? 0 : b.v, act, elapsed: c.at, grow, pop: b.pop, lift, slopeP: b.sp, slopeR: b.sr, swim: b.swim > 0.4, swimBlend:b.swim, cold: c.cold ?? 0, hot: c.hot ?? 0, look, curious,
      bowlHeight: G?.bowl ? L.height(G.bowl.x, G.bowl.z) + (G.bowl.k==='trough'?0.43:0.38) - y : G?.pan ? L.height(G.pan.x,G.pan.z)+.19+G.pan.water*.12-y : G?.spring ? L.height(G.spring.x,G.spring.z)+(G.spring.landmark?.17:.14)-y : G?.shoreDrink ? 0-y : undefined, naturalWater:!!G?.spring,
      food: act === 'reach' && G?.plant ? [G.plant.x, L.height(G.plant.x, G.plant.z) + G.plant.h, G.plant.z] : null, happy: c.act === 'play' || c.act === 'court', wet: c.wetK, snow: w.weather.kind === 'snow' && !c.weatherCover ? w.weather.k * 0.6 : 0 });
    if (c.id === this.sel || c.id === this.hover) b.rig.rim(1.6, 1.3, 0.7, c.id === this.sel ? 0.75 : 0.55); else b.rig.rim(0, 0, 0, 0);
  }
  camera(dt) {
    if (dt) this.aside(dt);
    const w = this.want, L = this.world.land, f = this.focus, k = this.snapCam ? 1e3 : 5; let near = null; if (this.follow) { const b = this.herd.all.get(this.follow); if (b) { w.x = b.x; w.z = b.z; near = b; } }
    f.x = damp(f.x, w.x, k * 1.2, dt); f.z = damp(f.z, w.z, k * 1.2, dt); const gy = Math.max(0, L.height(f.x, f.z)) + (near ? near.sc * 0.8 : 0.5) + (near && near.y > L.height(near.x, near.z) + 0.4 ? 0.8 : 0); f.y = damp(f.y, gy, k * 0.8, dt); this.dist = damp(this.dist, w.dist, k, dt); this.yaw = this.yaw + wrap(w.yaw - this.yaw) * (1 - Math.exp(-k * 1.4 * dt)); this.tilt = damp(this.tilt, w.tilt, k, dt); 
    const c = this.cam, ct = Math.cos(this.tilt), dx = Math.sin(this.yaw) * ct, dz = Math.cos(this.yaw) * ct, dy = Math.sin(this.tilt); c.position.set(f.x + dx * this.dist, f.y + dy * this.dist, f.z + dz * this.dist); let g = 0; for (const t of [0.35, 0.5, 0.65, 0.8, 0.9, 1]) g = Math.max(g, (Math.max(0, L.height(f.x + dx * this.dist * t, f.z + dz * this.dist * t)) + 0.55 - f.y) / t); g = Math.max(0, g - dy * this.dist); this.hoist = g > (this.hoist ?? 0) ? damp(this.hoist ?? 0, g, k * 3, dt) : damp(this.hoist, g, k * 0.5, dt); c.position.y = Math.max(c.position.y + this.hoist, Math.max(0, L.height(c.position.x, c.position.z)) + 0.4); this.snapCam = false; c.lookAt(f.x, f.y + (this.rise ?? 0) * this.dist, f.z); this.focusD = c.position.distanceTo(f);
  }
  brush(at, r, col) { const b = U.uBrush.value; if (!at) { b.w = 0; return; } b.set(at.x, at.z, r, 1); U.uBrushC.value.setRGB(...col); }
  overlay(n) { U.uView.value = n; }
  /** Picture settings for slower and faster devices. */
  quality(q) { this.q = q; this.air.density = 0.4 + 0.6 * q.bits; this.herd.furOn = q.fur; this.post.samples = q.aa; this.post.dof = q.dof; this.flora.lodAt = q.lod; this.flora.lodK = q.lodK ?? 1; if (this.shadow.size !== q.shadow) this.shadow.set(q.shadow); if (this.island.count !== q.grass) this.island.setGrass(q.grass); if (this.world && this.bitsAt !== q.bits) { this.bitsAt = q.bits; this.flora.scatter(this.world, q.bits); } if (this.w) this.size(this.w, this.h, this.dpr); }
  /** The point at height y under a screen point. */
  level(px, py, y) { const v = this.v3.set((px / this.w) * 2 - 1, 1 - (py / this.h) * 2, 0.5).unproject(this.cam).sub(this.cam.position).normalize(), o = this.cam.position; if (v.y > -0.02) return null; const t = (y - o.y) / v.y; return t > 0 && t < 700 ? { x: o.x + v.x * t, z: o.z + v.z * t } : null; }
  /** Where a screen point touches the ground (or sea). */
  pick(px, py) { const v = this.v3.set((px / this.w) * 2 - 1, 1 - (py / this.h) * 2, 0.5).unproject(this.cam).sub(this.cam.position).normalize(), o = this.cam.position, L = this.world.land; let t = 0.5, last = 0; for (let i = 0; i < 260; i++) { const y = o.y + v.y * t, h = Math.max(0, L.height(o.x + v.x * t, o.z + v.z * t)); if (y < h) { for (let j = 0; j < 8; j++) { const m = (last + t) / 2; if (o.y + v.y * m < Math.max(0, L.height(o.x + v.x * m, o.z + v.z * m))) t = m; else last = m; } return { x: o.x + v.x * t, z: o.z + v.z * t }; } last = t; t += Math.max(0.12, (y - h) * 0.4); if (t > 700) return null; } return null; }
  /** Which creature is under a screen point. */
  touch(px, py, slack = 14) { let best = 0, bs = 1e9; for (const b of this.herd.all.values()) { if (!b.seen) continue; const h = b.rig.head, a = this.v3.set((b.x + h[0]) / 2, (b.y + h[1]) / 2, (b.z + h[2]) / 2).project(this.cam), x = (a.x * 0.5 + 0.5) * this.w, y = (0.5 - a.y * 0.5) * this.h, r = (b.px / (this.pxh / this.h)) * 0.55 + slack, d = Math.hypot(x - px, y - py); if (a.z < 1 && d < r && d / r + a.z * 0.2 < bs) { bs = d / r + a.z * 0.2; best = b.id; } } return best; }
  screen(x, y, z) { const v = this.v3.set(x, y, z).project(this.cam); return [(v.x * 0.5 + 0.5) * this.w, (0.5 - v.y * 0.5) * this.h, v.z]; }
}
const zs = new Float32Array(5);
const sph = { center: new THREE.Vector3(), radius: 1, set(c, r) { this.center.copy(c); this.radius = r; return this; } };
