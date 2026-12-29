// Sky, time of day, weather and the small things that drift through the air.
import * as THREE from 'three';
import { U, LIGHT } from './light.js';
import { clamp, lerp, smooth } from '../core/math.js';

const C = (r, g, b) => [r, g, b];
// dawn, day, gold, dusk, night: sun, sky, ground, haze, top of the sky, sun height
const LOOK = [
  [0.0, C(2.7, 1.7, 1.1), C(0.42, 0.47, 0.74), C(0.34, 0.26, 0.2), C(1.35, 0.92, 0.74), C(0.34, 0.55, 1.0), 0.34],
  [0.12, C(3.0, 2.4, 1.7), C(0.36, 0.52, 0.8), C(0.34, 0.3, 0.17), C(0.88, 1.28, 1.7), C(0.16, 0.46, 1.0), 0.56],
  [0.4, C(3.05, 2.45, 1.75), C(0.36, 0.52, 0.8), C(0.34, 0.3, 0.17), C(0.9, 1.3, 1.7), C(0.16, 0.46, 1.0), 0.62],
  [0.5, C(3.15, 2.2, 1.4), C(0.4, 0.5, 0.76), C(0.38, 0.29, 0.18), C(1.02, 1.32, 1.6), C(0.24, 0.5, 1.0), 0.5],
  [0.59, C(3.2, 1.95, 1.05), C(0.4, 0.46, 0.7), C(0.4, 0.28, 0.17), C(1.75, 1.2, 0.76), C(0.34, 0.56, 0.98), 0.4],
  [0.67, C(2.2, 0.95, 0.55), C(0.38, 0.36, 0.62), C(0.26, 0.18, 0.2), C(1.35, 0.66, 0.52), C(0.32, 0.3, 0.72), 0.28],
  [0.76, C(0.46, 0.62, 1.05), C(0.15, 0.21, 0.44), C(0.07, 0.09, 0.15), C(0.16, 0.25, 0.48), C(0.03, 0.07, 0.24), 0.6],
  [0.92, C(0.46, 0.62, 1.05), C(0.15, 0.21, 0.44), C(0.07, 0.09, 0.15), C(0.16, 0.25, 0.48), C(0.03, 0.07, 0.24), 0.62],
  [1.0, C(2.7, 1.7, 1.1), C(0.42, 0.47, 0.74), C(0.34, 0.26, 0.2), C(1.35, 0.92, 0.74), C(0.34, 0.55, 1.0), 0.34],
];
const mixA = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export class Air {
  constructor(scene) {
    this.top = { value: new THREE.Color() }; this.drift = 0;
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 14), new THREE.ShaderMaterial({ uniforms: { ...U, uTop: this.top }, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vR; void main(){ vR = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }', fragmentShader: `${LIGHT} uniform vec3 uTop; varying vec3 vR; float hh(vec3 p){ return fract(sin(dot(p, vec3(12.98, 78.23, 37.7))) * 43758.5); } void main(){ vec3 d = normalize(vR); float y = max(d.y, 0.0); vec3 c = mix(uFog, uTop, pow(smoothstep(-0.02, 0.36, y), 0.8)); float s = max(dot(d, uSun), 0.0); c += uSunC * (pow(s, 900.0) * 6.0 * (1.0 - uNight) + pow(s, 12.0) * 0.09 + smoothstep(0.99935, 0.9995, s) * uNight * 3.0); vec2 q = d.xz / (0.16 + y) ; float n = texture2D(uNoise, q * 0.11 + uTime * 0.0011).a * 0.62 + texture2D(uNoise, q * 0.32 + uTime * 0.0016).r * 0.38; float cl = smoothstep(0.52 - uCloud * 0.2, 0.74, n) * smoothstep(0.02, 0.2, y); c = mix(c, mix(uSunC * 0.34 + uSky * 0.62, uFog * (0.34 + 0.42 * n), uMist), cl * 0.82); vec3 g = floor(d * 210.0); float st = step(0.9982, hh(g)) * smoothstep(0.1, 0.4, y); c += st * uNight * (0.5 + 0.5 * sin(uTime * 2.0 + hh(g.zxy) * 40.0)) * (1.0 - cl); gl_FragColor = vec4(c, 1.0); }` })); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    // drifting bits: rain, snow, petals, leaves, fireflies, seeds
    const N = 1400, id = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const r = (k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }; id.set([r(1), r(2), r(3), r(4)], i * 4); } const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iR', new THREE.InstancedBufferAttribute(id, 4)); g.instanceCount = N; this.N = N;
    this.bits = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uKind: { value: 0 }, uDrift: { value: 0 }, uBox: { value: 26 } }, vertexShader: `attribute vec4 iR; uniform float uTime, uKind, uDrift, uBox, uWind; uniform vec3 uFocus; varying vec2 vU; varying float vA, vS; void main(){ vec3 b = vec3(uBox, uBox * 0.62, uBox); float sp = uKind < 0.5 ? 22.0 : uKind < 1.5 ? 1.7 : uKind < 3.5 ? 1.0 : 0.16; vec3 p = iR.xyz * b; p.y -= uTime * sp * (0.7 + 0.6 * iR.w); p.x += uDrift * (uKind < 0.5 ? 3.0 : 0.8) + (uKind > 0.5 ? sin(uTime * (0.6 + iR.w) + iR.x * 40.0) * 0.8 : 0.0); p.z += uKind > 0.5 ? cos(uTime * (0.5 + iR.y) + iR.z * 40.0) * 0.8 : 0.0; vec3 o = uFocus - b * 0.5; o.y = uFocus.y - 1.0; p = o + mod(p - o, b); vU = position.xy; vS = iR.w; vA = smoothstep(0.0, 2.0, p.y - o.y) * smoothstep(0.0, 3.0, o.y + b.y - p.y); vec4 m = viewMatrix * vec4(p, 1.0); float s = uKind < 0.5 ? 0.014 : uKind < 1.5 ? 0.045 : uKind < 3.5 ? 0.075 : 0.06; s *= clamp(-m.z * 0.06, 0.6, 3.0); vec2 q = position.xy; if (uKind < 0.5) { q.y *= 22.0; q.x -= q.y * viewMatrix[0].x * 0.14 * uWind; } else if (uKind > 1.5 && uKind < 3.5) { float a = uTime * (1.0 + iR.x * 2.0) + iR.y * 6.0; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * (q * vec2(1.0, 0.55 + 0.4 * sin(a * 1.7))); } m.xy += q * s; gl_Position = projectionMatrix * m; }`, fragmentShader: `uniform float uKind, uTime, uNight; uniform vec3 uSky, uSunC; varying vec2 vU; varying float vA, vS; void main(){ if (vA < 0.01) discard; float d = length(vU); vec3 c; float a; if (uKind < 0.5) { a = (1.0 - abs(vU.x)) * 0.32; c = uSky * 1.5 + 0.1; } else if (uKind < 1.5) { a = smoothstep(1.0, 0.3, d) * 0.9; c = uSky * 1.1 + uSunC * 0.3; } else if (uKind < 2.5) { a = smoothstep(1.0, 0.8, d); c = vec3(1.0, 0.62, 0.7) * (uSky + uSunC * 0.35); } else if (uKind < 3.5) { a = smoothstep(1.0, 0.8, d + abs(vU.x) * 0.3); c = mix(vec3(0.75, 0.3, 0.05), vec3(0.6, 0.1, 0.03), vS) * (uSky + uSunC * 0.4); } else { a = pow(max(0.0, 1.0 - d), 2.0) * (0.3 + 0.7 * smoothstep(0.1, 0.9, sin(uTime * 1.6 + vS * 50.0))); c = mix(uSunC * 0.55, vec3(2.4, 2.2, 0.7), smoothstep(0.1, 0.5, uNight)); a *= mix(0.5, 1.0, uNight); } gl_FragColor = vec4(c, a * vA); }` })); this.bits.frustumCulled = false; this.bits.renderOrder = 8; scene.add(this.bits);
    this.k = 0; this.kind = 0;
  }
  reset(w){this.first=false;this.sunSet=false;this.k=0;this.kind=-1;U.uWet.value=0;U.uRain.value=w.weather.kind==='rain'?w.weather.k:0;this.bits.visible=false;}
  /** dp: time of day 0..1, still: 0..1 how much to hold a steady light when time runs fast. */
  set(w, dt, still) {
    const dp = w.dp, s = w.yp, W = w.weather; let i = 0; while (i < LOOK.length - 2 && dp > LOOK[i + 1][0]) i++; const A = LOOK[i], B = LOOK[i + 1], t = smooth(0, 1, (dp - A[0]) / (B[0] - A[0])), D = LOOK[1], v = [1, 2, 3, 4, 5].map((k) => mixA(mixA(A[k], B[k], t), D[k], still)), hgt = lerp(lerp(A[6], B[6], t), 0.7, still);
    const win = smooth(0.7, 0.8, s) * (1 - smooth(0.98, 1, s)), aut = smooth(0.46, 0.62, s) * (1 - smooth(0.76, 0.86, s)), spr = Math.max(0, 1 - Math.abs(s - 0.13) / 0.14), gray = W.k * ({ rain: 0.62, snow: 0.5, wind: 0.12, heat: 0, clear: 0 }[W.kind] ?? 0), night = w.night * (1 - still);
    v[0] = mixA(v[0], v[0].map((x) => x * 0.42), gray); const g = (v[1][0] + v[1][1] + v[1][2]) / 3; v[1] = mixA(v[1], [g * 0.95, g, g * 1.06], gray); v[3] = mixA(v[3], [g * 1.3, g * 1.42, g * 1.52], gray * 0.8); v[4] = mixA(v[4], [g * 0.8, g * 0.9, g], gray); if (W.kind === 'heat') v[0] = mixA(v[0], [3.3, 2.5, 1.6], W.k * 0.5); v[0] = mixA(v[0], [v[0][0] * 0.94, v[0][1], v[0][2] * 1.12], win * 0.6); v[0] = mixA(v[0], [v[0][0] * 1.06, v[0][1] * 0.95, v[0][2] * 0.85], aut * 0.6);
    // each climate has its own air
    const Z = this.zone ?? [1, 0, 0, 0, 0], dy = 1 - night; v[3] = mixA(v[3], [1.1, 1.4, 1.7], Z[1] * 0.35 * dy); v[1] = mixA(v[1], [0.36, 0.55, 0.92], Z[1] * 0.35 * dy); v[1] = mixA(v[1], [0.3, 0.52, 0.55], Z[2] * 0.4 * dy); v[3] = mixA(v[3], [0.78, 1.28, 1.42], Z[2] * 0.5 * dy); v[3] = mixA(v[3], [1.12, 1.44, 1.66], Z[3] * 0.8 * dy); v[0] = mixA(v[0], [v[0][0] * 1.08, v[0][1], v[0][2] * 0.86], Z[3] * 0.7); v[3] = mixA(v[3], night > 0.5 ? [0.12, 0.26, 0.34] : [0.86, 1.16, 1.02], Z[4] * 0.65); v[1] = mixA(v[1], [v[1][0] * 0.86, v[1][1] * 1.04, v[1][2] * 0.96], Z[4]);
    const f = 1 - Math.exp(-dt * 3), S = (u, c) => u.value.lerp(tmp.setRGB(...c), this.first ? f : 1); S(U.uSunC, v[0]); S(U.uSky, v[1]); S(U.uGnd, v[2]); S(U.uFog, v[3]); S(this.top, v[4]); this.first = true;
    const day = clamp(dp / 0.72), az = (dp > 0.72 ? 0.35 : lerp(-1.1, 1.25, day)) * (1 - still * 0.6) + 0.5, el = hgt * 1.25; sun.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize(); U.uSun.value.lerp(sun, this.sunSet ? 1 - Math.exp(-dt * 2.2) : 1).normalize(); this.sunSet = true;
    // Cool rain fronts, silvery snow light and low mist at sunrise.
    const dawn = 1 - smooth(0.01, 0.16, Math.abs(dp - 0.04));
    const mist = Math.max(gray, dawn * (0.32 + 0.5 * Z[4]));
    U.uMist.value = lerp(U.uMist.value, mist, f);
    const gust = 0.5 + 0.3 * Math.sin(w.t * 0.83) + 0.2 * Math.sin(w.t * 1.93);
    U.uNight.value = night; U.uAutumn.value = aut; U.uSpring.value = spr; U.uWinter.value = win; U.uCloud.value = lerp(0.3, 0.55, gray) * (1 - night * 0.6); U.uWind.value = lerp(U.uWind.value, W.kind === 'wind' ? 1 + (0.8 + 1.2 * gust) * W.k : W.kind === 'rain' || W.kind === 'snow' ? 0.9 + W.k * (0.3 + gust) : 0.8, f); U.uRain.value=lerp(U.uRain.value,W.kind==='rain'?W.k:0,f); U.uWet.value = clamp(U.uWet.value + dt * (W.kind === 'rain' ? 0.12 * W.k : -0.05)); { const d = this.dist ?? 20; const m = 1 - 0.62 * Z[4] - 0.25 * Z[2] - 0.2 * Z[3], fr = U.uFogR.value; fr.set(lerp(fr.x, (lerp(40, 24, gray) * m + d * 1.15), f), lerp(fr.y, (lerp(190, 100, gray) * m + d), f)); };
    let kind = -1, k = 0; if (W.kind === 'rain') { kind = 0; k = W.k; } else if (W.kind === 'snow') { kind = 1; k = W.k * 0.9; } else if (W.kind === 'wind' && win < 0.3) { kind = spr > 0.2 ? 2 : 3; k = W.k * (0.06 + gust * 0.15); } else if ((night > 0.3 || Z[4] > 0.6) && win < 0.3) { kind = 4; k = 0.085 * Math.max(night, Z[4] * 0.8); } else if (Z[1] > 0.5 && win > 0.2) { kind = 1; k = 0.12; } else if (spr > 0.2) { kind = 2; k = 0.05 * spr; } else if (aut > 0.2) { kind = 3; k = 0.075 * aut * (W.kind === 'wind' ? 2.4 : 1); }
    if (kind !== this.kind) { this.k -= dt * 1.4; if (this.k <= 0) { this.kind = kind; this.k = 0; } } else this.k = lerp(this.k, k, f); const m = this.bits.material.uniforms; m.uKind.value = Math.max(0, this.kind); // The prefix is uniformly distributed. Avoid processing invisible quads.
    this.bits.geometry.instanceCount = Math.ceil(this.N * clamp(this.k) * (this.density ?? 1));
    this.drift += dt * U.uWind.value;
    m.uDrift.value = this.drift; this.bits.visible = this.kind >= 0 && this.k > 0.002;
  }
}
const tmp = new THREE.Color(), sun = new THREE.Vector3();
