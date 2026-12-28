// Small pictures of animals, drawn by the same code as the big ones.
import * as THREE from 'three';
import { paint } from '../art/paint.js';
import { Rig } from '../render/rig.js';
import { geometry, shells } from '../render/herd.js';
import { skinMat, furMats, own, poseTex } from '../render/skin.js';
import { U } from '../render/light.js';

const N = 176;
export class Portraits {
  constructor(stage) {
    this.stage = stage; this.map = new Map(); this.queue = []; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(22, 1, 0.1, 60); this.rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, samples: 4 }); this.out = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false }); this.buf = new Uint8Array(N * N * 4);
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: this.rt.texture } }, depthTest: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){ vec4 c = texture2D(t, u); vec3 a = c.rgb / max(c.a, 0.001) * 0.8; a = a * (1.0 + a * 0.1) / (1.0 + a * 0.6); gl_FragColor = vec4(pow(max(a, 0.0), vec3(1.0 / 2.2)), c.a); }' })); this.q.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.q);
  }
  /** A canvas that shows this animal, now or a moment later. */
  get(key, p, size = 64, young = false) {
    const e = document.createElement('canvas'); e.width = e.height = N; e.className = 'face'; e.style.width = e.style.height = size + 'px'; key += young ? 'y' : ''; const have = this.map.get(key); if (have) { e.getContext('2d').drawImage(have, 0, 0); return e; }
    const q = this.queue.find((q) => q.key === key); if (q) q.to.push(e); else this.queue.push({ key, p, young, to: [e] }); return e;
  }
  tick() { if (this.busy) return; let j;
    // Paging through the herd can leave requests with no portrait on screen.
    do { j = this.queue.shift(); } while (j && !j.to.some(canvas => canvas.isConnected));
    if (!j) return; this.busy = true; this.stage.herd.mesher.ask(j.p, [0.05], ([m]) => { if (!this.stage.herd.free.length) { this.busy = false; this.queue.push(j); return; } this.draw(j, m); }); }
  draw(j, m) {
    const gl = this.stage.gl, row = this.stage.herd.free.pop(), rig = new Rig(j.p, m, row, 0.37); rig.dress(paint(j.p)); for (let i = 0; i < 24; i++) rig.update(1 / 30, { x: 0, y: 0, z: 0, h: 0.62, speed: 0, act: 'idle', grow: j.young ? 0.25 : 1, happy: true }); rig.rim(0.7, 0.8, 0.9, 0.35);
    const g = geometry(m, row), a = own(new THREE.Mesh(g, skinMat), row), fg = shells(g, 14), f = own(new THREE.Mesh(fg, furMats[0]), row); a.frustumCulled = f.frustumCulled = false; f.visible = j.p.coat > 0.06; this.scene.add(a, f);
    const H = rig.head, s = rig.sc, c = this.cam, tx = H[0] * 0.86, ty = H[1] - 0.06 * s, tz = H[2] * 0.8, d = 3.5 * s * (j.young ? 1.3 : 1); c.position.set(tx + 0.1 * d, ty + 0.12 * d, tz + d); c.lookAt(tx, ty, tz); c.updateMatrixWorld();
    const keep = {}; for (const k of ['uSunC', 'uSky', 'uGnd', 'uFog', 'uSun', 'uFogR']) keep[k] = U[k].value.clone(); const kc = U.uCloud.value, kn = U.uNight.value, km = U.uShadowM.value.clone(); U.uSunC.value.setRGB(2.6, 2.25, 1.8); U.uSky.value.setRGB(0.62, 0.74, 0.92); U.uGnd.value.setRGB(0.5, 0.42, 0.32); U.uSun.value.set(0.62, 0.62, 0.7).normalize(); U.uFogR.value.set(500, 900); U.uCloud.value = 0; U.uNight.value = 0; U.uShadowM.value.set(0, 0, 0, 5, 0, 0, 0, 5, 0, 0, 0, 5, 0, 0, 0, 1);
    poseTex.needsUpdate = true; gl.setClearColor(0, 0); gl.setRenderTarget(this.rt); gl.clear(); gl.render(this.scene, c); gl.setRenderTarget(this.out); gl.clear(); gl.render(this.qs, c); gl.setRenderTarget(null); const got = gl.readRenderTargetPixelsAsync(this.out, 0, 0, N, N, this.buf); // the page never waits for the picture
    for (const k in keep) U[k].value.copy(keep[k]); U.uCloud.value = kc; U.uNight.value = kn; U.uShadowM.value.copy(km); this.scene.remove(a, f); g.dispose(); fg.dispose(); this.stage.herd.free.push(row);
    got.then(() => this.keep(j), () => {}).finally(() => { this.busy = false; });
  }
  keep(j) {
    const im = new ImageData(N, N), b = this.buf; for (let y = 0; y < N; y++) im.data.set(b.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4); const cv = document.createElement('canvas'); cv.width = cv.height = N; cv.getContext('2d').putImageData(im, 0, 0); this.map.set(j.key, cv); if (this.map.size > 260) this.map.delete(this.map.keys().next().value); for (const e of j.to) e.getContext('2d').drawImage(cv, 0, 0);
  }
}
